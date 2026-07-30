from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime


class KPIResponse(BaseModel):
    total_revenue: float
    active_licenses: int
    open_tickets: int
    pipeline_value: float
    renewal_rate: float
    total_customers: Optional[int] = None
    total_seats: Optional[int] = None
    total_subscriptions: Optional[int] = None
    renewal_opportunities: int = 0


class ExpiringLicenseItem(BaseModel):
    id: int
    customer_id: Optional[int] = None
    customer_name: str
    product_name: str
    expiry_date: Optional[datetime] = None
    renewal_price: Optional[float] = None


class UpcomingRenewalItem(BaseModel):
    opp_id: int
    customer_id: Optional[int] = None
    customer_name: str
    opp_num: str
    end_date: str
    total_qty: int
    status: str
    days_left: int


class PipelineSummaryItem(BaseModel):
    stage: str
    count: int
    total_amount: float


class IndustryDistItem(BaseModel):
    industry: str
    count: int
    percentage: float


class TopAccountItem(BaseModel):
    account_id: int
    customer_id: Optional[int] = None
    customer_name: str
    active_seats: int
    subscription_count: int
    risk_category: int


class VendorRevenueItem(BaseModel):
    vendor_name: str
    revenue: float
    percentage: float


class RenewalCalendarItem(BaseModel):
    month: str
    count: int
    total_value: float


class TopPerformer(BaseModel):
    user_id: int
    user_name: str
    won_deals: int
    total_revenue: float


class RiskCustomer(BaseModel):
    customer_id: int
    customer_name: str
    risk_score: float
    reasons: List[str]
