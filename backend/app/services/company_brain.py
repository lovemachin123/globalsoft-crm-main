"""사내 뉴럴 서치 - SQL 기반 검색 + LLM RAG + 퍼지 검색"""
import logging
from typing import List

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, or_, func, text

logger = logging.getLogger(__name__)

# 동의어 매핑 (한국어 ↔ 영어, 약어, 오타 등)
SYNONYM_MAP = {
    "오토캐드": ["AutoCAD", "ACAD", "autocad"],
    "autocad": ["오토캐드", "ACAD", "AutoCAD"],
    "acad": ["AutoCAD", "오토캐드"],
    "인벤터": ["Inventor", "inventor"],
    "inventor": ["인벤터", "Inventor"],
    "레빗": ["Revit", "revit"],
    "revit": ["레빗", "Revit"],
    "시빌": ["Civil 3D", "civil"],
    "civil": ["시빌", "Civil 3D"],
    "맥스": ["3ds Max", "3dsmax"],
    "3dsmax": ["3ds Max", "맥스"],
    "나비스웍스": ["Navisworks", "navisworks"],
    "navisworks": ["나비스웍스", "Navisworks"],
    "오토데스크": ["Autodesk", "autodesk"],
    "autodesk": ["오토데스크", "Autodesk"],
    "브릭스캐드": ["BricsCAD", "bricscad"],
    "bricscad": ["브릭스캐드", "BricsCAD"],
    "지더블유캐드": ["ZWCAD", "zwcad"],
    "zwcad": ["지더블유캐드", "ZWCAD"],
    "어도비": ["Adobe", "adobe"],
    "adobe": ["어도비", "Adobe"],
    "마이크로소프트": ["Microsoft", "MS", "ms"],
    "microsoft": ["마이크로소프트", "MS"],
    "ms": ["Microsoft", "마이크로소프트"],
    "한컴": ["한컴오피스", "Hancom"],
    "안랩": ["AhnLab", "ahnlab", "V3"],
    "ahnlab": ["안랩", "AhnLab", "V3"],
    "카스퍼스키": ["Kaspersky", "kaspersky"],
    "kaspersky": ["카스퍼스키", "Kaspersky"],
    "줌": ["Zoom", "zoom"],
    "zoom": ["줌", "Zoom"],
    "라이센스": ["라이선스", "license"],
    "라이선스": ["라이센스", "license"],
    "license": ["라이선스", "라이센스"],
    "갱신": ["renewal", "리뉴얼"],
    "리뉴얼": ["갱신", "renewal"],
    "renewal": ["갱신", "리뉴얼"],
    "견적": ["quote", "견적서"],
    "영업": ["sales", "opportunity"],
    "티켓": ["ticket", "지원"],
}


def expand_keywords(keywords: List[str]) -> List[str]:
    """키워드를 동의어로 확장"""
    expanded = set()
    for kw in keywords:
        expanded.add(kw)
        kw_lower = kw.lower()
        if kw_lower in SYNONYM_MAP:
            expanded.update(SYNONYM_MAP[kw_lower])
    return list(expanded)


async def _is_db_search_enabled() -> bool:
    """admin 설정에서 brain DB 검색 활성화 여부 확인"""
    import json, os
    path = os.path.join("/app/data", "brain_db_search.json")
    try:
        with open(path) as f:
            return json.load(f).get("enabled", True)
    except (FileNotFoundError, json.JSONDecodeError):
        return True  # 기본 활성화


async def index_documents(db: AsyncSession) -> dict:
    """인덱싱 (SQL 기반이므로 별도 인덱싱 불필요, 호환용)"""
    return {"indexed": 0, "message": "SQL 기반 검색 - 별도 인덱싱 불필요"}


async def search_brain(db: AsyncSession, query: str, n_results: int = 5) -> dict:
    """SQL LIKE 검색 + LLM 답변 생성"""
    from app.routers.ai import call_llm
    from app.models import Customer, SupportTicket, Opportunity, Memo
    from app.models.customer import Contact
    from app.models.pws import PwsAccount

    raw_keywords = [k.strip() for k in query.split() if len(k.strip()) >= 2][:5]
    keywords = expand_keywords(raw_keywords)
    context_parts = []
    sources = []
    seen_ids = set()

    db_search_enabled = await _is_db_search_enabled()

    def _ilike_conditions(column, kws):
        return or_(*[column.ilike(f"%{kw}%") for kw in kws])

    # 고객 검색 (ILIKE + trigram similarity)
    results = (await db.execute(
        select(Customer).where(
            or_(_ilike_conditions(Customer.name, keywords), _ilike_conditions(Customer.notes, keywords))
        ).limit(5)
    )).scalars().all()
    # trigram 보완 검색
    for kw in raw_keywords:
        trgm_results = (await db.execute(
            select(Customer).where(
                func.similarity(Customer.name, kw) > 0.2
            ).order_by(func.similarity(Customer.name, kw).desc()).limit(3)
        )).scalars().all()
        results = list(results) + [r for r in trgm_results if r.id not in {c.id for c in results}]
    for c in results:
        if c.id in seen_ids:
            continue
        seen_ids.add(c.id)
        t = f"고객: {c.name}\n업종: {c.industry or ''}\n이메일: {c.email or ''}\n전화: {c.phone or ''}\n메모: {(c.notes or '')[:300]}"
        context_parts.append(t)
        sources.append({"type": "customer", "entity_id": c.id, "title": c.name, "relevance": 0.9})

    # 담당자(Contact) 검색
    if db_search_enabled:
        results = (await db.execute(
            select(Contact, Customer.name).join(Customer, Contact.customer_id == Customer.id).where(
                or_(_ilike_conditions(Contact.name, keywords), _ilike_conditions(Contact.email, keywords),
                    _ilike_conditions(Contact.phone, keywords), _ilike_conditions(Contact.department, keywords))
            ).limit(5)
        )).all()
        for contact, cust_name in results:
            key = f"contact-{contact.id}"
            if key in seen_ids:
                continue
            seen_ids.add(key)
            t = f"담당자: {contact.name}\n소속: {cust_name}\n직책: {contact.position or ''}\n부서: {contact.department or ''}\n이메일: {contact.email or ''}\n전화: {contact.phone or ''}"
            context_parts.append(t)
            sources.append({"type": "contact", "entity_id": contact.id, "title": f"{contact.name} ({cust_name})", "relevance": 0.85})

        # PWS 계정 검색
        results = (await db.execute(
            select(PwsAccount).where(
                or_(_ilike_conditions(PwsAccount.name, keywords), _ilike_conditions(PwsAccount.csn, keywords))
            ).limit(5)
        )).scalars().all()
        for acct in results:
            key = f"pws-{acct.id}"
            if key in seen_ids:
                continue
            seen_ids.add(key)
            t = f"PWS계정: {acct.name}\nCSN: {acct.csn or ''}\n활성시트: {acct.active_seats or 0}\n구독: {acct.subscription_count or 0}\n산업: {acct.industry_group or ''}"
            context_parts.append(t)
            sources.append({"type": "pws_account", "entity_id": acct.id, "title": acct.name, "relevance": 0.8})

    # 티켓 검색
    results = (await db.execute(
        select(SupportTicket).where(
            or_(_ilike_conditions(SupportTicket.title, keywords), _ilike_conditions(SupportTicket.description, keywords))
        ).limit(5)
    )).scalars().all()
    for t in results:
        key = f"ticket-{t.id}"
        if key in seen_ids:
            continue
        seen_ids.add(key)
        txt = f"티켓 #{t.id}: {t.title or ''}\n{(t.description or '')[:300]}"
        context_parts.append(txt)
        sources.append({"type": "ticket", "entity_id": t.id, "title": f"티켓 #{t.id}: {t.title or ''}", "relevance": 0.7})

    # 메모 검색
    results = (await db.execute(
        select(Memo).where(
            or_(_ilike_conditions(Memo.title, keywords), _ilike_conditions(Memo.content, keywords))
        ).limit(5)
    )).scalars().all()
    for m in results:
        key = f"memo-{m.id}"
        if key in seen_ids:
            continue
        seen_ids.add(key)
        txt = f"메모: {m.title or ''}\n{(m.content or '')[:300]}"
        context_parts.append(txt)
        sources.append({"type": "memo", "entity_id": m.id, "title": m.title or "", "relevance": 0.6})

    context_parts = context_parts[:n_results]
    sources = sources[:n_results]

    if context_parts:
        context = "\n---\n".join(context_parts)
        prompt = f"""다음은 CRM 시스템의 관련 문서입니다:

{context}

위 문서를 참고하여 다음 질문에 답변하세요. 문서에 없는 내용은 추측하지 마세요.

질문: {query}"""
    else:
        prompt = f"CRM 데이터 기반으로 답변해주세요: {query}"

    answer, model = await call_llm(prompt, db)
    return {"answer": answer, "model": model, "sources": sources}
