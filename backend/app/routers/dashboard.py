from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_, text
from typing import List
from datetime import datetime, timedelta, timezone
from decimal import Decimal

from app.database import get_db
from app.auth import get_current_user
from app.models import (
    License, Opportunity, SupportTicket, Customer, Product, Vendor,
    Profitability, OpportunityStage, Activity, PwsAccount, PwsOpportunity,
)
from app.models.user import User
from app.schemas.dashboard import (
    KPIResponse, ExpiringLicenseItem, PipelineSummaryItem,
    VendorRevenueItem, RenewalCalendarItem, TopPerformer, RiskCustomer,
    UpcomingRenewalItem, IndustryDistItem, TopAccountItem,
)

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


@router.get("/kpi", response_model=KPIResponse)
async def kpi(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    # 실제 데이터만 사용 (PWS 동기화 데이터 기반)
    total_customers = (await db.execute(select(func.count(Customer.id)))).scalar() or 0
    pws_seats = (await db.execute(select(func.coalesce(func.sum(PwsAccount.active_seats), 0)))).scalar() or 0
    pws_subs = (await db.execute(select(func.coalesce(func.sum(PwsAccount.subscription_count), 0)))).scalar() or 0
    renewal_opps = (await db.execute(select(func.count(PwsOpportunity.id)).where(PwsOpportunity.status == "Open"))).scalar() or 0

    # 미해결 티켓
    open_tickets = (await db.execute(
        select(func.count(SupportTicket.id)).where(SupportTicket.status.in_(["open", "in_progress", "waiting"]))
    )).scalar() or 0

    # 시트 사용률 (purchased vs in_use)
    pws_purchased = (await db.execute(select(func.coalesce(func.sum(PwsAccount.seats_purchased), 0)))).scalar() or 0
    pws_in_use = (await db.execute(select(func.coalesce(func.sum(PwsAccount.seats_in_use), 0)))).scalar() or 0
    seat_usage_rate = round((int(pws_in_use) / max(int(pws_purchased), 1)) * 100, 1)

    is_executive = current_user.role in ("admin", "manager")

    return KPIResponse(
        total_revenue=0, active_licenses=int(pws_purchased),
        open_tickets=open_tickets, pipeline_value=0, renewal_rate=seat_usage_rate,
        total_customers=total_customers if is_executive else None,
        total_seats=int(pws_seats) if is_executive else None,
        total_subscriptions=int(pws_subs) if is_executive else None,
        renewal_opportunities=renewal_opps,
    )


@router.get("/expiring-licenses", response_model=List[ExpiringLicenseItem])
async def expiring_licenses(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    now = datetime.now(timezone.utc)
    end = now + timedelta(days=30)
    result = await db.execute(
        select(License, Customer.name, Product.name)
        .join(Customer).join(Product)
        .where(and_(License.expiry_date >= now, License.expiry_date <= end, License.status == "active"))
        .order_by(License.expiry_date)
    )
    return [ExpiringLicenseItem(
        id=r[0].id, customer_id=r[0].customer_id, customer_name=r[1], product_name=r[2],
        expiry_date=r[0].expiry_date,
        renewal_price=float(r[0].renewal_price) if r[0].renewal_price else None,
    ) for r in result.all()]


@router.get("/upcoming-renewals", response_model=List[UpcomingRenewalItem])
async def upcoming_renewals(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    """PWS 갱신 임박 기회 (end_date 기준 90일 이내)"""
    now = datetime.now(timezone.utc)
    result = await db.execute(
        select(PwsOpportunity)
        .where(PwsOpportunity.status == "Open")
        .order_by(PwsOpportunity.end_date)
        .limit(200)
    )
    items = []
    for opp in result.scalars().all():
        if not opp.end_date:
            continue
        try:
            end_dt = datetime.strptime(opp.end_date, "%m/%d/%Y")
        except ValueError:
            try:
                end_dt = datetime.strptime(opp.end_date, "%Y-%m-%d")
            except ValueError:
                continue
        days_left = (end_dt - now.replace(tzinfo=None)).days
        if days_left < 0 or days_left > 90:
            continue
        # 고객 찾기
        customer_id = None
        customer_name = opp.company_name or ""
        if opp.csn:
            acct = (await db.execute(select(PwsAccount).where(PwsAccount.csn == opp.csn))).scalar_one_or_none()
            if acct:
                customer_name = acct.name
                customer_id = acct.customer_id
        items.append(UpcomingRenewalItem(
            opp_id=opp.id, customer_id=customer_id, customer_name=customer_name,
            opp_num=opp.opp_num, end_date=opp.end_date, total_qty=opp.total_qty or 0,
            status=opp.status or "", days_left=days_left,
        ))
    items.sort(key=lambda x: x.days_left)
    return items[:10]


@router.get("/industry-distribution", response_model=List[IndustryDistItem])
async def industry_distribution(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    """산업별 고객 분포"""
    result = await db.execute(
        select(Customer.industry, func.count(Customer.id))
        .where(Customer.industry.isnot(None), Customer.industry != "", Customer.industry != "None")
        .group_by(Customer.industry)
        .order_by(func.count(Customer.id).desc())
        .limit(8)
    )
    rows = result.all()
    total = sum(r[1] for r in rows) or 1
    return [IndustryDistItem(
        industry=r[0] or "기타", count=r[1], percentage=round(r[1] / total * 100, 1)
    ) for r in rows]


@router.get("/top-accounts", response_model=List[TopAccountItem])
async def top_accounts(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    """시트 수 TOP 고객"""
    result = await db.execute(
        select(PwsAccount)
        .where(PwsAccount.active_seats > 0)
        .order_by(PwsAccount.active_seats.desc())
        .limit(10)
    )
    return [TopAccountItem(
        account_id=a.id, customer_id=a.customer_id, customer_name=a.name,
        active_seats=a.active_seats or 0, subscription_count=a.subscription_count or 0,
        risk_category=a.risk_category or 0,
    ) for a in result.scalars().all()]


@router.get("/pipeline-summary", response_model=List[PipelineSummaryItem])
async def pipeline_summary(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    items = []
    for stage in OpportunityStage:
        result = await db.execute(
            select(func.count(Opportunity.id), func.coalesce(func.sum(Opportunity.amount), 0))
            .where(Opportunity.stage == stage)
        )
        row = result.one()
        items.append(PipelineSummaryItem(stage=stage.value, count=row[0], total_amount=float(row[1])))
    return items


@router.get("/vendor-revenue", response_model=List[VendorRevenueItem])
async def vendor_revenue(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    result = await db.execute(
        select(Vendor.name, func.coalesce(func.sum(License.renewal_price), 0))
        .join(License, Vendor.id == License.vendor_id)
        .where(License.status == "active")
        .group_by(Vendor.name)
        .order_by(func.sum(License.renewal_price).desc())
    )
    rows = result.all()
    total = sum(float(r[1]) for r in rows) or 1
    return [VendorRevenueItem(vendor_name=r[0], revenue=float(r[1]), percentage=round(float(r[1]) / total * 100, 1)) for r in rows]


@router.get("/renewal-calendar", response_model=List[RenewalCalendarItem])
async def renewal_calendar(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    """PWS 기회 end_date 기반 월별 갱신 캘린더"""
    now = datetime.now(timezone.utc)
    items = []
    opps = (await db.execute(
        select(PwsOpportunity).where(PwsOpportunity.status == "Open")
    )).scalars().all()

    month_counts: dict[str, int] = {}
    for opp in opps:
        if not opp.end_date:
            continue
        try:
            end_dt = datetime.strptime(opp.end_date, "%m/%d/%Y")
        except ValueError:
            try:
                end_dt = datetime.strptime(opp.end_date, "%Y-%m-%d")
            except ValueError:
                continue
        key = end_dt.strftime("%Y-%m")
        month_counts[key] = month_counts.get(key, 0) + 1

    for i in range(12):
        y = now.year + (now.month + i - 1) // 12
        m = (now.month + i - 1) % 12 + 1
        key = f"{y}-{m:02d}"
        count = month_counts.get(key, 0)
        items.append(RenewalCalendarItem(month=key, count=count, total_value=0))
    return items


@router.get("/top-performers", response_model=List[TopPerformer])
async def top_performers(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    result = await db.execute(
        select(User.id, User.name, func.count(Opportunity.id), func.coalesce(func.sum(Opportunity.amount), 0))
        .join(Opportunity, User.id == Opportunity.assigned_to)
        .where(and_(Opportunity.stage == "won", User.is_active == True))
        .group_by(User.id, User.name)
        .order_by(func.sum(Opportunity.amount).desc())
        .limit(10)
    )
    return [TopPerformer(user_id=r[0], user_name=r[1], won_deals=r[2], total_revenue=float(r[3])) for r in result.all()]


@router.get("/risk-customers", response_model=List[RiskCustomer])
async def risk_customers(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    """PWS 리스크 카테고리 기반 + 티켓 복합 계산"""
    risk_list = []

    # PWS 리스크 카테고리 2 (높은 리스크) 계정
    high_risk = (await db.execute(
        select(PwsAccount)
        .where(PwsAccount.risk_category >= 2, PwsAccount.active_seats > 0)
        .order_by(PwsAccount.active_seats.desc())
        .limit(20)
    )).scalars().all()

    for acct in high_risk:
        reasons = [f"PWS 리스크 카테고리 {acct.risk_category}"]
        score = acct.risk_category * 25
        if acct.active_seats and acct.seats_in_use:
            usage_rate = (acct.seats_in_use / max(acct.active_seats, 1)) * 100
            if usage_rate < 30:
                score += 20
                reasons.append(f"시트 사용률 {usage_rate:.0f}%")
        customer_id = acct.customer_id or 0
        if not customer_id:
            cust = (await db.execute(select(Customer.id).where(Customer.name == acct.name))).scalar_one_or_none()
            customer_id = cust or 0
        if customer_id:
            tickets = (await db.execute(
                select(func.count(SupportTicket.id))
                .where(SupportTicket.customer_id == customer_id, SupportTicket.status.in_(["open", "in_progress"]))
            )).scalar() or 0
            if tickets > 0:
                score += 15
                reasons.append(f"미해결 티켓 {tickets}건")
        risk_list.append(RiskCustomer(
            customer_id=customer_id, customer_name=acct.name,
            risk_score=min(score, 100), reasons=reasons,
        ))

    risk_list.sort(key=lambda x: x.risk_score, reverse=True)
    return risk_list[:5]


@router.get("/next-actions")
async def next_actions(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    from app.services.next_best_action import get_next_actions
    actions = await get_next_actions(db, current_user.id)
    return {"actions": actions, "total": len(actions)}


@router.get("/sentiment-distribution")
async def sentiment_distribution(db: AsyncSession = Depends(get_db), _: User = Depends(get_current_user)):
    resolved = (await db.execute(
        select(func.count(SupportTicket.id)).where(SupportTicket.status.in_(["resolved", "closed"]))
    )).scalar() or 0
    pending = (await db.execute(
        select(func.count(SupportTicket.id)).where(SupportTicket.status.in_(["open", "in_progress", "waiting"]))
    )).scalar() or 0
    return {"positive": resolved, "neutral": 0, "negative": pending}
