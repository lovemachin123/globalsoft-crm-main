from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime


class ProductBase(BaseModel):
    name: str
    code: Optional[str] = None
    category: Optional[str] = None
    license_type: str = "subscription"
    base_price: float = 0
    description: Optional[str] = None
    is_active: bool = True


class ProductCreate(ProductBase):
    pass


class ProductUpdate(BaseModel):
    name: Optional[str] = None
    code: Optional[str] = None
    category: Optional[str] = None
    license_type: Optional[str] = None
    base_price: Optional[float] = None
    description: Optional[str] = None
    is_active: Optional[bool] = None


class ProductResponse(ProductBase):
    id: int
    vendor_id: int
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class VendorBase(BaseModel):
    name: str
    code: Optional[str] = None
    website: Optional[str] = None
    portal_url: Optional[str] = None
    partner_grade: str = "Standard"
    contract_terms: Optional[str] = None
    contact_name: Optional[str] = None
    contact_email: Optional[str] = None
    contact_phone: Optional[str] = None
    notes: Optional[str] = None


class VendorCreate(VendorBase):
    pass


class VendorUpdate(BaseModel):
    name: Optional[str] = None
    code: Optional[str] = None
    website: Optional[str] = None
    portal_url: Optional[str] = None
    partner_grade: Optional[str] = None
    contract_terms: Optional[str] = None
    contact_name: Optional[str] = None
    contact_email: Optional[str] = None
    contact_phone: Optional[str] = None
    notes: Optional[str] = None


class VendorResponse(VendorBase):
    id: int
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class VendorDetailResponse(VendorResponse):
    products: List[ProductResponse] = []


class CADComparisonItem(BaseModel):
    vendor: str
    product: str
    license_type: str
    base_price: float
    features: Optional[str] = None
