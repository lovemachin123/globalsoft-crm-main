from sqlalchemy import Column, Integer, String, DateTime, Text, Index
from sqlalchemy.sql import func
from app.database import Base


class TechSupportTicket(Base):
    __tablename__ = "tech_support_tickets"

    id = Column(Integer, primary_key=True, index=True)
    company_name = Column(String(200), nullable=True, index=True)
    sales_rep = Column(String(100), nullable=True, index=True)
    category = Column(String(200), nullable=True, index=True)
    product_name = Column(String(200), nullable=True, index=True)
    description = Column(Text, nullable=True)
    created_date = Column(DateTime(timezone=True), nullable=True)
    completed_date = Column(DateTime(timezone=True), nullable=True)
    checklist_count = Column(Integer, default=0)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    __table_args__ = (
        Index("ix_tech_support_trgm_company", "company_name", postgresql_using="gin",
              postgresql_ops={"company_name": "gin_trgm_ops"}),
        Index("ix_tech_support_trgm_product", "product_name", postgresql_using="gin",
              postgresql_ops={"product_name": "gin_trgm_ops"}),
        Index("ix_tech_support_trgm_category", "category", postgresql_using="gin",
              postgresql_ops={"category": "gin_trgm_ops"}),
        Index("ix_tech_support_trgm_description", "description", postgresql_using="gin",
              postgresql_ops={"description": "gin_trgm_ops"}),
    )


class TechSupportKeyword(Base):
    __tablename__ = "tech_support_keywords"

    id = Column(Integer, primary_key=True, index=True)
    keyword = Column(String(200), nullable=False, index=True)
    mapped_category = Column(String(200), nullable=True)
    mapped_product = Column(String(200), nullable=True)
    priority = Column(Integer, default=0)

    __table_args__ = (
        Index("ix_tech_keyword_trgm", "keyword", postgresql_using="gin",
              postgresql_ops={"keyword": "gin_trgm_ops"}),
    )
