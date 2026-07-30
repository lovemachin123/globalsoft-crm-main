from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime


class TechSupportTicketResponse(BaseModel):
    id: int
    company_name: Optional[str] = None
    sales_rep: Optional[str] = None
    category: Optional[str] = None
    product_name: Optional[str] = None
    description: Optional[str] = None
    created_date: Optional[datetime] = None
    completed_date: Optional[datetime] = None
    checklist_count: int = 0

    class Config:
        from_attributes = True


class TechSupportTicketList(BaseModel):
    items: List[TechSupportTicketResponse]
    total: int
    page: int
    page_size: int


class SuggestItem(BaseModel):
    text: str
    type: str  # company, product, category, keyword
    score: float = 0.0


class SuggestResponse(BaseModel):
    suggestions: List[SuggestItem]


class CategoryStat(BaseModel):
    name: str
    count: int


class MonthStat(BaseModel):
    month: str
    count: int


class TechSupportStats(BaseModel):
    total_tickets: int
    avg_resolution_days: Optional[float] = None
    by_category: List[CategoryStat]
    by_product: List[CategoryStat]
    by_sales_rep: List[CategoryStat]
    by_month: List[MonthStat]


class TechSupportFilters(BaseModel):
    company_names: List[str]
    sales_reps: List[str]
    categories: List[str]
    product_names: List[str]
