from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from datetime import datetime, date


class PwsAccountResponse(BaseModel):
    id: int
    csn: str
    name: str
    customer_id: Optional[int] = None
    industry_group: Optional[str] = None
    segment: Optional[str] = None
    active_seats: int = 0
    seats_purchased: int = 0
    seats_in_use: int = 0
    assigned_rate: Optional[int] = None
    basis_date: Optional[str] = None
    renewal_counter: Optional[int] = None
    risk_category: int = 0
    owner: Optional[str] = None
    city: Optional[str] = None
    county: Optional[str] = None

    class Config:
        from_attributes = True


class PwsOpportunityResponse(BaseModel):
    id: int
    opp_num: str
    csn: str
    company_name: Optional[str] = None
    end_date: Optional[str] = None
    total_qty: int = 0
    renewed_qty: int = 0
    contract_mgr_name: Optional[str] = None
    contract_mgr_email: Optional[str] = None
    owner: Optional[str] = None
    min_rhs: Optional[str] = None

    class Config:
        from_attributes = True


class PwsSyncStatusResponse(BaseModel):
    id: int
    sync_type: str
    started_at: datetime
    finished_at: Optional[datetime] = None
    accounts_created: int = 0
    accounts_updated: int = 0
    opportunities_created: int = 0
    opportunities_updated: int = 0
    error_log: Optional[str] = None


class PwsImportRequest(BaseModel):
    data_path: str = "/data/pws_rag_output"


class JobPostingResponse(BaseModel):
    id: int
    source: str
    company_name: str
    title: str
    duty: Optional[str] = None
    skills: List[str] = []
    location: Optional[str] = None
    career: Optional[str] = None
    posting_url: Optional[str] = None
    keyword_matched: Optional[str] = None
    keyword_category: Optional[str] = None
    matched_customer_id: Optional[int] = None
    crawled_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class JobKeywordResponse(BaseModel):
    id: int
    keyword: str
    category: str
    is_active: bool
    last_crawled: Optional[datetime] = None
    total_found: int = 0

    class Config:
        from_attributes = True


class JobKeywordCreateRequest(BaseModel):
    keyword: str
    category: str = "product"


class MarketSnapshotResponse(BaseModel):
    keyword: str
    snapshot_date: date
    total_count: int
    by_region: Dict[str, int] = {}
    by_company_type: Dict[str, int] = {}
    by_career: Dict[str, int] = {}

    class Config:
        from_attributes = True


class MarketSignalResponse(BaseModel):
    id: int
    signal_type: str
    severity: str
    title: str
    description: Optional[str] = None
    company_name: Optional[str] = None
    customer_id: Optional[int] = None
    related_keywords: List[str] = []
    is_read: bool
    is_actioned: bool
    created_at: datetime

    class Config:
        from_attributes = True


class MarketTrendItem(BaseModel):
    date: str
    keyword: str
    count: int


class CompetitorRatioItem(BaseModel):
    name: str
    count: int
    percentage: float


class MarketOverviewResponse(BaseModel):
    total_postings: int = 0
    autodesk_postings: int = 0
    competitor_postings: int = 0
    new_prospects: int = 0
    signals_unread: int = 0
    trends: List[MarketTrendItem] = []
    competitor_ratio: List[CompetitorRatioItem] = []
    top_hiring_companies: List[Dict[str, Any]] = []
    region_distribution: Dict[str, int] = {}


class JobplanetCompanyResponse(BaseModel):
    id: int
    company_name: str
    customer_id: Optional[int] = None
    overall_rating: Optional[float] = None
    ceo_approval: Optional[float] = None
    salary_satisfaction: Optional[float] = None
    work_life_balance: Optional[float] = None
    career_growth: Optional[float] = None
    average_salary: Optional[int] = None
    review_count: int = 0

    class Config:
        from_attributes = True


class ProspectPosting(BaseModel):
    title: str
    url: str
    keyword: str
    location: str = ""
    career: str = ""


class ProspectResponse(BaseModel):
    signal_id: Optional[int] = None
    company_name: str
    source: str
    postings_count: int = 0
    keywords: List[str] = []
    locations: List[str] = []
    signal_type: str = "new_prospect"
    confidence_score: float = 0.0
    # 상세 정보
    postings: List[ProspectPosting] = []
    employee_count: Optional[int] = None
    jobplanet_rating: Optional[float] = None
    jobplanet_url: Optional[str] = None
    industry_hint: Optional[str] = None  # 키워드 기반 업종 추론


class DashboardMarketWidget(BaseModel):
    today_new_postings: int = 0
    autodesk_demand_trend: str = "stable"
    competitor_alert_count: int = 0
    top_signal: Optional[MarketSignalResponse] = None
    weekly_trend: List[Dict[str, Any]] = []
