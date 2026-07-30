from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from typing import Optional, List

from app.database import get_db
from app.auth import get_current_user
from app.models import Vendor, Product
from app.models.user import User
from app.schemas.vendor import (
    VendorCreate, VendorUpdate, VendorResponse, VendorDetailResponse,
    ProductCreate, ProductUpdate, ProductResponse, CADComparisonItem,
)

router = APIRouter(prefix="/api", tags=["vendors"])


@router.get("/vendors", response_model=List[VendorResponse])
async def list_vendors(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    result = await db.execute(select(Vendor).order_by(Vendor.name))
    return result.scalars().all()


@router.post("/vendors", response_model=VendorResponse)
async def create_vendor(req: VendorCreate, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    vendor = Vendor(**req.model_dump())
    db.add(vendor)
    await db.flush()
    await db.refresh(vendor)
    return vendor


@router.get("/vendors/cad-comparison", response_model=List[CADComparisonItem])
async def cad_comparison(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    cad_vendors = ["Autodesk", "ZWCAD", "BRICSCAD"]
    result = await db.execute(
        select(Product, Vendor.name.label("vendor_name"))
        .join(Vendor, Product.vendor_id == Vendor.id)
        .where(Vendor.name.in_(cad_vendors))
        .order_by(Vendor.name, Product.name)
    )
    items = []
    for row in result.all():
        product = row[0]
        vendor_name = row[1]
        items.append(CADComparisonItem(
            vendor=vendor_name, product=product.name,
            license_type=product.license_type.value if product.license_type else "",
            base_price=float(product.base_price) if product.base_price else 0,
            features=product.description,
        ))
    return items


@router.get("/vendors/{vendor_id}", response_model=VendorDetailResponse)
async def get_vendor(vendor_id: int, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    result = await db.execute(select(Vendor).options(selectinload(Vendor.products)).where(Vendor.id == vendor_id))
    vendor = result.scalar_one_or_none()
    if not vendor:
        raise HTTPException(status_code=404, detail="벤더를 찾을 수 없습니다")
    return vendor


@router.put("/vendors/{vendor_id}", response_model=VendorResponse)
async def update_vendor(vendor_id: int, req: VendorUpdate, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    result = await db.execute(select(Vendor).where(Vendor.id == vendor_id))
    vendor = result.scalar_one_or_none()
    if not vendor:
        raise HTTPException(status_code=404, detail="벤더를 찾을 수 없습니다")
    for k, v in req.model_dump(exclude_unset=True).items():
        setattr(vendor, k, v)
    await db.flush()
    await db.refresh(vendor)
    return vendor


@router.get("/vendors/{vendor_id}/products", response_model=List[ProductResponse])
async def list_vendor_products(vendor_id: int, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    result = await db.execute(select(Product).where(Product.vendor_id == vendor_id).order_by(Product.name))
    return result.scalars().all()


@router.post("/vendors/{vendor_id}/products", response_model=ProductResponse)
async def create_product(vendor_id: int, req: ProductCreate, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    result = await db.execute(select(Vendor).where(Vendor.id == vendor_id))
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="벤더를 찾을 수 없습니다")
    product = Product(vendor_id=vendor_id, **req.model_dump())
    db.add(product)
    await db.flush()
    await db.refresh(product)
    return product


@router.put("/products/{product_id}", response_model=ProductResponse)
async def update_product(product_id: int, req: ProductUpdate, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    result = await db.execute(select(Product).where(Product.id == product_id))
    product = result.scalar_one_or_none()
    if not product:
        raise HTTPException(status_code=404, detail="제품을 찾을 수 없습니다")
    for k, v in req.model_dump(exclude_unset=True).items():
        setattr(product, k, v)
    await db.flush()
    await db.refresh(product)
    return product


@router.get("/products", response_model=List[ProductResponse])
async def list_products(
    vendor_id: Optional[int] = None,
    category: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = select(Product)
    if vendor_id:
        q = q.where(Product.vendor_id == vendor_id)
    if category:
        q = q.where(Product.category == category)
    result = await db.execute(q.order_by(Product.name))
    return result.scalars().all()
