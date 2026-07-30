from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime


class TicketCommentBase(BaseModel):
    content: str
    is_internal: bool = False


class TicketCommentCreate(TicketCommentBase):
    pass


class TicketCommentResponse(TicketCommentBase):
    id: int
    ticket_id: int
    user_id: int
    user_name: Optional[str] = None
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class TicketBase(BaseModel):
    customer_id: int
    contact_id: Optional[int] = None
    product_id: Optional[int] = None
    assigned_to: Optional[int] = None
    title: str
    description: Optional[str] = None
    priority: str = "medium"
    status: str = "open"
    category: Optional[str] = None


class TicketCreate(TicketBase):
    pass


class TicketUpdate(BaseModel):
    contact_id: Optional[int] = None
    product_id: Optional[int] = None
    assigned_to: Optional[int] = None
    title: Optional[str] = None
    description: Optional[str] = None
    priority: Optional[str] = None
    status: Optional[str] = None
    category: Optional[str] = None
    csat_score: Optional[int] = None


class TicketResponse(TicketBase):
    id: int
    sla_response_due: Optional[datetime] = None
    sla_resolve_due: Optional[datetime] = None
    responded_at: Optional[datetime] = None
    resolved_at: Optional[datetime] = None
    csat_score: Optional[int] = None
    sentiment_score: Optional[float] = None
    sentiment_label: Optional[str] = None
    detected_keywords: Optional[list] = []
    auto_converted_opportunity_id: Optional[int] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    customer_name: Optional[str] = None
    assigned_user_name: Optional[str] = None

    class Config:
        from_attributes = True


class TicketStats(BaseModel):
    total: int
    open: int
    in_progress: int
    waiting: int
    resolved: int
    closed: int
    avg_csat: Optional[float] = None
    sla_breach_count: int = 0
