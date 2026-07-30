from pydantic import BaseModel
from typing import Optional, List


class CustomerProfitability(BaseModel):
    customer_id: int
    customer_name: str
    revenue: float
    cost: float
    net_profit: float
    margin: float


class VendorProfitability(BaseModel):
    vendor_id: int
    vendor_name: str
    revenue: float
    license_count: int


class RevenueTrendItem(BaseModel):
    period: str
    revenue: float


class RenewalRateItem(BaseModel):
    period: str
    total: int
    renewed: int
    rate: float


class StaffPerformance(BaseModel):
    user_id: int
    user_name: str
    opportunities_won: int
    revenue: float
    tickets_resolved: int
    avg_csat: Optional[float] = None
