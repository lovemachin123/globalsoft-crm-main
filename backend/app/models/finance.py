from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Text, Numeric
from sqlalchemy.sql import func
from app.database import Base


class PricingHistory(Base):
    __tablename__ = "pricing_history"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    old_price = Column(Numeric(12, 2))
    new_price = Column(Numeric(12, 2))
    change_percentage = Column(Numeric(5, 2))
    effective_date = Column(DateTime(timezone=True))
    notes = Column(Text)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class Profitability(Base):
    __tablename__ = "profitability"

    id = Column(Integer, primary_key=True, index=True)
    customer_id = Column(Integer, ForeignKey("customers.id"), nullable=False)
    period = Column(String(7), nullable=False)  # YYYY-MM
    revenue = Column(Numeric(15, 2), default=0)
    cost_of_goods = Column(Numeric(15, 2), default=0)
    support_cost = Column(Numeric(15, 2), default=0)
    net_profit = Column(Numeric(15, 2), default=0)
    margin_percentage = Column(Numeric(5, 2), default=0)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
