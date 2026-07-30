from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Text, Numeric, Enum as SAEnum
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base
import enum


class OpportunityStage(str, enum.Enum):
    lead = "lead"
    contact = "contact"
    proposal = "proposal"
    negotiation = "negotiation"
    won = "won"
    renewal = "renewal"


class OpportunitySource(str, enum.Enum):
    manual = "manual"
    auto_renewal = "auto_renewal"
    auto_ticket = "auto_ticket"
    cross_sell = "cross_sell"
    up_sell = "up_sell"
    pws_import = "pws_import"
    jobkorea_prospect = "jobkorea_prospect"
    jobkorea_cross_sell = "jobkorea_cross_sell"
    jobkorea_competitor = "jobkorea_competitor"
    jobplanet_signal = "jobplanet_signal"


class ActivityType(str, enum.Enum):
    call = "call"
    email = "email"
    meeting = "meeting"
    note = "note"
    demo = "demo"


class Opportunity(Base):
    __tablename__ = "opportunities"

    id = Column(Integer, primary_key=True, index=True)
    customer_id = Column(Integer, ForeignKey("customers.id"), nullable=False)
    title = Column(String(300), nullable=False)
    description = Column(Text)
    stage = Column(SAEnum(OpportunityStage), default=OpportunityStage.lead)
    amount = Column(Numeric(15, 2), default=0)
    expected_close_date = Column(DateTime(timezone=True))
    probability = Column(Integer, default=0)
    assigned_to = Column(Integer, ForeignKey("users.id"), nullable=True)
    source = Column(SAEnum(OpportunitySource), default=OpportunitySource.manual)
    competitor_info = Column(Text)
    notes = Column(Text)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    closed_at = Column(DateTime(timezone=True), nullable=True)

    customer = relationship("Customer", back_populates="opportunities")
    assigned_user = relationship("User", foreign_keys=[assigned_to])
    activities = relationship("Activity", back_populates="opportunity", cascade="all, delete-orphan")


class Activity(Base):
    __tablename__ = "activities"

    id = Column(Integer, primary_key=True, index=True)
    opportunity_id = Column(Integer, ForeignKey("opportunities.id", ondelete="CASCADE"), nullable=True)
    customer_id = Column(Integer, ForeignKey("customers.id"), nullable=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    activity_type = Column(SAEnum(ActivityType), nullable=False)
    subject = Column(String(300))
    description = Column(Text)
    activity_date = Column(DateTime(timezone=True), server_default=func.now())
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    opportunity = relationship("Opportunity", back_populates="activities")
    customer = relationship("Customer")
    user = relationship("User")
