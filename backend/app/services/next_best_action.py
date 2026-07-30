"""Next Best Action 서비스 - 담당자별 오늘의 액션 리스트"""
import logging
from datetime import datetime, timezone, timedelta
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.models import (
    Customer, License, SupportTicket, PwsAccount, JobPosting,
)
from app.models.user import User

logger = logging.getLogger(__name__)


async def get_next_actions(db: AsyncSession, user_id: int) -> list:
    """담당자의 오늘 액션 리스트 생성"""
    actions = []
    now = datetime.now(timezone.utc)

    # 1. 갱신 7일 이내 라이선스
    seven_days = now + timedelta(days=7)
    expiring = (await db.execute(
        select(License, Customer.name)
        .join(Customer)
        .where(
            License.status == "active",
            License.expiry_date >= now,
            License.expiry_date <= seven_days,
        )
        .order_by(License.expiry_date)
        .limit(10)
    )).all()

    for lic, cust_name in expiring:
        days_left = (lic.expiry_date.replace(tzinfo=None) - now.replace(tzinfo=None)).days if lic.expiry_date else 0
        actions.append({
            "type": "renewal",
            "title": f"갱신 연락: {cust_name}",
            "description": f"라이선스 만료 {days_left}일 전",
            "priority_score": 90 - days_left * 5,
            "customer_id": lic.customer_id,
            "link": f"/licenses",
        })

    # 2. 이탈 위험 고객 (churn_score > 60)
    high_churn = (await db.execute(
        select(Customer).where(Customer.churn_score > 60).order_by(Customer.churn_score.desc()).limit(5)
    )).scalars().all()

    for c in high_churn:
        actions.append({
            "type": "churn_prevention",
            "title": f"이탈 방지 미팅: {c.name}",
            "description": f"이탈 위험 점수 {c.churn_score:.0f}점",
            "priority_score": min(c.churn_score, 95),
            "customer_id": c.id,
            "link": f"/customers/{c.id}",
        })

    # 3. 크로스셀 기회 (lead_score 높은 고객)
    cross_sell = (await db.execute(
        select(Customer).where(Customer.lead_score > 70).order_by(Customer.lead_score.desc()).limit(3)
    )).scalars().all()

    for c in cross_sell:
        actions.append({
            "type": "cross_sell",
            "title": f"크로스셀 제안: {c.name}",
            "description": f"리드 점수 {c.lead_score:.0f}점",
            "priority_score": c.lead_score * 0.7,
            "customer_id": c.id,
            "link": f"/customers/{c.id}",
        })

    # 4. 경쟁사 채용 감지 고객
    comp_customers = (await db.execute(
        select(Customer.id, Customer.name, func.count(JobPosting.id))
        .join(JobPosting, JobPosting.matched_customer_id == Customer.id)
        .where(JobPosting.keyword_category == "competitor")
        .group_by(Customer.id, Customer.name)
        .having(func.count(JobPosting.id) > 0)
        .limit(5)
    )).all()

    for cid, cname, cnt in comp_customers:
        actions.append({
            "type": "competitor_response",
            "title": f"경쟁사 대응: {cname}",
            "description": f"경쟁SW 채용 {cnt}건 감지",
            "priority_score": 75,
            "customer_id": cid,
            "link": f"/customers/{cid}",
        })

    # 5. 미응답 티켓 3일 이상
    three_days_ago = now - timedelta(days=3)
    old_tickets = (await db.execute(
        select(SupportTicket, Customer.name)
        .join(Customer)
        .where(
            SupportTicket.status.in_(["open", "in_progress"]),
            SupportTicket.created_at <= three_days_ago,
            SupportTicket.responded_at.is_(None),
        )
        .order_by(SupportTicket.created_at)
        .limit(10)
    )).all()

    for ticket, cust_name in old_tickets:
        days_old = (now.replace(tzinfo=None) - ticket.created_at.replace(tzinfo=None)).days if ticket.created_at else 3
        actions.append({
            "type": "ticket_response",
            "title": f"티켓 처리: {ticket.title[:40]}",
            "description": f"{cust_name} - {days_old}일 미응답",
            "priority_score": 60 + days_old * 5,
            "customer_id": ticket.customer_id,
            "link": f"/tickets",
        })

    # 우선순위 정렬
    actions.sort(key=lambda x: x["priority_score"], reverse=True)
    return actions[:15]
