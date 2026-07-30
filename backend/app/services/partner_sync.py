"""
Autodesk 파트너센터 동기화 서비스.

기존 Puppeteer JS 크롤러(autodesk_pnp*.js)를 활용하여
파트너 포털에서 구독 상태를 가져와 CRM License 테이블을 업데이트합니다.

Docker 환경에서는 직접 크롤링이 불가하므로,
외부에서 크롤링한 결과를 API로 받아 처리하는 구조입니다.
"""

from datetime import datetime, timezone, timedelta
from typing import List, Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_

from app.models import (
    PwsAccount, PwsOpportunity, License, LicenseStatus,
    Customer, Notification, MarketSignal, SignalType,
)


async def sync_subscription_status(
    db: AsyncSession,
    csn: str,
    subscriptions: List[dict],
) -> dict:
    """
    파트너센터에서 가져온 구독 데이터로 CRM을 업데이트합니다.

    subscriptions format:
    [
        {
            "subscription_id": "569-XXXXX",
            "product_name": "AutoCAD",
            "seats": 5,
            "status": "Active",
            "end_date": "2026-06-15",
            "renewal_price": 5000000,
        }
    ]
    """
    pws = (await db.execute(
        select(PwsAccount).where(PwsAccount.csn == csn)
    )).scalar_one_or_none()

    if not pws:
        return {"error": f"CSN {csn} not found"}

    updated = 0
    alerts = []

    for sub in subscriptions:
        # Update PWS account data
        if sub.get("seats"):
            pws.active_seats = sum(s.get("seats", 0) for s in subscriptions)
        pws.synced_at = datetime.now(timezone.utc)

        # Find and update CRM License if exists
        if pws.customer_id:
            licenses = (await db.execute(
                select(License).where(
                    License.customer_id == pws.customer_id,
                    License.vendor_order_number == sub.get("subscription_id"),
                )
            )).scalars().all()

            for lic in licenses:
                if sub.get("status") == "Expired":
                    lic.status = LicenseStatus.expired
                elif sub.get("status") == "Active":
                    lic.status = LicenseStatus.active
                if sub.get("seats"):
                    lic.quantity_purchased = sub["seats"]
                if sub.get("renewal_price"):
                    lic.renewal_price = sub["renewal_price"]
                updated += 1

            # Check for renewal urgency
            if sub.get("end_date"):
                try:
                    end = datetime.strptime(sub["end_date"], "%Y-%m-%d").replace(tzinfo=timezone.utc)
                    days_left = (end - datetime.now(timezone.utc)).days
                    if 0 < days_left <= 7:
                        alerts.append({
                            "type": "urgent_renewal",
                            "message": f"{pws.name} - {sub.get('product_name', '')} 갱신 D-{days_left}",
                        })
                        # Create notification
                        notif = Notification(
                            user_id=1,  # admin
                            title=f"[긴급] {pws.name} 구독 만료 D-{days_left}",
                            message=f"{sub.get('product_name', '')} {sub.get('seats', 0)}시트 - 갱신 필요",
                            notification_type="renewal_urgent",
                        )
                        db.add(notif)
                except Exception:
                    pass

    await db.commit()
    return {"csn": csn, "updated": updated, "alerts": alerts}


async def bulk_sync(db: AsyncSession, data: List[dict]) -> dict:
    """
    여러 CSN의 구독 데이터를 한번에 동기화합니다.

    data format:
    [
        {"csn": "5111530465", "subscriptions": [...]},
        {"csn": "5151391305", "subscriptions": [...]},
    ]
    """
    total_updated = 0
    total_alerts = []
    errors = []

    for item in data:
        try:
            result = await sync_subscription_status(db, item["csn"], item.get("subscriptions", []))
            total_updated += result.get("updated", 0)
            total_alerts.extend(result.get("alerts", []))
        except Exception as e:
            errors.append(f"CSN {item.get('csn', '?')}: {str(e)}")

    return {
        "total_updated": total_updated,
        "alerts": total_alerts,
        "errors": errors,
    }


async def get_renewal_urgency_report(db: AsyncSession) -> List[dict]:
    """갱신 긴급도별 PWS 거래처 리포트"""
    accounts = (await db.execute(
        select(PwsAccount)
        .where(PwsAccount.renewal_counter.isnot(None))
        .order_by(PwsAccount.renewal_counter.asc())
        .limit(50)
    )).scalars().all()

    report = []
    for a in accounts:
        urgency = "normal"
        if a.renewal_counter is not None:
            if a.renewal_counter <= 7:
                urgency = "critical"
            elif a.renewal_counter <= 30:
                urgency = "high"
            elif a.renewal_counter <= 60:
                urgency = "medium"

        report.append({
            "csn": a.csn,
            "name": a.name,
            "renewal_counter": a.renewal_counter,
            "risk_category": a.risk_category,
            "active_seats": a.active_seats,
            "owner": a.owner,
            "urgency": urgency,
            "industry": a.industry_group,
        })

    return report


async def generate_renewal_alerts(db: AsyncSession) -> int:
    """갱신 D-30 이내 거래처에 대해 시그널 자동 생성"""
    urgent = (await db.execute(
        select(PwsAccount).where(
            PwsAccount.renewal_counter.isnot(None),
            PwsAccount.renewal_counter <= 30,
            PwsAccount.renewal_counter > 0,
        )
    )).scalars().all()

    created = 0
    for a in urgent:
        # Check if signal already exists
        existing = (await db.execute(
            select(MarketSignal).where(
                MarketSignal.pws_csn == a.csn,
                MarketSignal.signal_type == SignalType.churn_risk,
                MarketSignal.is_actioned == False,
            )
        )).scalar_one_or_none()

        if existing:
            continue

        severity = "high" if a.renewal_counter <= 7 else "medium"
        signal = MarketSignal(
            signal_type=SignalType.churn_risk,
            severity=severity,
            title=f"[갱신 D-{a.renewal_counter}] {a.name} ({a.active_seats}시트)",
            description=f"갱신까지 {a.renewal_counter}일 남았습니다. 리스크: {a.risk_category}, 담당: {a.owner or 'N/A'}",
            company_name=a.name,
            customer_id=a.customer_id,
            pws_csn=a.csn,
        )
        db.add(signal)
        created += 1

    await db.commit()
    return created
