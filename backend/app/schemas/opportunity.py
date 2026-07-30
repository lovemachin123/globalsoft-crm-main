from pydantic import BaseModel
from typing import Optional, List, Dict
from datetime import datetime


class ActivityBase(BaseModel):
    activity_type: str
    subject: Optional[str] = None
    description: Optional[str] = None
    activity_date: Optional[datetime] = None


class ActivityCreate(ActivityBase):
    customer_id: Optional[int] = None


class ActivityResponse(ActivityBase):
    id: int
    opportunity_id: Optional[int] = None
    customer_id: Optional[int] = None
    user_id: int
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class OpportunityBase(BaseModel):
    customer_id: int
    title: str
    description: Optional[str] = None
    stage: str = "lead"
    amount: float = 0
    expected_close_date: Optional[datetime] = None
    probability: int = 0
    assigned_to: Optional[int] = None
    source: str = "manual"
    competitor_info: Optional[str] = None
    notes: Optional[str] = None


class OpportunityCreate(OpportunityBase):
    pass


class OpportunityUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    stage: Optional[str] = None
    amount: Optional[float] = None
    expected_close_date: Optional[datetime] = None
    probability: Optional[int] = None
    assigned_to: Optional[int] = None
    source: Optional[str] = None
    competitor_info: Optional[str] = None
    notes: Optional[str] = None


class StageUpdate(BaseModel):
    stage: str


class OpportunityResponse(OpportunityBase):
    id: int
    closed_at: Optional[datetime] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    customer_name: Optional[str] = None
    assigned_user_name: Optional[str] = None

    class Config:
        from_attributes = True


class PipelineStage(BaseModel):
    stage: str
    count: int
    total_amount: float
    opportunities: List[OpportunityResponse]


class PipelineResponse(BaseModel):
    stages: List[PipelineStage]
    total_value: float


class CrossSellSuggestion(BaseModel):
    customer_id: int
    customer_name: str
    suggestion_type: str
    product_name: str
    reason: str
