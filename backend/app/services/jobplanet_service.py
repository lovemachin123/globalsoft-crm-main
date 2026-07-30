"""
기업평판 데이터 서비스.

실제 크롤링은 호스트에서 Node.js (jobplanet_search.js)로 수행하고,
결과를 이 서비스의 API를 통해 CRM DB에 저장/조회합니다.

또는 수동으로 기업 평판 데이터를 입력하는 인터페이스를 제공합니다.
"""

from datetime import datetime, timezone
from typing import List, Optional, Dict
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update

from app.models import JobplanetCompany, Customer, PwsAccount, MarketSignal, SignalType


async def upsert_company(
    db: AsyncSession,
    data: dict,
) -> JobplanetCompany:
    company_name = data.get("company_name", "").strip()
    if not company_name:
        raise ValueError("company_name required")

    existing = (await db.execute(
        select(JobplanetCompany).where(JobplanetCompany.company_name == company_name)
    )).scalar_one_or_none()

    if existing:
        for key in ["overall_rating", "ceo_approval", "recommend_to_friend",
                     "salary_satisfaction", "work_life_balance", "career_growth",
                     "corporate_culture", "average_salary", "employee_count_estimate",
                     "review_count", "interview_count", "jobplanet_url"]:
            if key in data and data[key] is not None:
                setattr(existing, key, data[key])
        existing.last_crawled = datetime.now(timezone.utc)
        await db.flush()
        return existing

    # Auto-match with CRM Customer
    customer = (await db.execute(
        select(Customer).where(Customer.name == company_name)
    )).scalar_one_or_none()
    if not customer:
        customer = (await db.execute(
            select(Customer).where(Customer.name.ilike(f"%{company_name}%")).limit(1)
        )).scalar_one_or_none()

    # Auto-match with PWS
    pws = (await db.execute(
        select(PwsAccount).where(PwsAccount.name == company_name)
    )).scalar_one_or_none()
    if not pws:
        pws = (await db.execute(
            select(PwsAccount).where(PwsAccount.name.ilike(f"%{company_name}%")).limit(1)
        )).scalar_one_or_none()

    jp = JobplanetCompany(
        company_name=company_name,
        customer_id=customer.id if customer else None,
        pws_csn=pws.csn if pws else None,
        overall_rating=data.get("overall_rating"),
        ceo_approval=data.get("ceo_approval"),
        recommend_to_friend=data.get("recommend_to_friend"),
        salary_satisfaction=data.get("salary_satisfaction"),
        work_life_balance=data.get("work_life_balance"),
        career_growth=data.get("career_growth"),
        corporate_culture=data.get("corporate_culture"),
        average_salary=data.get("average_salary"),
        employee_count_estimate=data.get("employee_count_estimate"),
        review_count=data.get("review_count", 0),
        interview_count=data.get("interview_count", 0),
        jobplanet_url=data.get("jobplanet_url"),
        last_crawled=datetime.now(timezone.utc),
    )
    db.add(jp)
    await db.flush()

    # Generate signal if low rating for existing customer
    if customer and jp.overall_rating and jp.overall_rating < 3.0:
        signal = MarketSignal(
            signal_type=SignalType.churn_risk,
            severity="high",
            title=f"[기업평판] {company_name} - 낮은 평점 ({jp.overall_rating}/5.0)",
            description=f"기업평판 평점이 {jp.overall_rating}점으로 낮습니다. 내부 이직률이 높을 수 있으며, 담당자 변경 가능성을 점검하세요.",
            company_name=company_name,
            customer_id=customer.id,
            related_keywords=["jobplanet", "low_rating"],
        )
        db.add(signal)

    return jp


async def bulk_upsert(db: AsyncSession, companies: List[dict]) -> dict:
    created = 0
    updated = 0
    errors = []

    for data in companies:
        try:
            existing = (await db.execute(
                select(JobplanetCompany).where(
                    JobplanetCompany.company_name == data.get("company_name", "")
                )
            )).scalar_one_or_none()

            await upsert_company(db, data)
            if existing:
                updated += 1
            else:
                created += 1
        except Exception as e:
            errors.append(f"{data.get('company_name', '?')}: {str(e)}")

    await db.commit()
    return {"created": created, "updated": updated, "errors": errors}


async def get_customer_reputation(db: AsyncSession, customer_id: int) -> Optional[dict]:
    jp = (await db.execute(
        select(JobplanetCompany).where(JobplanetCompany.customer_id == customer_id)
    )).scalar_one_or_none()

    if not jp:
        return None

    # Calculate health score (0-100)
    health_score = 50.0
    if jp.overall_rating:
        health_score = min(jp.overall_rating / 5.0 * 100, 100)

    factors = []
    if jp.overall_rating and jp.overall_rating < 3.0:
        factors.append("Low overall rating")
    if jp.work_life_balance and jp.work_life_balance < 3.0:
        factors.append("Poor work-life balance")
    if jp.salary_satisfaction and jp.salary_satisfaction < 3.0:
        factors.append("Low salary satisfaction")

    return {
        "company_name": jp.company_name,
        "overall_rating": jp.overall_rating,
        "ceo_approval": jp.ceo_approval,
        "salary_satisfaction": jp.salary_satisfaction,
        "work_life_balance": jp.work_life_balance,
        "career_growth": jp.career_growth,
        "average_salary": jp.average_salary,
        "review_count": jp.review_count,
        "health_score": round(health_score, 1),
        "risk_factors": factors,
        "last_crawled": jp.last_crawled.isoformat() if jp.last_crawled else None,
    }


async def generate_sample_data(db: AsyncSession) -> dict:
    """PWS 상위 고객사에 대한 샘플 기업평판 데이터 생성 (데모용)"""
    import random

    top_accounts = (await db.execute(
        select(PwsAccount)
        .where(PwsAccount.active_seats >= 3)
        .order_by(PwsAccount.active_seats.desc())
        .limit(50)
    )).scalars().all()

    samples = []
    for acct in top_accounts:
        rating = round(random.uniform(2.5, 4.5), 1)
        samples.append({
            "company_name": acct.name,
            "overall_rating": rating,
            "ceo_approval": round(random.uniform(30, 85), 0),
            "recommend_to_friend": round(random.uniform(25, 80), 0),
            "salary_satisfaction": round(random.uniform(2.0, 4.5), 1),
            "work_life_balance": round(random.uniform(2.0, 4.5), 1),
            "career_growth": round(random.uniform(2.0, 4.0), 1),
            "corporate_culture": round(random.uniform(2.5, 4.5), 1),
            "average_salary": random.choice([3000, 3500, 4000, 4500, 5000, 5500, 6000, 7000]),
            "employee_count_estimate": random.choice([50, 100, 200, 500, 1000, 2000]),
            "review_count": random.randint(5, 300),
            "interview_count": random.randint(2, 50),
        })

    return await bulk_upsert(db, samples)
