from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Text, JSON, Enum as SAEnum, Float, Boolean, Date
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base
import enum


class KeywordCategory(str, enum.Enum):
    product = "product"
    competitor = "competitor"
    skill = "skill"


class MatchStatus(str, enum.Enum):
    auto_matched = "auto_matched"
    confirmed = "confirmed"
    rejected = "rejected"
    new_prospect = "new_prospect"


class SignalType(str, enum.Enum):
    cross_sell = "cross_sell"
    churn_risk = "churn_risk"
    new_prospect = "new_prospect"
    expansion = "expansion"
    competitor_threat = "competitor_threat"


class PwsAccount(Base):
    __tablename__ = "pws_accounts"

    id = Column(Integer, primary_key=True, index=True)
    csn = Column(String(20), unique=True, nullable=False, index=True)
    customer_id = Column(Integer, ForeignKey("customers.id"), nullable=True)
    name = Column(String(200), nullable=False)
    website = Column(String(255))
    industry_group = Column(String(20))
    industry_segment = Column(String(100))
    segment = Column(String(50))
    state_province = Column(String(100))
    county = Column(String(100))
    city = Column(String(100))
    postal = Column(String(20))
    phone_number = Column(String(50))
    status = Column(String(30))
    active_seats = Column(Integer, default=0)
    seats_purchased = Column(Integer, default=0)
    users_assigned = Column(Integer, default=0)
    seats_in_use = Column(Integer, default=0)
    active_subscription_count = Column(Integer, default=0)
    subscription_count = Column(Integer, default=0)
    total_contracts = Column(Integer, default=0)
    basis_date = Column(String(20))
    renewal_counter = Column(Integer)
    risk_category = Column(Integer, default=0)
    owner = Column(String(50))
    cs_metrics = Column(String(50))
    sales_metrics = Column(String(50))
    coverage = Column(String(50))
    assigned_rate = Column(Integer)
    note = Column(Text)
    subs_text = Column(Text)
    raw_data = Column(JSON)
    synced_at = Column(DateTime(timezone=True), server_default=func.now())

    customer = relationship("Customer", foreign_keys=[customer_id])
    opportunities = relationship("PwsOpportunity", back_populates="account")


class PwsOpportunity(Base):
    __tablename__ = "pws_opportunities"

    id = Column(Integer, primary_key=True, index=True)
    opp_num = Column(String(30), unique=True, nullable=False, index=True)
    csn = Column(String(20), ForeignKey("pws_accounts.csn"), nullable=False)
    company_name = Column(String(200))
    city = Column(String(100))
    country = Column(String(50))
    status = Column(String(20))
    opportunity_type = Column(String(30))
    end_date = Column(String(20))
    total_qty = Column(Integer, default=0)
    renewed_qty = Column(Integer, default=0)
    contract_type = Column(String(30))
    contract_term = Column(String(30))
    contract_number = Column(String(50))
    contract_mgr_name = Column(String(100))
    contract_mgr_email = Column(String(255))
    contract_mgr_phone = Column(String(50))
    owner = Column(String(50))
    min_rhs = Column(String(20))
    last_modified = Column(String(50))
    note = Column(Text)
    raw_data = Column(JSON)
    opportunity_id = Column(Integer, ForeignKey("opportunities.id"), nullable=True)
    synced_at = Column(DateTime(timezone=True), server_default=func.now())

    account = relationship("PwsAccount", back_populates="opportunities")
    crm_opportunity = relationship("Opportunity", foreign_keys=[opportunity_id])


class PwsSyncLog(Base):
    __tablename__ = "pws_sync_logs"

    id = Column(Integer, primary_key=True, index=True)
    sync_type = Column(String(20))
    started_at = Column(DateTime(timezone=True), server_default=func.now())
    finished_at = Column(DateTime(timezone=True))
    accounts_created = Column(Integer, default=0)
    accounts_updated = Column(Integer, default=0)
    opportunities_created = Column(Integer, default=0)
    opportunities_updated = Column(Integer, default=0)
    error_log = Column(Text)


class JobPosting(Base):
    __tablename__ = "job_postings"

    id = Column(Integer, primary_key=True, index=True)
    source = Column(String(20), default="jobkorea")
    external_id = Column(String(100), index=True)
    company_name = Column(String(200), index=True)
    title = Column(String(500))
    duty = Column(String(200))
    skills = Column(JSON, default=lambda: [])
    location = Column(String(200))
    career = Column(String(100))
    education = Column(String(100))
    salary_range = Column(String(100))
    employment_type = Column(String(50))
    posting_url = Column(String(500))
    posted_at = Column(DateTime(timezone=True))
    expires_at = Column(DateTime(timezone=True))
    crawled_at = Column(DateTime(timezone=True), server_default=func.now())
    matched_customer_id = Column(Integer, ForeignKey("customers.id"), nullable=True)
    matched_pws_csn = Column(String(20), nullable=True)
    keyword_matched = Column(String(100))
    keyword_category = Column(SAEnum(KeywordCategory), nullable=True)
    contact_name = Column(String(100))
    contact_dept = Column(String(100))
    contact_phone = Column(String(100))
    contact_mobile = Column(String(100))
    contact_email = Column(String(200))
    company_type = Column(String(100))
    employee_count = Column(String(50))
    established = Column(String(50))
    homepage = Column(String(300))

    customer = relationship("Customer", foreign_keys=[matched_customer_id])


class JobKeywordTracker(Base):
    __tablename__ = "job_keyword_trackers"

    id = Column(Integer, primary_key=True, index=True)
    keyword = Column(String(100), unique=True, nullable=False)
    category = Column(SAEnum(KeywordCategory), nullable=False)
    is_active = Column(Boolean, default=True)
    last_crawled = Column(DateTime(timezone=True))
    total_found = Column(Integer, default=0)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class JobMarketSnapshot(Base):
    __tablename__ = "job_market_snapshots"

    id = Column(Integer, primary_key=True, index=True)
    keyword = Column(String(100), index=True)
    snapshot_date = Column(Date, index=True)
    total_count = Column(Integer, default=0)
    by_region = Column(JSON, default=lambda: {})
    by_company_type = Column(JSON, default=lambda: {})
    by_career = Column(JSON, default=lambda: {})
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class MarketSignal(Base):
    __tablename__ = "market_signals"

    id = Column(Integer, primary_key=True, index=True)
    signal_type = Column(SAEnum(SignalType), nullable=False)
    severity = Column(String(20), default="medium")
    title = Column(String(300))
    description = Column(Text)
    company_name = Column(String(200))
    customer_id = Column(Integer, ForeignKey("customers.id"), nullable=True)
    pws_csn = Column(String(20), nullable=True)
    related_keywords = Column(JSON, default=lambda: [])
    related_postings = Column(JSON, default=lambda: [])
    is_read = Column(Boolean, default=False)
    is_actioned = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    customer = relationship("Customer", foreign_keys=[customer_id])


class JobplanetCompany(Base):
    __tablename__ = "jobplanet_companies"

    id = Column(Integer, primary_key=True, index=True)
    company_name = Column(String(200), index=True)
    customer_id = Column(Integer, ForeignKey("customers.id"), nullable=True)
    pws_csn = Column(String(20), nullable=True)
    overall_rating = Column(Float)
    ceo_approval = Column(Float)
    recommend_to_friend = Column(Float)
    salary_satisfaction = Column(Float)
    work_life_balance = Column(Float)
    career_growth = Column(Float)
    corporate_culture = Column(Float)
    average_salary = Column(Integer)
    employee_count_estimate = Column(Integer)
    review_count = Column(Integer, default=0)
    interview_count = Column(Integer, default=0)
    jobplanet_url = Column(String(500))
    last_crawled = Column(DateTime(timezone=True))
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    customer = relationship("Customer", foreign_keys=[customer_id])
