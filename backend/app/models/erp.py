from sqlalchemy import Column, Integer, String, Float, Date, DateTime, Text, Boolean, Enum as SAEnum, ForeignKey
from sqlalchemy.sql import func
from app.database import Base
import enum


# ── 회계/재무 ──
class AccountType(str, enum.Enum):
    ASSET = "자산"
    LIABILITY = "부채"
    EQUITY = "자본"
    REVENUE = "수익"
    EXPENSE = "비용"

class TransactionType(str, enum.Enum):
    INCOME = "수입"
    EXPENSE = "지출"
    TRANSFER = "이체"

class Account(Base):
    __tablename__ = "erp_accounts"
    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(20), unique=True, nullable=False)
    name = Column(String(100), nullable=False)
    account_type = Column(SAEnum(AccountType), nullable=False)
    balance = Column(Float, default=0)
    description = Column(Text)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class Transaction(Base):
    __tablename__ = "erp_transactions"
    id = Column(Integer, primary_key=True, index=True)
    date = Column(Date, nullable=False)
    transaction_type = Column(SAEnum(TransactionType), nullable=False)
    account_id = Column(Integer, ForeignKey("erp_accounts.id"))
    amount = Column(Float, nullable=False)
    description = Column(String(500))
    reference = Column(String(100))
    created_by = Column(Integer, ForeignKey("users.id"))
    created_at = Column(DateTime(timezone=True), server_default=func.now())


# ── 인사/HR ──
class Department(str, enum.Enum):
    DEV = "개발팀"
    SALES = "영업팀"
    SUPPORT = "기술지원팀"
    MANAGEMENT = "경영지원팀"
    DESIGN = "디자인팀"

class EmployeeStatus(str, enum.Enum):
    ACTIVE = "재직"
    LEAVE = "휴직"
    RESIGNED = "퇴직"

class Employee(Base):
    __tablename__ = "erp_employees"
    id = Column(Integer, primary_key=True, index=True)
    emp_number = Column(String(20), unique=True, nullable=False)
    name = Column(String(50), nullable=False)
    department = Column(SAEnum(Department), nullable=False)
    position = Column(String(50))
    email = Column(String(100))
    phone = Column(String(20))
    hire_date = Column(Date, nullable=False)
    status = Column(SAEnum(EmployeeStatus), default=EmployeeStatus.ACTIVE)
    salary = Column(Float)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class Attendance(Base):
    __tablename__ = "erp_attendance"
    id = Column(Integer, primary_key=True, index=True)
    employee_id = Column(Integer, ForeignKey("erp_employees.id"))
    date = Column(Date, nullable=False)
    check_in = Column(DateTime(timezone=True))
    check_out = Column(DateTime(timezone=True))
    status = Column(String(20), default="정상")  # 정상, 지각, 조퇴, 결근, 연차
    note = Column(String(200))

class LeaveRequest(Base):
    __tablename__ = "erp_leave_requests"
    id = Column(Integer, primary_key=True, index=True)
    employee_id = Column(Integer, ForeignKey("erp_employees.id"))
    leave_type = Column(String(20))  # 연차, 반차, 병가, 경조
    start_date = Column(Date, nullable=False)
    end_date = Column(Date, nullable=False)
    days = Column(Float)
    reason = Column(String(500))
    status = Column(String(20), default="대기")  # 대기, 승인, 반려
    approved_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


# ── 재고/자재 ──
class InventoryCategory(str, enum.Enum):
    RAW = "원자재"
    PRODUCT = "완제품"
    CONSUMABLE = "소모품"
    EQUIPMENT = "장비"

class InventoryItem(Base):
    __tablename__ = "erp_inventory"
    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(30), unique=True, nullable=False)
    name = Column(String(100), nullable=False)
    category = Column(SAEnum(InventoryCategory), nullable=False)
    quantity = Column(Integer, default=0)
    unit = Column(String(20), default="개")
    unit_price = Column(Float, default=0)
    min_stock = Column(Integer, default=0)
    location = Column(String(100))
    supplier = Column(String(100))
    description = Column(Text)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class InventoryTransaction(Base):
    __tablename__ = "erp_inventory_transactions"
    id = Column(Integer, primary_key=True, index=True)
    item_id = Column(Integer, ForeignKey("erp_inventory.id"))
    transaction_type = Column(String(20))  # 입고, 출고, 조정
    quantity = Column(Integer, nullable=False)
    reference = Column(String(100))
    note = Column(String(500))
    created_by = Column(Integer, ForeignKey("users.id"))
    created_at = Column(DateTime(timezone=True), server_default=func.now())


# ── 구매/발주 ──
class PurchaseStatus(str, enum.Enum):
    DRAFT = "작성중"
    SUBMITTED = "제출"
    APPROVED = "승인"
    ORDERED = "발주"
    RECEIVED = "입고완료"
    CANCELLED = "취소"

class PurchaseOrder(Base):
    __tablename__ = "erp_purchase_orders"
    id = Column(Integer, primary_key=True, index=True)
    po_number = Column(String(30), unique=True, nullable=False)
    supplier = Column(String(100), nullable=False)
    order_date = Column(Date, nullable=False)
    expected_date = Column(Date)
    status = Column(SAEnum(PurchaseStatus), default=PurchaseStatus.DRAFT)
    total_amount = Column(Float, default=0)
    note = Column(Text)
    created_by = Column(Integer, ForeignKey("users.id"))
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class PurchaseOrderItem(Base):
    __tablename__ = "erp_purchase_order_items"
    id = Column(Integer, primary_key=True, index=True)
    po_id = Column(Integer, ForeignKey("erp_purchase_orders.id"))
    item_name = Column(String(100), nullable=False)
    quantity = Column(Integer, nullable=False)
    unit_price = Column(Float, nullable=False)
    total_price = Column(Float)
