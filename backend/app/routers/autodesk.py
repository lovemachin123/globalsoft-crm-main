from fastapi import APIRouter, Depends, Query
from fastapi.responses import HTMLResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.auth import get_current_user
from app.models.user import User
from app.services import autodesk_api
from app.config import get_settings

router = APIRouter(prefix="/api/autodesk", tags=["autodesk"])

# PWS API 설정 (환경변수에서 로드)
_settings = get_settings()
autodesk_api.configure(
    client_id=_settings.AUTODESK_CLIENT_ID,
    client_secret=_settings.AUTODESK_CLIENT_SECRET,
    callback_url=_settings.AUTODESK_CALLBACK_URL,
    partner_csn=_settings.AUTODESK_PARTNER_CSN,
)


@router.get("/status")
async def api_status(current_user: User = Depends(get_current_user)):
    """PWS API 연동 상태 확인"""
    return autodesk_api.get_status()


@router.post("/token")
async def get_token(current_user: User = Depends(get_current_user)):
    """PWS HMAC 인증으로 토큰 발급"""
    result = await autodesk_api.get_pws_token()
    if "access_token" in result:
        return {
            "status": "success",
            "expires_in": result.get("expires_in"),
            "token_type": result.get("token_type"),
        }
    return result


@router.post("/sync")
async def sync_from_api(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """PWS Partner Center API에서 전체 데이터 동기화"""
    return await autodesk_api.sync_all(db)


@router.get("/accounts")
async def fetch_accounts(
    offset: int = 0,
    limit: int = 100,
    current_user: User = Depends(get_current_user),
):
    """파트너 거래처 목록"""
    return await autodesk_api.fetch_partner_accounts(offset, limit)


@router.get("/accounts/{csn}")
async def fetch_account_detail(
    csn: str,
    current_user: User = Depends(get_current_user),
):
    """특정 거래처 상세"""
    return await autodesk_api.fetch_partner_account_detail(csn)


@router.get("/accounts/{csn}/subscriptions")
async def fetch_subscriptions(
    csn: str,
    current_user: User = Depends(get_current_user),
):
    """거래처 구독/라이선스 목록"""
    return await autodesk_api.fetch_partner_subscriptions(csn)


@router.get("/accounts/{csn}/usage")
async def fetch_usage(
    csn: str,
    current_user: User = Depends(get_current_user),
):
    """거래처 사용량"""
    return await autodesk_api.fetch_partner_usage(csn)


@router.get("/opportunities")
async def fetch_opportunities(
    offset: int = 0,
    limit: int = 100,
    current_user: User = Depends(get_current_user),
):
    """갱신 기회 목록"""
    return await autodesk_api.fetch_partner_opportunities(offset, limit)
