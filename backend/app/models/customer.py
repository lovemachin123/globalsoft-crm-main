from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey, Text, JSON, Enum as SAEnum, Float
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base
import enum


class CustomerGrade(str, enum.Enum):
    VIP = "VIP"
    일반 = "일반"
    잠재 = "잠재"


class ContactType(str, enum.Enum):
    영업 = "영업"
    기술 = "기술"
    계약 = "계약"


class Customer(Base):
    __tablename__ = "customers"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False, index=True)
    business_number = Column(String(20), unique=True, nullable=True)
    industry = Column(String(100))
    employee_count = Column(Integer)
    grade = Column(SAEnum(CustomerGrade), default=CustomerGrade.일반)
    address = Column(String(500))
    phone = Column(String(20))
    email = Column(String(255))
    website = Column(String(255))
    notes = Column(Text)
    churn_score = Column(Float, nullable=True)
    lead_score = Column(Float, nullable=True)
    score_updated_at = Column(DateTime(timezone=True), nullable=True)
    segment_tags = Column(JSON, default=lambda: [])
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    contacts = relationship("Contact", back_populates="customer", cascade="all, delete-orphan")
    licenses = relationship("License", back_populates="customer")
    opportunities = relationship("Opportunity", back_populates="customer")
    tickets = relationship("SupportTicket", back_populates="customer")


class Contact(Base):
    __tablename__ = "contacts"

    id = Column(Integer, primary_key=True, index=True)
    customer_id = Column(Integer, ForeignKey("customers.id", ondelete="CASCADE"), nullable=False)
    name = Column(String(100), nullable=False)
    email = Column(String(255))
    phone = Column(String(20))
    position = Column(String(100))
    department = Column(String(100))
    contact_type = Column(SAEnum(ContactType), default=ContactType.영업)
    is_primary = Column(Boolean, default=False)
    is_active = Column(Boolean, default=True)
    left_company = Column(Boolean, default=False)
    left_at = Column(DateTime(timezone=True), nullable=True)
    notes = Column(Text)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    customer = relationship("Customer", back_populates="contacts")
