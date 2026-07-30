from pydantic import BaseModel
from typing import Optional, List, Any
from datetime import datetime


class LicenseBase(BaseModel):
    customer_id: int
    product_id: int
    vendor_id: int
    license_type: Optional[str] = None
    license_key: Optional[str] = None
    quantity_purchased: int = 1
    quantity_used: int = 0
    purchase_date: Optional[datetime] = None
    start_date: Optional[datetime] = None
    expiry_date: Optional[datetime] = None
    renewal_price: Optional[float] = None
    vendor_order_number: Optional[str] = None
    internal_order_number: Optional[str] = None
    status: str = "active"
    version: Optional[str] = None
    upgrade_available: bool = False
    notes: Optional[str] = None


class LicenseCreate(LicenseBase):
    pass


class LicenseUpdate(BaseModel):
    license_type: Optional[str] = None
    license_key: Optional[str] = None
    quantity_purchased: Optional[int] = None
    quantity_used: Optional[int] = None
    expiry_date: Optional[datetime] = None
    renewal_price: Optional[float] = None
    status: Optional[str] = None
    version: Optional[str] = None
    upgrade_available: Optional[bool] = None
    notes: Optional[str] = None


class LicenseHistoryResponse(BaseModel):
    id: int
    license_id: int
    action: str
    details: Optional[dict] = None
    performed_by: Optional[str] = None
    performed_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class LicenseResponse(LicenseBase):
    id: int
    quantity_surplus: Optional[int] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    customer_name: Optional[str] = None
    product_name: Optional[str] = None
    vendor_name: Optional[str] = None

    class Config:
        from_attributes = True


class LicenseDetailResponse(LicenseResponse):
    history: List[LicenseHistoryResponse] = []


class LicenseTransferRequest(BaseModel):
    new_customer_id: int
    quantity: int = 1
    notes: Optional[str] = None


class ExpiringBreakdown(BaseModel):
    d7: List[LicenseResponse] = []
    d30: List[LicenseResponse] = []
    d60: List[LicenseResponse] = []
    d90: List[LicenseResponse] = []


class SurplusLicense(BaseModel):
    license_id: int
    customer_name: str
    product_name: str
    quantity_purchased: int
    quantity_used: int
    surplus: int


class CalendarEntry(BaseModel):
    date: str
    license_id: int
    customer_name: str
    product_name: str
    event_type: str
