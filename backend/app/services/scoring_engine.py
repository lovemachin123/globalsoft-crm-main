"""이탈 예측 및 리드 스코어링 엔진"""
import logging
from datetime import datetime, timezone, timedelta
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.models import (
    Customer, PwsAccount, SupportTicket, JobPosting, JobplanetCompany, License,
)

logger = logging.getLogger(__name__)

# 산업군 가중치 (높을수록 리드 가치 높음)
INDUSTRY_WEIGHTS = {
    "건설": 1.2, "제조": 1.3, "건축": 1.2, "자동차": 1.5,
    "항공": 1.5, "에너지": 1.3, "IT": 1.0, "미디어": 0.9,
}


async def calculate_churn_score(db: AsyncSession, customer_id: int) -> float:
    """가중치 기반 이탈 위험 점수 (0-100)"""
    score = 0.0

    # PWS risk_category
    pws = (await db.execute(
        select(PwsAccount).where(PwsAccount.customer_id == customer_id)
    )).scalar_one_or_none()
    if pws:
        risk_map = {0: 0, 1: 30, 2: 60}
        score += risk_map.get(pws.risk_category, 0)

        # 갱신 임박 30일 이내
        if pws.renewal_counter and pws.renewal_counter <= 30:
            score += 10

    # 미해결 티켓 수
    open_tickets = (await db.execute(
        select(func.count(SupportTicket.id)).where(
            SupportTicket.customer_id == customer_id,
            SupportTicket.status.in_(["open", "in_progress", "waiting"]),
        )
    )).scalar() or 0
    score += open_tickets * 5

    # 긴급 티켓
    critical_tickets = (await db.execute(
        select(func.count(SupportTicket.id)).where(
            SupportTicket.customer_id == customer_id,
            SupportTicket.priority == "critical",
            SupportTicket.status.notin_(["resolved", "closed"]),
        )
    )).scalar() or 0
    score += critical_tickets * 15

    # 경쟁사 채용 감지
    comp_postings = (await db.execute(
        select(func.count(JobPosting.id)).where(
            JobPosting.matched_customer_id == customer_id,
            JobPosting.keyword_category == "competitor",
        )
    )).scalar() or 0
    score += comp_postings * 20

    # 잡플래닛 낮은 평점
    jp = (await db.execute(
        select(JobplanetCompany).where(JobplanetCompany.customer_id == customer_id)
    )).scalar_one_or_none()
    if jp and jp.overall_rating and jp.overall_rating < 3.0:
        score += 10

    return min(score, 100)


async def calculate_lead_score(db: AsyncSession, customer_id: int) -> float:
    """리드 점수 (0-100)"""
    score = 0.0
    customer = (await db.execute(select(Customer).where(Customer.id == customer_id))).scalar_one_or_none()
    if not customer:
        return 0

    # 채용공고 수
    postings = (await db.execute(
        select(func.count(JobPosting.id)).where(JobPosting.matched_customer_id == customer_id)
    )).scalar() or 0
    score += min(postings * 5, 30)

    # 직원수
    emp = customer.employee_count or 0
    if emp > 500:
        score += 25
    elif emp > 100:
        score += 15
    elif emp > 30:
        score += 10

    # 산업군 가중치
    industry = customer.industry or ""
    for key, weight in INDUSTRY_WEIGHTS.items():
        if key in industry:
            score += 20 * weight
            break
    else:
        score += 10

    # 기존 라이선스 보유 (크로스셀 기회)
    lic_count = (await db.execute(
        select(func.count(License.id)).where(License.customer_id == customer_id, License.status == "active")
    )).scalar() or 0
    score += min(lic_count * 5, 20)

    return min(score, 100)


async def run_batch_scoring(db: AsyncSession) -> dict:
    """전체 고객 배치 스코어링"""
    customers = (await db.execute(select(Customer))).scalars().all()
    updated = 0
    now = datetime.now(timezone.utc)

    for c in customers:
        try:
            c.churn_score = await calculate_churn_score(db, c.id)
            c.lead_score = await calculate_lead_score(db, c.id)
            c.score_updated_at = now
            updated += 1
        except Exception as e:
            logger.error(f"Scoring error for customer {c.id}: {e}")

    await db.commit()
    return {"updated": updated, "total": len(customers)}
