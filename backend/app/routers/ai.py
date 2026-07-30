from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update
from typing import List
import httpx
import json
import logging

logger = logging.getLogger(__name__)

from app.database import get_db
from app.auth import get_current_user, require_role
from app.config import get_settings
from app.models import Customer, License, Product, Vendor, SupportTicket, Opportunity, Profitability, PwsAccount, JobPosting, JobplanetCompany, MarketSignal, LlmProvider
from app.models.user import User
from app.schemas.ai import (
    CustomerBriefingRequest, RenewalScriptRequest, ChurnRiskRequest,
    CrossSellRequest, PortfolioGapRequest, EmailDraftRequest,
    TicketClassifyRequest, MonthlyReportRequest, AIResponse,
    AISettingsResponse, AISettingsUpdate,
    LlmProviderResponse, LlmProviderCreate, LlmProviderUpdate, LlmProviderTestRequest,
)

router = APIRouter(prefix="/api/ai", tags=["ai"])

_settings_override = {}


async def _call_openai_compatible(base_url: str, api_key: str, model: str, prompt: str) -> str:
    headers = {"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"}
    async with httpx.AsyncClient(timeout=120.0) as client:
        resp = await client.post(
            f"{base_url}/chat/completions",
            headers=headers,
            json={"model": model, "messages": [{"role": "user", "content": prompt}], "max_tokens": 4096},
        )
        resp.raise_for_status()
        return resp.json()["choices"][0]["message"]["content"]


async def _call_anthropic(base_url: str, api_key: str, model: str, prompt: str) -> str:
    headers = {"x-api-key": api_key, "anthropic-version": "2023-06-01", "Content-Type": "application/json"}
    async with httpx.AsyncClient(timeout=120.0) as client:
        resp = await client.post(
            f"{base_url}/messages",
            headers=headers,
            json={"model": model, "max_tokens": 4096, "messages": [{"role": "user", "content": prompt}]},
        )
        resp.raise_for_status()
        data = resp.json()
        return data["content"][0]["text"]


async def _call_google(base_url: str, api_key: str, model: str, prompt: str) -> str:
    async with httpx.AsyncClient(timeout=120.0) as client:
        resp = await client.post(
            f"{base_url}/models/{model}:generateContent?key={api_key}",
            headers={"Content-Type": "application/json"},
            json={"contents": [{"parts": [{"text": prompt}]}]},
        )
        resp.raise_for_status()
        data = resp.json()
        return data["candidates"][0]["content"]["parts"][0]["text"]


async def _call_ollama(base_url: str, model: str, prompt: str) -> str:
    async with httpx.AsyncClient(timeout=60.0) as client:
        resp = await client.post(
            f"{base_url}/api/generate",
            json={"model": model, "prompt": prompt, "stream": False},
        )
        resp.raise_for_status()
        return resp.json().get("response", "")


async def _get_default_provider(db: AsyncSession = None):
    if db:
        result = await db.execute(
            select(LlmProvider).where(LlmProvider.is_default == True, LlmProvider.is_active == True)
        )
        provider = result.scalar_one_or_none()
        if provider:
            return provider
        result = await db.execute(
            select(LlmProvider).where(LlmProvider.is_active == True).limit(1)
        )
        return result.scalar_one_or_none()
    return None


async def call_llm(prompt: str, db: AsyncSession = None) -> tuple[str, str]:
    """Returns (content, model_name) tuple."""
    provider = await _get_default_provider(db) if db else None

    if provider and provider.api_key:
        try:
            ptype = provider.provider_type
            if ptype == "anthropic":
                content = await _call_anthropic(provider.api_base_url, provider.api_key, provider.model, prompt)
            elif ptype == "google":
                content = await _call_google(provider.api_base_url, provider.api_key, provider.model, prompt)
            else:
                content = await _call_openai_compatible(provider.api_base_url, provider.api_key, provider.model, prompt)
            return content, f"{provider.name} ({provider.model})"
        except Exception as e:
            return f"[{provider.name}] LLM 연결 실패: {str(e)}", provider.model

    # Fallback to local LLM
    settings = get_settings()
    base_url = _settings_override.get("llm_base_url", settings.LLM_BASE_URL)
    model = _settings_override.get("llm_model", settings.LLM_MODEL)
    try:
        content = await _call_ollama(base_url, model, prompt)
        return content, f"Local ({model})"
    except Exception as e:
        return f"LLM 연결 실패: {str(e)}. 프롬프트: {prompt[:200]}", model


@router.post("/customer-briefing", response_model=AIResponse)
async def customer_briefing(req: CustomerBriefingRequest, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    customer = (await db.execute(select(Customer).where(Customer.id == req.customer_id))).scalar_one_or_none()
    if not customer:
        raise HTTPException(status_code=404, detail="고객을 찾을 수 없습니다")
    licenses = (await db.execute(select(License).where(License.customer_id == req.customer_id))).scalars().all()
    tickets = (await db.execute(select(SupportTicket).where(SupportTicket.customer_id == req.customer_id))).scalars().all()
    prompt = f"""다음 고객에 대한 브리핑 카드를 작성해주세요.
고객명: {customer.name}
업종: {customer.industry}
등급: {customer.grade.value if customer.grade else ''}
직원수: {customer.employee_count}
보유 라이선스: {len(licenses)}건
지원 티켓: {len(tickets)}건
비고: {customer.notes or '없음'}

브리핑 카드 형식: 고객 개요, 현재 보유 솔루션, 주요 이슈, 영업 기회, 추천 액션을 포함해주세요.
"""
    # Enrich with PWS data
    pws = (await db.execute(select(PwsAccount).where(PwsAccount.customer_id == req.customer_id))).scalar_one_or_none()
    if pws:
        prompt += f"""
PWS 데이터:
- CSN: {pws.csn}
- 활성시트: {pws.active_seats}, 사용중: {pws.seats_in_use}
- 이탈위험: {pws.risk_category} (0=안전, 1=주의, 2=위험)
- 갱신까지: {pws.renewal_counter}일
- 담당: {pws.owner}
"""

    # Enrich with job postings
    job_postings = (await db.execute(
        select(JobPosting).where(JobPosting.matched_customer_id == req.customer_id).limit(5)
    )).scalars().all()
    if job_postings:
        posting_info = ", ".join([f"{p.keyword_matched}({p.title})" for p in job_postings])
        prompt += f"\n최근 채용동향: {posting_info}"

    # Enrich with Jobplanet
    jp = (await db.execute(select(JobplanetCompany).where(JobplanetCompany.customer_id == req.customer_id))).scalar_one_or_none()
    if jp:
        prompt += f"\n기업평판 평점: {jp.overall_rating}/5, 연봉만족도: {jp.salary_satisfaction}, 리뷰수: {jp.review_count}"
    content, model_name = await call_llm(prompt, db)
    return AIResponse(content=content, model=model_name)


@router.post("/renewal-script", response_model=AIResponse)
async def renewal_script(req: RenewalScriptRequest, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    lic = (await db.execute(select(License).where(License.id == req.license_id))).scalar_one_or_none()
    if not lic:
        raise HTTPException(status_code=404, detail="라이선스를 찾을 수 없습니다")
    customer = (await db.execute(select(Customer).where(Customer.id == lic.customer_id))).scalar_one_or_none()
    product = (await db.execute(select(Product).where(Product.id == lic.product_id))).scalar_one_or_none()
    prompt = f"""갱신 제안 스크립트를 작성해주세요.
고객: {customer.name if customer else ''}
제품: {product.name if product else ''}
만료일: {lic.expiry_date}
갱신가격: {lic.renewal_price}
수량: {lic.quantity_purchased}

고객에게 전달할 갱신 제안 스크립트를 작성해주세요. 가격 대비 가치, 업그레이드 혜택, 긴급성을 포함해주세요."""
    content, model_name = await call_llm(prompt, db)
    return AIResponse(content=content, model=model_name)


@router.post("/churn-risk", response_model=AIResponse)
async def churn_risk(req: ChurnRiskRequest, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    customer = (await db.execute(select(Customer).where(Customer.id == req.customer_id))).scalar_one_or_none()
    if not customer:
        raise HTTPException(status_code=404, detail="고객을 찾을 수 없습니다")
    licenses = (await db.execute(select(License).where(License.customer_id == req.customer_id))).scalars().all()
    tickets = (await db.execute(select(SupportTicket).where(SupportTicket.customer_id == req.customer_id))).scalars().all()
    open_tickets = [t for t in tickets if t.status.value in ("open", "in_progress")]
    critical_tickets = [t for t in tickets if t.priority.value == "critical"]
    prompt = f"""다음 고객의 이탈 위험도를 0-100 점수로 평가하고 분석해주세요.
고객: {customer.name}
등급: {customer.grade.value if customer.grade else ''}
보유 라이선스: {len(licenses)}건
전체 티켓: {len(tickets)}건
미해결 티켓: {len(open_tickets)}건
긴급 티켓: {len(critical_tickets)}건

이탈 위험 점수(0-100)와 근거, 방지 방안을 제시해주세요."""

    # Enrich with PWS risk
    pws = (await db.execute(select(PwsAccount).where(PwsAccount.customer_id == req.customer_id))).scalar_one_or_none()
    if pws:
        prompt += f"\nPWS 이탈위험: {pws.risk_category} (0=안전,1=주의,2=위험), 갱신까지 {pws.renewal_counter}일"

    # Check for competitor job postings
    comp_postings = (await db.execute(
        select(JobPosting).where(
            JobPosting.matched_customer_id == req.customer_id,
            JobPosting.keyword_category == "competitor",
        )
    )).scalars().all()
    if comp_postings:
        comp_info = ", ".join(set(p.keyword_matched for p in comp_postings))
        prompt += f"\n[경고] 경쟁SW 채용 감지: {comp_info} 관련 인력 {len(comp_postings)}건 채용 중"
    content, model_name = await call_llm(prompt, db)
    return AIResponse(content=content, model=model_name)


@router.post("/cross-sell", response_model=AIResponse)
async def cross_sell(req: CrossSellRequest, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    customer = (await db.execute(select(Customer).where(Customer.id == req.customer_id))).scalar_one_or_none()
    if not customer:
        raise HTTPException(status_code=404, detail="고객을 찾을 수 없습니다")
    licenses = (await db.execute(select(License, Product.name).join(Product).where(License.customer_id == req.customer_id))).all()
    owned = [r[1] for r in licenses]
    all_products = (await db.execute(select(Product.name, Product.category).where(Product.is_active == True))).all()
    prompt = f"""고객에게 크로스셀/업셀 제품을 추천해주세요.
고객: {customer.name}, 업종: {customer.industry}
현재 보유 제품: {', '.join(owned)}
전체 제품 목록: {', '.join([f'{p[0]}({p[1]})' for p in all_products])}

추천 제품, 추천 이유, 예상 효과를 분석해주세요."""
    content, model_name = await call_llm(prompt, db)
    return AIResponse(content=content, model=model_name)


@router.post("/portfolio-gap", response_model=AIResponse)
async def portfolio_gap(req: PortfolioGapRequest, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    customer = (await db.execute(select(Customer).where(Customer.id == req.customer_id))).scalar_one_or_none()
    if not customer:
        raise HTTPException(status_code=404, detail="고객을 찾을 수 없습니다")
    licenses = (await db.execute(select(License, Product.name, Product.category).join(Product).where(License.customer_id == req.customer_id))).all()
    categories = set(r[2] for r in licenses if r[2])
    prompt = f"""고객의 소프트웨어 포트폴리오 갭을 분석해주세요.
고객: {customer.name}, 업종: {customer.industry}, 직원수: {customer.employee_count}
현재 보유 카테고리: {', '.join(categories)}
보유 제품: {', '.join([r[1] for r in licenses])}

업종 대비 누락된 솔루션 카테고리, 권장 제품, 도입 우선순위를 분석해주세요."""
    content, model_name = await call_llm(prompt, db)
    return AIResponse(content=content, model=model_name)


@router.post("/email-draft", response_model=AIResponse)
async def email_draft(req: EmailDraftRequest, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    customer = (await db.execute(select(Customer).where(Customer.id == req.customer_id))).scalar_one_or_none()
    if not customer:
        raise HTTPException(status_code=404, detail="고객을 찾을 수 없습니다")
    prompt = f"""영업 이메일을 작성해주세요.
고객명: {customer.name}
목적: {req.purpose}
톤: {req.tone}
담당자: {current_user.name}

제목과 본문을 포함한 완성된 이메일을 작성해주세요."""
    content, model_name = await call_llm(prompt, db)
    return AIResponse(content=content, model=model_name)


@router.post("/ticket-classify", response_model=AIResponse)
async def ticket_classify(req: TicketClassifyRequest, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    prompt = f"""다음 지원 티켓을 분류해주세요.
제목: {req.title}
내용: {req.description}

카테고리, 우선순위(low/medium/high/critical), 예상 해결 시간, 관련 제품을 분류해주세요."""
    content, model_name = await call_llm(prompt, db)
    return AIResponse(content=content, model=model_name)


@router.post("/monthly-report", response_model=AIResponse)
async def monthly_report(req: MonthlyReportRequest, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    prof = (await db.execute(select(Profitability).where(Profitability.period == req.period))).scalars().all()
    total_rev = sum(float(p.revenue) for p in prof)
    total_profit = sum(float(p.net_profit) for p in prof)
    won = (await db.execute(select(func.count(Opportunity.id)).where(Opportunity.stage == "won"))).scalar() or 0
    prompt = f"""{req.period} 월간 보고서를 작성해주세요.
총 매출: {total_rev:,.0f}원
총 순이익: {total_profit:,.0f}원
수주 건수: {won}건

경영진에게 보고할 월간 요약 보고서를 작성해주세요. 핵심 성과, 주요 이슈, 다음 달 계획을 포함해주세요."""
    content, model_name = await call_llm(prompt, db)
    return AIResponse(content=content, model=model_name)


@router.post("/market-intelligence", response_model=AIResponse)
async def market_intelligence(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    from sqlalchemy import func as sqlfunc
    total_postings = (await db.execute(select(sqlfunc.count(JobPosting.id)))).scalar() or 0
    autodesk_cnt = (await db.execute(
        select(sqlfunc.count(JobPosting.id)).where(JobPosting.keyword_category == "product")
    )).scalar() or 0
    competitor_cnt = (await db.execute(
        select(sqlfunc.count(JobPosting.id)).where(JobPosting.keyword_category == "competitor")
    )).scalar() or 0
    prospect_cnt = (await db.execute(
        select(sqlfunc.count(MarketSignal.id)).where(MarketSignal.signal_type == "new_prospect")
    )).scalar() or 0
    threat_cnt = (await db.execute(
        select(sqlfunc.count(MarketSignal.id)).where(MarketSignal.signal_type == "competitor_threat")
    )).scalar() or 0

    pws_total = (await db.execute(select(sqlfunc.count(PwsAccount.id)))).scalar() or 0
    pws_risk2 = (await db.execute(
        select(sqlfunc.count(PwsAccount.id)).where(PwsAccount.risk_category == 2)
    )).scalar() or 0

    prompt = f"""글로벌소프트 시장 인텔리전스 분석 리포트를 작성해주세요.

데이터:
- 총 채용공고 수집: {total_postings}건
- Autodesk 관련 공고: {autodesk_cnt}건
- 경쟁SW 관련 공고: {competitor_cnt}건
- 신규 잠재고객 발굴: {prospect_cnt}건
- 경쟁 위협 시그널: {threat_cnt}건
- PWS 관리 거래처: {pws_total}개
- PWS 이탈위험 거래처: {pws_risk2}개

다음을 포함해주세요:
1. 시장 동향 요약 (Autodesk vs 경쟁SW 비율 분석)
2. 즉각 행동이 필요한 항목 (이탈위험 고객, 경쟁사 침투 시그널)
3. 영업 기회 (잠재고객 발굴 현황, 크로스셀 기회)
4. 전략적 제언 (어떤 산업/제품에 집중해야 하는지)"""

    content, model_name = await call_llm(prompt, db)
    return AIResponse(content=content, model=model_name)


@router.get("/settings", response_model=AISettingsResponse)
async def get_ai_settings(current_user: User = Depends(get_current_user)):
    settings = get_settings()
    return AISettingsResponse(
        llm_base_url=_settings_override.get("llm_base_url", settings.LLM_BASE_URL),
        llm_model=_settings_override.get("llm_model", settings.LLM_MODEL),
    )


@router.post("/test-connection")
async def test_connection(req: AISettingsUpdate, current_user: User = Depends(get_current_user)):
    url = req.llm_base_url or _settings_override.get("llm_base_url", get_settings().LLM_BASE_URL)
    model = req.llm_model or _settings_override.get("llm_model", get_settings().LLM_MODEL)
    async with httpx.AsyncClient(timeout=10) as client:
        resp = await client.post(f"{url}/api/generate", json={"model": model, "prompt": "hi", "stream": False})
        resp.raise_for_status()
    return {"status": "ok"}


@router.put("/settings", response_model=AISettingsResponse)
async def update_ai_settings(req: AISettingsUpdate, current_user: User = Depends(require_role(["admin"]))):
    if req.llm_base_url is not None:
        _settings_override["llm_base_url"] = req.llm_base_url
    if req.llm_model is not None:
        _settings_override["llm_model"] = req.llm_model
    settings = get_settings()
    return AISettingsResponse(
        llm_base_url=_settings_override.get("llm_base_url", settings.LLM_BASE_URL),
        llm_model=_settings_override.get("llm_model", settings.LLM_MODEL),
    )


# Unified /run endpoint for frontend AI assistant
from pydantic import BaseModel as PydanticBaseModel
from typing import Optional as Opt


class AIRunRequest(PydanticBaseModel):
    feature: str
    customer_id: Opt[int] = None
    context: Opt[str] = None
    ticket_text: Opt[str] = None
    month: Opt[str] = None


@router.post("/run", response_model=AIResponse)
async def run_ai(req: AIRunRequest, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    feature_map = {
        "briefing": ("customer-briefing", lambda: customer_briefing(CustomerBriefingRequest(customer_id=req.customer_id), db, current_user)),
        "renewal-script": ("renewal-script", lambda: _renewal_by_customer(req.customer_id, db, current_user)),
        "churn-risk": ("churn-risk", lambda: churn_risk(ChurnRiskRequest(customer_id=req.customer_id), db, current_user)),
        "cross-sell": ("cross-sell", lambda: cross_sell(CrossSellRequest(customer_id=req.customer_id), db, current_user)),
        "gap-analysis": ("portfolio-gap", lambda: portfolio_gap(PortfolioGapRequest(customer_id=req.customer_id), db, current_user)),
        "email": ("email-draft", lambda: email_draft(EmailDraftRequest(customer_id=req.customer_id, purpose=req.context or "영업 제안", tone="professional"), db, current_user)),
        "classify-ticket": ("ticket-classify", lambda: ticket_classify(TicketClassifyRequest(title="", description=req.ticket_text or ""), db, current_user)),
        "monthly-report": ("monthly-report", lambda: monthly_report(MonthlyReportRequest(period=req.month or ""), db, current_user)),
        "market-intelligence": ("market-intelligence", lambda: market_intelligence(db, current_user)),
    }

    if req.feature not in feature_map:
        raise HTTPException(400, f"Unknown feature: {req.feature}")

    _, handler = feature_map[req.feature]
    resp = await handler()

    # Extract risk score for churn-risk
    metadata = {}
    if req.feature == "churn-risk" and resp.content:
        import re
        m = re.search(r'(\d{1,3})\s*[/점]', resp.content)
        if m:
            metadata["risk_score"] = int(m.group(1))

    return AIResponse(content=resp.content, model=resp.model, metadata=metadata if metadata else None)


async def _renewal_by_customer(customer_id: int, db: AsyncSession, current_user: User):
    result = await db.execute(select(License).where(License.customer_id == customer_id).limit(1))
    lic = result.scalar_one_or_none()
    if not lic:
        raise HTTPException(404, "해당 고객의 라이선스를 찾을 수 없습니다")
    return await renewal_script(RenewalScriptRequest(license_id=lic.id), db, current_user)


# Need this import for monthly_report
from sqlalchemy import func


# ========== Chat endpoint ==========

class ChatMessage(PydanticBaseModel):
    role: str  # "user" or "assistant"
    content: str

class ChatRequest(PydanticBaseModel):
    messages: list[ChatMessage]
    system_prompt: Opt[str] = None

class ChatResponse(PydanticBaseModel):
    content: str
    model: str


async def _enrich_with_crm_data(db: AsyncSession, user_message: str) -> str:
    """사용자 메시지를 분석하여 CRM DB에서 관련 데이터를 조회하고 컨텍스트로 반환"""
    from app.services.insight_talk import execute_insight_query, DB_SCHEMA
    from app.services.company_brain import search_brain

    context_parts = []

    # 항상 SQL 조회 시도 (LLM이 질문에 맞는 SQL 생성)
    try:
        logger.info(f"[CRM-ENRICH] SQL 조회 시작: {user_message[:100]}")
        result = await execute_insight_query(db, user_message)
        logger.info(f"[CRM-ENRICH] SQL 결과: sql={result.get('sql','N/A')[:100]}, data_count={len(result.get('data',[]))}, answer={result.get('answer','')[:100]}")
        if result.get("data"):
            sql_info = f"[SQL 조회 결과]\nSQL: {result['sql']}\n데이터:\n"
            for row in result["data"][:30]:
                sql_info += str(row) + "\n"
            context_parts.append(sql_info)
        elif result.get("sql") and "오류" not in result.get("answer", ""):
            context_parts.append(f"[SQL 조회 결과]\nSQL: {result['sql']}\n결과: 데이터 없음")
    except Exception as e:
        logger.error(f"[CRM-ENRICH] Insight query failed: {e}", exc_info=True)

    # 키워드 검색 (고객명, 제품명, 담당자 등 엔티티 검색)
    try:
        brain_result = await search_brain(db, user_message, n_results=5)
        if brain_result.get("sources"):
            search_info = "[CRM 검색 결과]"
            for src in brain_result["sources"][:5]:
                search_info += f"\n- [{src['type']}] {src['title']}"
            context_parts.append(search_info)
    except Exception as e:
        logger.warning(f"Brain search failed: {e}")

    # 컨텍스트가 비어도 DB 스키마 정보 제공
    if not context_parts:
        context_parts.append(f"[참고: CRM DB 스키마]\n{DB_SCHEMA}\n조회 결과가 없거나 질문이 데이터 조회와 무관합니다.")

    return "\n\n".join(context_parts)


@router.post("/chat", response_model=ChatResponse)
async def chat(req: ChatRequest, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    """자유 형식 AI 채팅 - CRM 데이터 자동 조회"""
    provider = await _get_default_provider(db)

    base_system = req.system_prompt or """당신은 글로벌소프트(GlobalSoft) CRM의 AI 어시스턴트 'GS 브레인'입니다.
당신은 CRM 데이터베이스에 대한 전체 읽기 권한을 가지고 있습니다.
고객, 라이선스, 티켓, 기회, 매출 등 모든 CRM 데이터를 조회하여 답변할 수 있습니다.
"권한이 없다"거나 "접근할 수 없다"고 절대 말하지 마세요. 시스템이 자동으로 데이터를 조회하여 아래에 제공합니다.
Autodesk 리셀러 비즈니스를 지원합니다. 한국어로 답변하세요."""

    # 마지막 사용자 메시지로 CRM 데이터 조회
    last_user_msg = ""
    for m in reversed(req.messages):
        if m.role == "user":
            last_user_msg = m.content
            break

    crm_context = ""
    if last_user_msg:
        crm_context = await _enrich_with_crm_data(db, last_user_msg)
        logger.info(f"[CHAT] crm_context length={len(crm_context)}, preview={crm_context[:200]}")

    if crm_context:
        system = f"""{base_system}

아래는 CRM 데이터베이스에서 조회한 실제 데이터입니다. 이 데이터를 기반으로 정확하게 답변하세요.
데이터에 없는 내용은 추측하지 말고, 데이터가 있으면 구체적인 수치와 함께 답변하세요.

{crm_context}"""
    else:
        system = base_system

    if provider and provider.api_key:
        try:
            ptype = provider.provider_type
            msgs = [{"role": "system", "content": system}] + [{"role": m.role, "content": m.content} for m in req.messages]

            if ptype == "anthropic":
                headers = {"x-api-key": provider.api_key, "anthropic-version": "2023-06-01", "Content-Type": "application/json"}
                async with httpx.AsyncClient(timeout=120.0) as client:
                    resp = await client.post(
                        f"{provider.api_base_url}/messages",
                        headers=headers,
                        json={"model": provider.model, "max_tokens": 4096, "system": system,
                              "messages": [{"role": m.role, "content": m.content} for m in req.messages]},
                    )
                    resp.raise_for_status()
                    content = resp.json()["content"][0]["text"]
            elif ptype == "google":
                contents = [{"role": "user" if m.role == "user" else "model", "parts": [{"text": m.content}]} for m in req.messages]
                contents.insert(0, {"role": "user", "parts": [{"text": system}]})
                async with httpx.AsyncClient(timeout=120.0) as client:
                    resp = await client.post(
                        f"{provider.api_base_url}/models/{provider.model}:generateContent?key={provider.api_key}",
                        headers={"Content-Type": "application/json"},
                        json={"contents": contents},
                    )
                    resp.raise_for_status()
                    content = resp.json()["candidates"][0]["content"]["parts"][0]["text"]
            else:
                headers = {"Authorization": f"Bearer {provider.api_key}", "Content-Type": "application/json"}
                async with httpx.AsyncClient(timeout=120.0) as client:
                    resp = await client.post(
                        f"{provider.api_base_url}/chat/completions",
                        headers=headers,
                        json={"model": provider.model, "messages": msgs, "max_tokens": 4096},
                    )
                    resp.raise_for_status()
                    content = resp.json()["choices"][0]["message"]["content"]

            return ChatResponse(content=content, model=f"{provider.name} ({provider.model})")
        except Exception as e:
            return ChatResponse(content=f"[{provider.name}] 연결 실패: {str(e)}", model=provider.model)

    # Fallback to local Ollama
    settings = get_settings()
    base_url = _settings_override.get("llm_base_url", settings.LLM_BASE_URL)
    model = _settings_override.get("llm_model", settings.LLM_MODEL)
    try:
        ollama_msgs = [{"role": "system", "content": system}] + [{"role": m.role, "content": m.content} for m in req.messages]
        async with httpx.AsyncClient(timeout=120.0) as client:
            resp = await client.post(
                f"{base_url}/api/chat",
                json={"model": model, "messages": ollama_msgs, "stream": False},
            )
            resp.raise_for_status()
            content = resp.json().get("message", {}).get("content", "")
        return ChatResponse(content=content, model=f"Local ({model})")
    except Exception as e:
        return ChatResponse(content=f"LLM 연결 실패: {str(e)}", model=model)


# ========== Commercial LLM Provider CRUD ==========

PRESET_PROVIDERS = [
    {"name": "OpenAI (ChatGPT)", "provider_type": "openai", "api_base_url": "https://api.openai.com/v1", "model": "gpt-4o",
     "models": ["gpt-4o", "gpt-4o-mini", "gpt-4-turbo", "o1", "o1-mini", "o3-mini"]},
    {"name": "Google Gemini", "provider_type": "google", "api_base_url": "https://generativelanguage.googleapis.com/v1beta", "model": "gemini-2.0-flash",
     "models": ["gemini-2.0-flash", "gemini-2.0-pro", "gemini-1.5-pro", "gemini-1.5-flash"]},
    {"name": "Anthropic Claude", "provider_type": "anthropic", "api_base_url": "https://api.anthropic.com/v1", "model": "claude-sonnet-4-6",
     "models": ["claude-sonnet-4-6", "claude-opus-4-6", "claude-haiku-4-5-20251001"]},
    {"name": "Perplexity", "provider_type": "openai", "api_base_url": "https://api.perplexity.ai", "model": "sonar-pro",
     "models": ["sonar", "sonar-pro", "sonar-reasoning"]},
    {"name": "DeepSeek", "provider_type": "openai", "api_base_url": "https://api.deepseek.com/v1", "model": "deepseek-chat",
     "models": ["deepseek-chat", "deepseek-reasoner"]},
    {"name": "Kimi (Moonshot)", "provider_type": "openai", "api_base_url": "https://api.moonshot.cn/v1", "model": "kimi-k2",
     "models": ["kimi-k2", "moonshot-v1-128k", "moonshot-v1-32k", "moonshot-v1-8k"]},
]


@router.get("/providers/presets")
async def get_provider_presets(current_user: User = Depends(get_current_user)):
    return PRESET_PROVIDERS


@router.get("/providers", response_model=List[LlmProviderResponse])
async def list_providers(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    result = await db.execute(select(LlmProvider).order_by(LlmProvider.id))
    providers = result.scalars().all()
    return [
        LlmProviderResponse(
            id=p.id, name=p.name, provider_type=p.provider_type,
            api_base_url=p.api_base_url, api_key_set=bool(p.api_key),
            model=p.model, is_active=p.is_active, is_default=p.is_default,
        ) for p in providers
    ]


@router.post("/providers", response_model=LlmProviderResponse)
async def create_provider(req: LlmProviderCreate, db: AsyncSession = Depends(get_db), current_user: User = Depends(require_role(["admin"]))):
    provider = LlmProvider(
        name=req.name, provider_type=req.provider_type,
        api_base_url=req.api_base_url, api_key=req.api_key,
        model=req.model, is_active=req.is_active,
    )
    db.add(provider)
    await db.flush()
    await db.refresh(provider)
    return LlmProviderResponse(
        id=provider.id, name=provider.name, provider_type=provider.provider_type,
        api_base_url=provider.api_base_url, api_key_set=bool(provider.api_key),
        model=provider.model, is_active=provider.is_active, is_default=provider.is_default,
    )


@router.put("/providers/{provider_id}", response_model=LlmProviderResponse)
async def update_provider(provider_id: int, req: LlmProviderUpdate, db: AsyncSession = Depends(get_db), current_user: User = Depends(require_role(["admin"]))):
    result = await db.execute(select(LlmProvider).where(LlmProvider.id == provider_id))
    provider = result.scalar_one_or_none()
    if not provider:
        raise HTTPException(404, "Provider not found")

    if req.is_default and req.is_default is True:
        await db.execute(update(LlmProvider).values(is_default=False))

    for field in ["name", "provider_type", "api_base_url", "api_key", "model", "is_active", "is_default"]:
        val = getattr(req, field, None)
        if val is not None:
            setattr(provider, field, val)

    await db.flush()
    await db.refresh(provider)
    return LlmProviderResponse(
        id=provider.id, name=provider.name, provider_type=provider.provider_type,
        api_base_url=provider.api_base_url, api_key_set=bool(provider.api_key),
        model=provider.model, is_active=provider.is_active, is_default=provider.is_default,
    )


@router.delete("/providers/{provider_id}")
async def delete_provider(provider_id: int, db: AsyncSession = Depends(get_db), current_user: User = Depends(require_role(["admin"]))):
    result = await db.execute(select(LlmProvider).where(LlmProvider.id == provider_id))
    provider = result.scalar_one_or_none()
    if not provider:
        raise HTTPException(404, "Provider not found")
    await db.delete(provider)
    await db.flush()
    return {"ok": True}


@router.post("/providers/{provider_id}/test")
async def test_provider(provider_id: int, db: AsyncSession = Depends(get_db), current_user: User = Depends(require_role(["admin"]))):
    result = await db.execute(select(LlmProvider).where(LlmProvider.id == provider_id))
    provider = result.scalar_one_or_none()
    if not provider:
        raise HTTPException(404, "Provider not found")
    if not provider.api_key:
        raise HTTPException(400, "API 키가 설정되지 않았습니다")

    test_prompt = "Hello, respond with just 'OK' to confirm the connection works."
    try:
        ptype = provider.provider_type
        if ptype == "anthropic":
            resp = await _call_anthropic(provider.api_base_url, provider.api_key, provider.model, test_prompt)
        elif ptype == "google":
            resp = await _call_google(provider.api_base_url, provider.api_key, provider.model, test_prompt)
        else:
            resp = await _call_openai_compatible(provider.api_base_url, provider.api_key, provider.model, test_prompt)
        return {"success": True, "response": resp[:200]}
    except Exception as e:
        return {"success": False, "error": str(e)}


# ========== Phase 2: Advanced AI Skills ==========

@router.post("/insight-talk")
async def insight_talk(body: dict, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    """경영진 자연어 질의"""
    question = body.get("question", "")
    if not question:
        raise HTTPException(400, "question is required")
    from app.services.insight_talk import execute_insight_query
    result = await execute_insight_query(db, question)
    return result


@router.post("/brain/search")
async def brain_search(body: dict, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    """사내 뉴럴 서치"""
    query = body.get("query", "")
    if not query:
        raise HTTPException(400, "query is required")
    from app.services.company_brain import search_brain
    result = await search_brain(db, query)
    return result


@router.post("/brain/index")
async def brain_index(db: AsyncSession = Depends(get_db), current_user: User = Depends(require_role(["admin"]))):
    """사내 지식 재인덱싱"""
    from app.services.company_brain import index_documents
    result = await index_documents(db)
    return result


@router.post("/meeting/analyze")
async def meeting_analyze(body: dict, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    """회의록 분석"""
    text = body.get("text", "")
    if not text:
        raise HTTPException(400, "text is required")
    from app.services.meeting_analyzer import analyze_meeting
    result = await analyze_meeting(db, text)
    return result


@router.post("/twin/simulate")
async def twin_simulate(body: dict, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    """고객 디지털 트윈 시뮬레이션"""
    customer_id = body.get("customer_id")
    scenario = body.get("scenario", "")
    if not customer_id or not scenario:
        raise HTTPException(400, "customer_id and scenario required")
    from app.services.digital_twin import simulate
    result = await simulate(db, int(customer_id), scenario)
    return result


@router.post("/query/execute")
async def execute_query(body: dict, db: AsyncSession = Depends(get_db), current_user: User = Depends(require_role(["admin"]))):
    """관리자 전용 SQL 실행 (SELECT만)"""
    sql = body.get("sql", "")
    if not sql:
        raise HTTPException(400, "sql is required")
    from app.services.insight_talk import is_safe_sql, enforce_limit
    if not is_safe_sql(sql):
        raise HTTPException(400, "SELECT 쿼리만 허용됩니다")
    sql = enforce_limit(sql)
    try:
        from sqlalchemy import text as sa_text
        result = await db.execute(sa_text(sql))
        columns = list(result.keys())
        rows = [dict(zip(columns, row)) for row in result.fetchall()]
        # 직렬화
        for row in rows:
            for k, v in row.items():
                if hasattr(v, "isoformat"):
                    row[k] = v.isoformat()
                elif v is not None and not isinstance(v, (int, float, str, bool)):
                    row[k] = str(v)
        return {"columns": columns, "rows": rows, "total": len(rows)}
    except Exception as e:
        raise HTTPException(400, f"SQL 실행 오류: {str(e)}")


@router.post("/scoring/run-batch")
async def scoring_run_batch(db: AsyncSession = Depends(get_db), current_user: User = Depends(require_role(["admin", "manager"]))):
    from app.services.scoring_engine import run_batch_scoring
    result = await run_batch_scoring(db)
    return result


@router.post("/providers/{provider_id}/set-default")
async def set_default_provider(provider_id: int, db: AsyncSession = Depends(get_db), current_user: User = Depends(require_role(["admin"]))):
    await db.execute(update(LlmProvider).values(is_default=False))
    result = await db.execute(select(LlmProvider).where(LlmProvider.id == provider_id))
    provider = result.scalar_one_or_none()
    if not provider:
        raise HTTPException(404, "Provider not found")
    provider.is_default = True
    provider.is_active = True
    await db.flush()
    return {"ok": True}
