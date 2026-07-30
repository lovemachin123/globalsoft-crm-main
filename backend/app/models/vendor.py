from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey, Text, Numeric, Enum as SAEnum
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base
import enum


class PartnerGrade(str, enum.Enum):
    Gold = "Gold"
    Silver = "Silver"
    Bronze = "Bronze"
    Standard = "Standard"


class LicenseType(str, enum.Enum):
    subscription = "subscription"
    perpetual = "perpetual"
    volume = "volume"
    enterprise = "enterprise"


class Vendor(Base):
    __tablename__ = "vendors"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False, index=True)
    code = Column(String(50), unique=True)
    website = Column(String(255))
    portal_url = Column(String(255))
    partner_grade = Column(SAEnum(PartnerGrade), default=PartnerGrade.Standard)
    contract_terms = Column(Text)
    contact_name = Column(String(100))
    contact_email = Column(String(255))
    contact_phone = Column(String(20))
    notes = Column(Text)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    products = relationship("Product", back_populates="vendor", cascade="all, delete-orphan")


class Product(Base):
    __tablename__ = "products"

    id = Column(Integer, primary_key=True, index=True)
    vendor_id = Column(Integer, ForeignKey("vendors.id", ondelete="CASCADE"), nullable=False)
    name = Column(String(200), nullable=False)
    code = Column(String(50))
    category = Column(String(100))
    license_type = Column(SAEnum(LicenseType), default=LicenseType.subscription)
    base_price = Column(Numeric(12, 2), default=0)
    description = Column(Text)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    vendor = relationship("Vendor", back_populates="products")
