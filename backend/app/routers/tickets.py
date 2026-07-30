from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_, or_
from typing import Optional, List
from datetime import datetime, timedelta, timezone

import logging

from app.database import get_db
from app.auth import get_current_user

logger = logging.getLogger(__name__)
from app.models import SupportTicket, TicketComment, Customer, Product, Opportunity, OpportunityStage, OpportunitySource
from app.models.user import User
from app.schemas.ticket import (
    TicketCreate, TicketUpdate, TicketResponse, TicketCommentCreate,
    TicketCommentResponse, TicketStats,
)

router = APIRouter(prefix="/api/tickets", tags=["tickets"])

UPSELL_KEYWORDS = ["업그레이드", "추가 라이선스", "확장", "더 많은 사용자", "프리미엄", "엔터프라이즈", "용량 부족", "성능 개선"]


def _ticket_response(ticket, customer_name=None, user_name=None):
    return TicketResponse(
        id=ticket.id, customer_id=ticket.customer_id, contact_id=ticket.contact_id,
        product_id=ticket.product_id, assigned_to=ticket.assigned_to,
        title=ticket.title, description=ticket.description,
        priority=ticket.priority.value if ticket.priority else None,
        status=ticket.status.value if ticket.status else None,
        category=ticket.category, sla_response_due=ticket.sla_response_due,
        sla_resolve_due=ticket.sla_resolve_due, responded_at=ticket.responded_at,
        resolved_at=ticket.resolved_at, csat_score=ticket.csat_score,
        sentiment_score=ticket.sentiment_score,
        sentiment_label=ticket.sentiment_label,
        detected_keywords=ticket.detected_keywords or [],
        auto_converted_opportunity_id=ticket.auto_converted_opportunity_id,
        created_at=ticket.created_at, updated_at=ticket.updated_at,
        customer_name=customer_name, assigned_user_name=user_name,
    )


@router.get("", response_model=List[TicketResponse])
async def list_tickets(
    status: Optional[str] = None, priority: Optional[str] = None,
    customer_id: Optional[int] = None, assigned_to: Optional[int] = None,
    db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user),
):
    q = select(SupportTicket, Customer.name, User.name).join(Customer).outerjoin(User, SupportTicket.assigned_to == User.id)
    if status:
        q = q.where(SupportTicket.status == status)
    if priority:
        q = q.where(SupportTicket.priority == priority)
    if customer_id:
        q = q.where(SupportTicket.customer_id == customer_id)
    if assigned_to:
        q = q.where(SupportTicket.assigned_to == assigned_to)
    result = await db.execute(q.order_by(SupportTicket.created_at.desc()))
    return [_ticket_response(r[0], r[1], r[2]) for r in result.all()]


@router.post("", response_model=TicketResponse)
async def create_ticket(req: TicketCreate, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    now = datetime.now(timezone.utc)
    sla_hours = {"low": 24, "medium": 8, "high": 4, "critical": 1}
    resolve_hours = {"low": 72, "medium": 24, "high": 8, "critical": 4}
    data = req.model_dump()
    priority = data.get("priority", "medium")
    data["sla_response_due"] = now + timedelta(hours=sla_hours.get(priority, 8))
    data["sla_resolve_due"] = now + timedelta(hours=resolve_hours.get(priority, 24))

    text = f"{data.get('title', '')} {data.get('description', '')}"
    detected = [kw for kw in UPSELL_KEYWORDS if kw in text]
    data["detected_keywords"] = detected

    ticket = SupportTicket(**data)
    db.add(ticket)
    await db.flush()

    # 감정 분석 (비동기, 실패해도 티켓 생성은 진행)
    try:
        from app.services.sentiment_analyzer import analyze_sentiment
        sentiment = await analyze_sentiment(text, db)
        ticket.sentiment_score = sentiment["score"]
        ticket.sentiment_label = sentiment["label"]
        # 부정 감정 알림
        if sentiment["score"] < 30:
            from app.models import Notification
            notif = Notification(
                user_id=ticket.assigned_to or current_user.id,
                title=f"부정 감정 감지: {ticket.title[:50]}",
                message=f"티켓 #{ticket.id}에서 부정적 감정이 감지되었습니다 (점수: {sentiment['score']})",
                notification_type="sentiment_alert",
                link=f"/tickets/{ticket.id}",
            )
            db.add(notif)
    except Exception as e:
        logger.warning(f"감정 분석 실패 (ticket #{ticket.id}): {e}")

    if detected:
        opp = Opportunity(
            customer_id=ticket.customer_id, title=f"[자동] 티켓#{ticket.id} 업셀 기회",
            description=f"키워드 감지: {', '.join(detected)}", stage=OpportunityStage.lead,
            source=OpportunitySource.auto_ticket, amount=0,
        )
        db.add(opp)
        await db.flush()
        ticket.auto_converted_opportunity_id = opp.id

    await db.flush()
    await db.refresh(ticket)
    return _ticket_response(ticket)


@router.get("/stats", response_model=TicketStats)
async def ticket_stats(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    total = (await db.execute(select(func.count(SupportTicket.id)))).scalar() or 0
    statuses = {}
    for s in ["open", "in_progress", "waiting", "resolved", "closed"]:
        statuses[s] = (await db.execute(select(func.count(SupportTicket.id)).where(SupportTicket.status == s))).scalar() or 0
    avg_csat = (await db.execute(select(func.avg(SupportTicket.csat_score)).where(SupportTicket.csat_score.isnot(None)))).scalar()
    now = datetime.now(timezone.utc)
    breach = (await db.execute(select(func.count(SupportTicket.id)).where(
        and_(SupportTicket.sla_resolve_due < now, SupportTicket.status.notin_(["resolved", "closed"]))
    ))).scalar() or 0
    return TicketStats(total=total, avg_csat=float(avg_csat) if avg_csat else None, sla_breach_count=breach, **statuses)


@router.get("/sla-breaches", response_model=List[TicketResponse])
async def sla_breaches(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    now = datetime.now(timezone.utc)
    result = await db.execute(
        select(SupportTicket, Customer.name, User.name)
        .join(Customer).outerjoin(User, SupportTicket.assigned_to == User.id)
        .where(and_(SupportTicket.sla_resolve_due < now, SupportTicket.status.notin_(["resolved", "closed"])))
        .order_by(SupportTicket.sla_resolve_due)
    )
    return [_ticket_response(r[0], r[1], r[2]) for r in result.all()]


@router.get("/{ticket_id}", response_model=TicketResponse)
async def get_ticket(ticket_id: int, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    result = await db.execute(
        select(SupportTicket, Customer.name, User.name)
        .join(Customer).outerjoin(User, SupportTicket.assigned_to == User.id)
        .where(SupportTicket.id == ticket_id)
    )
    row = result.one_or_none()
    if not row:
        raise HTTPException(status_code=404, detail="티켓을 찾을 수 없습니다")
    return _ticket_response(row[0], row[1], row[2])


@router.put("/{ticket_id}", response_model=TicketResponse)
async def update_ticket(ticket_id: int, req: TicketUpdate, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    result = await db.execute(select(SupportTicket).where(SupportTicket.id == ticket_id))
    ticket = result.scalar_one_or_none()
    if not ticket:
        raise HTTPException(status_code=404, detail="티켓을 찾을 수 없습니다")
    for k, v in req.model_dump(exclude_unset=True).items():
        setattr(ticket, k, v)
    # 감정 재분석 (description 변경 시)
    if "description" in req.model_dump(exclude_unset=True):
        try:
            from app.services.sentiment_analyzer import analyze_sentiment
            text = f"{ticket.title} {ticket.description or ''}"
            sentiment = await analyze_sentiment(text, db)
            ticket.sentiment_score = sentiment["score"]
            ticket.sentiment_label = sentiment["label"]
        except Exception:
            pass
    await db.flush()
    await db.refresh(ticket)
    return _ticket_response(ticket)


@router.post("/{ticket_id}/comments", response_model=TicketCommentResponse)
async def create_comment(ticket_id: int, req: TicketCommentCreate, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    result = await db.execute(select(SupportTicket).where(SupportTicket.id == ticket_id))
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="티켓을 찾을 수 없습니다")
    comment = TicketComment(ticket_id=ticket_id, user_id=current_user.id, **req.model_dump())
    db.add(comment)
    ticket_result = await db.execute(select(SupportTicket).where(SupportTicket.id == ticket_id))
    ticket = ticket_result.scalar_one()
    if not ticket.responded_at:
        ticket.responded_at = datetime.now(timezone.utc)
    await db.flush()
    await db.refresh(comment)
    return TicketCommentResponse(
        id=comment.id, ticket_id=comment.ticket_id, user_id=comment.user_id,
        content=comment.content, is_internal=comment.is_internal,
        created_at=comment.created_at, user_name=current_user.name,
    )


@router.get("/{ticket_id}/comments", response_model=List[TicketCommentResponse])
async def list_comments(ticket_id: int, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    result = await db.execute(
        select(TicketComment, User.name)
        .join(User, TicketComment.user_id == User.id)
        .where(TicketComment.ticket_id == ticket_id)
        .order_by(TicketComment.created_at)
    )
    return [TicketCommentResponse(
        id=r[0].id, ticket_id=r[0].ticket_id, user_id=r[0].user_id,
        content=r[0].content, is_internal=r[0].is_internal,
        created_at=r[0].created_at, user_name=r[1],
    ) for r in result.all()]


@router.post("/{ticket_id}/resolve", response_model=TicketResponse)
async def resolve_ticket(ticket_id: int, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    result = await db.execute(select(SupportTicket).where(SupportTicket.id == ticket_id))
    ticket = result.scalar_one_or_none()
    if not ticket:
        raise HTTPException(status_code=404, detail="티켓을 찾을 수 없습니다")
    ticket.status = "resolved"
    ticket.resolved_at = datetime.now(timezone.utc)
    await db.flush()
    await db.refresh(ticket)
    return _ticket_response(ticket)
