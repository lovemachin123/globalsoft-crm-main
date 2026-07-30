"""기술지원 티켓 데이터 로더 - Excel → PostgreSQL"""
import asyncio
import os
import re
from datetime import datetime
from openpyxl import load_workbook
import asyncpg


EXCEL_PATH = "/tmp/tech_support.xlsx"


def get_db_dsn():
    url = os.environ.get("DATABASE_URL", "")
    # asyncpg는 postgresql:// 스키마 사용
    return url.replace("postgresql+asyncpg://", "postgresql://")


def clean_text(val):
    if val is None:
        return None
    s = str(val).strip()
    s = s.replace("_x000D_\n", "\n").replace("_x000D_", "\n")
    s = re.sub(r"\r\n", "\n", s)
    return s if s else None


def parse_date(val):
    if val is None:
        return None
    if isinstance(val, datetime):
        return val
    try:
        return datetime.fromisoformat(str(val).replace(" 00:00:00", "T00:00:00"))
    except (ValueError, TypeError):
        return None


def parse_int(val):
    if val is None:
        return 0
    try:
        return int(float(str(val)))
    except (ValueError, TypeError):
        return 0


def load_rawdata(ws):
    # 헤더는 행2, 공백 제거하여 매핑
    headers = []
    for c in ws[2]:
        h = str(c.value).strip().replace(" ", "") if c.value else ""
        headers.append(h)

    col_map = {}
    expected = {
        "업체명": 0, "영업담당자": 1, "카테고리": 2, "제품명": 3,
        "설명": 4, "만든날짜": 5, "완료된날짜": 6, "체크리스트항목": 7,
    }
    for i, h in enumerate(headers):
        for key, default_idx in expected.items():
            if h == key:
                col_map[key] = i

    # 매핑 안된 것은 기본 인덱스 사용
    for key, default_idx in expected.items():
        if key not in col_map:
            col_map[key] = default_idx

    rows = []
    for row in ws.iter_rows(min_row=3, values_only=True):
        if not row or all(c is None for c in row):
            continue
        def cell(key):
            idx = col_map[key]
            return row[idx] if idx < len(row) else None

        data = {
            "company_name": clean_text(cell("업체명")),
            "sales_rep": clean_text(cell("영업담당자")),
            "category": clean_text(cell("카테고리")),
            "product_name": clean_text(cell("제품명")),
            "description": clean_text(cell("설명")),
            "created_date": parse_date(cell("만든날짜")),
            "completed_date": parse_date(cell("완료된날짜")),
            "checklist_count": parse_int(cell("체크리스트항목")),
        }
        rows.append(data)
    return rows


def load_catmep(ws):
    """CatMEP 시트 파싱: 열1~3 키워드→카테고리, 열5~7 키워드→제품"""
    keywords = []
    seen = set()

    for row in ws.iter_rows(min_row=3, values_only=True):
        if not row:
            continue

        # 열1~3: 키워드 → 카테고리 매핑
        kw1 = clean_text(row[0]) if len(row) > 0 else None
        cat = clean_text(row[1]) if len(row) > 1 else None
        pri1 = parse_int(row[2]) if len(row) > 2 else 0
        if kw1 and cat:
            key = f"cat:{kw1}:{cat}"
            if key not in seen:
                seen.add(key)
                keywords.append({
                    "keyword": kw1,
                    "mapped_category": cat,
                    "mapped_product": None,
                    "priority": pri1,
                })

        # 열5~7: 키워드 → 제품 매핑
        kw2 = clean_text(row[4]) if len(row) > 4 else None
        prod = clean_text(row[5]) if len(row) > 5 else None
        pri2 = parse_int(row[6]) if len(row) > 6 else 0
        if kw2 and prod:
            key = f"prod:{kw2}:{prod}"
            if key not in seen:
                seen.add(key)
                keywords.append({
                    "keyword": kw2,
                    "mapped_category": None,
                    "mapped_product": prod,
                    "priority": pri2,
                })

    return keywords


async def main():
    dsn = get_db_dsn()
    print(f"Excel 파일 로드 중... ({EXCEL_PATH})")
    wb = load_workbook(EXCEL_PATH, read_only=True, data_only=True)

    rawdata = load_rawdata(wb["RawData"])
    print(f"RawData: {len(rawdata)}건 로드")

    catmep = load_catmep(wb["CatMEP"])
    print(f"CatMEP: {len(catmep)}건 로드")
    wb.close()

    print(f"DB 연결 중... ({dsn[:40]}...)")
    conn = await asyncpg.connect(dsn)

    # pg_trgm 확장 설치
    await conn.execute("CREATE EXTENSION IF NOT EXISTS pg_trgm")

    # 기존 데이터 초기화
    await conn.execute("DELETE FROM tech_support_keywords")
    await conn.execute("DELETE FROM tech_support_tickets")
    print("기존 데이터 삭제 완료")

    # 티켓 벌크 삽입
    print("티켓 데이터 삽입 중...")
    ticket_records = [
        (r["company_name"], r["sales_rep"], r["category"], r["product_name"],
         r["description"], r["created_date"], r["completed_date"], r["checklist_count"])
        for r in rawdata
    ]
    await conn.executemany(
        """INSERT INTO tech_support_tickets
           (company_name, sales_rep, category, product_name, description,
            created_date, completed_date, checklist_count)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)""",
        ticket_records,
    )
    print(f"티켓 {len(ticket_records)}건 삽입 완료")

    # 키워드 벌크 삽입
    print("키워드 데이터 삽입 중...")
    kw_records = [
        (k["keyword"], k["mapped_category"], k["mapped_product"], k["priority"])
        for k in catmep
    ]
    await conn.executemany(
        """INSERT INTO tech_support_keywords
           (keyword, mapped_category, mapped_product, priority)
           VALUES ($1, $2, $3, $4)""",
        kw_records,
    )
    print(f"키워드 {len(kw_records)}건 삽입 완료")

    # 검증
    cnt = await conn.fetchval("SELECT count(*) FROM tech_support_tickets")
    kw_cnt = await conn.fetchval("SELECT count(*) FROM tech_support_keywords")
    print(f"\n=== 완료: 티켓 {cnt}건, 키워드 {kw_cnt}건 ===")

    await conn.close()


if __name__ == "__main__":
    asyncio.run(main())
