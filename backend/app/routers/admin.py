from fastapi import APIRouter, Body, Depends, HTTPException, Query, Request
from starlette.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, update, and_
from typing import Optional, List, Dict
from pydantic import BaseModel
import json, os, csv, io, datetime

from app.database import get_db
from app.auth import get_current_user, require_role, hash_password
from app.models import Notification, FeatureFlag, SystemLog, Opportunity, Activity, SupportTicket, Memo, Skill
from app.models.ticket import TicketComment, KnowledgeBase
from app.models.user import User, UserRole
from app.schemas.user import UserCreate, UserUpdate, UserResponse
from app.schemas.admin import (
    FeatureFlagResponse, FeatureFlagUpdate, SystemLogResponse,
    NotificationResponse, MarkReadRequest,
)

router = APIRouter(prefix="/api/admin", tags=["admin"])

VERSION_FILE = "/app/version.json"

# ── Log Request/Response Models ──
class TrackRequest(BaseModel):
    """사용자 활동 추적 요청"""
    action: str
    page: str
    details: Dict = {}

class LogsPaginatedResponse(BaseModel):
    """로그 페이지네이션 응답"""
    total: int
    page: int
    size: int
    items: List[SystemLogResponse]

@router.get("/version")
async def get_version():
    try:
        with open(VERSION_FILE) as f:
            return json.load(f)
    except Exception:
        return {"version": 0, "date": "unknown", "label": "v0"}

@router.get("/client-ip")
async def get_client_ip(request: Request):
    """클라이언트 IP 주소 반환"""
    # X-Forwarded-For 헤더 확인 (프록시 뒤에 있을 경우)
    forwarded_for = request.headers.get("X-Forwarded-For")
    if forwarded_for:
        ip = forwarded_for.split(",")[0].strip()
    else:
        ip = request.client.host if request.client else "unknown"

    # 테스트용: 외부 IP 시뮬레이션 (프로덕션에서 제거 필요)
    # ip = "210.89.164.90"  # 외부 IP 예시

    # 마스킹 설정 확인
    masking_config = _load_json("masking_settings.json", {"enabled": False})

    return {
        "ip": ip,
        "masking_enabled": masking_config.get("enabled", False)
    }

@router.get("/masking-settings")
async def get_masking_settings(current_user: User = Depends(require_role(["admin"]))):
    """외부망 마스킹 설정 조회"""
    return _load_json("masking_settings.json", {"enabled": False})

@router.put("/masking-settings")
async def update_masking_settings(data: Dict = Body(...), current_user: User = Depends(require_role(["admin"]))):
    """외부망 마스킹 설정 업데이트"""
    _save_json("masking_settings.json", {"enabled": bool(data.get("enabled", False))})
    return {"status": "ok", "enabled": bool(data.get("enabled", False))}

@router.post("/version/bump")
async def bump_version(description: str = Body("업데이트", embed=True), current_user: User = Depends(require_role(["admin"]))):
    import datetime
    try:
        with open(VERSION_FILE) as f:
            data = json.load(f)
    except Exception:
        data = {"version": 0, "date": "", "label": "v0"}
    data["version"] += 1
    data["date"] = datetime.date.today().isoformat()
    data["label"] = f"v{data['version']}"
    with open(VERSION_FILE, "w") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
    return data

# ── JSON file-based settings storage ──
SETTINGS_DIR = "/app/data"
os.makedirs(SETTINGS_DIR, exist_ok=True)

def _load_json(filename: str, default):
    path = os.path.join(SETTINGS_DIR, filename)
    try:
        with open(path) as f:
            return json.load(f)
    except (FileNotFoundError, json.JSONDecodeError):
        return default

def _save_json(filename: str, data):
    path = os.path.join(SETTINGS_DIR, filename)
    with open(path, "w") as f:
        json.dump(data, f, ensure_ascii=False)

DEFAULT_MODULE_SETTINGS = {
    "dashboard": True, "customers": True, "licenses": True,
    "opportunities": True, "tickets": True, "vendors": True,
    "ai": True, "reports": True, "admin": True,
}
DEFAULT_NOTIFICATION_SETTINGS = {
    "license_expiry": True, "ticket_assigned": True,
    "deal_won": True, "sla_warning": True,
}


@router.get("/users", response_model=List[UserResponse])
async def list_users(db: AsyncSession = Depends(get_db), current_user: User = Depends(require_role(["admin", "manager"]))):
    result = await db.execute(select(User).order_by(User.id))
    return result.scalars().all()


@router.post("/users", response_model=UserResponse)
async def create_user(req: UserCreate, db: AsyncSession = Depends(get_db), current_user: User = Depends(require_role(["admin"]))):
    existing = await db.execute(select(User).where(User.email == req.email))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="이미 등록된 이메일입니다")
    user = User(email=req.email, name=req.name, hashed_password=hash_password(req.password), role=UserRole(req.role))
    db.add(user)
    await db.flush()
    await db.refresh(user)
    return user


@router.put("/users/{user_id}", response_model=UserResponse)
async def update_user(user_id: int, req: UserUpdate, db: AsyncSession = Depends(get_db), current_user: User = Depends(require_role(["admin"]))):
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="사용자를 찾을 수 없습니다")
    for k, v in req.model_dump(exclude_unset=True).items():
        if k == "role":
            v = UserRole(v)
        elif k == "password":
            if not v or not v.strip():
                continue
            if len(v) < 6:
                raise HTTPException(status_code=400, detail="비밀번호는 최소 6자 이상이어야 합니다")
            user.hashed_password = hash_password(v)
            continue
        setattr(user, k, v)
    await db.flush()
    await db.refresh(user)
    return user


@router.delete("/users/{user_id}")
async def delete_user(user_id: int, db: AsyncSession = Depends(get_db), current_user: User = Depends(require_role(["admin"]))):
    if user_id == current_user.id:
        raise HTTPException(status_code=400, detail="자기 자신은 삭제할 수 없습니다")
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="사용자를 찾을 수 없습니다")
    # Handle FK constraints before deleting user
    from sqlalchemy import delete as sa_delete
    # Nullable FKs: set to NULL
    await db.execute(update(Opportunity).where(Opportunity.assigned_to == user_id).values(assigned_to=None))
    await db.execute(update(SupportTicket).where(SupportTicket.assigned_to == user_id).values(assigned_to=None))
    await db.execute(update(Memo).where(Memo.created_by == user_id).values(created_by=None))
    await db.execute(update(Memo).where(Memo.last_edited_by == user_id).values(last_edited_by=None))
    # Non-nullable FKs: delete records
    await db.execute(sa_delete(Activity).where(Activity.user_id == user_id))
    await db.execute(sa_delete(TicketComment).where(TicketComment.user_id == user_id))
    await db.execute(sa_delete(KnowledgeBase).where(KnowledgeBase.created_by == user_id))
    await db.execute(sa_delete(SystemLog).where(SystemLog.user_id == user_id))
    await db.execute(sa_delete(Notification).where(Notification.user_id == user_id))
    await db.delete(user)
    await db.flush()
    return {"message": "삭제되었습니다"}


# ── Custom Roles (역할 템플릿) ──
CUSTOM_ROLES_FILE = os.path.join(SETTINGS_DIR, "custom_roles.json")

@router.get("/custom-roles")
async def get_custom_roles(current_user: User = Depends(require_role(["admin"]))):
    return _load_json("custom_roles.json", [])

@router.put("/custom-roles")
async def save_custom_roles(data: List = Body(...), current_user: User = Depends(require_role(["admin"]))):
    _save_json("custom_roles.json", data)
    return {"status": "ok"}

@router.put("/users/bulk-permissions")
async def bulk_update_permissions(
    user_ids: List[int] = Body(...),
    allowed_menus: str = Body(...),
    custom_role: str = Body(None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["admin"])),
):
    for uid in user_ids:
        u = await db.get(User, uid)
        if u:
            u.allowed_menus = allowed_menus
            if custom_role is not None:
                u.custom_role = custom_role
    await db.flush()
    return {"message": f"{len(user_ids)}명 권한 일괄 적용 완료"}

# ── Menu definitions (for permission UI) ──
@router.get("/menu-definitions")
async def get_menu_definitions(current_user: User = Depends(require_role(["admin"]))):
    sidebar = _load_json("sidebar_config.json", None)
    if not sidebar:
        return []
    result = []
    for item in sidebar:
        entry = {"href": item.get("href", ""), "label": item.get("label", ""), "icon": item.get("icon", ""), "description": ""}
        # 설명 자동 매핑
        desc_map = {
            "/": "전체 현황 KPI, 차트, 주요 지표 요약",
            "/executive": "경영진 전용 리포트 및 분석",
            "/gs-brain": "AI 챗봇 및 GS_LLM 연동",
            "/market": "경쟁사 동향, 채용 정보, 시장 분석",
            "/prospects": "잠재고객 발굴 및 리드 관리",
            "/customers": "고객 정보 등록, 조회, 등급 관리",
            "/licenses": "소프트웨어 라이선스 현황 및 갱신",
            "/opportunities": "영업기회 파이프라인 및 칸반",
            "/tickets": "기술지원 티켓 접수 및 처리",
            "/vendors": "벤더/협력사 및 제품 관리",
            "/memos": "개인 메모 및 업무 노트",
            "/query-builder": "드래그앤드롭 데이터 조회",
            "/reports": "매출/고객/영업 보고서 생성",
            "/admin": "시스템 설정, 사용자/권한 관리",
            "/erp": "ERP 시스템 (회계/인사/재고/구매)",
            "/ai": "AI 어시스턴트 스킬 관리",
        }
        entry["description"] = desc_map.get(item.get("href", ""), "")
        children = item.get("children", [])
        if children:
            entry["children"] = [{"href": c.get("href",""), "label": c.get("label",""), "icon": c.get("icon","")} for c in children]
        result.append(entry)
    return result

# ── Sidebar config (shared across all users) ──
@router.get("/sidebar-config")
async def get_sidebar_config(current_user: User = Depends(get_current_user)):
    return _load_json("sidebar_config.json", None)

@router.put("/sidebar-config")
async def update_sidebar_config(data: List = Body(...), current_user: User = Depends(require_role(["admin"]))):
    _save_json("sidebar_config.json", data)
    return {"status": "ok"}


@router.get("/llm-url")
async def get_llm_url(current_user: User = Depends(get_current_user)):
    return _load_json("llm_url.json", {"url": ""})

@router.put("/llm-url")
async def update_llm_url(data: Dict = Body(...), current_user: User = Depends(require_role(["admin"]))):
    _save_json("llm_url.json", data)
    return data


@router.get("/module-settings")
async def get_module_settings(current_user: User = Depends(require_role(["admin"]))):
    return _load_json("module_settings.json", DEFAULT_MODULE_SETTINGS)


@router.put("/module-settings")
async def update_module_settings(data: Dict[str, bool], current_user: User = Depends(require_role(["admin"]))):
    _save_json("module_settings.json", data)
    return data


@router.get("/notification-settings")
async def get_notification_settings(current_user: User = Depends(get_current_user)):
    return _load_json("notification_settings.json", DEFAULT_NOTIFICATION_SETTINGS)


@router.put("/notification-settings")
async def update_notification_settings(data: Dict[str, bool], current_user: User = Depends(get_current_user)):
    _save_json("notification_settings.json", data)
    return data


@router.get("/feature-flags", response_model=List[FeatureFlagResponse])
async def list_feature_flags(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    result = await db.execute(select(FeatureFlag).order_by(FeatureFlag.module_name))
    return result.scalars().all()


@router.put("/feature-flags/{flag_id}", response_model=FeatureFlagResponse)
async def update_feature_flag(flag_id: int, req: FeatureFlagUpdate, db: AsyncSession = Depends(get_db), current_user: User = Depends(require_role(["admin"]))):
    result = await db.execute(select(FeatureFlag).where(FeatureFlag.id == flag_id))
    flag = result.scalar_one_or_none()
    if not flag:
        raise HTTPException(status_code=404, detail="기능 플래그를 찾을 수 없습니다")
    flag.is_enabled = req.is_enabled
    await db.flush()
    await db.refresh(flag)
    return flag


@router.get("/logs", response_model=LogsPaginatedResponse)
async def list_logs(
    page: int = Query(1, ge=1), size: int = Query(50, ge=1, le=200),
    type: Optional[str] = None,
    search: Optional[str] = None,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    user_id: Optional[int] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["admin"])),
):
    """로그 조회 (필터링 지원)"""
    filters = []

    if type:
        filters.append(SystemLog.action == type)
    if user_id:
        filters.append(SystemLog.user_id == user_id)
    if date_from:
        try:
            dt = datetime.datetime.fromisoformat(date_from)
            filters.append(SystemLog.created_at >= dt)
        except:
            pass
    if date_to:
        try:
            dt = datetime.datetime.fromisoformat(date_to)
            filters.append(SystemLog.created_at <= dt)
        except:
            pass

    # 총 개수 조회
    count_query = select(func.count(SystemLog.id))
    if filters:
        count_query = count_query.where(and_(*filters))
    total = (await db.execute(count_query)).scalar() or 0

    # 데이터 조회
    query = select(SystemLog)
    if filters:
        query = query.where(and_(*filters))
    query = query.order_by(SystemLog.created_at.desc()).offset((page - 1) * size).limit(size)
    result = await db.execute(query)
    items = result.scalars().all()

    return {
        "total": total,
        "page": page,
        "size": size,
        "items": items,
    }


@router.post("/logs/track")
async def track_activity(
    req: TrackRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """사용자 활동 기록"""
    ip = request.headers.get("X-Forwarded-For", request.client.host if request.client else "unknown")
    if ip and "," in ip:
        ip = ip.split(",")[0].strip()

    log = SystemLog(
        user_id=current_user.id,
        action=req.action,
        entity_type="activity",
        entity_id=0,
        ip_address=ip,
        details={
            "page": req.page,
            **req.details,
        },
    )
    db.add(log)
    await db.flush()
    return {"status": "ok", "log_id": log.id}


@router.get("/logs/stats")
async def get_log_stats(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["admin"])),
):
    """로그 통계 요약"""
    now = datetime.datetime.utcnow()
    today = now.replace(hour=0, minute=0, second=0, microsecond=0)
    week_ago = today - datetime.timedelta(days=7)

    # 오늘 로그 수
    today_count = (
        await db.execute(
            select(func.count(SystemLog.id)).where(SystemLog.created_at >= today)
        )
    ).scalar() or 0

    # 주간 로그 수
    week_count = (
        await db.execute(
            select(func.count(SystemLog.id)).where(SystemLog.created_at >= week_ago)
        )
    ).scalar() or 0

    # 에러 수
    error_count = (
        await db.execute(
            select(func.count(SystemLog.id)).where(SystemLog.action.ilike("%error%"))
        )
    ).scalar() or 0

    # 로그인 수
    login_count = (
        await db.execute(
            select(func.count(SystemLog.id)).where(SystemLog.action == "login")
        )
    ).scalar() or 0

    # 상위 액션
    top_actions = await db.execute(
        select(SystemLog.action, func.count(SystemLog.id).label("count"))
        .group_by(SystemLog.action)
        .order_by(func.count(SystemLog.id).desc())
        .limit(5)
    )
    top_actions = [{"action": row[0], "count": row[1]} for row in top_actions.all()]

    return {
        "today_logs": today_count,
        "week_logs": week_count,
        "error_count": error_count,
        "login_count": login_count,
        "top_actions": top_actions,
    }


@router.get("/logs/active-users")
async def get_active_users(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["admin"])),
):
    """최근 5분 내 활동한 사용자"""
    five_min_ago = datetime.datetime.utcnow() - datetime.timedelta(minutes=5)

    result = await db.execute(
        select(SystemLog.user_id, User.name, User.email, func.max(SystemLog.created_at).label("last_activity"))
        .join(User, SystemLog.user_id == User.id)
        .where(SystemLog.created_at >= five_min_ago)
        .group_by(SystemLog.user_id, User.name, User.email)
        .order_by(func.max(SystemLog.created_at).desc())
    )

    users = []
    for row in result.all():
        users.append({
            "user_id": row[0],
            "name": row[1],
            "email": row[2],
            "last_activity": row[3].isoformat() if row[3] else None,
        })

    return {"active_users": users, "count": len(users)}


@router.get("/logs/export")
async def export_logs(
    type: Optional[str] = None,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    user_id: Optional[int] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["admin"])),
):
    """로그 CSV 내보내기"""
    filters = []

    if type:
        filters.append(SystemLog.action == type)
    if user_id:
        filters.append(SystemLog.user_id == user_id)
    if date_from:
        try:
            dt = datetime.datetime.fromisoformat(date_from)
            filters.append(SystemLog.created_at >= dt)
        except:
            pass
    if date_to:
        try:
            dt = datetime.datetime.fromisoformat(date_to)
            filters.append(SystemLog.created_at <= dt)
        except:
            pass

    query = select(SystemLog)
    if filters:
        query = query.where(and_(*filters))
    query = query.order_by(SystemLog.created_at.desc())
    result = await db.execute(query)
    logs = result.scalars().all()

    # CSV 생성
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["ID", "사용자ID", "액션", "엔티티타입", "IP주소", "생성시간", "상세정보"])

    for log in logs:
        writer.writerow([
            log.id,
            log.user_id,
            log.action,
            log.entity_type,
            log.ip_address,
            log.created_at.isoformat() if log.created_at else "",
            json.dumps(log.details or {}, ensure_ascii=False),
        ])

    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=logs.csv"},
    )


@router.get("/notifications", response_model=List[NotificationResponse])
async def list_notifications(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    result = await db.execute(
        select(Notification).where(Notification.user_id == current_user.id).order_by(Notification.created_at.desc()).limit(50)
    )
    return result.scalars().all()


@router.post("/notifications/mark-read")
async def mark_read(req: MarkReadRequest, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    await db.execute(
        update(Notification).where(Notification.id.in_(req.notification_ids), Notification.user_id == current_user.id).values(is_read=True)
    )
    return {"message": "읽음 처리되었습니다"}


# ========== Skill Management ==========

SKILL_DEFINITIONS = [
    {"skill_key": "market_radar", "name": "시장 레이더", "description": "경쟁사 뉴스 크롤링 및 시장 동향 분석", "category": "passive", "icon": "Radar", "color": "#3B82F6", "sort_order": 1},
    {"skill_key": "sentiment_crm", "name": "감성 지능", "description": "티켓/고객 소통 감정 분석", "category": "passive", "icon": "Heart", "color": "#EC4899", "sort_order": 2},
    {"skill_key": "lead_scoring", "name": "이탈 예측", "description": "이탈 위험 및 리드 스코어링", "category": "passive", "icon": "TrendingDown", "color": "#EF4444", "sort_order": 3},
    {"skill_key": "fraud_sentry", "name": "부정행위 탐지", "description": "비정상 행동 패턴 탐지", "category": "passive", "icon": "Shield", "color": "#F59E0B", "sort_order": 4},
    {"skill_key": "next_best_action", "name": "오늘의 액션", "description": "담당자별 최적 액션 리스트", "category": "active", "icon": "Zap", "color": "#10B981", "sort_order": 5},
    {"skill_key": "insight_talk", "name": "경영진 질의", "description": "자연어로 DB 질의 및 인사이트 도출", "category": "active", "icon": "MessageSquare", "color": "#6366F1", "sort_order": 6},
    {"skill_key": "company_brain", "name": "사내 검색", "description": "RAG 기반 사내 지식 검색", "category": "active", "icon": "Search", "color": "#8B5CF6", "sort_order": 7},
    {"skill_key": "report_engine", "name": "보고서 생성", "description": "PPT/PDF 보고서 자동 생성", "category": "active", "icon": "FileText", "color": "#0EA5E9", "sort_order": 8},
    {"skill_key": "meeting_analyzer", "name": "회의 분석", "description": "회의록 감정 분석 및 핵심 포인트 추출", "category": "active", "icon": "Users", "color": "#14B8A6", "sort_order": 9},
    {"skill_key": "query_builder", "name": "비주얼 쿼리", "description": "드래그앤드롭 쿼리 빌더", "category": "active", "icon": "GitBranch", "color": "#F97316", "sort_order": 10},
    {"skill_key": "digital_twin", "name": "고객 시뮬레이션", "description": "고객 디지털 트윈 시나리오 시뮬레이션", "category": "active", "icon": "Cpu", "color": "#A855F7", "sort_order": 11},
]


async def init_skills(db):
    """Initialize skill definitions if not exist."""
    for sd in SKILL_DEFINITIONS:
        existing = (await db.execute(select(Skill).where(Skill.skill_key == sd["skill_key"]))).scalar_one_or_none()
        if not existing:
            db.add(Skill(**sd))
    await db.flush()


@router.get("/skills")
async def list_skills(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    result = await db.execute(select(Skill).order_by(Skill.sort_order))
    skills = result.scalars().all()
    return [
        {
            "id": s.id, "skill_key": s.skill_key, "name": s.name,
            "description": s.description, "category": s.category,
            "is_enabled": s.is_enabled, "config": s.config or {},
            "icon": s.icon, "color": s.color, "sort_order": s.sort_order,
        }
        for s in skills
    ]


@router.put("/skills/{skill_key}/toggle")
async def toggle_skill(skill_key: str, db: AsyncSession = Depends(get_db), current_user: User = Depends(require_role(["admin"]))):
    skill = (await db.execute(select(Skill).where(Skill.skill_key == skill_key))).scalar_one_or_none()
    if not skill:
        raise HTTPException(404, "스킬을 찾을 수 없습니다")
    skill.is_enabled = not skill.is_enabled
    await db.flush()
    return {"skill_key": skill_key, "is_enabled": skill.is_enabled}


@router.put("/skills/{skill_key}/config")
async def update_skill_config(skill_key: str, config: dict, db: AsyncSession = Depends(get_db), current_user: User = Depends(require_role(["admin"]))):
    skill = (await db.execute(select(Skill).where(Skill.skill_key == skill_key))).scalar_one_or_none()
    if not skill:
        raise HTTPException(404, "스킬을 찾을 수 없습니다")
    skill.config = config
    await db.flush()
    return {"skill_key": skill_key, "config": skill.config}


# ── Brain DB Search Toggle ──
@router.get("/brain-db-search")
async def get_brain_db_search(current_user: User = Depends(require_role(["admin"]))):
    return _load_json("brain_db_search.json", {"enabled": True})

@router.put("/brain-db-search")
async def update_brain_db_search(data: Dict = Body(...), current_user: User = Depends(require_role(["admin"]))):
    _save_json("brain_db_search.json", {"enabled": bool(data.get("enabled", True))})
    return _load_json("brain_db_search.json", {"enabled": True})


@router.post("/skills/init")
async def init_skills_endpoint(db: AsyncSession = Depends(get_db), current_user: User = Depends(require_role(["admin"]))):
    await init_skills(db)
    return {"message": "스킬 초기화 완료"}


# ========== Fraud Detection ==========

@router.get("/fraud/alerts")
async def fraud_alerts(db: AsyncSession = Depends(get_db), current_user: User = Depends(require_role(["admin"]))):
    """이상행위 알림 목록"""
    result = await db.execute(
        select(Notification).where(Notification.notification_type == "fraud_alert")
        .order_by(Notification.created_at.desc()).limit(50)
    )
    alerts = result.scalars().all()
    return [
        {
            "id": a.id, "title": a.title, "message": a.message,
            "is_read": a.is_read, "created_at": a.created_at,
        }
        for a in alerts
    ]


@router.post("/fraud/scan")
async def fraud_scan(db: AsyncSession = Depends(get_db), current_user: User = Depends(require_role(["admin"]))):
    """수동 보안 스캔"""
    from app.services.fraud_detector import scan_for_fraud
    alerts = await scan_for_fraud(db)
    return {"alerts": alerts, "total": len(alerts)}
