from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_, text
from typing import Optional, List
from datetime import datetime, timezone
from decimal import Decimal
import io

from app.database import get_db
from app.auth import get_current_user
from app.models import Customer, Vendor, License, Opportunity, SupportTicket, Profitability, Product, PwsAccount, PwsOpportunity
from app.models.user import User
from app.schemas.report import (
    CustomerProfitability, VendorProfitability, RevenueTrendItem,
    RenewalRateItem, StaffPerformance,
)

router = APIRouter(prefix="/api/reports", tags=["reports"])


@router.get("/customer-profitability", response_model=List[CustomerProfitability])
@router.get("/customer-profit", response_model=List[CustomerProfitability])
async def customer_profitability(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    """고객별 시트 현황 (PWS 실제 데이터)

    Note: 실제 매출 데이터 부재로 시트 수를 대리 지표로 사용
    - revenue: 활성 시트 수 (active_seats)
    - cost: 사용 중 시트 수 (seats_in_use)
    - net_profit: 구매 시트 수 (seats_purchased)
    - margin: 시트 사용률 (seats_in_use / active_seats * 100)
    """
    result = await db.execute(
        select(PwsAccount)
        .where(PwsAccount.active_seats > 0)
        .order_by(PwsAccount.active_seats.desc())
        .limit(50)
    )
    items = []
    for acct in result.scalars().all():
        cust_id = acct.customer_id or 0
        items.append(CustomerProfitability(
            customer_id=cust_id,
            customer_name=acct.name,
            revenue=float(acct.active_seats or 0),
            cost=float(acct.seats_in_use or 0),
            net_profit=float(acct.seats_purchased or 0),
            margin=round((acct.seats_in_use or 0) / max(acct.active_seats or 1, 1) * 100, 1),
        ))
    return items


@router.get("/vendor-profitability", response_model=List[VendorProfitability])
@router.get("/vendor-profit", response_model=List[VendorProfitability])
async def vendor_profitability(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    """산업별 시트 분포 (PWS 실제 데이터)"""
    result = await db.execute(
        select(
            PwsAccount.industry_group,
            func.coalesce(func.sum(PwsAccount.active_seats), 0),
            func.count(PwsAccount.id),
        )
        .where(PwsAccount.industry_group.isnot(None), PwsAccount.industry_group != "")
        .group_by(PwsAccount.industry_group)
        .order_by(func.sum(PwsAccount.active_seats).desc())
    )
    return [VendorProfitability(
        vendor_id=i, vendor_name=r[0] or "기타",
        revenue=float(r[1]), license_count=r[2],
    ) for i, r in enumerate(result.all(), 1)]


@router.get("/revenue-trend", response_model=List[RevenueTrendItem])
async def revenue_trend(
    period_type: str = Query("monthly", pattern="^(monthly|quarterly|yearly)$"),
    db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user),
):
    """기술지원 월별 추이 (tech_support_tickets 실제 데이터)"""
    result = await db.execute(text(
        "SELECT to_char(created_date, 'YYYY-MM') as period, COUNT(*) "
        "FROM tech_support_tickets "
        "WHERE created_date IS NOT NULL "
        "GROUP BY period ORDER BY period"
    ))
    rows = result.fetchall()
    if period_type == "monthly":
        return [RevenueTrendItem(period=r[0], revenue=float(r[1])) for r in rows]
    elif period_type == "quarterly":
        quarters = {}
        for r in rows:
            year, month = r[0].split("-")
            q = f"{year}-Q{(int(month) - 1) // 3 + 1}"
            quarters[q] = quarters.get(q, 0) + float(r[1])
        return [RevenueTrendItem(period=k, revenue=v) for k, v in sorted(quarters.items())]
    else:
        years = {}
        for r in rows:
            year = r[0].split("-")[0]
            years[year] = years.get(year, 0) + float(r[1])
        return [RevenueTrendItem(period=k, revenue=v) for k, v in sorted(years.items())]


@router.get("/renewal-rate", response_model=List[RenewalRateItem])
@router.get("/renewal-trend", response_model=List[RenewalRateItem])
async def renewal_rate(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    """PWS 갱신 기회 월별 현황 (실제 데이터)"""
    opps = (await db.execute(select(PwsOpportunity))).scalars().all()
    month_data: dict[str, dict] = {}
    for opp in opps:
        if not opp.end_date:
            continue
        try:
            end_dt = datetime.strptime(opp.end_date, "%m/%d/%Y")
        except ValueError:
            try:
                end_dt = datetime.strptime(opp.end_date, "%Y-%m-%d")
            except ValueError:
                continue
        key = end_dt.strftime("%Y-%m")
        if key not in month_data:
            month_data[key] = {"total": 0, "renewed": 0}
        month_data[key]["total"] += 1
        if opp.status != "Open":
            month_data[key]["renewed"] += 1

    items = []
    for period in sorted(month_data.keys())[-12:]:
        d = month_data[period]
        items.append(RenewalRateItem(
            period=period, total=d["total"], renewed=d["renewed"],
            rate=round(d["renewed"] / max(d["total"], 1) * 100, 1),
        ))
    return items


@router.get("/staff-performance", response_model=List[StaffPerformance])
@router.get("/performer-ranking", response_model=List[StaffPerformance])
async def staff_performance(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    """담당자별 기술지원 처리 현황 (실제 데이터)"""
    result = await db.execute(text(
        "SELECT sales_rep, COUNT(*) as total, "
        "COUNT(CASE WHEN completed_date IS NOT NULL THEN 1 END) as completed "
        "FROM tech_support_tickets "
        "WHERE sales_rep IS NOT NULL AND sales_rep != '' "
        "GROUP BY sales_rep ORDER BY total DESC LIMIT 20"
    ))
    items = []
    for r in result.fetchall():
        items.append(StaffPerformance(
            user_id=0, user_name=r[0],
            opportunities_won=r[2], revenue=0,
            tickets_resolved=r[1],
            avg_csat=round(r[2] / max(r[1], 1) * 100, 1) if r[1] > 0 else None,
        ))
    return items


@router.get("/export/excel")
async def export_excel(
    report_type: str = Query("customer-profitability"),
    db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user),
):
    from openpyxl import Workbook
    wb = Workbook()
    ws = wb.active
    ws.title = "Report"

    if report_type in ("customer-profitability", "customer-profit"):
        ws.append(["고객명", "활성시트", "사용시트", "구매시트", "사용률(%)"])
        data = await customer_profitability(db=db, current_user=current_user)
        for d in data:
            ws.append([d.customer_name, d.revenue, d.cost, d.net_profit, d.margin])
    elif report_type in ("vendor-profitability", "vendor-profit"):
        ws.append(["산업군", "시트수", "계정수"])
        data = await vendor_profitability(db=db, current_user=current_user)
        for d in data:
            ws.append([d.vendor_name, d.revenue, d.license_count])
    else:
        ws.append(["No data"])

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return StreamingResponse(
        buf, media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename=report_{report_type}.xlsx"},
    )


@router.get("/export/pdf")
async def export_pdf(
    report_type: str = Query("customer-profitability"),
    db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user),
):
    from reportlab.lib.pagesizes import A4
    from reportlab.pdfgen import canvas

    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    width, height = A4
    c.setFont("Helvetica-Bold", 16)
    c.drawString(50, height - 50, f"Report: {report_type}")
    c.setFont("Helvetica", 10)
    y = height - 80

    if report_type in ("customer-profitability", "customer-profit"):
        data = await customer_profitability(db=db, current_user=current_user)
        c.drawString(50, y, "Customer | Active Seats | In Use | Purchased | Usage%")
        y -= 20
        for d in data:
            if y < 50:
                c.showPage()
                y = height - 50
            c.drawString(50, y, f"{d.customer_name} | {d.revenue:.0f} | {d.cost:.0f} | {d.net_profit:.0f} | {d.margin:.1f}%")
            y -= 15

    c.save()
    buf.seek(0)
    return StreamingResponse(buf, media_type="application/pdf", headers={"Content-Disposition": f"attachment; filename=report_{report_type}.pdf"})


@router.post("/generate")
async def generate_report_endpoint(
    body: dict,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """PPT/PDF 보고서 자동 생성"""
    report_type = body.get("type", "monthly")
    params = body.get("params", {})
    output_format = body.get("format", "pptx")

    from app.services.report_engine import generate_report
    try:
        content, filename, mime = await generate_report(db, report_type, params, output_format)
    except ValueError as e:
        from fastapi import HTTPException
        raise HTTPException(400, str(e))

    return StreamingResponse(
        io.BytesIO(content),
        media_type=mime,
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )
