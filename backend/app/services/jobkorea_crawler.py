import re
from datetime import datetime, timezone
from typing import List, Dict, Optional
import httpx
from bs4 import BeautifulSoup
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from app.models import (
    JobPosting, JobKeywordTracker, JobMarketSnapshot, MarketSignal,
    PwsAccount, Customer,
    KeywordCategory, SignalType,
)


PRODUCT_KEYWORDS = [
    "AutoCAD", "Revit", "Inventor", "Fusion 360", "3ds Max",
    "Maya", "Civil 3D", "Navisworks", "BIM 360", "Vault",
]

COMPETITOR_KEYWORDS = [
    "SolidWorks", "CATIA", "SketchUp", "ArchiCAD",
    "ZWCAD", "BricsCAD", "Rhino", "Bentley",
]

SKILL_KEYWORDS = [
    "BIM", "CAD설계", "3D모델링", "PLM", "CAM", "CAE",
]

ALL_KEYWORDS = {
    KeywordCategory.product: PRODUCT_KEYWORDS,
    KeywordCategory.competitor: COMPETITOR_KEYWORDS,
    KeywordCategory.skill: SKILL_KEYWORDS,
}

HEADERS = {
    "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    "Accept-Language": "ko-KR,ko;q=0.9",
}


async def crawl_keyword(keyword: str, category: KeywordCategory) -> List[dict]:
    postings = []
    try:
        async with httpx.AsyncClient(timeout=30.0, follow_redirects=True) as client:
            url = f"https://www.jobkorea.co.kr/Search/?stext={keyword}&tabType=recruit"
            resp = await client.get(url, headers=HEADERS)
            if resp.status_code != 200:
                return []

            soup = BeautifulSoup(resp.text, "html.parser")

            # 잡코리아 신규 React 기반 구조: /Recruit/GI_Read 링크를 기준으로 카드 파싱
            job_links = soup.find_all("a", href=re.compile(r"/Recruit/GI_Read", re.I))
            seen_hrefs = set()
            for link in job_links:
                href = link.get("href", "")
                # 중복 공고 제거 (같은 GI_Read ID)
                match = re.search(r"/GI_Read/(\d+)", href)
                ext_id = match.group(1) if match else ""
                if not ext_id or ext_id in seen_hrefs:
                    continue
                seen_hrefs.add(ext_id)

                posting = _parse_posting_new(link, ext_id, keyword, category)
                if posting:
                    postings.append(posting)
                    if len(postings) >= 50:
                        break

    except Exception:
        pass

    return postings


def _parse_posting_new(link, ext_id: str, keyword: str, category: KeywordCategory) -> Optional[dict]:
    """잡코리아 React 기반 신규 구조 파싱 (span 텍스트 기반)"""
    try:
        href = link.get("href", "")
        posting_url = href if href.startswith("http") else f"https://www.jobkorea.co.kr{href}"

        # 카드 컨테이너: link 상위 2~4 레벨에 span들이 모여있는 div
        card = link.parent
        for _ in range(4):
            if card is None:
                break
            spans = [s.get_text(strip=True) for s in card.find_all("span", recursive=False)]
            if len(spans) >= 3:
                break
            # 전체 span 탐색
            all_spans = [s.get_text(strip=True) for s in card.find_all("span") if s.get_text(strip=True)]
            if len(all_spans) >= 3:
                spans = all_spans
                break
            card = card.parent

        if card is None:
            return None

        # span 목록에서 불필요한 항목 제거
        SKIP_TEXTS = {"스크랩", "즉시 지원", "관심", "지원하기", "신입 지원 가능", "경력 지원 가능"}
        spans_clean = [s for s in spans if s and s not in SKIP_TEXTS and len(s) > 1]

        if len(spans_clean) < 2:
            return None

        # 제목: 가장 긴 span (공고 제목이 보통 가장 김)
        title = max(spans_clean, key=len) if spans_clean else ""
        # 회사명: 제목 다음 span (제목 index + 1)
        title_idx = spans_clean.index(title) if title in spans_clean else -1
        company = spans_clean[title_idx + 1] if title_idx >= 0 and title_idx + 1 < len(spans_clean) else ""
        location = spans_clean[title_idx + 2] if title_idx >= 0 and title_idx + 2 < len(spans_clean) else ""
        career = spans_clean[0] if spans_clean and title_idx > 0 else ""

        # 잘못된 회사명 필터링 (경력, 신입 등 채용 조건이 회사명으로 잡히는 경우)
        INVALID_COMPANY = {
            "경력", "신입", "경력무관", "신입·경력", "경력무관·신입",
            "홈페이지 지원", "외국계", "상장기업", "중소기업", "대기업",
            "정규직", "계약직", "프리랜서", "인턴", "파견직",
        }
        if not title or not company or company in INVALID_COMPANY:
            return None
        # 패턴 기반 추가 필터링: 경력N년, 날짜, 연봉 등
        import re
        INVALID_PATTERNS = re.compile(
            r'(^경력\d|^신입[·\-]|^연봉|^[0-9]{2}/[0-9]{2}|^[0-9]{4}/|^~|^이상|^이하|^면접후|^회사내규|^월급|^시급|^협의|등록$|수정$|마감$|^D-\d|^지원자|^중소기업\(|^대기업\(|^외국계\(|^\d+명)'
        )
        if INVALID_PATTERNS.search(company):
            return None

        return {
            "source": "jobkorea",
            "external_id": ext_id,
            "company_name": company,
            "title": title,
            "duty": "",
            "skills": [],
            "location": location,
            "career": career,
            "education": "",
            "posting_url": posting_url,
            "keyword_matched": keyword,
            "keyword_category": category.value,
        }
    except Exception:
        return None


def _parse_posting(item, keyword: str, category: KeywordCategory, soup) -> Optional[dict]:
    try:
        title_el = item.select_one("a[class*='title'], .post-list-info a, a")
        company_el = item.select_one("[class*='company'], .post-list-corp a, .name")

        title = title_el.get_text(strip=True) if title_el else ""
        company = company_el.get_text(strip=True) if company_el else ""
        href = title_el.get("href", "") if title_el else ""

        if not title or not company:
            return None

        posting_url = f"https://www.jobkorea.co.kr{href}" if href.startswith("/") else href
        external_id = ""
        if href:
            match = re.search(r"(\d+)", href)
            if match:
                external_id = match.group(1)

        location_el = item.select_one("[class*='loc'], .post-list-info .option")
        career_el = item.select_one("[class*='career'], .post-list-info .exp")
        edu_el = item.select_one("[class*='edu']")

        skills = []
        chip_els = item.select("[class*='chip'], [class*='tag'], [class*='skill']")
        for chip in chip_els:
            skills.append(chip.get_text(strip=True))

        return {
            "source": "jobkorea",
            "external_id": external_id,
            "company_name": company,
            "title": title,
            "duty": "",
            "skills": skills,
            "location": location_el.get_text(strip=True) if location_el else "",
            "career": career_el.get_text(strip=True) if career_el else "",
            "education": edu_el.get_text(strip=True) if edu_el else "",
            "posting_url": posting_url,
            "keyword_matched": keyword,
            "keyword_category": category.value,
        }
    except Exception:
        return None


def _extract_escaped_json_field(text: str, field: str) -> Optional[str]:
    """이스케이프된 JSON에서 필드 추출. text 내 실제 문자: \"field\":\"value\" (백슬래시+따옴표)"""
    # 패턴: \"field\":\"value\" 또는 "field":"value"  (null 제외)
    for sep in ['\\\\"', '\\"', '"']:
        pattern = rf'{sep}{field}{sep}\s*:\s*{sep}([^"\\]+)'
        m = re.search(pattern, text)
        if m and m.group(1) != 'null':
            return m.group(1)
    return None


async def fetch_posting_detail(posting_url: str) -> dict:
    """잡코리아 상세 페이지에서 담당자 정보 및 기업 정보를 추출 (embedded JSON 파싱)"""
    detail = {}
    try:
        async with httpx.AsyncClient(timeout=20.0, follow_redirects=True) as client:
            resp = await client.get(posting_url, headers=HEADERS)
            if resp.status_code != 200:
                return detail
            text = resp.text

            # 1) embedded JSON에서 hrManager 객체 추출
            # 실제 패턴: hrManager\\":{\\"name\\":\\"이영옥\\",...,\\"email\\":\\"x@y.com\\",...}
            # null 값이 포함되므로 } 대신 다음 객체 키까지 매칭
            mgr_match = re.search(r'hrManager\\\\"?\s*:\s*\{(.{5,800}?Exposable)', text)
            if not mgr_match:
                mgr_match = re.search(r'hrManager\\?"?\s*:\s*\{(.{5,800}?)\}', text)
            if not mgr_match:
                mgr_match = re.search(r'[Mm]anager"\s*:\s*\{(.{5,500}?)\}', text)
            if mgr_match:
                mgr_raw = mgr_match.group(1)
                name = _extract_escaped_json_field(mgr_raw, "name")
                dept = _extract_escaped_json_field(mgr_raw, "department")
                phone = _extract_escaped_json_field(mgr_raw, "phoneNumber")
                cell = _extract_escaped_json_field(mgr_raw, "mobileNumber") or _extract_escaped_json_field(mgr_raw, "cellPhoneNumber")
                email = _extract_escaped_json_field(mgr_raw, "email")
                if name:
                    detail["contact_name"] = name
                if dept:
                    detail["contact_dept"] = dept
                if phone:
                    detail["contact_phone"] = phone
                if cell:
                    detail["contact_mobile"] = cell
                if email and "jobkorea" not in email.lower():
                    detail["contact_email"] = email

            # 1b) companyName 추출 (검색 결과 파싱이 부정확할 수 있으므로 보정용)
            cn = _extract_escaped_json_field(text, "companyName")
            if cn and len(cn) >= 2:
                detail["company_name"] = cn

            # 2) embedded JSON에서 company 정보 추출 (텍스트 전체에서 필드 직접 검색)
            industry = _extract_escaped_json_field(text, "industryName")
            comp_type = _extract_escaped_json_field(text, "companyTypeName")
            if industry:
                detail["company_type"] = f"{comp_type} / {industry}" if comp_type else industry
            elif comp_type:
                detail["company_type"] = comp_type

            emp = _extract_escaped_json_field(text, "employeeCount")
            if emp:
                detail["employee_count"] = emp

            estab = _extract_escaped_json_field(text, "establishedYear") or _extract_escaped_json_field(text, "foundingDate")
            if estab:
                detail["established"] = estab

            hp = _extract_escaped_json_field(text, "homepageUrl")
            if hp:
                detail["homepage"] = hp

            # 3) 폴백: raw text에서 이메일/모바일 추출
            if "contact_email" not in detail:
                em = re.search(r"[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}", text)
                if em and "jobkorea" not in em.group(0).lower():
                    detail["contact_email"] = em.group(0)

            if "contact_mobile" not in detail:
                mb = re.search(r"(01[016789][\-\s]?\d{3,4}[\-\s]?\d{4})", text)
                if mb:
                    detail["contact_mobile"] = mb.group(1).replace(" ", "")

    except Exception:
        pass
    return detail


async def enrich_postings(db: AsyncSession, limit: int = 50) -> dict:
    """기존 공고에 상세 정보를 추가 (contact_name이 없는 것 대상)"""
    import asyncio
    postings = (await db.execute(
        select(JobPosting).where(
            JobPosting.posting_url.isnot(None),
            JobPosting.contact_name.is_(None),
            JobPosting.source == "jobkorea",
        ).order_by(JobPosting.id.desc()).limit(limit)
    )).scalars().all()

    enriched = 0
    for p in postings:
        if not p.posting_url:
            continue
        detail = await fetch_posting_detail(p.posting_url)
        if detail:
            for k, v in detail.items():
                if hasattr(p, k) and v:
                    setattr(p, k, v)
            enriched += 1
        await asyncio.sleep(0.5)  # rate limit

    await db.commit()
    return {"total": len(postings), "enriched": enriched}


async def crawl_all_keywords(db: AsyncSession) -> dict:
    results = {"total": 0, "by_keyword": {}}

    for category, keywords in ALL_KEYWORDS.items():
        for keyword in keywords:
            postings = await crawl_keyword(keyword, category)
            saved = 0

            for p in postings:
                ext_id = p.get("external_id", "")
                if ext_id:
                    existing = (await db.execute(
                        select(JobPosting).where(
                            JobPosting.external_id == ext_id,
                            JobPosting.source == "jobkorea"
                        )
                    )).scalar_one_or_none()
                    if existing:
                        continue

                # Fetch detail page for contact info
                if p.get("posting_url"):
                    import asyncio
                    detail = await fetch_posting_detail(p["posting_url"])
                    p.update({k: v for k, v in detail.items() if v})
                    await asyncio.sleep(0.3)

                posting = JobPosting(**p)
                db.add(posting)
                saved += 1

            # Update tracker
            tracker = (await db.execute(
                select(JobKeywordTracker).where(JobKeywordTracker.keyword == keyword)
            )).scalar_one_or_none()

            if tracker:
                tracker.last_crawled = datetime.now(timezone.utc)
                tracker.total_found += len(postings)
            else:
                tracker = JobKeywordTracker(
                    keyword=keyword,
                    category=category,
                    last_crawled=datetime.now(timezone.utc),
                    total_found=len(postings),
                )
                db.add(tracker)

            results["by_keyword"][keyword] = len(postings)
            results["total"] += saved

    await db.commit()
    return results


async def match_postings_with_crm(db: AsyncSession) -> dict:
    unmatched = (await db.execute(
        select(JobPosting).where(
            JobPosting.matched_customer_id.is_(None),
            JobPosting.matched_pws_csn.is_(None),
        )
    )).scalars().all()

    stats = {"matched_crm": 0, "matched_pws": 0, "new_prospects": 0, "signals": 0}

    seen_companies = set()

    for posting in unmatched:
        company = posting.company_name.strip()
        if not company:
            continue

        # Try CRM Customer match
        customer = (await db.execute(
            select(Customer).where(Customer.name.ilike(f"%{company}%"))
        )).scalar_one_or_none()

        if customer:
            posting.matched_customer_id = customer.id
            stats["matched_crm"] += 1

            # Generate signal for existing customer
            if posting.keyword_category == KeywordCategory.competitor.value:
                signal = MarketSignal(
                    signal_type=SignalType.competitor_threat,
                    severity="high",
                    title=f"[이탈 위험] {company} - 경쟁SW({posting.keyword_matched}) 인력 채용",
                    description=f"기존 고객 '{company}'이(가) {posting.keyword_matched} 관련 인력을 채용 중입니다. 경쟁 제품으로 전환 가능성을 점검하세요.",
                    company_name=company,
                    customer_id=customer.id,
                    related_keywords=[posting.keyword_matched],
                )
                db.add(signal)
                stats["signals"] += 1

            elif posting.keyword_category == KeywordCategory.product.value:
                signal = MarketSignal(
                    signal_type=SignalType.cross_sell,
                    severity="medium",
                    title=f"[크로스셀] {company} - {posting.keyword_matched} 인력 채용",
                    description=f"기존 고객 '{company}'이(가) {posting.keyword_matched} 관련 인력을 채용 중입니다. 추가 라이선스 수요를 확인하세요.",
                    company_name=company,
                    customer_id=customer.id,
                    related_keywords=[posting.keyword_matched],
                )
                db.add(signal)
                stats["signals"] += 1

            continue

        # Try PWS match
        pws = (await db.execute(
            select(PwsAccount).where(PwsAccount.name.ilike(f"%{company}%"))
        )).scalar_one_or_none()

        if pws:
            posting.matched_pws_csn = pws.csn
            posting.matched_customer_id = pws.customer_id
            stats["matched_pws"] += 1
            continue

        # New prospect (Autodesk-related only)
        if posting.keyword_category == KeywordCategory.product.value and company not in seen_companies:
            seen_companies.add(company)
            signal = MarketSignal(
                signal_type=SignalType.new_prospect,
                severity="medium",
                title=f"[잠재고객] {company} - {posting.keyword_matched} 채용 중",
                description=f"CRM 미등록 기업 '{company}'이(가) {posting.keyword_matched} 관련 인력을 채용합니다. 잠재 고객으로 등록을 검토하세요.",
                company_name=company,
                related_keywords=[posting.keyword_matched],
            )
            db.add(signal)
            stats["new_prospects"] += 1
            stats["signals"] += 1

    await db.commit()
    return stats


async def generate_market_snapshot(db: AsyncSession, keyword: str) -> Optional[JobMarketSnapshot]:
    today = datetime.now(timezone.utc).date()

    existing = (await db.execute(
        select(JobMarketSnapshot).where(
            JobMarketSnapshot.keyword == keyword,
            JobMarketSnapshot.snapshot_date == today,
        )
    )).scalar_one_or_none()

    if existing:
        return existing

    postings = (await db.execute(
        select(JobPosting).where(JobPosting.keyword_matched == keyword)
    )).scalars().all()

    by_region = {}
    by_company_type = {}
    by_career = {}

    for p in postings:
        loc = p.location or "기타"
        by_region[loc] = by_region.get(loc, 0) + 1
        career = p.career or "무관"
        by_career[career] = by_career.get(career, 0) + 1

    snapshot = JobMarketSnapshot(
        keyword=keyword,
        snapshot_date=today,
        total_count=len(postings),
        by_region=by_region,
        by_company_type=by_company_type,
        by_career=by_career,
    )
    db.add(snapshot)
    await db.commit()
    return snapshot
