from pydantic import BaseModel
from typing import Optional, List


class QuoteItem(BaseModel):
    product_id: int
    quantity: int = 1
    unit_price: Optional[float] = None
    discount_percent: float = 0


class QuoteGenerateRequest(BaseModel):
    opportunity_id: int
    items: List[QuoteItem]
    valid_days: int = 30
    notes: Optional[str] = None


class MultiVendorQuoteRequest(BaseModel):
    customer_id: int
    items: List[QuoteItem]
    valid_days: int = 30
    notes: Optional[str] = None
