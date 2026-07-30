from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
from typing import List
from pydantic import BaseModel
import re

from app.database import get_db
from app.auth import get_current_user
from app.models.user import User

router = APIRouter(prefix="/api/search", tags=["search"])


class SearchResult(BaseModel):
    entity_type: str
    entity_id: int
    title: str
    subtitle: str
    section: str
    section_label: str
    href: str
    score: float


# ====================================================
# 한글 ↔ 영문 변환 매핑
# ====================================================

# 한글 초성/중성/종성 → 영문 키보드 매핑 (두벌식)
_KO_TO_EN = {
    "ㅂ": "q", "ㅈ": "w", "ㄷ": "e", "ㄱ": "r", "ㅅ": "t", "ㅛ": "y", "ㅕ": "u", "ㅑ": "i", "ㅐ": "o", "ㅔ": "p",
    "ㅁ": "a", "ㄴ": "s", "ㅇ": "d", "ㄹ": "f", "ㅎ": "g", "ㅗ": "h", "ㅓ": "j", "ㅏ": "k", "ㅣ": "l",
    "ㅋ": "z", "ㅌ": "x", "ㅊ": "c", "ㅍ": "v", "ㅠ": "b", "ㅜ": "n", "ㅡ": "m",
    "ㅃ": "Q", "ㅉ": "W", "ㄸ": "E", "ㄲ": "R", "ㅆ": "T", "ㅒ": "O", "ㅖ": "P",
}
_EN_TO_KO = {v.lower(): k for k, v in _KO_TO_EN.items() if v.islower()}

# 영문 약어 ↔ 한글 발음 매핑
_BRAND_MAP = {
    # 영문 → 한글 발음 변형들
    "amt": ["에이엠티", "AMT"],
    "lg": ["엘지", "엘쥐", "LG"],
    "sk": ["에스케이", "SK"],
    "gs": ["지에스", "GS"],
    "hd": ["에이치디", "HD"],
    "ls": ["엘에스", "LS"],
    "kt": ["케이티", "KT"],
    "kcc": ["케이씨씨", "KCC"],
    "cj": ["씨제이", "CJ"],
    "posco": ["포스코", "POSCO"],
    "hyundai": ["현대", "현대건설", "현대모비스", "현대엔지니어링"],
    "samsung": ["삼성", "삼성엔지니어링", "삼성물산"],
    "lotte": ["롯데", "롯데건설"],
    "daewoo": ["대우", "대우건설"],
    "doosan": ["두산", "두산에너빌리티"],
    "hanwha": ["한화", "한화솔루션"],
    "autocad": ["오토캐드", "AutoCAD"],
    "autodesk": ["오토데스크", "Autodesk"],
    "revit": ["레빗", "Revit"],
    "bim": ["빔", "BIM"],
    "cad": ["캐드", "CAD"],
    "zwcad": ["지더블유캐드", "ZWCAD"],
    "bricscad": ["브릭스캐드", "BricsCAD"],
    "adobe": ["어도비", "Adobe"],
    "microsoft": ["마이크로소프트", "MS"],
    "ms": ["마이크로소프트", "MS"],
    "navisworks": ["나비스웍스", "Navisworks"],
    "inventor": ["인벤터", "Inventor"],
    "civil3d": ["시빌3d", "Civil3D", "시빌"],
    "maya": ["마야", "Maya"],
    "3dsmax": ["3ds맥스", "3DS Max", "맥스"],
}

# 역방향: 한글 → 영문
_BRAND_MAP_REVERSE = {}
for en, ko_list in _BRAND_MAP.items():
    for ko in ko_list:
        _BRAND_MAP_REVERSE[ko.lower()] = en


def _hangul_to_jamo(text: str) -> str:
    """한글 문자열을 자모 단위로 분해"""
    result = []
    CHOSUNG = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ"
    JUNGSUNG = "ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ"
    JONGSUNG = ["", "ㄱ", "ㄲ", "ㄳ", "ㄴ", "ㄵ", "ㄶ", "ㄷ", "ㄹ",
                "ㄺ", "ㄻ", "ㄼ", "ㄽ", "ㄾ", "ㄿ", "ㅀ", "ㅁ", "ㅂ",
                "ㅄ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"]
    for ch in text:
        code = ord(ch)
        if 0xAC00 <= code <= 0xD7A3:
            code -= 0xAC00
            cho = code // (21 * 28)
            jung = (code % (21 * 28)) // 28
            jong = code % 28
            result.append(CHOSUNG[cho])
            result.append(JUNGSUNG[jung])
            if jong > 0:
                result.append(JONGSUNG[jong])
        else:
            result.append(ch)
    return "".join(result)


def _ko_to_en_keyboard(text: str) -> str:
    """한글 → 영문 키보드 매핑 (두벌식)"""
    jamo = _hangul_to_jamo(text)
    return "".join(_KO_TO_EN.get(ch, ch) for ch in jamo)


def _en_to_ko_keyboard(text: str) -> str:
    """영문 → 한글 자모 매핑 (역변환, 조합은 안 함)"""
    return "".join(_EN_TO_KO.get(ch.lower(), ch) for ch in text)


def generate_search_variants(query: str) -> List[str]:
    """검색어의 한글↔영문 변형 목록 생성"""
    q = query.strip()
    variants = [q]

    q_lower = q.lower()

    # 1. 브랜드/약어 매핑
    if q_lower in _BRAND_MAP:
        variants.extend(_BRAND_MAP[q_lower])
    if q_lower in _BRAND_MAP_REVERSE:
        variants.append(_BRAND_MAP_REVERSE[q_lower])

    # 2. 한글이 포함된 경우 → 영문 키보드 변환
    has_korean = bool(re.search(r"[가-힣ㄱ-ㅎㅏ-ㅣ]", q))
    if has_korean:
        en_variant = _ko_to_en_keyboard(q)
        if en_variant != q:
            variants.append(en_variant)

    # 3. 영문만 있는 경우 → 한글 키보드 변환 + 대소문자 변형
    has_english = bool(re.search(r"[a-zA-Z]", q))
    if has_english and not has_korean:
        ko_variant = _en_to_ko_keyboard(q)
        if ko_variant != q:
            variants.append(ko_variant)
        variants.append(q.upper())
        variants.append(q.lower())

    # 중복 제거
    seen = set()
    unique = []
    for v in variants:
        vl = v.lower()
        if vl not in seen:
            seen.add(vl)
            unique.append(v)

    return unique


SEARCH_QUERIES = [
    # customers
    (
        "customer", "고객 관리", "customers",
        """SELECT id, name AS title,
           COALESCE(industry,'') || ' · ' || COALESCE(grade::text,'') AS subtitle,
           GREATEST({score_expr}) AS score
           FROM customers
           WHERE {where_expr}
           ORDER BY score DESC LIMIT 8"""
    ),
    # contacts
    (
        "contact", "고객 관리", "customers",
        """SELECT c.customer_id AS id, c.name AS title,
           COALESCE(cu.name,'') || ' · ' || COALESCE(c.department,'') AS subtitle,
           GREATEST({score_expr_c}) AS score
           FROM contacts c LEFT JOIN customers cu ON cu.id = c.customer_id
           WHERE {where_expr_c}
           ORDER BY score DESC LIMIT 5"""
    ),
    # licenses
    (
        "license", "라이선스", "licenses",
        """SELECT l.id, COALESCE(p.name,'') || ' - ' || COALESCE(cu.name,'') AS title,
           l.license_key AS subtitle,
           GREATEST({score_expr_l}) AS score
           FROM licenses l
           LEFT JOIN products p ON p.id = l.product_id
           LEFT JOIN customers cu ON cu.id = l.customer_id
           WHERE {where_expr_l}
           ORDER BY score DESC LIMIT 5"""
    ),
    # opportunities
    (
        "opportunity", "영업기회", "opportunities",
        """SELECT o.id, o.title AS title,
           COALESCE(cu.name,'') || ' · ' || COALESCE(o.stage::text,'') AS subtitle,
           GREATEST({score_expr_o}) AS score
           FROM opportunities o LEFT JOIN customers cu ON cu.id = o.customer_id
           WHERE {where_expr_o}
           ORDER BY score DESC LIMIT 5"""
    ),
    # tickets
    (
        "ticket", "기술지원", "tickets",
        """SELECT t.id, t.title AS title,
           COALESCE(cu.name,'') || ' · ' || COALESCE(t.status::text,'') AS subtitle,
           GREATEST({score_expr_t}) AS score
           FROM support_tickets t LEFT JOIN customers cu ON cu.id = t.customer_id
           WHERE {where_expr_t}
           ORDER BY score DESC LIMIT 5"""
    ),
    # vendors
    (
        "vendor", "벤더/제품", "vendors",
        """SELECT id, name AS title,
           COALESCE(partner_grade::text,'') AS subtitle,
           GREATEST({score_expr}) AS score
           FROM vendors
           WHERE {where_expr}
           ORDER BY score DESC LIMIT 5"""
    ),
    # products
    (
        "product", "벤더/제품", "vendors",
        """SELECT p.id, p.name AS title,
           COALESCE(v.name,'') || ' · ' || COALESCE(p.category,'') AS subtitle,
           GREATEST({score_expr_p}) AS score
           FROM products p LEFT JOIN vendors v ON v.id = p.vendor_id
           WHERE {where_expr_p}
           ORDER BY score DESC LIMIT 5"""
    ),
    # pws_accounts
    (
        "pws_account", "시장 인텔리전스", "market",
        """SELECT id, name AS title,
           'CSN: ' || csn || ' · ' || COALESCE(owner,'') AS subtitle,
           GREATEST({score_expr}) AS score
           FROM pws_accounts
           WHERE {where_expr} OR csn ILIKE :like_0
           ORDER BY score DESC LIMIT 5"""
    ),
]

HREF_MAP = {
    "customer": "/customers/{id}",
    "contact": "/customers/{customer_id}",
    "license": "/licenses",
    "opportunity": "/opportunities",
    "ticket": "/tickets",
    "vendor": "/vendors",
    "product": "/vendors",
    "pws_account": "/market",
}


def _build_query(template: str, variants: List[str], entity_type: str) -> str:
    """변형 목록을 기반으로 동적 SQL 생성"""
    n = len(variants)

    if entity_type == "customer":
        score_parts = [f"similarity(name, :q_{i})" for i in range(n)]
        where_parts = [f"name % :q_{i} OR name ILIKE :like_{i}" for i in range(n)]
        return template.format(
            score_expr=", ".join(score_parts),
            where_expr=" OR ".join(where_parts),
        )
    elif entity_type == "contact":
        score_parts = [f"similarity(c.name, :q_{i})" for i in range(n)]
        where_parts = [f"c.name % :q_{i} OR c.name ILIKE :like_{i}" for i in range(n)]
        return template.format(
            score_expr_c=", ".join(score_parts),
            where_expr_c=" OR ".join(where_parts),
        )
    elif entity_type == "license":
        score_parts = []
        where_parts = []
        for i in range(n):
            score_parts.extend([f"similarity(COALESCE(p.name,''), :q_{i})", f"similarity(COALESCE(cu.name,''), :q_{i})", f"similarity(l.license_key, :q_{i})"])
            where_parts.append(f"p.name % :q_{i} OR cu.name % :q_{i} OR l.license_key ILIKE :like_{i} OR p.name ILIKE :like_{i} OR cu.name ILIKE :like_{i}")
        return template.format(score_expr_l=", ".join(score_parts), where_expr_l=" OR ".join(where_parts))
    elif entity_type == "opportunity":
        score_parts = []
        where_parts = []
        for i in range(n):
            score_parts.extend([f"similarity(o.title, :q_{i})", f"similarity(COALESCE(cu.name,''), :q_{i})"])
            where_parts.append(f"o.title % :q_{i} OR cu.name % :q_{i} OR o.title ILIKE :like_{i} OR cu.name ILIKE :like_{i}")
        return template.format(score_expr_o=", ".join(score_parts), where_expr_o=" OR ".join(where_parts))
    elif entity_type == "ticket":
        score_parts = []
        where_parts = []
        for i in range(n):
            score_parts.extend([f"similarity(t.title, :q_{i})", f"similarity(COALESCE(cu.name,''), :q_{i})"])
            where_parts.append(f"t.title % :q_{i} OR t.title ILIKE :like_{i} OR cu.name ILIKE :like_{i}")
        return template.format(score_expr_t=", ".join(score_parts), where_expr_t=" OR ".join(where_parts))
    elif entity_type == "vendor":
        score_parts = [f"similarity(name, :q_{i})" for i in range(n)]
        where_parts = [f"name % :q_{i} OR name ILIKE :like_{i}" for i in range(n)]
        return template.format(score_expr=", ".join(score_parts), where_expr=" OR ".join(where_parts))
    elif entity_type == "product":
        score_parts = []
        where_parts = []
        for i in range(n):
            score_parts.extend([f"similarity(p.name, :q_{i})", f"similarity(COALESCE(v.name,''), :q_{i})"])
            where_parts.append(f"p.name % :q_{i} OR p.name ILIKE :like_{i} OR v.name ILIKE :like_{i}")
        return template.format(score_expr_p=", ".join(score_parts), where_expr_p=" OR ".join(where_parts))
    elif entity_type == "pws_account":
        score_parts = [f"similarity(name, :q_{i})" for i in range(n)]
        where_parts = [f"name % :q_{i} OR name ILIKE :like_{i}" for i in range(n)]
        return template.format(score_expr=", ".join(score_parts), where_expr=" OR ".join(where_parts))

    return template


@router.get("", response_model=List[SearchResult])
async def global_search(
    q: str = Query(..., min_length=1),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if len(q.strip()) < 1:
        return []

    await db.execute(text("SET pg_trgm.similarity_threshold = 0.1"))

    # 한글↔영문 변형 생성
    variants = generate_search_variants(q)

    # 파라미터 생성
    params = {}
    for i, v in enumerate(variants):
        params[f"q_{i}"] = v
        params[f"like_{i}"] = f"%{v}%"

    results: List[SearchResult] = []

    for entity_type, section_label, section, query_template in SEARCH_QUERIES:
        try:
            query_str = _build_query(query_template, variants, entity_type)
            rows = await db.execute(text(query_str), params)
            for row in rows.fetchall():
                eid = row[0]
                title = row[1] or ""
                subtitle = row[2] or ""
                score = float(row[3]) if row[3] else 0.0

                # 원본 쿼리 또는 변형 중 하나라도 정확 매칭이면 점수 부스트
                for v in variants:
                    if v.lower() in title.lower():
                        score = max(score, 0.85)
                        break

                href = HREF_MAP.get(entity_type, "/").replace("{id}", str(eid))
                if entity_type == "contact":
                    href = f"/customers/{eid}"

                results.append(SearchResult(
                    entity_type=entity_type,
                    entity_id=eid,
                    title=title,
                    subtitle=subtitle,
                    section=section,
                    section_label=section_label,
                    href=href,
                    score=score,
                ))
        except Exception:
            continue

    results.sort(key=lambda r: r.score, reverse=True)
    return results[:20]
