from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, desc
from typing import List, Optional
from datetime import datetime, timezone, timedelta

from app.database import get_db
from app.auth import get_current_user
from app.models import (
    PwsAccount, PwsOpportunity, PwsSyncLog,
    JobPosting, JobKeywordTracker, JobMarketSnapshot, MarketSignal,
    JobplanetCompany, Customer,
    KeywordCategory, SignalType,
)
from app.models.user import User
from app.schemas.market_intelligence import (
    PwsAccountResponse, PwsOpportunityResponse, PwsSyncStatusResponse, PwsImportRequest,
    JobPostingResponse, JobKeywordResponse, JobKeywordCreateRequest,
    MarketSnapshotResponse, MarketSignalResponse, MarketTrendItem,
    CompetitorRatioItem, MarketOverviewResponse, ProspectResponse, ProspectPosting,
    DashboardMarketWidget, JobplanetCompanyResponse,
)
from app.services.pws_importer import import_pws_data
from app.services.jobkorea_crawler import (
    crawl_all_keywords, match_postings_with_crm, generate_market_snapshot,
    enrich_postings,
)
from app.services.jobplanet_service import (
    upsert_company as jp_upsert, bulk_upsert as jp_bulk_upsert,
    get_customer_reputation, generate_sample_data as jp_sample_data,
)
from app.services.partner_sync import (
    sync_subscription_status, bulk_sync, get_renewal_urgency_report,
    generate_renewal_alerts,
)

router = APIRouter(prefix="/api/market", tags=["market-intelligence"])


# --- PWS Endpoints ---

@router.post("/pws/import", response_model=PwsSyncStatusResponse)
async def pws_import(
    req: PwsImportRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await import_pws_data(db, req.data_path)
    return PwsSyncStatusResponse(
        id=result.id,
        sync_type=result.sync_type,
        started_at=result.started_at,
        finished_at=result.finished_at,
        accounts_created=result.accounts_created,
        accounts_updated=result.accounts_updated,
        opportunities_created=result.opportunities_created,
        opportunities_updated=result.opportunities_updated,
        error_log=result.error_log,
    )


@router.get("/pws/accounts", response_model=List[PwsAccountResponse])
async def pws_accounts(
    risk: Optional[int] = None,
    owner: Optional[str] = None,
    industry: Optional[str] = None,
    page: int = 1,
    size: int = 50,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = select(PwsAccount)
    if risk is not None:
        q = q.where(PwsAccount.risk_category == risk)
    if owner:
        q = q.where(PwsAccount.owner == owner)
    if industry:
        q = q.where(PwsAccount.industry_group == industry)
    q = q.order_by(PwsAccount.renewal_counter.asc()).offset((page - 1) * size).limit(size)
    result = (await db.execute(q)).scalars().all()
    return result


@router.get("/pws/accounts/{csn}", response_model=PwsAccountResponse)
async def pws_account_detail(
    csn: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    acct = (await db.execute(select(PwsAccount).where(PwsAccount.csn == csn))).scalar_one_or_none()
    if not acct:
        raise HTTPException(404, "PWS 거래처를 찾을 수 없습니다")
    return acct


@router.get("/pws/opportunities", response_model=List[PwsOpportunityResponse])
async def pws_opportunities(
    owner: Optional[str] = None,
    page: int = 1,
    size: int = 50,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = select(PwsOpportunity)
    if owner:
        q = q.where(PwsOpportunity.owner == owner)
    q = q.offset((page - 1) * size).limit(size)
    return (await db.execute(q)).scalars().all()


@router.get("/pws/sync-status")
async def pws_sync_status(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    log = (await db.execute(
        select(PwsSyncLog).order_by(desc(PwsSyncLog.id)).limit(1)
    )).scalar_one_or_none()
    if not log:
        return {"status": "never_synced"}
    return {
        "status": "completed" if log.finished_at else "in_progress",
        "last_sync": log.finished_at or log.started_at,
        "accounts_total": log.accounts_created + log.accounts_updated,
        "opportunities_total": log.opportunities_created + log.opportunities_updated,
    }


@router.get("/pws/stats")
async def pws_stats(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    total = (await db.execute(select(func.count(PwsAccount.id)))).scalar() or 0
    by_risk = {}
    for risk_val in [-1, 0, 1, 2]:
        cnt = (await db.execute(
            select(func.count(PwsAccount.id)).where(PwsAccount.risk_category == risk_val)
        )).scalar() or 0
        by_risk[risk_val] = cnt

    by_industry = {}
    result = await db.execute(
        select(PwsAccount.industry_group, func.count(PwsAccount.id))
        .group_by(PwsAccount.industry_group)
    )
    for row in result.all():
        by_industry[row[0] or "etc"] = row[1]

    by_owner = {}
    result = await db.execute(
        select(PwsAccount.owner, func.count(PwsAccount.id))
        .group_by(PwsAccount.owner)
        .order_by(func.count(PwsAccount.id).desc())
        .limit(10)
    )
    for row in result.all():
        by_owner[row[0] or "unassigned"] = row[1]

    total_seats = (await db.execute(select(func.sum(PwsAccount.active_seats)))).scalar() or 0
    total_opps = (await db.execute(select(func.count(PwsOpportunity.id)))).scalar() or 0

    return {
        "total_accounts": total,
        "total_seats": total_seats,
        "total_opportunities": total_opps,
        "by_risk": by_risk,
        "by_industry": by_industry,
        "by_owner": by_owner,
    }


# --- Job Postings / Market Endpoints ---

@router.post("/crawl")
async def trigger_crawl(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    crawl_result = await crawl_all_keywords(db)
    match_result = await match_postings_with_crm(db)
    return {"crawl": crawl_result, "match": match_result}


@router.get("/postings", response_model=List[JobPostingResponse])
async def job_postings(
    keyword: Optional[str] = None,
    category: Optional[str] = None,
    company: Optional[str] = None,
    page: int = 1,
    size: int = 50,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = select(JobPosting)
    if keyword:
        q = q.where(JobPosting.keyword_matched == keyword)
    if category:
        q = q.where(JobPosting.keyword_category == category)
    if company:
        q = q.where(JobPosting.company_name.ilike(f"%{company}%"))
    q = q.order_by(desc(JobPosting.crawled_at)).offset((page - 1) * size).limit(size)
    return (await db.execute(q)).scalars().all()


@router.get("/keywords", response_model=List[JobKeywordResponse])
async def list_keywords(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return (await db.execute(
        select(JobKeywordTracker).order_by(JobKeywordTracker.category, JobKeywordTracker.keyword)
    )).scalars().all()


@router.post("/keywords", response_model=JobKeywordResponse)
async def add_keyword(
    req: JobKeywordCreateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    tracker = JobKeywordTracker(keyword=req.keyword, category=req.category)
    db.add(tracker)
    await db.flush()
    await db.refresh(tracker)
    return tracker


@router.delete("/keywords/{keyword_id}")
async def delete_keyword(
    keyword_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    tracker = (await db.execute(
        select(JobKeywordTracker).where(JobKeywordTracker.id == keyword_id)
    )).scalar_one_or_none()
    if not tracker:
        raise HTTPException(404)
    await db.delete(tracker)
    await db.flush()
    return {"ok": True}


@router.get("/signals", response_model=List[MarketSignalResponse])
async def list_signals(
    signal_type: Optional[str] = None,
    unread_only: bool = False,
    page: int = 1,
    size: int = 20,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = select(MarketSignal)
    if signal_type:
        q = q.where(MarketSignal.signal_type == signal_type)
    if unread_only:
        q = q.where(MarketSignal.is_read == False)
    q = q.order_by(desc(MarketSignal.created_at)).offset((page - 1) * size).limit(size)
    return (await db.execute(q)).scalars().all()


@router.put("/signals/{signal_id}/read")
async def mark_signal_read(
    signal_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    signal = (await db.execute(
        select(MarketSignal).where(MarketSignal.id == signal_id)
    )).scalar_one_or_none()
    if not signal:
        raise HTTPException(404)
    signal.is_read = True
    await db.flush()
    return {"ok": True}


@router.get("/signals/{signal_id}/detail")
async def signal_detail(
    signal_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    signal = (await db.execute(
        select(MarketSignal).where(MarketSignal.id == signal_id)
    )).scalar_one_or_none()
    if not signal:
        raise HTTPException(404)

    # Mark as read
    if not signal.is_read:
        signal.is_read = True
        await db.flush()

    result: dict = {
        "id": signal.id,
        "signal_type": signal.signal_type.value if hasattr(signal.signal_type, 'value') else signal.signal_type,
        "severity": signal.severity,
        "title": signal.title,
        "description": signal.description,
        "company_name": signal.company_name,
        "customer_id": signal.customer_id,
        "related_keywords": signal.related_keywords or [],
        "is_read": signal.is_read,
        "is_actioned": signal.is_actioned,
        "created_at": signal.created_at.isoformat() if signal.created_at else None,
        "links": [],
    }

    # Cross-links: related entities
    links = result["links"]

    # 1. Link to CRM customer if matched
    if signal.customer_id:
        cust = (await db.execute(select(Customer).where(Customer.id == signal.customer_id))).scalar_one_or_none()
        if cust:
            links.append({"type": "customer", "label": f"고객: {cust.name}", "href": f"/customers/{cust.id}", "icon": "building"})

    # 2. Link to job postings for this company + contact info
    if signal.company_name:
        postings = (await db.execute(
            select(JobPosting).where(JobPosting.company_name == signal.company_name).limit(5)
        )).scalars().all()

        contacts = []
        posting_details = []
        for p in postings:
            url = p.posting_url or ""
            if url:
                links.append({"type": "external", "label": f"채용: {p.title[:40]}", "href": url, "icon": "briefcase", "external": True})

            pd = {"title": p.title, "url": url, "location": p.location, "career": p.career, "salary": p.salary_range, "employment_type": p.employment_type}
            if p.contact_name:
                contact = {"name": p.contact_name, "dept": p.contact_dept, "phone": p.contact_phone, "mobile": p.contact_mobile, "email": p.contact_email}
                pd["contact"] = contact
                if contact not in contacts:
                    contacts.append(contact)
            posting_details.append(pd)

        result["postings"] = posting_details
        if contacts:
            result["contacts"] = contacts

        # Company meta from first posting
        first = postings[0] if postings else None
        if first:
            company_info = {}
            if first.company_type: company_info["type"] = first.company_type
            if first.employee_count: company_info["employee_count"] = first.employee_count
            if first.established: company_info["established"] = first.established
            if first.homepage: company_info["homepage"] = first.homepage
            if company_info:
                result["company_info"] = company_info
                if first.homepage:
                    links.append({"type": "external", "label": f"홈페이지: {first.homepage[:50]}", "href": first.homepage if first.homepage.startswith("http") else f"http://{first.homepage}", "icon": "globe", "external": True})

        # 3. Jobplanet company page
        jp = (await db.execute(
            select(JobplanetCompany).where(JobplanetCompany.company_name == signal.company_name)
        )).scalar_one_or_none()
        if jp:
            links.append({"type": "external", "label": f"잡플래닛: {signal.company_name} (평점 {jp.overall_rating or '-'})", "href": f"https://www.jobplanet.co.kr/search?query={signal.company_name}", "icon": "star", "external": True})
            result["jobplanet"] = {"rating": jp.overall_rating, "salary": jp.salary_satisfaction, "review_count": jp.review_count}

    # 4. Link to PWS account
    if signal.company_name:
        pws = (await db.execute(
            select(PwsAccount).where(PwsAccount.name.ilike(f"%{signal.company_name}%")).limit(1)
        )).scalar_one_or_none()
        if pws:
            links.append({"type": "pws", "label": f"PWS: {pws.name} (CSN: {pws.csn})", "href": f"/market", "icon": "database"})
            result["pws"] = {"csn": pws.csn, "risk": pws.risk_category, "seats": pws.active_seats, "owner": pws.owner}

    # 5. Related keyword search links
    for kw in (signal.related_keywords or []):
        links.append({"type": "external", "label": f"잡코리아: '{kw}' 검색", "href": f"https://www.jobkorea.co.kr/Search/?stext={kw}", "icon": "search", "external": True})

    return result


@router.post("/postings/enrich")
async def enrich_job_postings(
    limit: int = Query(50, le=200),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await enrich_postings(db, limit)
    return result


INDUSTRY_HINT_MAP = {
    "AutoCAD": "설계/CAD", "Revit": "건축/BIM", "Civil 3D": "토목/인프라",
    "Inventor": "기계/부품설계", "Fusion 360": "제조/3D설계", "3ds Max": "미디어/시각화",
    "Maya": "미디어/애니메이션", "Navisworks": "건설/시공관리", "BIM 360": "건설/BIM협업",
    "Vault": "제조/PLM", "SolidWorks": "기계/제품설계", "CATIA": "항공/자동차설계",
    "SketchUp": "건축/인테리어", "ArchiCAD": "건축설계", "BIM": "건설/BIM",
    "CAD설계": "설계/제도", "3D모델링": "제조/3D", "PLM": "제조/PLM관리",
    "CAM": "제조/가공", "CAE": "제조/해석", "Rhino": "제품/산업디자인",
}


@router.get("/prospects", response_model=List[ProspectResponse])
async def list_prospects(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    signals = (await db.execute(
        select(MarketSignal)
        .where(MarketSignal.signal_type == SignalType.new_prospect, MarketSignal.is_actioned == False)
        .order_by(desc(MarketSignal.created_at))
        .limit(100)
    )).scalars().all()

    prospects = []
    for s in signals:
        postings = (await db.execute(
            select(JobPosting).where(JobPosting.company_name == s.company_name).limit(10)
        )).scalars().all()

        keywords = list(set(p.keyword_matched for p in postings if p.keyword_matched))
        locations = list(set(p.location for p in postings if p.location))

        # 잡플래닛 연동 정보
        jp = (await db.execute(
            select(JobplanetCompany).where(JobplanetCompany.company_name == s.company_name)
        )).scalar_one_or_none()

        # 업종 힌트 (키워드 기반)
        hints = list(set(INDUSTRY_HINT_MAP.get(kw) for kw in keywords if kw in INDUSTRY_HINT_MAP))
        industry_hint = " · ".join(hints) if hints else None

        # 채용공고 상세 목록
        posting_list = [
            ProspectPosting(
                title=p.title or "",
                url=p.posting_url or "",
                keyword=p.keyword_matched or "",
                location=p.location or "",
                career=p.career or "",
            )
            for p in postings if p.posting_url
        ]

        prospects.append(ProspectResponse(
            signal_id=s.id,
            company_name=s.company_name,
            source="jobkorea",
            postings_count=len(postings),
            keywords=keywords,
            locations=locations,
            signal_type="new_prospect",
            confidence_score=min(len(postings) * 20, 100),
            postings=posting_list,
            employee_count=jp.employee_count_estimate if jp else None,
            jobplanet_rating=jp.overall_rating if jp else None,
            jobplanet_url=jp.jobplanet_url if jp else None,
            industry_hint=industry_hint,
        ))

    return prospects


@router.post("/prospects/{signal_id}/convert")
async def convert_prospect(
    signal_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    signal = (await db.execute(
        select(MarketSignal).where(MarketSignal.id == signal_id)
    )).scalar_one_or_none()
    if not signal:
        raise HTTPException(404)

    existing = (await db.execute(
        select(Customer).where(Customer.name == signal.company_name)
    )).scalar_one_or_none()

    if existing:
        signal.is_actioned = True
        signal.customer_id = existing.id
        await db.flush()
        return {"customer_id": existing.id, "created": False}

    from app.models import CustomerGrade
    customer = Customer(
        name=signal.company_name,
        grade=CustomerGrade.잠재,
        notes=f"채용동향 발굴 | 관련 키워드: {', '.join(signal.related_keywords or [])}",
    )
    db.add(customer)
    await db.flush()

    signal.is_actioned = True
    signal.customer_id = customer.id
    await db.flush()
    return {"customer_id": customer.id, "created": True}


@router.get("/overview", response_model=MarketOverviewResponse)
async def market_overview(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    total = (await db.execute(select(func.count(JobPosting.id)))).scalar() or 0

    autodesk = (await db.execute(
        select(func.count(JobPosting.id))
        .where(JobPosting.keyword_category == "product")
    )).scalar() or 0

    competitor = (await db.execute(
        select(func.count(JobPosting.id))
        .where(JobPosting.keyword_category == "competitor")
    )).scalar() or 0

    new_prospects = (await db.execute(
        select(func.count(MarketSignal.id))
        .where(MarketSignal.signal_type == SignalType.new_prospect, MarketSignal.is_actioned == False)
    )).scalar() or 0

    unread = (await db.execute(
        select(func.count(MarketSignal.id)).where(MarketSignal.is_read == False)
    )).scalar() or 0

    # Competitor ratio
    comp_result = await db.execute(
        select(JobPosting.keyword_matched, func.count(JobPosting.id))
        .where(JobPosting.keyword_category.in_(["product", "competitor"]))
        .group_by(JobPosting.keyword_matched)
        .order_by(func.count(JobPosting.id).desc())
    )
    comp_rows = comp_result.all()
    comp_total = sum(r[1] for r in comp_rows) or 1
    competitor_ratio = [
        CompetitorRatioItem(name=r[0], count=r[1], percentage=round(r[1] / comp_total * 100, 1))
        for r in comp_rows
    ]

    # Top hiring companies (잘못 파싱된 회사명 제외)
    top_result = await db.execute(
        select(JobPosting.company_name, func.count(JobPosting.id))
        .where(
            JobPosting.keyword_category == "product",
            JobPosting.company_name.isnot(None),
            JobPosting.company_name != "",
            ~JobPosting.company_name.op("~")(r"^(경력|신입|연봉|[0-9]{2}/|~|면접후|회사내규|월급|시급|협의)"),
            ~JobPosting.company_name.op("~")(r"(등록|수정|마감|지원자)$"),
        )
        .group_by(JobPosting.company_name)
        .order_by(func.count(JobPosting.id).desc())
        .limit(10)
    )
    top_hiring = [{"company": r[0], "count": r[1]} for r in top_result.all()]

    # Region distribution
    region_result = await db.execute(
        select(JobPosting.location, func.count(JobPosting.id))
        .where(JobPosting.location.isnot(None), JobPosting.location != "")
        .group_by(JobPosting.location)
        .order_by(func.count(JobPosting.id).desc())
        .limit(10)
    )
    region_dist = {r[0]: r[1] for r in region_result.all()}

    return MarketOverviewResponse(
        total_postings=total,
        autodesk_postings=autodesk,
        competitor_postings=competitor,
        new_prospects=new_prospects,
        signals_unread=unread,
        competitor_ratio=competitor_ratio,
        top_hiring_companies=top_hiring,
        region_distribution=region_dist,
    )


@router.get("/dashboard-widget", response_model=DashboardMarketWidget)
async def dashboard_widget(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    now = datetime.now(timezone.utc)
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)

    today_new = (await db.execute(
        select(func.count(JobPosting.id)).where(JobPosting.crawled_at >= today_start)
    )).scalar() or 0

    competitor_alerts = (await db.execute(
        select(func.count(MarketSignal.id)).where(
            MarketSignal.signal_type == SignalType.competitor_threat,
            MarketSignal.is_read == False,
        )
    )).scalar() or 0

    top_signal = (await db.execute(
        select(MarketSignal)
        .where(MarketSignal.is_read == False)
        .order_by(desc(MarketSignal.created_at))
        .limit(1)
    )).scalar_one_or_none()

    # Weekly trend (7 days)
    weekly = []
    for i in range(6, -1, -1):
        day = (now - timedelta(days=i)).date()
        day_start = datetime(day.year, day.month, day.day, tzinfo=timezone.utc)
        day_end = day_start + timedelta(days=1)
        cnt = (await db.execute(
            select(func.count(JobPosting.id)).where(
                JobPosting.crawled_at >= day_start,
                JobPosting.crawled_at < day_end,
            )
        )).scalar() or 0
        weekly.append({"date": day.isoformat(), "count": cnt})

    return DashboardMarketWidget(
        today_new_postings=today_new,
        autodesk_demand_trend="stable",
        competitor_alert_count=competitor_alerts,
        top_signal=MarketSignalResponse(
            id=top_signal.id,
            signal_type=top_signal.signal_type.value,
            severity=top_signal.severity,
            title=top_signal.title,
            description=top_signal.description,
            company_name=top_signal.company_name,
            customer_id=top_signal.customer_id,
            related_keywords=top_signal.related_keywords or [],
            is_read=top_signal.is_read,
            is_actioned=top_signal.is_actioned,
            created_at=top_signal.created_at,
        ) if top_signal else None,
        weekly_trend=weekly,
    )


# --- Jobplanet Endpoints ---

@router.post("/jobplanet/company")
async def jobplanet_upsert(
    data: dict,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await jp_upsert(db, data)
    await db.flush()
    return {"id": result.id, "company_name": result.company_name}


@router.post("/jobplanet/bulk")
async def jobplanet_bulk(
    data: List[dict],
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await jp_bulk_upsert(db, data)


@router.post("/jobplanet/generate-sample")
async def jobplanet_generate_sample(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await jp_sample_data(db)


@router.get("/jobplanet/companies", response_model=List[JobplanetCompanyResponse])
async def jobplanet_list(
    page: int = 1,
    size: int = 50,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = select(JobplanetCompany).order_by(desc(JobplanetCompany.overall_rating)).offset((page - 1) * size).limit(size)
    return (await db.execute(q)).scalars().all()


@router.get("/jobplanet/customer/{customer_id}")
async def jobplanet_customer_reputation(
    customer_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await get_customer_reputation(db, customer_id)
    if not result:
        return {"status": "no_data"}
    return result


@router.get("/jobplanet/stats")
async def jobplanet_stats(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    total = (await db.execute(select(func.count(JobplanetCompany.id)))).scalar() or 0
    avg_rating = (await db.execute(
        select(func.avg(JobplanetCompany.overall_rating)).where(JobplanetCompany.overall_rating.isnot(None))
    )).scalar()
    low_rating = (await db.execute(
        select(func.count(JobplanetCompany.id)).where(JobplanetCompany.overall_rating < 3.0)
    )).scalar() or 0
    with_customer = (await db.execute(
        select(func.count(JobplanetCompany.id)).where(JobplanetCompany.customer_id.isnot(None))
    )).scalar() or 0

    return {
        "total_companies": total,
        "avg_rating": round(float(avg_rating or 0), 2),
        "low_rating_count": low_rating,
        "matched_to_crm": with_customer,
    }


# --- Partner Center Sync Endpoints ---

@router.post("/partner/sync")
async def partner_sync_endpoint(
    data: dict,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    csn = data.get("csn")
    subscriptions = data.get("subscriptions", [])
    if not csn:
        raise HTTPException(400, "csn required")
    return await sync_subscription_status(db, csn, subscriptions)


@router.post("/partner/bulk-sync")
async def partner_bulk_sync(
    data: List[dict],
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await bulk_sync(db, data)


@router.get("/partner/renewal-urgency")
async def partner_renewal_urgency(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await get_renewal_urgency_report(db)


# --- Competitor News ---

@router.get("/news")
async def get_competitor_news(
    page: int = 1,
    size: int = 20,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = (
        select(MarketSignal)
        .where(MarketSignal.signal_type == SignalType.competitor_threat)
        .order_by(desc(MarketSignal.created_at))
        .offset((page - 1) * size)
        .limit(size)
    )
    signals = (await db.execute(q)).scalars().all()
    return [
        {
            "id": s.id, "title": s.title, "description": s.description,
            "company_name": s.company_name, "severity": s.severity,
            "is_read": s.is_read, "created_at": s.created_at,
            "related_keywords": s.related_keywords or [],
        }
        for s in signals
    ]


@router.post("/news/crawl")
async def trigger_news_crawl(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    from app.services.news_crawler import crawl_competitor_news
    result = await crawl_competitor_news(db)
    return result


@router.post("/partner/generate-alerts")
async def partner_generate_alerts(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    count = await generate_renewal_alerts(db)
    return {"alerts_created": count}
