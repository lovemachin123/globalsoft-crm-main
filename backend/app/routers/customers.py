from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, or_, delete
from sqlalchemy.orm import selectinload
from typing import Optional, List
from datetime import datetime, timezone

from app.database import get_db
from app.auth import get_current_user
from app.models import Customer, Contact, License, Opportunity, SupportTicket, Activity, LicenseHistory
from app.models.user import User
from app.schemas.customer import (
    CustomerCreate, CustomerUpdate, CustomerResponse, CustomerDetailResponse,
    CustomerListResponse, ContactCreate, ContactUpdate, ContactResponse, TimelineEvent,
)

router = APIRouter(prefix="/api/customers", tags=["customers"])


@router.get("", response_model=CustomerListResponse)
async def list_customers(
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
    search: Optional[str] = None,
    grade: Optional[str] = None,
    industry: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = select(Customer)
    count_q = select(func.count(Customer.id))
    if search:
        filt = or_(Customer.name.ilike(f"%{search}%"), Customer.email.ilike(f"%{search}%"), Customer.business_number.ilike(f"%{search}%"))
        q = q.where(filt)
        count_q = count_q.where(filt)
    if grade:
        q = q.where(Customer.grade == grade)
        count_q = count_q.where(Customer.grade == grade)
    if industry:
        q = q.where(Customer.industry == industry)
        count_q = count_q.where(Customer.industry == industry)
    total = (await db.execute(count_q)).scalar() or 0
    result = await db.execute(q.order_by(Customer.id.desc()).offset((page - 1) * size).limit(size))
    items = result.scalars().all()
    return CustomerListResponse(items=items, total=total, page=page, size=size)


@router.post("", response_model=CustomerResponse)
async def create_customer(
    req: CustomerCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    customer = Customer(**req.model_dump())
    db.add(customer)
    await db.flush()
    await db.refresh(customer)
    return customer


@router.get("/{customer_id}", response_model=CustomerDetailResponse)
async def get_customer(
    customer_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Customer)
        .options(selectinload(Customer.contacts), selectinload(Customer.licenses), selectinload(Customer.opportunities), selectinload(Customer.tickets))
        .where(Customer.id == customer_id)
    )
    customer = result.scalar_one_or_none()
    if not customer:
        raise HTTPException(status_code=404, detail="고객을 찾을 수 없습니다")
    resp = CustomerDetailResponse.model_validate(customer)
    resp.contacts = [ContactResponse.model_validate(c) for c in customer.contacts]
    resp.licenses = [{"id": l.id, "product_id": l.product_id, "status": l.status.value if l.status else None, "expiry_date": str(l.expiry_date) if l.expiry_date else None} for l in customer.licenses]
    resp.opportunities = [{"id": o.id, "title": o.title, "stage": o.stage.value if o.stage else None, "amount": float(o.amount) if o.amount else 0} for o in customer.opportunities]
    resp.tickets = [{"id": t.id, "title": t.title, "status": t.status.value if t.status else None, "priority": t.priority.value if t.priority else None} for t in customer.tickets]
    return resp


@router.put("/{customer_id}", response_model=CustomerResponse)
async def update_customer(
    customer_id: int,
    req: CustomerUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(Customer).where(Customer.id == customer_id))
    customer = result.scalar_one_or_none()
    if not customer:
        raise HTTPException(status_code=404, detail="고객을 찾을 수 없습니다")
    for k, v in req.model_dump(exclude_unset=True).items():
        setattr(customer, k, v)
    await db.flush()
    await db.refresh(customer)
    return customer


@router.delete("/{customer_id}")
async def delete_customer(
    customer_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(Customer).where(Customer.id == customer_id))
    customer = result.scalar_one_or_none()
    if not customer:
        raise HTTPException(status_code=404, detail="고객을 찾을 수 없습니다")
    await db.delete(customer)
    await db.flush()
    return {"message": "삭제되었습니다"}


@router.get("/{customer_id}/timeline", response_model=List[TimelineEvent])
async def customer_timeline(
    customer_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    events: List[TimelineEvent] = []
    activities = (await db.execute(select(Activity).where(Activity.customer_id == customer_id).order_by(Activity.activity_date.desc()))).scalars().all()
    for a in activities:
        events.append(TimelineEvent(type="activity", title=a.subject or a.activity_type.value, description=a.description, date=a.activity_date))
    tickets = (await db.execute(select(SupportTicket).where(SupportTicket.customer_id == customer_id).order_by(SupportTicket.created_at.desc()))).scalars().all()
    for t in tickets:
        events.append(TimelineEvent(type="ticket", title=t.title, description=t.description, date=t.created_at, data={"status": t.status.value, "priority": t.priority.value}))
    licenses = (await db.execute(select(License).where(License.customer_id == customer_id))).scalars().all()
    for l in licenses:
        events.append(TimelineEvent(type="license", title=f"라이선스 #{l.id}", date=l.created_at, data={"status": l.status.value if l.status else None}))
    events.sort(key=lambda e: e.date or datetime.min.replace(tzinfo=timezone.utc), reverse=True)
    return events


@router.post("/{customer_id}/contacts", response_model=ContactResponse)
async def create_contact(
    customer_id: int,
    req: ContactCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(Customer).where(Customer.id == customer_id))
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="고객을 찾을 수 없습니다")
    contact = Contact(customer_id=customer_id, **req.model_dump())
    db.add(contact)
    await db.flush()
    await db.refresh(contact)
    return contact


@router.put("/{customer_id}/contacts/{contact_id}", response_model=ContactResponse)
async def update_contact(
    customer_id: int,
    contact_id: int,
    req: ContactUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(Contact).where(Contact.id == contact_id, Contact.customer_id == customer_id))
    contact = result.scalar_one_or_none()
    if not contact:
        raise HTTPException(status_code=404, detail="연락처를 찾을 수 없습니다")
    data = req.model_dump(exclude_unset=True)
    if data.get("left_company"):
        data["left_at"] = datetime.now(timezone.utc)
    for k, v in data.items():
        setattr(contact, k, v)
    await db.flush()
    await db.refresh(contact)
    return contact


@router.delete("/{customer_id}/contacts/{contact_id}")
async def delete_contact(
    customer_id: int,
    contact_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(Contact).where(Contact.id == contact_id, Contact.customer_id == customer_id))
    contact = result.scalar_one_or_none()
    if not contact:
        raise HTTPException(status_code=404, detail="연락처를 찾을 수 없습니다")
    await db.delete(contact)
    await db.flush()
    return {"message": "삭제되었습니다"}
