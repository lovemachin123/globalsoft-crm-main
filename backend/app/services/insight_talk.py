"""경영진 자연어 질의 서비스 - 자연어 → SQL → 결과 → 자연어"""
import logging
import re
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text

logger = logging.getLogger(__name__)

# DB 스키마 요약 (LLM에 제공)
DB_SCHEMA = """
PostgreSQL 데이터베이스 스키마:

customers(id, name, business_number, industry, employee_count, grade, address, phone, email, website, notes, churn_score, lead_score, created_at)
contacts(id, customer_id, name, email, phone, position, department, contact_type)
licenses(id, customer_id, product_id, vendor_id, serial_number, quantity_purchased, purchase_price, renewal_price, start_date, expiry_date, status, created_at)
products(id, vendor_id, name, category, license_type, is_active)
vendors(id, name, partner_grade, is_active)
opportunities(id, customer_id, assigned_to, title, description, stage, source, amount, probability, expected_close_date, created_at)
support_tickets(id, customer_id, assigned_to, title, description, priority, status, category, sentiment_score, sentiment_label, created_at)
pws_accounts(id, customer_id, csn, name, active_seats, seats_in_use, subscription_count, risk_category, renewal_counter, owner, industry_group)
job_postings(id, company_name, title, keyword_matched, keyword_category, matched_customer_id)
market_signals(id, signal_type, severity, title, company_name, customer_id, is_read)
profitability(id, customer_id, period, revenue, cost, net_profit)
users(id, name, email, role, is_active)

stage enum: lead, contact, proposal, negotiation, won, renewal
priority enum: low, medium, high, critical
status enum(tickets): open, in_progress, waiting, resolved, closed
grade enum: VIP, 일반, 잠재

주요 products.name 값: AutoCAD 2024, AutoCAD LT 2024, Inventor 2024, Civil 3D 2024, Revit 2024, 3ds Max 2024, Navisworks Manage, AEC Collection, Adobe Creative Cloud, Adobe Acrobat Pro, Adobe Photoshop, Adobe Illustrator, Microsoft 365 Business Basic/Standard/Premium, Microsoft 365 E3/E5, BricsCAD Lite/Pro/Mechanical/BIM/Ultimate, ZWCAD 2024 Standard/Professional, ZW3D Standard, Power BI Pro, SQL Server 2022 Standard, Visual Studio Professional, Zoom Workplace Basic/Business/Enterprise, Zoom Phone, Zoom Rooms, AhnLab EPP/MDS, V3 IS 9.0/Office Security/Endpoint Security, Kaspersky Endpoint Security/Total Security/EDR Optimum, 알약 엔터프라이즈/EDR, 한컴오피스 2024/NEX, 한컴독스, 한컴사인, 쓰렛인사이드, Azure DevOps Server, Windows Server 2022 Standard
주요 products.category 값: CAD, BIM, CG, 디자인, 오피스, 문서, 보안, 개발도구, BI, 데이터베이스, 서버, 협업

참고: PDMC(Product Design & Manufacturing Collection)는 DB에 해당 이름이 없음. Autodesk 제조 관련 = Inventor 2024, AutoCAD 2024 등 개별 제품으로 저장됨.
AEC Collection = Architecture, Engineering & Construction Collection (BIM 카테고리)
"""

# 위험 SQL 패턴
DANGEROUS_PATTERNS = [
    r"\b(DROP|DELETE|TRUNCATE|ALTER|INSERT|UPDATE|CREATE|GRANT|REVOKE)\b",
    r"\b(INTO|SET)\b",
    r"--",
    r";.*\b(DROP|DELETE|UPDATE)\b",
]


def is_safe_sql(sql: str) -> bool:
    """SELECT 쿼리만 허용"""
    cleaned = sql.strip().upper()
    if not cleaned.startswith("SELECT"):
        return False
    for pattern in DANGEROUS_PATTERNS:
        if re.search(pattern, cleaned, re.IGNORECASE):
            return False
    return True


def enforce_limit(sql: str, max_limit: int = 100) -> str:
    """LIMIT 없으면 강제 추가"""
    if "LIMIT" not in sql.upper():
        sql = sql.rstrip().rstrip(";") + f" LIMIT {max_limit}"
    return sql


async def execute_insight_query(db: AsyncSession, question: str) -> dict:
    """자연어 질의 → SQL → 실행 → 자연어 답변"""
    from app.routers.ai import call_llm

    # Step 1: 자연어 → SQL
    sql_prompt = f"""당신은 PostgreSQL SQL 전문가입니다. 아래 스키마를 참고하여 사용자 질문에 대한 SQL을 생성하세요.

{DB_SCHEMA}

규칙:
1. SELECT 쿼리만 생성 (INSERT/UPDATE/DELETE 불가)
2. LIMIT 100 이하
3. SQL만 출력 (설명 없이)
4. 한국어 컬럼값 주의 (grade: 'VIP', '일반', '잠재')

질문: {question}

SQL:"""

    sql_content, _ = await call_llm(sql_prompt, db)

    # SQL 추출 (```sql ... ``` 블록이나 순수 SQL)
    sql_match = re.search(r"```sql\s*(.*?)\s*```", sql_content, re.DOTALL)
    if sql_match:
        sql = sql_match.group(1).strip()
    else:
        sql = sql_content.strip().split("\n")[0].strip()
        # SELECT로 시작하는 라인 찾기
        for line in sql_content.strip().split("\n"):
            if line.strip().upper().startswith("SELECT"):
                sql = line.strip()
                break

    # 안전성 검사
    if not is_safe_sql(sql):
        return {"answer": "안전하지 않은 쿼리가 감지되었습니다. SELECT 쿼리만 허용됩니다.", "sql": sql, "data": []}

    sql = enforce_limit(sql)

    # Step 2: SQL 실행
    try:
        result = await db.execute(text(sql))
        columns = list(result.keys())
        rows = [dict(zip(columns, row)) for row in result.fetchall()]
    except Exception as e:
        return {"answer": f"SQL 실행 오류: {str(e)}", "sql": sql, "data": []}

    # Step 3: 결과 → 자연어 답변
    data_summary = str(rows[:20]) if rows else "결과 없음"
    answer_prompt = f"""사용자 질문: {question}
실행된 SQL: {sql}
결과 데이터: {data_summary}

위 데이터를 바탕으로 사용자 질문에 대해 한국어로 명확하고 간결하게 답변하세요.
숫자는 포맷팅하고, 핵심 인사이트를 포함하세요."""

    answer, model = await call_llm(answer_prompt, db)

    # 숫자/날짜 직렬화
    for row in rows:
        for k, v in row.items():
            if hasattr(v, "isoformat"):
                row[k] = v.isoformat()
            elif isinstance(v, (int, float)):
                pass
            else:
                row[k] = str(v) if v is not None else None

    return {"answer": answer, "sql": sql, "data": rows[:100], "model": model}
