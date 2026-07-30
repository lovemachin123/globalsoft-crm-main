"""
Autodesk PWS (Partner Web Services) 데이터 동기화
- 방법 A: 로컬 PWS MySQL DB 직접 읽기 (127.0.0.1:3307)
- 방법 B: 로컬 PWS 대시보드 API (127.0.0.1:3002)
- 방법 C: Enterprise API 직접 호출 (IP 화이트리스트 필요)
- 자동 동기화: 매일 06:00, 18:00 KST
"""
import time
import asyncio
import logging
import hashlib
import hmac as hmac_mod
import base64
import calendar
import json
import os
import httpx
from datetime import datetime, timezone, timedelta
from typing import Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, text

logger = logging.getLogger(__name__)

from app.models import (
    PwsAccount, PwsOpportunity, PwsSyncLog,
    Customer, CustomerGrade, Contact, ContactType,
    Opportunity, OpportunityStage, OpportunitySource,
)

# PWS 설정
PWS_DB_HOST = "192.168.100.243"
PWS_DB_PORT = 3307
PWS_DB_USER = "pws"
PWS_DB_PASS = "pws12345"
PWS_DB_NAME = "pws"
PWS_DASHBOARD_URL = "http://192.168.100.239:3000"
PWS_DASHBOARD_USER = "jwkim"
PWS_DASHBOARD_PASS = "qh4652tjr!"
PWS_DASHBOARD_PASS_KEY = "$1p$2w$3s.2023-global"
PWS_API_BASE = "https://enterprise-api.autodesk.com"
TOKEN_FILE = "/app/data/autodesk_token.json"

_config: dict = {}


def configure(client_id: str, client_secret: str, callback_url: str, partner_csn: str):
    _config.update({
        "client_id": client_id,
        "client_secret": client_secret,
        "callback_url": callback_url,
        "partner_csn": partner_csn,
        "access_token": None,
        "token_expires": 0,
        "sync_method": None,
    })


# ============================================================
# 방법 A: PWS MySQL DB 직접 읽기
# ============================================================

async def _try_mysql_sync(db: AsyncSession) -> Optional[dict]:
    """PWS MySQL DB에서 직접 데이터 읽기"""
    try:
        import aiomysql
    except ImportError:
        logger.warning("aiomysql 미설치")
        return None

    try:
        pool = await aiomysql.create_pool(
            host=PWS_DB_HOST, port=PWS_DB_PORT,
            user=PWS_DB_USER, password=PWS_DB_PASS,
            db=PWS_DB_NAME, connect_timeout=5, autocommit=True,
        )
    except Exception as e:
        logger.warning(f"PWS MySQL 접속 실패: {e}")
        return None

    errors = []
    accounts_created = 0
    accounts_updated = 0
    opps_created = 0
    opps_updated = 0

    try:
        async with pool.acquire() as conn:
            async with conn.cursor(aiomysql.DictCursor) as cur:
                # 테이블 목록 확인
                await cur.execute("SHOW TABLES")
                tables = [list(r.values())[0] for r in await cur.fetchall()]
                logger.info(f"PWS DB 테이블: {tables}")

                # 계정(Account) 데이터 동기화
                account_table = None
                for t in ["t_account", "account", "accounts", "pws_account", "pws_accounts", "customer", "customers", "end_customer"]:
                    if t in tables:
                        account_table = t
                        break

                if account_table:
                    partner_csn = _config.get("partner_csn", "")
                    if partner_csn:
                        await cur.execute(f"SELECT * FROM `{account_table}` WHERE partner_csn = %s", (partner_csn,))
                    else:
                        await cur.execute(f"SELECT * FROM `{account_table}`")
                    rows = await cur.fetchall()
                    for rec in rows:
                        try:
                            csn = str(rec.get("csn") or "")
                            if not csn:
                                continue
                            name = rec.get("name") or rec.get("localName") or ""

                            existing = (await db.execute(
                                select(PwsAccount).where(PwsAccount.csn == csn)
                            )).scalar_one_or_none()

                            if existing:
                                _update_account_from_dict(existing, rec)
                                accounts_updated += 1
                            else:
                                acct = _create_account_from_dict(csn, name, rec)
                                db.add(acct)
                                await db.flush()
                                customer = await _find_or_create_customer(db, {"name": name, "csn": csn, **rec})
                                if customer:
                                    acct.customer_id = customer.id
                                accounts_created += 1
                        except Exception as e:
                            errors.append(f"Account: {str(e)[:100]}")
                else:
                    errors.append(f"Account 테이블 없음 (테이블: {tables})")

                # 기회(Opportunity) 데이터 동기화
                opp_table = None
                for t in ["t_opportunity", "opportunity", "opportunities", "pws_opportunity", "pws_opportunities", "renewal", "renewals"]:
                    if t in tables:
                        opp_table = t
                        break

                if opp_table:
                    if partner_csn:
                        await cur.execute(f"SELECT * FROM `{opp_table}` WHERE partner_csn = %s LIMIT 5000", (partner_csn,))
                    else:
                        await cur.execute(f"SELECT * FROM `{opp_table}` LIMIT 5000")
                    rows = await cur.fetchall()
                    for rec in rows:
                        try:
                            opp_num = str(rec.get("opportunity_number") or rec.get("opp_num") or rec.get("oppNum") or rec.get("id") or "")
                            if not opp_num:
                                continue

                            existing = (await db.execute(
                                select(PwsOpportunity).where(PwsOpportunity.opp_num == opp_num)
                            )).scalar_one_or_none()

                            if existing:
                                _update_opp_from_dict(existing, rec)
                                opps_updated += 1
                            else:
                                opp = _create_opp_from_dict(opp_num, rec)
                                db.add(opp)
                                opps_created += 1
                        except Exception as e:
                            errors.append(f"Opportunity: {str(e)[:100]}")

                await db.flush()

    except Exception as e:
        errors.append(f"MySQL sync error: {str(e)[:200]}")
    finally:
        pool.close()
        await pool.wait_closed()

    _config["sync_method"] = "MySQL DB (로컬 PWS)"
    return {
        "accounts_created": accounts_created,
        "accounts_updated": accounts_updated,
        "opportunities_created": opps_created,
        "opportunities_updated": opps_updated,
        "errors": len(errors),
        "error_log": "\n".join(errors) if errors else None,
    }


# ============================================================
# 방법 B: PWS 대시보드 API (239:3000) - RSA 로그인 + 세션 쿠키
# ============================================================

async def _dashboard_login(client: httpx.AsyncClient) -> bool:
    """PWS Dashboard에 RSA 암호화 로그인"""
    try:
        from cryptography.hazmat.primitives.asymmetric import padding as rsa_padding
        from cryptography.hazmat.primitives.serialization import load_pem_public_key

        # 1. pubPem 가져오기 (세션 쿠키 설정)
        resp = await client.get(f"{PWS_DASHBOARD_URL}/user/pubPem")
        if resp.status_code != 200:
            logger.warning(f"PWS Dashboard pubPem 실패: {resp.status_code}")
            return False
        pem_data = resp.json().get("pubPem", "")
        if not pem_data:
            return False

        # 2. RSA 공개키로 비밀번호 암호화
        pub_key = load_pem_public_key(pem_data.encode())
        encrypted = pub_key.encrypt(PWS_DASHBOARD_PASS.encode(), rsa_padding.PKCS1v15())
        encrypted_b64 = base64.b64encode(encrypted).decode()

        # 3. 로그인
        resp2 = await client.post(
            f"{PWS_DASHBOARD_URL}/user/login",
            json={"userId": PWS_DASHBOARD_USER, "password": encrypted_b64},
        )
        if resp2.status_code == 200:
            data = resp2.json()
            if data.get("login"):
                logger.info(f"PWS Dashboard 로그인 성공: {data.get('name')}")
                return True
        logger.warning(f"PWS Dashboard 로그인 실패: {resp2.status_code}")
        return False
    except Exception as e:
        logger.warning(f"PWS Dashboard 로그인 오류: {e}")
        return False


async def _try_dashboard_sync(db: AsyncSession) -> Optional[dict]:
    """PWS 대시보드 API(239:3000)를 통해 데이터 가져오기"""
    errors = []
    accounts_created = 0
    accounts_updated = 0
    subs_synced = 0
    usage_synced = 0

    try:
        async with httpx.AsyncClient(timeout=30, follow_redirects=True) as client:
            # RSA 로그인
            if not await _dashboard_login(client):
                return None

            # 1. CSN 목록 가져오기
            resp = await client.get(f"{PWS_DASHBOARD_URL}/dashboard/getCsnList")
            if resp.status_code != 200:
                return None
            csn_data = resp.json()
            csn_list = csn_data.get("csnList", [])
            if not csn_list:
                csn_list = [_config.get("partner_csn", "5070344451")]
            logger.info(f"PWS Dashboard CSN 목록: {csn_list}")

            # 2. 사용량 데이터 갱신 요청
            partner_csn = _config.get("partner_csn", "5070344451")
            try:
                await client.get(
                    f"{PWS_DASHBOARD_URL}/dashboard/updateUsage",
                    params={"partnerCsn": partner_csn, "endCustomerCsn": "", "days": 90},
                    timeout=60,
                )
                logger.info("PWS Dashboard 사용량 갱신 요청 완료")
            except Exception as e:
                errors.append(f"updateUsage: {str(e)[:100]}")

            # 3. 계약 데이터 - 개별 CSN별로 조회
            # MySQL에서 이미 가져온 계정 CSN 목록 사용
            account_csns = []
            result_accts = (await db.execute(select(PwsAccount.csn))).scalars().all()
            account_csns = list(result_accts) if result_accts else []

            for end_csn in account_csns[:200]:  # 상위 200개
                try:
                    # 계약 정보
                    resp_c = await client.get(
                        f"{PWS_DASHBOARD_URL}/dashboard/getContracts",
                        params={"endCustomerCsn": end_csn},
                    )
                    if resp_c.status_code == 200:
                        contract_data = resp_c.json()
                        contracts = contract_data.get("contracts") or contract_data.get("data") or []
                        if isinstance(contracts, list) and contracts:
                            existing = (await db.execute(
                                select(PwsAccount).where(PwsAccount.csn == end_csn)
                            )).scalar_one_or_none()
                            if existing:
                                raw = existing.raw_data or {}
                                raw["dashboard_contracts"] = contracts
                                existing.raw_data = raw
                                existing.total_contracts = len(contracts)
                                accounts_updated += 1

                    # 제품별 시트
                    resp_s = await client.get(
                        f"{PWS_DASHBOARD_URL}/dashboard/getProductLineSeats",
                        params={"endCustomerCsn": end_csn},
                    )
                    if resp_s.status_code == 200:
                        seats_data = resp_s.json()
                        if seats_data:
                            existing = (await db.execute(
                                select(PwsAccount).where(PwsAccount.csn == end_csn)
                            )).scalar_one_or_none()
                            if existing:
                                raw = existing.raw_data or {}
                                raw["dashboard_seats"] = seats_data
                                existing.raw_data = raw
                                subs_synced += 1

                    # 사용량 데이터
                    resp_u = await client.get(
                        f"{PWS_DASHBOARD_URL}/dashboard/getUsageData",
                        params={"endCustomerCsn": end_csn, "plc": "", "days": 90},
                    )
                    if resp_u.status_code == 200:
                        usage_data = resp_u.json()
                        usages = usage_data.get("usages", [])
                        if usages:
                            existing = (await db.execute(
                                select(PwsAccount).where(PwsAccount.csn == end_csn)
                            )).scalar_one_or_none()
                            if existing:
                                raw = existing.raw_data or {}
                                raw["dashboard_usage"] = usages
                                raw["usage_update_time"] = usage_data.get("updateTime")
                                existing.raw_data = raw
                                # 사용량에서 시트 정보 추출
                                total_seats = sum(u.get("seats", 0) for u in usages if isinstance(u, dict))
                                total_in_use = sum(u.get("seatsInUse", 0) for u in usages if isinstance(u, dict))
                                if total_seats > 0:
                                    existing.seats_purchased = total_seats
                                    existing.seats_in_use = total_in_use
                                usage_synced += 1

                except Exception as e:
                    errors.append(f"Dashboard CSN {end_csn}: {str(e)[:80]}")

            await db.flush()
            _config["sync_method"] = "PWS Dashboard API (239:3000)"
            return {
                "accounts_created": accounts_created,
                "accounts_updated": accounts_updated,
                "opportunities_created": 0,
                "opportunities_updated": 0,
                "subscriptions_synced": subs_synced,
                "usage_synced": usage_synced,
                "errors": len(errors),
                "error_log": "\n".join(errors) if errors else None,
            }
    except Exception as e:
        logger.warning(f"PWS 대시보드 API 실패: {e}")
        return None


# ============================================================
# 방법 C: Enterprise API 직접 호출
# ============================================================

def _generate_signature() -> tuple[str, str]:
    key = _config.get("client_id", "")
    secret = _config.get("client_secret", "")
    cb = _config.get("callback_url", "")
    timestamp = str(calendar.timegm(time.gmtime()))
    message = cb + key + timestamp
    sig = base64.b64encode(
        hmac_mod.new(bytearray(secret, "ASCII"), bytearray(message, "ASCII"), hashlib.sha256).digest()
    ).decode()
    return timestamp, sig


def _basic_auth() -> str:
    key = _config.get("client_id", "")
    secret = _config.get("client_secret", "")
    return "Basic " + base64.b64encode(f"{key}:{secret}".encode()).decode()


async def get_pws_token() -> dict:
    """PWS HMAC 인증으로 access_token 발급"""
    timestamp, signature = _generate_signature()
    url = f"{PWS_API_BASE}/v2/oauth/generateaccesstoken?grant_type=client_credentials"
    headers = {"timestamp": timestamp, "signature": signature, "Authorization": _basic_auth()}
    async with httpx.AsyncClient(timeout=15) as client:
        resp = await client.post(url, headers=headers)
        data = resp.json()
        if "access_token" in data:
            _config["access_token"] = data["access_token"]
            _config["token_expires"] = time.time() + int(data.get("expires_in", 3600))
            _save_tokens()
            logger.info(f"PWS 토큰 발급 성공")
        return data


async def _get_token() -> Optional[str]:
    if _config.get("access_token") and time.time() < _config.get("token_expires", 0) - 60:
        return _config["access_token"]
    result = await get_pws_token()
    if "access_token" in result:
        return result["access_token"]
    return None


async def _api_get(path: str, params: dict = None) -> dict:
    token = await _get_token()
    if not token:
        return {"error": "not_authenticated", "detail": "PWS 토큰 발급 실패 (IP 화이트리스트 확인)"}
    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.get(f"{PWS_API_BASE}{path}", params=params, headers={"Authorization": f"Bearer {token}"})
        if resp.status_code == 401:
            result = await get_pws_token()
            if "access_token" not in result:
                return {"error": "token_expired", "detail": str(result)}
            resp = await client.get(f"{PWS_API_BASE}{path}", params=params, headers={"Authorization": f"Bearer {result['access_token']}"})
        if resp.status_code != 200:
            return {"error": f"api_error_{resp.status_code}", "detail": resp.text[:500]}
        return resp.json()


def _date_range_30d() -> tuple[str, str]:
    today = datetime.now(timezone.utc).date()
    return str(today - timedelta(days=29)), str(today)


async def fetch_partner_opportunities(offset: int = 0, limit: int = 100) -> dict:
    csn = _config.get("partner_csn", "")
    from_d, to_d = _date_range_30d()
    return await _api_get("/v1/opportunities", params={"partner_csn": csn, "from_date": from_d, "to_date": to_d, "offset": offset, "limit": limit})


async def fetch_partner_subscriptions(account_csn: str) -> dict:
    csn = _config.get("partner_csn", "")
    return await _api_get("/v1/subscriptions", params={"partner_csn": csn, "customer_csn": account_csn})


async def fetch_partner_accounts(offset: int = 0, limit: int = 100) -> dict:
    return await fetch_partner_opportunities(offset, limit)


async def fetch_partner_account_detail(account_csn: str) -> dict:
    return await fetch_partner_subscriptions(account_csn)


async def fetch_partner_usage(account_csn: str) -> dict:
    return await fetch_partner_subscriptions(account_csn)


async def _try_enterprise_sync(db: AsyncSession) -> Optional[dict]:
    """Enterprise API 직접 호출로 동기화"""
    token = await _get_token()
    if not token:
        return None

    errors = []
    accounts_created = 0
    accounts_updated = 0
    opps_created = 0
    opps_updated = 0

    # 기회 목록
    from_d, to_d = _date_range_30d()
    csn = _config.get("partner_csn", "")
    result = await _api_get("/v1/opportunities", params={"partner_csn": csn, "from_date": from_d, "to_date": to_d, "offset": 0, "limit": 100})
    if "error" in result:
        return None

    opps = result.get("opportunities") or result.get("data") or result.get("items") or []
    if isinstance(result, list):
        opps = result

    for rec in opps:
        if not isinstance(rec, dict):
            continue
        try:
            opp_num = str(rec.get("oppNum") or rec.get("opportunityNumber") or rec.get("id") or "")
            if not opp_num:
                continue
            existing = (await db.execute(select(PwsOpportunity).where(PwsOpportunity.opp_num == opp_num))).scalar_one_or_none()
            if existing:
                _update_opp_from_dict(existing, rec)
                opps_updated += 1
            else:
                opp = _create_opp_from_dict(opp_num, rec)
                db.add(opp)
                opps_created += 1
        except Exception as e:
            errors.append(f"Opp: {str(e)[:100]}")

    await db.flush()
    _config["sync_method"] = "Enterprise API (direct)"
    return {
        "accounts_created": accounts_created,
        "accounts_updated": accounts_updated,
        "opportunities_created": opps_created,
        "opportunities_updated": opps_updated,
        "errors": len(errors),
        "error_log": "\n".join(errors) if errors else None,
    }


# ============================================================
# 통합 동기화: A → B → C 순차 시도
# ============================================================

async def sync_all(db: AsyncSession) -> dict:
    """A(MySQL) → B(Dashboard API) → C(Enterprise API) 순차 시도"""
    log = PwsSyncLog(sync_type="pws_sync", started_at=datetime.now(timezone.utc))
    db.add(log)
    await db.flush()

    result = None

    # 방법 A: MySQL DB 직접 읽기
    logger.info("동기화 시도: 방법 A (MySQL DB)")
    result = await _try_mysql_sync(db)
    if result and (result.get("accounts_created", 0) + result.get("accounts_updated", 0) > 0):
        logger.info(f"방법 A 성공: {result}")
        # 방법 A 성공 후 방법 B로 상세 데이터 보충 (계약/사용량/시트)
        try:
            logger.info("방법 B로 상세 데이터 보충 시도 (Dashboard API)")
            result_b = await _try_dashboard_sync(db)
            if result_b:
                result["subscriptions_synced"] = result_b.get("subscriptions_synced", 0)
                result["usage_synced"] = result_b.get("usage_synced", 0)
                result["accounts_updated"] += result_b.get("accounts_updated", 0)
                result["sync_method"] = f"MySQL + Dashboard API"
                logger.info(f"방법 B 보충 완료: subs={result_b.get('subscriptions_synced')}, usage={result_b.get('usage_synced')}")
        except Exception as e:
            logger.warning(f"방법 B 보충 실패 (무시): {e}")
    else:
        # 방법 B: PWS 대시보드 API (단독)
        logger.info(f"방법 A 실패/불완전, 방법 B 시도 (Dashboard API)")
        result_b = await _try_dashboard_sync(db)
        if result_b:
            result = result_b
            logger.info(f"방법 B 성공: {result}")
        else:
            # 방법 C: Enterprise API 직접 호출
            logger.info(f"방법 B 실패, 방법 C 시도 (Enterprise API)")
            result_c = await _try_enterprise_sync(db)
            if result_c:
                result = result_c
                logger.info(f"방법 C 성공: {result}")

    if not result:
        result = {
            "accounts_created": 0, "accounts_updated": 0,
            "opportunities_created": 0, "opportunities_updated": 0,
            "errors": 1,
            "error_log": "모든 동기화 방법 실패:\n"
                         "A) MySQL DB: 로컬 PWS DB 연결 실패\n"
                         "B) Dashboard API: 로컬 PWS 서버 연결 실패\n"
                         "C) Enterprise API: IP 화이트리스트 (Autodesk 측 설정)",
        }

    log.accounts_created = result.get("accounts_created", 0)
    log.accounts_updated = result.get("accounts_updated", 0)
    log.opportunities_created = result.get("opportunities_created", 0)
    log.opportunities_updated = result.get("opportunities_updated", 0)
    log.error_log = result.get("error_log")
    log.finished_at = datetime.now(timezone.utc)
    await db.commit()

    # Teams 알림 전송
    try:
        from app.services.teams_webhook import send_teams_message
        accts = result.get("accounts_created", 0) + result.get("accounts_updated", 0)
        opps = result.get("opportunities_created", 0) + result.get("opportunities_updated", 0)
        if accts > 0 or opps > 0:
            await send_teams_message(
                title="PWS 동기화 완료",
                message="Autodesk PWS 데이터 동기화가 완료되었습니다.",
                facts=[
                    {"label": "계정", "value": f"{accts}건"},
                    {"label": "기회", "value": f"{opps}건"},
                ],
            )
    except Exception:
        pass

    return {
        "status": "completed",
        "sync_method": _config.get("sync_method", "none"),
        **result,
    }


# ============================================================
# 헬퍼 함수
# ============================================================

def _save_tokens():
    os.makedirs(os.path.dirname(TOKEN_FILE), exist_ok=True)
    with open(TOKEN_FILE, "w") as f:
        json.dump({"access_token": _config.get("access_token"), "token_expires": _config.get("token_expires", 0)}, f)


def _load_tokens():
    try:
        with open(TOKEN_FILE) as f:
            data = json.load(f)
        _config["access_token"] = data.get("access_token")
        _config["token_expires"] = data.get("token_expires", 0)
    except (FileNotFoundError, json.JSONDecodeError):
        pass


def _industry_to_korean(code: str) -> str:
    mapping = {"MFG": "제조업", "AEC": "건설/건축", "OTH": "기타", "M&E": "기계/전기", "EDU": "교육"}
    return mapping.get(code, code or "기타")


def _create_account_from_dict(csn: str, name: str, rec: dict) -> PwsAccount:
    return PwsAccount(
        csn=csn, name=name,
        website=rec.get("website") or "",
        industry_group=rec.get("industryGroup") or rec.get("industry_group") or rec.get("industry") or "",
        industry_segment=rec.get("industrySegment") or rec.get("industry_segment") or "",
        segment=rec.get("segment") or "",
        state_province=rec.get("stateProvince") or rec.get("state_province") or "",
        county=rec.get("county") or "",
        city=rec.get("city") or "",
        postal=rec.get("postal") or rec.get("postalCode") or "",
        phone_number=rec.get("phoneNumber") or rec.get("phone_number") or rec.get("phone") or "",
        status=rec.get("status") or "Active",
        active_seats=int(rec.get("activeSeats") or rec.get("active_seats") or 0),
        seats_purchased=int(rec.get("seatsPurchased") or rec.get("seats_purchased") or 0),
        users_assigned=int(rec.get("usersAssigned") or rec.get("users_assigned") or 0),
        seats_in_use=int(rec.get("seatsInUse") or rec.get("seats_in_use") or 0),
        active_subscription_count=int(rec.get("activeSubscriptionCount") or rec.get("active_subscription_count") or 0),
        subscription_count=int(rec.get("subscriptionCount") or rec.get("subscription_count") or 0),
        total_contracts=int(rec.get("totalContracts") or rec.get("total_contracts") or 0),
        basis_date=rec.get("basisDate") or rec.get("basis_date") or "",
        renewal_counter=int(rec.get("renewalCounter") or rec.get("renewal_counter") or 0),
        risk_category=int(rec.get("riskCategory") or rec.get("risk_category") or 0),
        owner=rec.get("owner") or "",
        raw_data=rec,
    )


def _update_account_from_dict(acct: PwsAccount, rec: dict):
    acct.name = rec.get("name") or rec.get("company_name") or rec.get("companyName") or rec.get("account_name") or acct.name
    acct.active_seats = int(rec.get("activeSeats") or rec.get("active_seats") or acct.active_seats or 0)
    acct.seats_purchased = int(rec.get("seatsPurchased") or rec.get("seats_purchased") or acct.seats_purchased or 0)
    acct.status = rec.get("status") or acct.status
    acct.raw_data = rec
    acct.synced_at = datetime.now(timezone.utc)


def _create_opp_from_dict(opp_num: str, rec: dict) -> PwsOpportunity:
    return PwsOpportunity(
        opp_num=opp_num,
        csn=str(rec.get("endCustomerCsn") or rec.get("csn") or rec.get("accountCsn") or ""),
        company_name=rec.get("companyName") or rec.get("company_name") or rec.get("accountName") or "",
        city=rec.get("city") or "",
        country=rec.get("country") or "",
        status=rec.get("status") or "",
        opportunity_type=rec.get("opportunity_type") or rec.get("opportunityType") or "",
        end_date=str(rec.get("subscription_end_date") or rec.get("endDate") or rec.get("end_date") or ""),
        total_qty=int(rec.get("total_quantity") or rec.get("totalQty") or rec.get("total_qty") or 0),
        renewed_qty=int(rec.get("total_renewed_quantity") or rec.get("renewedQty") or rec.get("renewed_qty") or 0),
        contract_type=rec.get("contractType") or rec.get("contract_type") or "",
        contract_term=rec.get("contractTerm") or rec.get("contract_term") or "",
        contract_number=rec.get("contractNumber") or rec.get("contract_number") or "",
        contract_mgr_name=rec.get("contractMgrName") or rec.get("contract_mgr_name") or "",
        contract_mgr_email=rec.get("contractMgrEmail") or rec.get("contract_mgr_email") or "",
        contract_mgr_phone=rec.get("contractMgrPhone") or rec.get("contract_mgr_phone") or "",
        owner=rec.get("owner") or "",
        raw_data=rec,
    )


def _update_opp_from_dict(opp: PwsOpportunity, rec: dict):
    opp.total_qty = int(rec.get("totalQty") or rec.get("total_qty") or opp.total_qty or 0)
    opp.renewed_qty = int(rec.get("renewedQty") or rec.get("renewed_qty") or opp.renewed_qty or 0)
    opp.status = rec.get("status") or opp.status
    opp.end_date = str(rec.get("endDate") or rec.get("end_date") or opp.end_date or "")
    opp.raw_data = rec
    opp.synced_at = datetime.now(timezone.utc)


async def _find_or_create_customer(db: AsyncSession, rec: dict) -> Optional[Customer]:
    name = (rec.get("name") or rec.get("accountName") or rec.get("company_name") or "").strip()
    if not name:
        return None
    existing = (await db.execute(select(Customer).where(Customer.name == name))).scalar_one_or_none()
    if existing:
        return existing
    grade = CustomerGrade.잠재
    segment = rec.get("segment") or ""
    if segment == "Enterprise Account":
        grade = CustomerGrade.VIP
    elif segment == "Regional Account":
        grade = CustomerGrade.일반
    customer = Customer(
        name=name,
        industry=_industry_to_korean(rec.get("industryGroup") or rec.get("industry_group") or rec.get("industry") or ""),
        grade=grade,
        phone=rec.get("phoneNumber") or rec.get("phone_number") or rec.get("phone") or "",
        website=rec.get("website") or "",
        notes=f"PWS CSN: {rec.get('csn', '')} | PWS 동기화",
    )
    db.add(customer)
    await db.flush()
    return customer


def get_status() -> dict:
    return {
        "configured": bool(_config.get("client_id")),
        "authenticated": bool(_config.get("access_token")) and time.time() < _config.get("token_expires", 0),
        "partner_csn": _config.get("partner_csn", ""),
        "token_expires": datetime.fromtimestamp(_config.get("token_expires", 0), tz=timezone.utc).isoformat() if _config.get("token_expires") else None,
        "sync_method": _config.get("sync_method", "미실행"),
        "sync_schedule": _config.get("sync_schedule", "매일 06:00, 18:00 KST"),
        "last_sync": _config.get("last_sync"),
        "next_sync": _config.get("next_sync"),
    }


# ============================================================
# 자동 동기화 스케줄러
# ============================================================

_scheduler_task: Optional[asyncio.Task] = None
SYNC_HOURS_KST = [6, 18]
KST = timezone(timedelta(hours=9))


def _next_sync_time() -> datetime:
    now_kst = datetime.now(KST)
    for h in SYNC_HOURS_KST:
        candidate = now_kst.replace(hour=h, minute=0, second=0, microsecond=0)
        if candidate > now_kst:
            return candidate
    tomorrow = now_kst + timedelta(days=1)
    return tomorrow.replace(hour=SYNC_HOURS_KST[0], minute=0, second=0, microsecond=0)


async def _scheduler_loop(db_factory):
    while True:
        try:
            next_run = _next_sync_time()
            _config["next_sync"] = next_run.isoformat()
            wait_seconds = (next_run - datetime.now(KST)).total_seconds()
            logger.info(f"PWS 다음 동기화: {next_run.isoformat()} ({wait_seconds:.0f}초 후)")
            await asyncio.sleep(max(wait_seconds, 60))

            async with db_factory() as db:
                result = await sync_all(db)
                _config["last_sync"] = datetime.now(KST).isoformat()
                logger.info(f"PWS 자동 동기화 완료: {result}")

        except asyncio.CancelledError:
            break
        except Exception as e:
            logger.error(f"PWS 동기화 오류: {e}")
            await asyncio.sleep(300)


def start_scheduler(db_factory):
    global _scheduler_task
    if _scheduler_task and not _scheduler_task.done():
        return
    _config["sync_schedule"] = "매일 06:00, 18:00 KST"
    _config["next_sync"] = _next_sync_time().isoformat()
    _scheduler_task = asyncio.create_task(_scheduler_loop(db_factory))
    logger.info("PWS 자동 동기화 스케줄러 시작")


def stop_scheduler():
    global _scheduler_task
    if _scheduler_task and not _scheduler_task.done():
        _scheduler_task.cancel()
        _scheduler_task = None
