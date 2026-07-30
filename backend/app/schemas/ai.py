from pydantic import BaseModel
from typing import Optional, List


class CustomerBriefingRequest(BaseModel):
    customer_id: int


class RenewalScriptRequest(BaseModel):
    license_id: int


class ChurnRiskRequest(BaseModel):
    customer_id: int


class CrossSellRequest(BaseModel):
    customer_id: int


class PortfolioGapRequest(BaseModel):
    customer_id: int


class EmailDraftRequest(BaseModel):
    customer_id: int
    purpose: str
    tone: str = "professional"


class TicketClassifyRequest(BaseModel):
    title: str
    description: str


class MonthlyReportRequest(BaseModel):
    period: str  # YYYY-MM


class AIResponse(BaseModel):
    content: str
    model: Optional[str] = None
    metadata: Optional[dict] = None


class AISettingsResponse(BaseModel):
    llm_base_url: str
    llm_model: str


class AISettingsUpdate(BaseModel):
    llm_base_url: Optional[str] = None
    llm_model: Optional[str] = None


class LlmProviderResponse(BaseModel):
    id: int
    name: str
    provider_type: str
    api_base_url: str
    api_key_set: bool = False
    model: str
    is_active: bool
    is_default: bool

    class Config:
        from_attributes = True


class LlmProviderCreate(BaseModel):
    name: str
    provider_type: str
    api_base_url: str
    api_key: str = ""
    model: str
    is_active: bool = True


class LlmProviderUpdate(BaseModel):
    name: Optional[str] = None
    provider_type: Optional[str] = None
    api_base_url: Optional[str] = None
    api_key: Optional[str] = None
    model: Optional[str] = None
    is_active: Optional[bool] = None
    is_default: Optional[bool] = None


class LlmProviderTestRequest(BaseModel):
    provider_id: int
