from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from typing import Optional, List
from datetime import datetime, timezone

from app.database import get_db
from app.auth import get_current_user
from app.models import Opportunity, Activity, Customer, License, Product, Vendor, OpportunityStage
from app.models.user import User
from app.schemas.opportunity import (
    OpportunityCreate, OpportunityUpdate, OpportunityResponse, StageUpdate,
    ActivityCreate, ActivityResponse, PipelineResponse, PipelineStage, CrossSellSuggestion,
)

router = APIRouter(prefix="/api/opportunities", tags=["opportunities"])


def _opp_response(opp, customer_name=None, user_name=None):
    return OpportunityResponse(
        id=opp.id, customer_id=opp.customer_id, title=opp.title,
        description=opp.description, stage=opp.stage.value if opp.stage else None,
        amount=float(opp.amount) if opp.amount else 0,
        expected_close_date=opp.expected_close_date, probability=opp.probability,
        assigned_to=opp.assigned_to, source=opp.source.value if opp.source else None,
        competitor_info=opp.competitor_info, notes=opp.notes,
        closed_at=opp.closed_at, created_at=opp.created_at, updated_at=opp.updated_at,
        customer_name=customer_name, assigned_user_name=user_name,
    )


@router.get("", response_model=List[OpportunityResponse])
async def list_opportunities(
    stage: Optional[str] = None, customer_id: Optional[int] = None,
    assigned_to: Optional[int] = None,
    db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user),
):
    q = select(Opportunity, Customer.name, User.name).join(Customer, Opportunity.customer_id == Customer.id).outerjoin(User, Opportunity.assigned_to == User.id)
    if stage:
        q = q.where(Opportunity.stage == stage)
    if customer_id:
        q = q.where(Opportunity.customer_id == customer_id)
    if assigned_to:
        q = q.where(Opportunity.assigned_to == assigned_to)
    result = await db.execute(q.order_by(Opportunity.updated_at.desc()))
    return [_opp_response(r[0], r[1], r[2]) for r in result.all()]


@router.post("", response_model=OpportunityResponse)
async def create_opportunity(req: OpportunityCreate, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    opp = Opportunity(**req.model_dump())
    db.add(opp)
    await db.flush()
    await db.refresh(opp)
    return _opp_response(opp)


@router.get("/pipeline", response_model=PipelineResponse)
async def pipeline(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    stages_list = []
    total_value = 0
    for stage in OpportunityStage:
        result = await db.execute(
            select(Opportunity, Customer.name, User.name)
            .join(Customer).outerjoin(User, Opportunity.assigned_to == User.id)
            .where(Opportunity.stage == stage)
            .order_by(Opportunity.amount.desc())
        )
        rows = result.all()
        opps = [_opp_response(r[0], r[1], r[2]) for r in rows]
        total = sum(o.amount for o in opps)
        total_value += total
        stages_list.append(PipelineStage(stage=stage.value, count=len(opps), total_amount=total, opportunities=opps))
    return PipelineResponse(stages=stages_list, total_value=total_value)


@router.get("/cross-sell-suggestions", response_model=List[CrossSellSuggestion])
async def cross_sell_suggestions(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    suggestions: List[CrossSellSuggestion] = []
    customers_result = await db.execute(select(Customer).where(Customer.grade == "VIP"))
    customers = customers_result.scalars().all()
    all_products = (await db.execute(select(Product).where(Product.is_active == True))).scalars().all()
    for customer in customers:
        owned = (await db.execute(select(License.product_id).where(License.customer_id == customer.id, License.status == "active"))).scalars().all()
        owned_set = set(owned)
        for product in all_products:
            if product.id not in owned_set and product.category in ["보안", "협업", "CAD"]:
                suggestions.append(CrossSellSuggestion(
                    customer_id=customer.id, customer_name=customer.name,
                    suggestion_type="cross_sell", product_name=product.name,
                    reason=f"{customer.name}에 {product.category} 솔루션 미보유",
                ))
                if len(suggestions) >= 20:
                    return suggestions
    return suggestions


@router.get("/{opp_id}", response_model=OpportunityResponse)
async def get_opportunity(opp_id: int, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    result = await db.execute(
        select(Opportunity, Customer.name, User.name)
        .join(Customer).outerjoin(User, Opportunity.assigned_to == User.id)
        .where(Opportunity.id == opp_id)
    )
    row = result.one_or_none()
    if not row:
        raise HTTPException(status_code=404, detail="영업기회를 찾을 수 없습니다")
    return _opp_response(row[0], row[1], row[2])


@router.put("/{opp_id}", response_model=OpportunityResponse)
async def update_opportunity(opp_id: int, req: OpportunityUpdate, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    result = await db.execute(select(Opportunity).where(Opportunity.id == opp_id))
    opp = result.scalar_one_or_none()
    if not opp:
        raise HTTPException(status_code=404, detail="영업기회를 찾을 수 없습니다")
    for k, v in req.model_dump(exclude_unset=True).items():
        setattr(opp, k, v)
    await db.flush()
    await db.refresh(opp)
    return _opp_response(opp)


@router.patch("/{opp_id}/stage", response_model=OpportunityResponse)
async def update_stage(opp_id: int, req: StageUpdate, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    result = await db.execute(select(Opportunity).where(Opportunity.id == opp_id))
    opp = result.scalar_one_or_none()
    if not opp:
        raise HTTPException(status_code=404, detail="영업기회를 찾을 수 없습니다")
    opp.stage = OpportunityStage(req.stage)
    if req.stage == "won":
        opp.closed_at = datetime.now(timezone.utc)
        opp.probability = 100
    await db.flush()
    await db.refresh(opp)
    return _opp_response(opp)


@router.post("/{opp_id}/activities", response_model=ActivityResponse)
async def create_activity(opp_id: int, req: ActivityCreate, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    result = await db.execute(select(Opportunity).where(Opportunity.id == opp_id))
    opp = result.scalar_one_or_none()
    if not opp:
        raise HTTPException(status_code=404, detail="영업기회를 찾을 수 없습니다")
    activity = Activity(
        opportunity_id=opp_id, customer_id=req.customer_id or opp.customer_id,
        user_id=current_user.id, **req.model_dump(exclude={"customer_id"}),
    )
    db.add(activity)
    await db.flush()
    await db.refresh(activity)
    return activity


@router.get("/{opp_id}/activities", response_model=List[ActivityResponse])
async def list_activities(opp_id: int, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    result = await db.execute(select(Activity).where(Activity.opportunity_id == opp_id).order_by(Activity.activity_date.desc()))
    return result.scalars().all()
