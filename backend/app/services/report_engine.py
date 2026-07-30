"""보고서 자동 생성 서비스 - PPT/PDF"""
import io
import logging
from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.models import Customer, License, Opportunity, SupportTicket, Profitability, PwsAccount

logger = logging.getLogger(__name__)


def _to_float(val):
    if isinstance(val, Decimal):
        return float(val)
    return float(val) if val else 0.0


async def _gather_monthly_data(db: AsyncSession, params: dict) -> dict:
    """월간 보고서 데이터 수집"""
    period = params.get("period", datetime.now().strftime("%Y-%m"))

    total_customers = (await db.execute(select(func.count(Customer.id)))).scalar() or 0
    active_licenses = (await db.execute(
        select(func.count(License.id)).where(License.status == "active")
    )).scalar() or 0

    won_opps = (await db.execute(
        select(func.count(Opportunity.id)).where(Opportunity.stage == "won")
    )).scalar() or 0

    open_tickets = (await db.execute(
        select(func.count(SupportTicket.id)).where(SupportTicket.status.in_(["open", "in_progress"]))
    )).scalar() or 0

    prof = (await db.execute(select(Profitability).where(Profitability.period == period))).scalars().all()
    total_revenue = sum(_to_float(p.revenue) for p in prof)
    total_profit = sum(_to_float(p.net_profit) for p in prof)

    pws_total = (await db.execute(select(func.count(PwsAccount.id)))).scalar() or 0
    pws_risk = (await db.execute(
        select(func.count(PwsAccount.id)).where(PwsAccount.risk_category >= 2)
    )).scalar() or 0

    return {
        "period": period,
        "total_customers": total_customers,
        "active_licenses": active_licenses,
        "won_opportunities": won_opps,
        "open_tickets": open_tickets,
        "total_revenue": total_revenue,
        "total_profit": total_profit,
        "pws_accounts": pws_total,
        "pws_risk_accounts": pws_risk,
        "generated_at": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M"),
    }


async def _gather_briefing_data(db: AsyncSession, params: dict) -> dict:
    """고객 브리핑 데이터"""
    customer_id = params.get("customer_id")
    if not customer_id:
        return {"error": "customer_id required"}

    customer = (await db.execute(select(Customer).where(Customer.id == customer_id))).scalar_one_or_none()
    if not customer:
        return {"error": "Customer not found"}

    licenses = (await db.execute(select(License).where(License.customer_id == customer_id))).scalars().all()
    tickets = (await db.execute(select(SupportTicket).where(SupportTicket.customer_id == customer_id))).scalars().all()
    opps = (await db.execute(select(Opportunity).where(Opportunity.customer_id == customer_id))).scalars().all()

    return {
        "customer_name": customer.name,
        "industry": customer.industry or "-",
        "grade": customer.grade.value if customer.grade else "-",
        "employee_count": customer.employee_count or 0,
        "total_licenses": len(licenses),
        "active_licenses": len([l for l in licenses if l.status == "active"]),
        "total_tickets": len(tickets),
        "open_tickets": len([t for t in tickets if t.status.value in ("open", "in_progress")]),
        "total_opportunities": len(opps),
        "churn_score": customer.churn_score or 0,
        "lead_score": customer.lead_score or 0,
        "generated_at": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M"),
    }


def generate_pptx(data: dict, report_type: str) -> bytes:
    """PPT 파일 생성"""
    from pptx import Presentation
    from pptx.util import Inches, Pt
    from pptx.enum.text import PP_ALIGN

    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)

    # 제목 슬라이드
    slide = prs.slides.add_slide(prs.slide_layouts[6])  # blank
    txBox = slide.shapes.add_textbox(Inches(1), Inches(2), Inches(11), Inches(2))
    tf = txBox.text_frame
    p = tf.paragraphs[0]
    p.text = "GlobalSoft CRM"
    p.font.size = Pt(36)
    p.font.bold = True
    p.alignment = PP_ALIGN.CENTER

    p2 = tf.add_paragraph()
    if report_type == "monthly":
        p2.text = f"{data.get('period', '')} 월간 보고서"
    elif report_type == "briefing":
        p2.text = f"{data.get('customer_name', '')} 고객 브리핑"
    else:
        p2.text = "보고서"
    p2.font.size = Pt(20)
    p2.alignment = PP_ALIGN.CENTER

    # 데이터 슬라이드
    slide2 = prs.slides.add_slide(prs.slide_layouts[6])
    txBox2 = slide2.shapes.add_textbox(Inches(0.5), Inches(0.5), Inches(12), Inches(6))
    tf2 = txBox2.text_frame
    tf2.word_wrap = True

    title_p = tf2.paragraphs[0]
    title_p.text = "핵심 지표"
    title_p.font.size = Pt(24)
    title_p.font.bold = True

    for key, value in data.items():
        if key in ("generated_at", "error", "period", "customer_name"):
            continue
        label_map = {
            "total_customers": "총 고객", "active_licenses": "활성 라이선스",
            "won_opportunities": "수주 기회", "open_tickets": "미해결 티켓",
            "total_revenue": "총 매출", "total_profit": "총 이익",
            "pws_accounts": "PWS 계정", "pws_risk_accounts": "위험 계정",
            "industry": "업종", "grade": "등급", "employee_count": "직원수",
            "total_licenses": "총 라이선스", "total_tickets": "총 티켓",
            "total_opportunities": "영업기회", "churn_score": "이탈 점수",
            "lead_score": "리드 점수",
        }
        label = label_map.get(key, key)
        p = tf2.add_paragraph()
        p.text = f"{label}: {value:,.0f}" if isinstance(value, (int, float)) else f"{label}: {value}"
        p.font.size = Pt(14)

    # 생성일
    p_date = tf2.add_paragraph()
    p_date.text = f"\n생성일: {data.get('generated_at', '')}"
    p_date.font.size = Pt(10)

    buf = io.BytesIO()
    prs.save(buf)
    buf.seek(0)
    return buf.getvalue()


def generate_pdf(data: dict, report_type: str) -> bytes:
    """PDF 파일 생성"""
    from reportlab.lib.pagesizes import A4
    from reportlab.pdfgen import canvas
    from reportlab.lib.units import mm
    from reportlab.pdfbase import pdfmetrics
    from reportlab.pdfbase.ttfonts import TTFont

    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    width, height = A4

    # 폰트 (한국어 지원 시도)
    try:
        pdfmetrics.registerFont(TTFont("NanumGothic", "/usr/share/fonts/truetype/nanum/NanumGothic.ttf"))
        font_name = "NanumGothic"
    except Exception:
        font_name = "Helvetica"

    y = height - 50 * mm

    # 제목
    c.setFont(font_name, 20)
    c.drawString(30 * mm, y, "GlobalSoft CRM")
    y -= 12 * mm

    c.setFont(font_name, 14)
    if report_type == "monthly":
        c.drawString(30 * mm, y, f"{data.get('period', '')} Monthly Report")
    elif report_type == "briefing":
        c.drawString(30 * mm, y, f"{data.get('customer_name', '')} Briefing")
    y -= 15 * mm

    # 데이터
    c.setFont(font_name, 11)
    label_map = {
        "total_customers": "Total Customers", "active_licenses": "Active Licenses",
        "won_opportunities": "Won Opportunities", "open_tickets": "Open Tickets",
        "total_revenue": "Total Revenue", "total_profit": "Total Profit",
        "pws_accounts": "PWS Accounts", "pws_risk_accounts": "Risk Accounts",
        "industry": "Industry", "grade": "Grade", "employee_count": "Employees",
        "total_licenses": "Total Licenses", "total_tickets": "Total Tickets",
        "total_opportunities": "Opportunities", "churn_score": "Churn Score",
        "lead_score": "Lead Score",
    }

    for key, value in data.items():
        if key in ("generated_at", "error", "period", "customer_name"):
            continue
        label = label_map.get(key, key)
        display = f"{value:,.0f}" if isinstance(value, (int, float)) else str(value)
        c.drawString(30 * mm, y, f"{label}: {display}")
        y -= 7 * mm
        if y < 30 * mm:
            c.showPage()
            y = height - 30 * mm
            c.setFont(font_name, 11)

    c.setFont(font_name, 8)
    c.drawString(30 * mm, 20 * mm, f"Generated: {data.get('generated_at', '')}")

    c.save()
    buf.seek(0)
    return buf.getvalue()


async def generate_report(db: AsyncSession, report_type: str, params: dict, output_format: str = "pptx") -> tuple:
    """보고서 생성 메인 함수. 반환: (bytes, filename)"""
    if report_type == "monthly":
        data = await _gather_monthly_data(db, params)
    elif report_type == "briefing":
        data = await _gather_briefing_data(db, params)
    elif report_type == "proposal":
        data = await _gather_briefing_data(db, params)  # 제안서도 브리핑 데이터 재활용
    else:
        data = {"error": f"Unknown report type: {report_type}"}

    if "error" in data:
        raise ValueError(data["error"])

    if output_format == "pdf":
        content = generate_pdf(data, report_type)
        ext = "pdf"
        mime = "application/pdf"
    else:
        content = generate_pptx(data, report_type)
        ext = "pptx"
        mime = "application/vnd.openxmlformats-officedocument.presentationml.presentation"

    filename = f"globalsoft_{report_type}_{data.get('period', 'report')}.{ext}"
    return content, filename, mime
