"""
Memo board API + WebSocket real-time sync.

Privacy:
- GET endpoints never return created_by / last_edited_by.
- WebSocket broadcasts never include author identity.
- 검증 필요: Server access logs may still contain IP/token info per request.
"""

from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update, func
from pydantic import BaseModel, Field, field_validator
from typing import Optional, List
from datetime import datetime
import json
import html
import re

from app.database import get_db
from app.auth import get_current_user, verify_token
from app.models.memo import Memo, MemoColor
from app.models.user import User

router = APIRouter(prefix="/api/memos", tags=["memos"])

# ── Content sanitization ──

MAX_CONTENT_LENGTH = 5000
MAX_MEMOS_PER_BOARD = 200

def sanitize_content(text: str) -> str:
    """Strip dangerous content. Allow only plain text."""
    if not text:
        return ""
    text = text[:MAX_CONTENT_LENGTH]
    # Remove HTML tags only (preserve user text as-is)
    text = re.sub(r'<[^>]+>', '', text)
    return text


# ── Pydantic schemas ──

class MemoCreate(BaseModel):
    content: str = ""
    pos_x: float = Field(default=100.0, ge=0, le=10000)
    pos_y: float = Field(default=100.0, ge=0, le=10000)
    width: float = Field(default=240.0, ge=120, le=800)
    height: float = Field(default=200.0, ge=100, le=800)
    color: MemoColor = MemoColor.yellow

    @field_validator("content")
    @classmethod
    def validate_content(cls, v: str) -> str:
        return sanitize_content(v)


class MemoUpdate(BaseModel):
    content: Optional[str] = None
    pos_x: Optional[float] = Field(default=None, ge=0, le=10000)
    pos_y: Optional[float] = Field(default=None, ge=0, le=10000)
    width: Optional[float] = Field(default=None, ge=120, le=800)
    height: Optional[float] = Field(default=None, ge=100, le=800)
    z_index: Optional[int] = Field(default=None, ge=0, le=9999)
    color: Optional[MemoColor] = None
    is_archived: Optional[bool] = None

    @field_validator("content")
    @classmethod
    def validate_content(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            return sanitize_content(v)
        return v


class MemoResponse(BaseModel):
    id: int
    board_id: str
    content: str
    pos_x: float
    pos_y: float
    width: float
    height: float
    z_index: int
    color: str
    is_archived: bool
    created_at: datetime
    updated_at: datetime
    # NOTE: created_by and last_edited_by are intentionally EXCLUDED.

    class Config:
        from_attributes = True


def memo_to_dict(m: Memo) -> dict:
    return {
        "id": m.id,
        "board_id": m.board_id,
        "content": m.content,
        "pos_x": m.pos_x,
        "pos_y": m.pos_y,
        "width": m.width,
        "height": m.height,
        "z_index": m.z_index,
        "color": m.color.value if isinstance(m.color, MemoColor) else m.color,
        "is_archived": m.is_archived,
        "created_at": m.created_at.isoformat() if m.created_at else None,
        "updated_at": m.updated_at.isoformat() if m.updated_at else None,
    }


# ── WebSocket connection manager ──

class MemoConnectionManager:
    def __init__(self):
        self.active: dict[str, list[WebSocket]] = {}

    async def connect(self, ws: WebSocket, board_id: str):
        await ws.accept()
        if board_id not in self.active:
            self.active[board_id] = []
        self.active[board_id].append(ws)

    def disconnect(self, ws: WebSocket, board_id: str):
        if board_id in self.active:
            self.active[board_id] = [c for c in self.active[board_id] if c is not ws]

    async def broadcast(self, board_id: str, message: dict, exclude: Optional[WebSocket] = None):
        if board_id not in self.active:
            return
        dead = []
        for ws in self.active[board_id]:
            if ws is exclude:
                continue
            try:
                await ws.send_json(message)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(ws, board_id)


manager = MemoConnectionManager()


# ── REST endpoints ──

@router.get("", response_model=List[MemoResponse])
async def list_memos(
    board_id: str = Query(default="default"),
    include_archived: bool = Query(default=False),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    q = select(Memo).where(Memo.board_id == board_id)
    if not include_archived:
        q = q.where(Memo.is_archived == False)
    q = q.order_by(Memo.z_index.asc(), Memo.created_at.asc())
    result = await db.execute(q)
    return [memo_to_dict(m) for m in result.scalars().all()]


@router.post("", response_model=MemoResponse)
async def create_memo(
    data: MemoCreate,
    board_id: str = Query(default="default"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    # Check board limit
    count_result = await db.execute(
        select(func.count(Memo.id)).where(Memo.board_id == board_id, Memo.is_archived == False)
    )
    if count_result.scalar() >= MAX_MEMOS_PER_BOARD:
        raise HTTPException(status_code=400, detail=f"보드당 최대 {MAX_MEMOS_PER_BOARD}개 메모까지 가능합니다")

    # Get max z_index
    z_result = await db.execute(
        select(func.coalesce(func.max(Memo.z_index), 0)).where(Memo.board_id == board_id)
    )
    max_z = z_result.scalar() or 0

    memo = Memo(
        board_id=board_id,
        content=data.content,
        pos_x=data.pos_x,
        pos_y=data.pos_y,
        width=data.width,
        height=data.height,
        z_index=max_z + 1,
        color=data.color,
        created_by=current_user.id,
        last_edited_by=current_user.id,
    )
    db.add(memo)
    await db.flush()
    await db.refresh(memo)

    msg = {"type": "memo_created", "memo": memo_to_dict(memo)}
    await manager.broadcast(board_id, msg)

    return memo_to_dict(memo)


@router.patch("/{memo_id}", response_model=MemoResponse)
async def update_memo(
    memo_id: int,
    data: MemoUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Memo).where(Memo.id == memo_id))
    memo = result.scalar_one_or_none()
    if not memo:
        raise HTTPException(status_code=404, detail="메모를 찾을 수 없습니다")

    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(memo, key, value)
    memo.last_edited_by = current_user.id

    await db.flush()
    await db.refresh(memo)

    msg = {"type": "memo_updated", "memo": memo_to_dict(memo)}
    await manager.broadcast(memo.board_id, msg)

    return memo_to_dict(memo)


@router.delete("/{memo_id}")
async def delete_memo(
    memo_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Memo).where(Memo.id == memo_id))
    memo = result.scalar_one_or_none()
    if not memo:
        raise HTTPException(status_code=404, detail="메모를 찾을 수 없습니다")

    board_id = memo.board_id
    await db.delete(memo)
    await db.flush()

    msg = {"type": "memo_deleted", "memo_id": memo_id}
    await manager.broadcast(board_id, msg)

    return {"ok": True}


# ── WebSocket endpoint ──

@router.websocket("/ws/{board_id}")
async def memo_websocket(ws: WebSocket, board_id: str = "default"):
    # Authenticate via query param token
    token = ws.query_params.get("token")
    if not token:
        await ws.close(code=4001, reason="Token required")
        return
    try:
        verify_token(token)
    except Exception:
        await ws.close(code=4001, reason="Invalid token")
        return

    await manager.connect(ws, board_id)
    try:
        while True:
            data = await ws.receive_text()
            # Client sends position/resize updates for optimistic broadcast
            try:
                msg = json.loads(data)
                if msg.get("type") in ("memo_move", "memo_resize"):
                    # Broadcast to other clients immediately for real-time feel
                    await manager.broadcast(board_id, msg, exclude=ws)
            except json.JSONDecodeError:
                pass
    except WebSocketDisconnect:
        manager.disconnect(ws, board_id)
    except Exception:
        manager.disconnect(ws, board_id)
