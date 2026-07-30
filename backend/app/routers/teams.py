from fastapi import APIRouter, Depends
from pydantic import BaseModel
from typing import Optional

from app.auth import get_current_user, require_role
from app.models.user import User
from app.services.teams_webhook import (
    get_config, set_config, send_teams_message, send_daily_summary,
)

router = APIRouter(prefix="/api/teams", tags=["teams"])


class WebhookConfig(BaseModel):
    webhook_url: str
    enabled: bool


class TestMessage(BaseModel):
    title: str = "CRM 테스트 알림"
    message: str = "Teams 연동이 정상적으로 설정되었습니다."


@router.get("/config")
async def get_webhook_config(current_user: User = Depends(get_current_user)):
    cfg = get_config()
    return {"webhook_url": cfg.get("webhook_url", ""), "enabled": cfg.get("enabled", False)}


@router.put("/config")
async def update_webhook_config(
    body: WebhookConfig,
    current_user: User = Depends(require_role("admin")),
):
    cfg = set_config(body.webhook_url, body.enabled)
    return cfg


@router.post("/test")
async def test_webhook(
    body: TestMessage = TestMessage(),
    current_user: User = Depends(require_role("admin")),
):
    ok = await send_teams_message(title=body.title, message=body.message)
    if ok:
        return {"status": "ok", "message": "Teams 메시지 전송 성공"}
    return {"status": "error", "message": "전송 실패 - Webhook URL 확인 필요"}


@router.post("/send-daily-summary")
async def trigger_daily_summary(current_user: User = Depends(require_role("admin"))):
    from sqlalchemy.ext.asyncio import AsyncSession
    from fastapi import Depends as Dep
    # Simplified: just send a test summary
    await send_daily_summary(total_customers=0, renewal_count=0, risk_count=0, open_tickets=0)
    return {"status": "ok"}
