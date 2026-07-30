from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.database import get_db
from app.models.user import User, UserRole
from app.auth import hash_password, verify_password, create_access_token, get_current_user, require_role
from app.schemas.user import LoginRequest, TokenResponse, UserCreate, UserResponse
from app.rate_limit import check_rate_limit, record_failed_attempt, clear_attempts

router = APIRouter(prefix="/api/auth", tags=["auth"])

# 비밀번호 정책 검증
MIN_PASSWORD_LENGTH = 6


def validate_password(password: str):
    if len(password) < MIN_PASSWORD_LENGTH:
        raise HTTPException(status_code=400, detail=f"비밀번호는 최소 {MIN_PASSWORD_LENGTH}자 이상이어야 합니다")


@router.post("/login", response_model=TokenResponse)
async def login(req: LoginRequest, request: Request, db: AsyncSession = Depends(get_db)):
    # 브루트포스 방지
    check_rate_limit(request)

    result = await db.execute(select(User).where(User.email == req.email))
    user = result.scalar_one_or_none()
    if not user or not verify_password(req.password, user.hashed_password):
        record_failed_attempt(request)
        raise HTTPException(status_code=401, detail="이메일 또는 비밀번호가 올바르지 않습니다")
    if not user.is_active:
        raise HTTPException(status_code=403, detail="비활성화된 계정입니다")

    # 성공 시 시도 기록 초기화
    clear_attempts(request)

    token = create_access_token({"sub": str(user.id), "role": user.role.value})
    return TokenResponse(
        access_token=token,
        user=UserResponse(
            id=user.id, email=user.email, name=user.name,
            role=user.role.value, is_active=user.is_active,
            custom_role=user.custom_role, allowed_menus=user.allowed_menus,
            created_at=user.created_at, updated_at=user.updated_at,
        ),
    )


@router.post("/register", response_model=UserResponse)
async def register(
    req: UserCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(["admin"])),
):
    validate_password(req.password)
    existing = await db.execute(select(User).where(User.email == req.email))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="이미 등록된 이메일입니다")
    user = User(
        email=req.email, name=req.name,
        hashed_password=hash_password(req.password),
        role=UserRole(req.role),
    )
    db.add(user)
    await db.flush()
    await db.refresh(user)
    return UserResponse(
        id=user.id, email=user.email, name=user.name,
        role=user.role.value, is_active=user.is_active,
        created_at=user.created_at, updated_at=user.updated_at,
    )


@router.get("/me", response_model=UserResponse)
async def me(current_user: User = Depends(get_current_user)):
    return UserResponse(
        id=current_user.id, email=current_user.email, name=current_user.name,
        role=current_user.role.value, is_active=current_user.is_active,
        created_at=current_user.created_at, updated_at=current_user.updated_at,
    )
