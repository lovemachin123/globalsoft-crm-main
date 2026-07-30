from pydantic import BaseModel, EmailStr
from typing import Optional, List, Any
from datetime import datetime


class ContactBase(BaseModel):
    name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    position: Optional[str] = None
    department: Optional[str] = None
    contact_type: str = "영업"
    is_primary: bool = False
    notes: Optional[str] = None


class ContactCreate(ContactBase):
    pass


class ContactUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    position: Optional[str] = None
    department: Optional[str] = None
    contact_type: Optional[str] = None
    is_primary: Optional[bool] = None
    is_active: Optional[bool] = None
    left_company: Optional[bool] = None
    notes: Optional[str] = None


class ContactResponse(ContactBase):
    id: int
    customer_id: int
    is_active: bool
    left_company: bool
    left_at: Optional[datetime] = None
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class CustomerBase(BaseModel):
    name: str
    business_number: Optional[str] = None
    industry: Optional[str] = None
    employee_count: Optional[int] = None
    grade: str = "일반"
    address: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    website: Optional[str] = None
    notes: Optional[str] = None
    segment_tags: Optional[List[str]] = []


class CustomerCreate(CustomerBase):
    pass


class CustomerUpdate(BaseModel):
    name: Optional[str] = None
    business_number: Optional[str] = None
    industry: Optional[str] = None
    employee_count: Optional[int] = None
    grade: Optional[str] = None
    address: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    website: Optional[str] = None
    notes: Optional[str] = None
    segment_tags: Optional[List[str]] = None


class CustomerResponse(CustomerBase):
    id: int
    churn_score: Optional[float] = None
    lead_score: Optional[float] = None
    score_updated_at: Optional[datetime] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class CustomerDetailResponse(CustomerResponse):
    contacts: List[ContactResponse] = []
    licenses: List[Any] = []
    opportunities: List[Any] = []
    tickets: List[Any] = []


class CustomerListResponse(BaseModel):
    items: List[CustomerResponse]
    total: int
    page: int
    size: int


class TimelineEvent(BaseModel):
    type: str
    title: str
    description: Optional[str] = None
    date: Optional[datetime] = None
    data: Optional[dict] = None
