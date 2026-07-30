from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Text, Numeric, JSON, Enum as SAEnum, Boolean, Computed
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base
import enum


class LicenseStatus(str, enum.Enum):
    active = "active"
    expired = "expired"
    pending = "pending"
    cancelled = "cancelled"


class LicenseAction(str, enum.Enum):
    created = "created"
    renewed = "renewed"
    transferred = "transferred"
    upgraded = "upgraded"
    cancelled = "cancelled"


class License(Base):
    __tablename__ = "licenses"

    id = Column(Integer, primary_key=True, index=True)
    customer_id = Column(Integer, ForeignKey("customers.id"), nullable=False)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    vendor_id = Column(Integer, ForeignKey("vendors.id"), nullable=False)
    license_type = Column(String(50))
    license_key = Column(String(500))
    quantity_purchased = Column(Integer, default=1)
    quantity_used = Column(Integer, default=0)
    purchase_date = Column(DateTime(timezone=True))
    start_date = Column(DateTime(timezone=True))
    expiry_date = Column(DateTime(timezone=True))
    renewal_price = Column(Numeric(12, 2))
    vendor_order_number = Column(String(100))
    internal_order_number = Column(String(100))
    status = Column(SAEnum(LicenseStatus), default=LicenseStatus.active)
    version = Column(String(50))
    upgrade_available = Column(Boolean, default=False)
    notes = Column(Text)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    customer = relationship("Customer", back_populates="licenses")
    product = relationship("Product")
    vendor = relationship("Vendor")
    history = relationship("LicenseHistory", back_populates="license", cascade="all, delete-orphan")

    @property
    def quantity_surplus(self):
        return self.quantity_purchased - self.quantity_used


class LicenseHistory(Base):
    __tablename__ = "license_history"

    id = Column(Integer, primary_key=True, index=True)
    license_id = Column(Integer, ForeignKey("licenses.id", ondelete="CASCADE"), nullable=False)
    action = Column(SAEnum(LicenseAction), nullable=False)
    details = Column(JSON)
    performed_by = Column(String(100))
    performed_at = Column(DateTime(timezone=True), server_default=func.now())

    license = relationship("License", back_populates="history")
