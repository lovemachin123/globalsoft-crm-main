from fastapi import APIRouter, Depends, HTTPException, Query, Body
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, update, delete, and_, desc
from typing import Optional, List
from pydantic import BaseModel
from datetime import date, datetime
import json

from app.database import get_db
from app.auth import get_current_user
from app.models import User
from app.models.erp import (
    Account, Transaction, AccountType, TransactionType,
    Employee, Attendance, LeaveRequest, Department, EmployeeStatus,
    InventoryItem, InventoryTransaction, InventoryCategory,
    PurchaseOrder, PurchaseOrderItem, PurchaseStatus,
)

router = APIRouter(prefix="/api/erp", tags=["erp"])


# ════════════════════════════════════════
# 회계/재무
# ════════════════════════════════════════
class AccountCreate(BaseModel):
    code: str
    name: str
    account_type: str
    balance: float = 0
    description: str = ""

class TransactionCreate(BaseModel):
    date: date
    transaction_type: str
    account_id: int
    amount: float
    description: str = ""
    reference: str = ""

@router.get("/accounts")
async def list_accounts(
    account_type: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    q = select(Account).where(Account.is_active == True)
    if account_type:
        q = q.where(Account.account_type == account_type)
    q = q.order_by(Account.code)
    result = await db.execute(q)
    rows = result.scalars().all()
    return [{"id": r.id, "code": r.code, "name": r.name, "account_type": r.account_type.value if r.account_type else "",
             "balance": r.balance, "description": r.description} for r in rows]

@router.post("/accounts")
async def create_account(data: AccountCreate, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    acc = Account(code=data.code, name=data.name, account_type=data.account_type, balance=data.balance, description=data.description)
    db.add(acc)
    await db.flush()
    return {"id": acc.id, "message": "생성 완료"}

@router.get("/transactions")
async def list_transactions(
    account_id: Optional[int] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    page: int = 1, size: int = 20,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    q = select(Transaction).order_by(desc(Transaction.date), desc(Transaction.id))
    if account_id:
        q = q.where(Transaction.account_id == account_id)
    if start_date:
        q = q.where(Transaction.date >= start_date)
    if end_date:
        q = q.where(Transaction.date <= end_date)

    count_q = select(func.count()).select_from(q.subquery())
    total = (await db.execute(count_q)).scalar() or 0
    result = await db.execute(q.offset((page - 1) * size).limit(size))
    rows = result.scalars().all()

    return {
        "items": [{"id": r.id, "date": r.date.isoformat(), "transaction_type": r.transaction_type.value if r.transaction_type else "",
                    "account_id": r.account_id, "amount": r.amount, "description": r.description, "reference": r.reference} for r in rows],
        "total": total, "page": page, "pages": (total + size - 1) // size
    }

@router.post("/transactions")
async def create_transaction(data: TransactionCreate, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    txn = Transaction(date=data.date, transaction_type=data.transaction_type, account_id=data.account_id,
                       amount=data.amount, description=data.description, reference=data.reference, created_by=user.id)
    db.add(txn)
    # 잔액 업데이트
    acc = await db.get(Account, data.account_id)
    if acc:
        if data.transaction_type in ("수입", TransactionType.INCOME):
            acc.balance = (acc.balance or 0) + data.amount
        else:
            acc.balance = (acc.balance or 0) - data.amount
    await db.flush()
    return {"id": txn.id, "message": "등록 완료"}


# ════════════════════════════════════════
# 인사/HR
# ════════════════════════════════════════
class EmployeeCreate(BaseModel):
    emp_number: str
    name: str
    department: str
    position: str = ""
    email: str = ""
    phone: str = ""
    hire_date: date
    salary: float = 0

class LeaveRequestCreate(BaseModel):
    employee_id: int
    leave_type: str
    start_date: date
    end_date: date
    days: float
    reason: str = ""

@router.get("/employees")
async def list_employees(
    department: Optional[str] = None,
    status: Optional[str] = None,
    search: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    q = select(Employee).order_by(Employee.emp_number)
    if department:
        q = q.where(Employee.department == department)
    if status:
        q = q.where(Employee.status == status)
    if search:
        q = q.where(Employee.name.ilike(f"%{search}%"))
    result = await db.execute(q)
    rows = result.scalars().all()
    return [{"id": r.id, "emp_number": r.emp_number, "name": r.name,
             "department": r.department.value if r.department else "",
             "position": r.position, "email": r.email, "phone": r.phone,
             "hire_date": r.hire_date.isoformat() if r.hire_date else "",
             "status": r.status.value if r.status else "",
             "salary": r.salary} for r in rows]

@router.post("/employees")
async def create_employee(data: EmployeeCreate, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    emp = Employee(**data.model_dump())
    db.add(emp)
    await db.flush()
    return {"id": emp.id, "message": "등록 완료"}

@router.put("/employees/{emp_id}")
async def update_employee(emp_id: int, data: dict = Body(...), db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    emp = await db.get(Employee, emp_id)
    if not emp:
        raise HTTPException(404, "직원을 찾을 수 없습니다")
    for k, v in data.items():
        if hasattr(emp, k):
            setattr(emp, k, v)
    await db.flush()
    return {"message": "수정 완료"}

@router.get("/attendance")
async def list_attendance(
    employee_id: Optional[int] = None,
    date_val: Optional[date] = Query(None, alias="date"),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    q = select(Attendance).order_by(desc(Attendance.date))
    if employee_id:
        q = q.where(Attendance.employee_id == employee_id)
    if date_val:
        q = q.where(Attendance.date == date_val)
    result = await db.execute(q.limit(100))
    rows = result.scalars().all()
    return [{"id": r.id, "employee_id": r.employee_id, "date": r.date.isoformat(),
             "check_in": r.check_in.isoformat() if r.check_in else None,
             "check_out": r.check_out.isoformat() if r.check_out else None,
             "status": r.status, "note": r.note} for r in rows]

@router.get("/leaves")
async def list_leaves(
    status: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    q = select(LeaveRequest).order_by(desc(LeaveRequest.created_at))
    if status:
        q = q.where(LeaveRequest.status == status)
    result = await db.execute(q.limit(100))
    rows = result.scalars().all()
    return [{"id": r.id, "employee_id": r.employee_id, "leave_type": r.leave_type,
             "start_date": r.start_date.isoformat(), "end_date": r.end_date.isoformat(),
             "days": r.days, "reason": r.reason, "status": r.status} for r in rows]

@router.post("/leaves")
async def create_leave(data: LeaveRequestCreate, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    lr = LeaveRequest(**data.model_dump())
    db.add(lr)
    await db.flush()
    return {"id": lr.id, "message": "신청 완료"}

@router.put("/leaves/{leave_id}/approve")
async def approve_leave(leave_id: int, action: str = Body("승인", embed=True), db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    lr = await db.get(LeaveRequest, leave_id)
    if not lr:
        raise HTTPException(404)
    lr.status = action
    lr.approved_by = user.id
    await db.flush()
    return {"message": f"{action} 완료"}


# ════════════════════════════════════════
# 재고/자재
# ════════════════════════════════════════
class InventoryItemCreate(BaseModel):
    code: str
    name: str
    category: str
    quantity: int = 0
    unit: str = "개"
    unit_price: float = 0
    min_stock: int = 0
    location: str = ""
    supplier: str = ""
    description: str = ""

class InventoryTxnCreate(BaseModel):
    item_id: int
    transaction_type: str  # 입고, 출고, 조정
    quantity: int
    reference: str = ""
    note: str = ""

@router.get("/inventory")
async def list_inventory(
    category: Optional[str] = None,
    search: Optional[str] = None,
    low_stock: bool = False,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    q = select(InventoryItem).order_by(InventoryItem.code)
    if category:
        q = q.where(InventoryItem.category == category)
    if search:
        q = q.where(InventoryItem.name.ilike(f"%{search}%"))
    result = await db.execute(q)
    rows = result.scalars().all()
    items = [{"id": r.id, "code": r.code, "name": r.name,
              "category": r.category.value if r.category else "",
              "quantity": r.quantity, "unit": r.unit, "unit_price": r.unit_price,
              "min_stock": r.min_stock, "location": r.location, "supplier": r.supplier,
              "total_value": (r.quantity or 0) * (r.unit_price or 0),
              "is_low": (r.quantity or 0) <= (r.min_stock or 0)} for r in rows]
    if low_stock:
        items = [i for i in items if i["is_low"]]
    return items

@router.post("/inventory")
async def create_inventory_item(data: InventoryItemCreate, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    item = InventoryItem(**data.model_dump())
    db.add(item)
    await db.flush()
    return {"id": item.id, "message": "등록 완료"}

@router.post("/inventory/transaction")
async def create_inventory_txn(data: InventoryTxnCreate, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    item = await db.get(InventoryItem, data.item_id)
    if not item:
        raise HTTPException(404, "품목을 찾을 수 없습니다")
    txn = InventoryTransaction(item_id=data.item_id, transaction_type=data.transaction_type,
                                quantity=data.quantity, reference=data.reference, note=data.note, created_by=user.id)
    db.add(txn)
    if data.transaction_type == "입고":
        item.quantity = (item.quantity or 0) + data.quantity
    elif data.transaction_type == "출고":
        item.quantity = (item.quantity or 0) - data.quantity
    else:
        item.quantity = data.quantity
    await db.flush()
    return {"message": "처리 완료", "new_quantity": item.quantity}


# ════════════════════════════════════════
# 구매/발주
# ════════════════════════════════════════
class POCreate(BaseModel):
    supplier: str
    order_date: date
    expected_date: Optional[date] = None
    note: str = ""
    items: list = []

@router.get("/purchase-orders")
async def list_purchase_orders(
    status: Optional[str] = None,
    page: int = 1, size: int = 20,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    q = select(PurchaseOrder).order_by(desc(PurchaseOrder.created_at))
    if status:
        q = q.where(PurchaseOrder.status == status)
    count_q = select(func.count()).select_from(q.subquery())
    total = (await db.execute(count_q)).scalar() or 0
    result = await db.execute(q.offset((page - 1) * size).limit(size))
    rows = result.scalars().all()
    return {
        "items": [{"id": r.id, "po_number": r.po_number, "supplier": r.supplier,
                    "order_date": r.order_date.isoformat(), "expected_date": r.expected_date.isoformat() if r.expected_date else None,
                    "status": r.status.value if r.status else "", "total_amount": r.total_amount, "note": r.note} for r in rows],
        "total": total, "page": page, "pages": (total + size - 1) // size
    }

@router.post("/purchase-orders")
async def create_purchase_order(data: POCreate, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    # 발주번호 자동생성
    today = date.today()
    po_number = f"PO-{today.strftime('%Y%m%d')}-{today.microsecond:04d}"
    total = sum(i.get("quantity", 0) * i.get("unit_price", 0) for i in data.items)
    po = PurchaseOrder(po_number=po_number, supplier=data.supplier, order_date=data.order_date,
                        expected_date=data.expected_date, total_amount=total, note=data.note, created_by=user.id)
    db.add(po)
    await db.flush()
    for item in data.items:
        poi = PurchaseOrderItem(po_id=po.id, item_name=item.get("item_name", ""),
                                 quantity=item.get("quantity", 0), unit_price=item.get("unit_price", 0),
                                 total_price=item.get("quantity", 0) * item.get("unit_price", 0))
        db.add(poi)
    await db.flush()
    return {"id": po.id, "po_number": po_number, "message": "발주 생성 완료"}

@router.put("/purchase-orders/{po_id}/status")
async def update_po_status(po_id: int, status: str = Body(..., embed=True), db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    po = await db.get(PurchaseOrder, po_id)
    if not po:
        raise HTTPException(404)
    po.status = status
    await db.flush()
    return {"message": f"상태 변경: {status}"}


# ════════════════════════════════════════
# ERP 대시보드 요약
# ════════════════════════════════════════
@router.get("/dashboard")
async def erp_dashboard(db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    emp_count = (await db.execute(select(func.count()).where(Employee.status == EmployeeStatus.ACTIVE))).scalar() or 0
    inv_count = (await db.execute(select(func.count(InventoryItem.id)))).scalar() or 0
    inv_value = (await db.execute(select(func.coalesce(func.sum(InventoryItem.quantity * InventoryItem.unit_price), 0)))).scalar() or 0
    low_stock = (await db.execute(select(func.count()).where(InventoryItem.quantity <= InventoryItem.min_stock))).scalar() or 0
    pending_po = (await db.execute(select(func.count()).where(PurchaseOrder.status.in_(["작성중", "제출", PurchaseStatus.DRAFT, PurchaseStatus.SUBMITTED])))).scalar() or 0
    pending_leave = (await db.execute(select(func.count()).where(LeaveRequest.status == "대기"))).scalar() or 0
    acc_count = (await db.execute(select(func.count(Account.id)))).scalar() or 0
    total_balance = (await db.execute(select(func.coalesce(func.sum(Account.balance), 0)))).scalar() or 0

    return {
        "employees": emp_count,
        "inventory_items": inv_count,
        "inventory_value": inv_value,
        "low_stock_alerts": low_stock,
        "pending_orders": pending_po,
        "pending_leaves": pending_leave,
        "accounts": acc_count,
        "total_balance": total_balance,
    }
