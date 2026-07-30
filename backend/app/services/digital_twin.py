"""고객 디지털 트윈 - LLM 시뮬레이션"""
import logging

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.models import (
    Customer, License, SupportTicket, Opportunity, PwsAccount,
    JobPosting, JobplanetCompany, Product,
)

logger = logging.getLogger(__name__)


async def simulate(db: AsyncSession, customer_id: int, scenario: str) -> dict:
    """고객 디지털 트윈 시나리오 시뮬레이션"""
    from app.routers.ai import call_llm

    # 고객 전체 데이터 수집
    customer = (await db.execute(select(Customer).where(Customer.id == customer_id))).scalar_one_or_none()
    if not customer:
        return {"content": "고객을 찾을 수 없습니다.", "model": "system"}

    licenses = (await db.execute(
        select(License, Product.name).join(Product).where(License.customer_id == customer_id)
    )).all()

    tickets = (await db.execute(
        select(SupportTicket).where(SupportTicket.customer_id == customer_id)
    )).scalars().all()

    opps = (await db.execute(
        select(Opportunity).where(Opportunity.customer_id == customer_id)
    )).scalars().all()

    pws = (await db.execute(
        select(PwsAccount).where(PwsAccount.customer_id == customer_id)
    )).scalar_one_or_none()

    job_postings = (await db.execute(
        select(JobPosting).where(JobPosting.matched_customer_id == customer_id).limit(10)
    )).scalars().all()

    jp = (await db.execute(
        select(JobplanetCompany).where(JobplanetCompany.customer_id == customer_id)
    )).scalar_one_or_none()

    # 프로필 텍스트 구성
    profile = f"""고객 디지털 트윈 프로필:

기본 정보:
- 회사명: {customer.name}
- 업종: {customer.industry or '미분류'}
- 등급: {customer.grade.value if customer.grade else '일반'}
- 직원수: {customer.employee_count or '미상'}
- 이탈점수: {customer.churn_score or 0:.0f}/100
- 리드점수: {customer.lead_score or 0:.0f}/100

보유 라이선스 ({len(licenses)}건):
{chr(10).join(f'- {prod_name} (상태: {lic.status}, 만료: {lic.expiry_date})' for lic, prod_name in licenses) if licenses else '- 없음'}

지원 티켓 ({len(tickets)}건):
- 미해결: {len([t for t in tickets if t.status.value in ("open", "in_progress")])}건
- 긴급: {len([t for t in tickets if t.priority.value == "critical"])}건
- 평균 만족도: {sum(t.csat_score for t in tickets if t.csat_score) / max(len([t for t in tickets if t.csat_score]), 1):.1f}

영업기회 ({len(opps)}건):
{chr(10).join(f'- {o.title} (단계: {o.stage.value}, 금액: {o.amount:,.0f}원)' for o in opps[:5]) if opps else '- 없음'}
"""

    if pws:
        profile += f"""
PWS 데이터:
- 활성시트: {pws.active_seats}, 사용중: {pws.seats_in_use}
- 이탈위험: {pws.risk_category} (0=안전, 1=주의, 2=위험)
- 갱신까지: {pws.renewal_counter}일
"""

    if job_postings:
        keywords = set(p.keyword_matched for p in job_postings if p.keyword_matched)
        profile += f"\n채용동향: {', '.join(keywords)} 관련 {len(job_postings)}건"

    if jp:
        profile += f"\n기업평판: 평점 {jp.overall_rating}/5, 연봉만족 {jp.salary_satisfaction}, 리뷰 {jp.review_count}건"

    prompt = f"""{profile}

당신은 위 고객의 디지털 트윈입니다. 이 고객의 입장에서 다음 시나리오에 대해 반응하고 예측해주세요.

시나리오: {scenario}

다음 형식으로 응답하세요:

## 고객 반응 예측
(이 고객이 시나리오에 어떻게 반응할지 예측)

## 이탈 확률 변화
(시나리오 적용 전후 이탈 확률 비교)

## 매출 영향
(예상 매출 변화)

## 리스크 요인
(시나리오 실행 시 주의해야 할 리스크)

## 추천 대응 전략
(최적의 대응 방안 3가지)
"""

    content, model = await call_llm(prompt, db)
    return {"content": content, "model": model}
