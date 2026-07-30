from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_, extract, text, case, literal
from typing import Optional, List
from datetime import datetime
import json
import logging

from app.database import get_db

logger = logging.getLogger(__name__)
from app.auth import get_current_user
from app.models.user import User
from app.models.tech_support import TechSupportTicket, TechSupportKeyword
from app.schemas.tech_support import (
    TechSupportTicketResponse, TechSupportTicketList,
    SuggestItem, SuggestResponse,
    TechSupportStats, CategoryStat, MonthStat,
    TechSupportFilters,
)
from app.config import get_settings

router = APIRouter(prefix="/api/tech-support", tags=["tech-support"])

# --- 한국어 자모 분해 ---
CHOSUNG = list("ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ")
JUNGSUNG = list("ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ")
JONGSUNG = [""] + list("ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ")

UNICODE_HANGUL_START = 0xAC00


def decompose_korean(text_str: str) -> str:
    result = []
    for ch in text_str:
        code = ord(ch)
        if 0xAC00 <= code <= 0xD7A3:
            offset = code - UNICODE_HANGUL_START
            cho = offset // (21 * 28)
            jung = (offset % (21 * 28)) // 28
            jong = offset % 28
            result.append(CHOSUNG[cho])
            result.append(JUNGSUNG[jung])
            if jong > 0:
                result.append(JONGSUNG[jong])
        else:
            result.append(ch)
    return "".join(result)


# --- Redis 캐시 헬퍼 ---
_redis = None


async def get_redis():
    global _redis
    if _redis is None:
        import redis.asyncio as aioredis
        settings = get_settings()
        _redis = aioredis.from_url(settings.REDIS_URL, decode_responses=True)
    return _redis


async def cache_get(key: str):
    try:
        r = await get_redis()
        val = await r.get(key)
        return json.loads(val) if val else None
    except Exception as e:
        logger.warning(f"Redis cache_get 실패 ({key}): {e}")
        return None


async def cache_set(key: str, data, ttl: int = 300):
    try:
        r = await get_redis()
        await r.set(key, json.dumps(data, default=str, ensure_ascii=False), ex=ttl)
    except Exception as e:
        logger.warning(f"Redis cache_set 실패 ({key}): {e}")


# --- 엔드포인트 ---


@router.get("/tickets", response_model=TechSupportTicketList)
async def list_tickets(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    company_name: Optional[str] = None,
    sales_rep: Optional[str] = None,
    category: Optional[str] = None,
    product_name: Optional[str] = None,
    date_from: Optional[datetime] = None,
    date_to: Optional[datetime] = None,
    search: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = select(TechSupportTicket)
    count_q = select(func.count(TechSupportTicket.id))

    conditions = []
    if company_name:
        conditions.append(TechSupportTicket.company_name == company_name)
    if sales_rep:
        conditions.append(TechSupportTicket.sales_rep == sales_rep)
    if category:
        conditions.append(TechSupportTicket.category == category)
    if product_name:
        conditions.append(TechSupportTicket.product_name == product_name)
    if date_from:
        conditions.append(TechSupportTicket.created_date >= date_from)
    if date_to:
        conditions.append(TechSupportTicket.created_date <= date_to)
    if search:
        like_pat = f"%{search}%"
        conditions.append(
            TechSupportTicket.company_name.ilike(like_pat)
            | TechSupportTicket.product_name.ilike(like_pat)
            | TechSupportTicket.category.ilike(like_pat)
            | TechSupportTicket.description.ilike(like_pat)
            | TechSupportTicket.sales_rep.ilike(like_pat)
        )

    if conditions:
        q = q.where(and_(*conditions))
        count_q = count_q.where(and_(*conditions))

    total = (await db.execute(count_q)).scalar() or 0
    offset = (page - 1) * page_size
    q = q.order_by(TechSupportTicket.created_date.desc().nullslast()).offset(offset).limit(page_size)
    result = await db.execute(q)
    items = [TechSupportTicketResponse.model_validate(r) for r in result.scalars().all()]

    return TechSupportTicketList(items=items, total=total, page=page, page_size=page_size)


@router.get("/suggest", response_model=SuggestResponse)
async def suggest(
    q: str = Query(..., min_length=1, max_length=100),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    cache_key = f"ts:suggest:{q}"
    cached = await cache_get(cache_key)
    if cached:
        return SuggestResponse(suggestions=[SuggestItem(**s) for s in cached])

    decomposed_q = decompose_korean(q)
    suggestions: List[SuggestItem] = []

    # pg_trgm 기반 유사도 검색 + 최신순 가중치
    # 각 필드별로 유사도 검색 수행
    queries = [
        ("company", "company_name"),
        ("product", "product_name"),
        ("category", "category"),
    ]

    ALLOWED_SUGGEST_COLUMNS = {"company_name", "product_name", "category"}
    for suggest_type, column in queries:
        if column not in ALLOWED_SUGGEST_COLUMNS:
            continue
        sql = text(f"""
            SELECT DISTINCT {column} AS val,
                   similarity({column}, :q) AS sim,
                   MAX(created_date) AS latest
            FROM tech_support_tickets
            WHERE {column} IS NOT NULL
              AND (similarity({column}, :q) > 0.1 OR {column} ILIKE :like_q)
            GROUP BY {column}
            ORDER BY sim DESC
            LIMIT 5
        """)
        result = await db.execute(sql, {"q": q, "like_q": f"%{q}%"})
        rows = result.all()

        now = datetime.now()
        for row in rows:
            val, sim, latest = row
            recency = 0.0
            if latest:
                days_ago = (now - latest).days if latest.tzinfo is None else (now.replace(tzinfo=latest.tzinfo) - latest).days
                recency = max(0, 1.0 - days_ago / 365.0)
            score = sim * 0.7 + recency * 0.3
            suggestions.append(SuggestItem(text=val, type=suggest_type, score=round(score, 4)))

    # 키워드 테이블에서도 검색
    kw_sql = text("""
        SELECT keyword, mapped_category, mapped_product,
               similarity(keyword, :q) AS sim
        FROM tech_support_keywords
        WHERE similarity(keyword, :q) > 0.1 OR keyword ILIKE :like_q
        ORDER BY sim DESC
        LIMIT 5
    """)
    kw_result = await db.execute(kw_sql, {"q": q, "like_q": f"%{q}%"})
    for row in kw_result.all():
        keyword, cat, prod, sim = row
        suggestions.append(SuggestItem(text=keyword, type="keyword", score=round(float(sim) * 0.7, 4)))

    # 자모 분해 기반 추가 매칭 (기존 결과가 부족할 때)
    if len(suggestions) < 3 and decomposed_q != q:
        fallback_sql = text("""
            SELECT DISTINCT company_name AS val, 'company' AS type
            FROM tech_support_tickets WHERE company_name IS NOT NULL
            UNION
            SELECT DISTINCT product_name, 'product'
            FROM tech_support_tickets WHERE product_name IS NOT NULL
            UNION
            SELECT DISTINCT category, 'category'
            FROM tech_support_tickets WHERE category IS NOT NULL
        """)
        all_vals = await db.execute(fallback_sql)
        for row in all_vals.all():
            val, stype = row
            if val and decompose_korean(val).find(decomposed_q) >= 0:
                if not any(s.text == val for s in suggestions):
                    suggestions.append(SuggestItem(text=val, type=stype, score=0.5))

    # 점수 내림차순 정렬, 상위 10개
    suggestions.sort(key=lambda s: s.score, reverse=True)
    suggestions = suggestions[:10]

    # 캐시 저장 (60초)
    await cache_set(cache_key, [s.model_dump() for s in suggestions], ttl=60)

    return SuggestResponse(suggestions=suggestions)


@router.get("/stats", response_model=TechSupportStats)
async def stats(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    cache_key = "ts:stats"
    cached = await cache_get(cache_key)
    if cached:
        return TechSupportStats(**cached)

    T = TechSupportTicket

    total = (await db.execute(select(func.count(T.id)))).scalar() or 0

    # 평균 해결일수
    avg_days_result = await db.execute(
        select(func.avg(
            extract("epoch", T.completed_date - T.created_date) / 86400.0
        )).where(and_(T.completed_date.isnot(None), T.created_date.isnot(None)))
    )
    avg_days = avg_days_result.scalar()
    avg_resolution_days = round(float(avg_days), 1) if avg_days else None

    # 카테고리별
    cat_result = await db.execute(
        select(T.category, func.count(T.id))
        .where(T.category.isnot(None))
        .group_by(T.category)
        .order_by(func.count(T.id).desc())
    )
    by_category = [CategoryStat(name=r[0], count=r[1]) for r in cat_result.all()]

    # 제품별 상위 10
    prod_result = await db.execute(
        select(T.product_name, func.count(T.id))
        .where(T.product_name.isnot(None))
        .group_by(T.product_name)
        .order_by(func.count(T.id).desc())
        .limit(10)
    )
    by_product = [CategoryStat(name=r[0], count=r[1]) for r in prod_result.all()]

    # 영업담당자별
    rep_result = await db.execute(
        select(T.sales_rep, func.count(T.id))
        .where(T.sales_rep.isnot(None))
        .group_by(T.sales_rep)
        .order_by(func.count(T.id).desc())
    )
    by_sales_rep = [CategoryStat(name=r[0], count=r[1]) for r in rep_result.all()]

    # 월별
    month_result = await db.execute(
        select(
            func.to_char(T.created_date, 'YYYY-MM').label("month"),
            func.count(T.id)
        )
        .where(T.created_date.isnot(None))
        .group_by(text("1"))
        .order_by(text("1"))
    )
    by_month = [MonthStat(month=r[0], count=r[1]) for r in month_result.all()]

    result = TechSupportStats(
        total_tickets=total,
        avg_resolution_days=avg_resolution_days,
        by_category=by_category,
        by_product=by_product,
        by_sales_rep=by_sales_rep,
        by_month=by_month,
    )

    await cache_set(cache_key, result.model_dump(), ttl=300)
    return result


@router.get("/filters", response_model=TechSupportFilters)
async def filters(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    cache_key = "ts:filters"
    cached = await cache_get(cache_key)
    if cached:
        return TechSupportFilters(**cached)

    T = TechSupportTicket

    async def distinct_vals(col):
        result = await db.execute(
            select(col).where(col.isnot(None)).distinct().order_by(col)
        )
        return [r[0] for r in result.all()]

    company_names = await distinct_vals(T.company_name)
    sales_reps = await distinct_vals(T.sales_rep)
    categories = await distinct_vals(T.category)
    product_names = await distinct_vals(T.product_name)

    result = TechSupportFilters(
        company_names=company_names,
        sales_reps=sales_reps,
        categories=categories,
        product_names=product_names,
    )

    await cache_set(cache_key, result.model_dump(), ttl=300)
    return result
