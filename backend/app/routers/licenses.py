from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_
from sqlalchemy.orm import selectinload
from typing import Optional, List
from datetime import datetime, timedelta, timezone

from app.database import get_db
from app.auth import get_current_user
from app.models import License, LicenseHistory, LicenseAction, Customer, Product, Vendor
from app.models.user import User
from app.schemas.license import (
    LicenseCreate, LicenseUpdate, LicenseResponse, LicenseDetailResponse,
    LicenseHistoryResponse, LicenseTransferRequest, ExpiringBreakdown,
    SurplusLicense, CalendarEntry,
)

router = APIRouter(prefix="/api/licenses", tags=["licenses"])


def _license_to_response(lic, customer_name=None, product_name=None, vendor_name=None):
    return LicenseResponse(
        id=lic.id, customer_id=lic.customer_id, product_id=lic.product_id,
        vendor_id=lic.vendor_id, license_type=lic.license_type,
        license_key=lic.license_key, quantity_purchased=lic.quantity_purchased,
        quantity_used=lic.quantity_used, quantity_surplus=lic.quantity_surplus,
        purchase_date=lic.purchase_date, start_date=lic.start_date,
        expiry_date=lic.expiry_date, renewal_price=float(lic.renewal_price) if lic.renewal_price else None,
        vendor_order_number=lic.vendor_order_number, internal_order_number=lic.internal_order_number,
        status=lic.status.value if lic.status else None, version=lic.version,
        upgrade_available=lic.upgrade_available, notes=lic.notes,
        created_at=lic.created_at, updated_at=lic.updated_at,
        customer_name=customer_name, product_name=product_name, vendor_name=vendor_name,
    )


@router.get("", response_model=List[LicenseResponse])
async def list_licenses(
    customer_id: Optional[int] = None,
    vendor_id: Optional[int] = None,
    status: Optional[str] = None,
    expiring_within_days: Optional[int] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = select(License, Customer.name, Product.name, Vendor.name).join(Customer, License.customer_id == Customer.id).join(Product, License.product_id == Product.id).join(Vendor, License.vendor_id == Vendor.id)
    if customer_id:
        q = q.where(License.customer_id == customer_id)
    if vendor_id:
        q = q.where(License.vendor_id == vendor_id)
    if status:
        q = q.where(License.status == status)
    if expiring_within_days:
        deadline = datetime.now(timezone.utc) + timedelta(days=expiring_within_days)
        q = q.where(and_(License.expiry_date <= deadline, License.expiry_date >= datetime.now(timezone.utc)))
    result = await db.execute(q.order_by(License.expiry_date))
    return [_license_to_response(row[0], row[1], row[2], row[3]) for row in result.all()]


@router.post("", response_model=LicenseResponse)
async def create_license(req: LicenseCreate, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    lic = License(**req.model_dump())
    db.add(lic)
    await db.flush()
    history = LicenseHistory(license_id=lic.id, action=LicenseAction.created, performed_by=current_user.name, details={"note": "라이선스 생성"})
    db.add(history)
    await db.flush()
    await db.refresh(lic)
    return _license_to_response(lic)


@router.get("/expiring", response_model=ExpiringBreakdown)
async def expiring_licenses(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    now = datetime.now(timezone.utc)
    breakdown = ExpiringBreakdown()
    for days, key in [(7, "d7"), (30, "d30"), (60, "d60"), (90, "d90")]:
        deadline = now + timedelta(days=days)
        result = await db.execute(
            select(License, Customer.name, Product.name, Vendor.name)
            .join(Customer).join(Product).join(Vendor)
            .where(and_(License.expiry_date <= deadline, License.expiry_date >= now, License.status == "active"))
            .order_by(License.expiry_date)
        )
        setattr(breakdown, key, [_license_to_response(r[0], r[1], r[2], r[3]) for r in result.all()])
    return breakdown


@router.get("/surplus", response_model=List[SurplusLicense])
async def surplus_licenses(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    result = await db.execute(
        select(License, Customer.name, Product.name)
        .join(Customer).join(Product)
        .where(and_(License.status == "active", License.quantity_purchased > License.quantity_used))
    )
    return [SurplusLicense(
        license_id=r[0].id, customer_name=r[1], product_name=r[2],
        quantity_purchased=r[0].quantity_purchased, quantity_used=r[0].quantity_used,
        surplus=r[0].quantity_purchased - r[0].quantity_used,
    ) for r in result.all()]


@router.get("/calendar", response_model=List[CalendarEntry])
async def license_calendar(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    result = await db.execute(
        select(License, Customer.name, Product.name)
        .join(Customer).join(Product)
        .where(License.expiry_date.isnot(None))
        .order_by(License.expiry_date)
    )
    return [CalendarEntry(
        date=str(r[0].expiry_date.date()) if r[0].expiry_date else "",
        license_id=r[0].id, customer_name=r[1], product_name=r[2], event_type="expiry",
    ) for r in result.all()]


@router.get("/{license_id}", response_model=LicenseDetailResponse)
async def get_license(license_id: int, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    result = await db.execute(
        select(License).options(selectinload(License.history)).where(License.id == license_id)
    )
    lic = result.scalar_one_or_none()
    if not lic:
        raise HTTPException(status_code=404, detail="라이선스를 찾을 수 없습니다")
    resp = LicenseDetailResponse(
        id=lic.id, customer_id=lic.customer_id, product_id=lic.product_id,
        vendor_id=lic.vendor_id, license_type=lic.license_type,
        license_key=lic.license_key, quantity_purchased=lic.quantity_purchased,
        quantity_used=lic.quantity_used, quantity_surplus=lic.quantity_surplus,
        purchase_date=lic.purchase_date, start_date=lic.start_date,
        expiry_date=lic.expiry_date, renewal_price=float(lic.renewal_price) if lic.renewal_price else None,
        vendor_order_number=lic.vendor_order_number, internal_order_number=lic.internal_order_number,
        status=lic.status.value if lic.status else None, version=lic.version,
        upgrade_available=lic.upgrade_available, notes=lic.notes,
        created_at=lic.created_at, updated_at=lic.updated_at,
        history=[LicenseHistoryResponse.model_validate(h) for h in lic.history],
    )
    return resp


@router.put("/{license_id}", response_model=LicenseResponse)
async def update_license(license_id: int, req: LicenseUpdate, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    result = await db.execute(select(License).where(License.id == license_id))
    lic = result.scalar_one_or_none()
    if not lic:
        raise HTTPException(status_code=404, detail="라이선스를 찾을 수 없습니다")
    for k, v in req.model_dump(exclude_unset=True).items():
        setattr(lic, k, v)
    await db.flush()
    await db.refresh(lic)
    return _license_to_response(lic)


@router.post("/{license_id}/transfer", response_model=LicenseResponse)
async def transfer_license(license_id: int, req: LicenseTransferRequest, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    result = await db.execute(select(License).where(License.id == license_id).with_for_update())
    lic = result.scalar_one_or_none()
    if not lic:
        raise HTTPException(status_code=404, detail="라이선스를 찾을 수 없습니다")
    if req.quantity > lic.quantity_surplus:
        raise HTTPException(status_code=400, detail="이전 가능한 수량을 초과합니다")
    old_customer_id = lic.customer_id
    if req.quantity == lic.quantity_purchased:
        lic.customer_id = req.new_customer_id
    else:
        lic.quantity_purchased -= req.quantity
        new_lic = License(
            customer_id=req.new_customer_id, product_id=lic.product_id,
            vendor_id=lic.vendor_id, license_type=lic.license_type,
            license_key=lic.license_key, quantity_purchased=req.quantity,
            quantity_used=0, purchase_date=lic.purchase_date,
            start_date=lic.start_date, expiry_date=lic.expiry_date,
            renewal_price=lic.renewal_price, status=lic.status,
            version=lic.version, notes=req.notes,
        )
        db.add(new_lic)
    history = LicenseHistory(
        license_id=license_id, action=LicenseAction.transferred,
        performed_by=current_user.name,
        details={"from_customer": old_customer_id, "to_customer": req.new_customer_id, "quantity": req.quantity},
    )
    db.add(history)
    await db.flush()
    await db.refresh(lic)
    return _license_to_response(lic)
