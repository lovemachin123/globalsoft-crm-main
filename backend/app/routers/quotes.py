from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from datetime import datetime, timedelta, timezone
import io

from app.database import get_db
from app.auth import get_current_user
from app.models import Opportunity, Customer, Product, Vendor
from app.models.user import User
from app.schemas.quote import QuoteGenerateRequest, MultiVendorQuoteRequest

router = APIRouter(prefix="/api/quotes", tags=["quotes"])


async def _generate_pdf(title: str, customer_name: str, items_data: list, valid_days: int, notes: str, user_name: str):
    from reportlab.lib.pagesizes import A4
    from reportlab.pdfgen import canvas

    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    w, h = A4
    y = h - 50

    c.setFont("Helvetica-Bold", 18)
    c.drawString(50, y, "GlobalSoft Co., Ltd.")
    y -= 30
    c.setFont("Helvetica-Bold", 14)
    c.drawString(50, y, title)
    y -= 25
    c.setFont("Helvetica", 10)
    c.drawString(50, y, f"Date: {datetime.now(timezone.utc).strftime('%Y-%m-%d')}")
    y -= 15
    c.drawString(50, y, f"Valid until: {(datetime.now(timezone.utc) + timedelta(days=valid_days)).strftime('%Y-%m-%d')}")
    y -= 15
    c.drawString(50, y, f"Customer: {customer_name}")
    y -= 15
    c.drawString(50, y, f"Prepared by: {user_name}")
    y -= 30

    c.setFont("Helvetica-Bold", 10)
    c.drawString(50, y, "No.")
    c.drawString(80, y, "Product")
    c.drawString(280, y, "Qty")
    c.drawString(320, y, "Unit Price")
    c.drawString(420, y, "Discount")
    c.drawString(480, y, "Amount")
    y -= 5
    c.line(50, y, 560, y)
    y -= 15

    c.setFont("Helvetica", 10)
    grand_total = 0
    for idx, item in enumerate(items_data, 1):
        if y < 80:
            c.showPage()
            y = h - 50
        c.drawString(50, y, str(idx))
        c.drawString(80, y, item["name"][:30])
        c.drawString(280, y, str(item["qty"]))
        c.drawString(320, y, f"{item['price']:,.0f}")
        c.drawString(420, y, f"{item['discount']:.0f}%")
        c.drawString(480, y, f"{item['amount']:,.0f}")
        grand_total += item["amount"]
        y -= 18

    y -= 5
    c.line(50, y, 560, y)
    y -= 20
    c.setFont("Helvetica-Bold", 12)
    c.drawString(380, y, f"Total: {grand_total:,.0f} KRW")

    if notes:
        y -= 30
        c.setFont("Helvetica", 9)
        c.drawString(50, y, f"Notes: {notes}")

    c.save()
    buf.seek(0)
    return buf


@router.post("/generate")
async def generate_quote(req: QuoteGenerateRequest, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    opp = (await db.execute(select(Opportunity).where(Opportunity.id == req.opportunity_id))).scalar_one_or_none()
    if not opp:
        raise HTTPException(status_code=404, detail="영업기회를 찾을 수 없습니다")
    customer = (await db.execute(select(Customer).where(Customer.id == opp.customer_id))).scalar_one_or_none()

    items_data = []
    for item in req.items:
        product = (await db.execute(select(Product).where(Product.id == item.product_id))).scalar_one_or_none()
        if not product:
            raise HTTPException(status_code=400, detail=f"제품을 찾을 수 없습니다: product_id={item.product_id}")
        price = item.unit_price or float(product.base_price or 0)
        discount = item.discount_percent
        amount = price * item.quantity * (1 - discount / 100)
        items_data.append({"name": product.name, "qty": item.quantity, "price": price, "discount": discount, "amount": amount})

    buf = await _generate_pdf(
        f"Quotation - {opp.title}", customer.name if customer else "",
        items_data, req.valid_days, req.notes or "", current_user.name,
    )
    return StreamingResponse(buf, media_type="application/pdf", headers={"Content-Disposition": f"attachment; filename=quote_{opp.id}.pdf"})


@router.post("/multi-vendor")
async def multi_vendor_quote(req: MultiVendorQuoteRequest, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    customer = (await db.execute(select(Customer).where(Customer.id == req.customer_id))).scalar_one_or_none()
    if not customer:
        raise HTTPException(status_code=404, detail="고객을 찾을 수 없습니다")

    items_data = []
    for item in req.items:
        product = (await db.execute(select(Product).where(Product.id == item.product_id))).scalar_one_or_none()
        if not product:
            raise HTTPException(status_code=400, detail=f"제품을 찾을 수 없습니다: product_id={item.product_id}")
        vendor = (await db.execute(select(Vendor).where(Vendor.id == product.vendor_id))).scalar_one_or_none()
        price = item.unit_price or float(product.base_price or 0)
        discount = item.discount_percent
        amount = price * item.quantity * (1 - discount / 100)
        vname = vendor.name if vendor else ""
        items_data.append({"name": f"[{vname}] {product.name}", "qty": item.quantity, "price": price, "discount": discount, "amount": amount})

    buf = await _generate_pdf(
        "Multi-Vendor Quotation", customer.name,
        items_data, req.valid_days, req.notes or "", current_user.name,
    )
    return StreamingResponse(buf, media_type="application/pdf", headers={"Content-Disposition": f"attachment; filename=quote_multi_{customer.id}.pdf"})
