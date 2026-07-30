import httpx
import json
import os

TEAMS_WEBHOOK_FILE = "/app/data/teams_webhook.json"


def _load_config() -> dict:
    try:
        with open(TEAMS_WEBHOOK_FILE) as f:
            return json.load(f)
    except (FileNotFoundError, json.JSONDecodeError):
        return {"webhook_url": "", "enabled": False}


def _save_config(cfg: dict):
    os.makedirs(os.path.dirname(TEAMS_WEBHOOK_FILE), exist_ok=True)
    with open(TEAMS_WEBHOOK_FILE, "w") as f:
        json.dump(cfg, f, ensure_ascii=False)


def get_config() -> dict:
    return _load_config()


def set_config(webhook_url: str, enabled: bool) -> dict:
    cfg = {"webhook_url": webhook_url, "enabled": enabled}
    _save_config(cfg)
    return cfg


async def send_teams_message(title: str, message: str, color: str = "0076D7", facts: list[dict] | None = None):
    cfg = _load_config()
    if not cfg.get("enabled") or not cfg.get("webhook_url"):
        return False

    card = {
        "type": "message",
        "attachments": [{
            "contentType": "application/vnd.microsoft.card.adaptive",
            "content": {
                "$schema": "http://adaptivecards.io/schemas/adaptive-card.json",
                "type": "AdaptiveCard",
                "version": "1.4",
                "body": [
                    {
                        "type": "TextBlock",
                        "size": "Medium",
                        "weight": "Bolder",
                        "text": title,
                        "wrap": True,
                    },
                    {
                        "type": "TextBlock",
                        "text": message,
                        "wrap": True,
                    },
                ],
            },
        }],
    }

    if facts:
        card["attachments"][0]["content"]["body"].append({
            "type": "FactSet",
            "facts": [{"title": f["label"], "value": f["value"]} for f in facts],
        })

    try:
        async with httpx.AsyncClient(timeout=10) as client:
            resp = await client.post(cfg["webhook_url"], json=card)
            return resp.status_code < 300
    except Exception:
        return False


async def send_renewal_alert(customer_name: str, opp_num: str, days_left: int, total_qty: int):
    color = "FF0000" if days_left <= 7 else "FFA500" if days_left <= 30 else "0076D7"
    await send_teams_message(
        title=f"갱신 임박 알림 (D-{days_left})",
        message=f"**{customer_name}** 고객의 갱신 기회가 {days_left}일 남았습니다.",
        color=color,
        facts=[
            {"label": "기회 번호", "value": opp_num},
            {"label": "시트 수", "value": str(total_qty)},
            {"label": "잔여일", "value": f"D-{days_left}"},
        ],
    )


async def send_risk_alert(customer_name: str, risk_score: float, reasons: list[str]):
    await send_teams_message(
        title=f"리스크 고객 알림 (점수: {risk_score})",
        message=f"**{customer_name}** 고객이 리스크 기준을 초과했습니다.",
        color="FF0000",
        facts=[
            {"label": "리스크 점수", "value": str(risk_score)},
            {"label": "사유", "value": " / ".join(reasons)},
        ],
    )


async def send_daily_summary(total_customers: int, renewal_count: int, risk_count: int, open_tickets: int):
    await send_teams_message(
        title="CRM 일일 요약",
        message="오늘의 핵심 지표입니다.",
        facts=[
            {"label": "총 고객", "value": str(total_customers)},
            {"label": "갱신 임박", "value": f"{renewal_count}건"},
            {"label": "리스크 고객", "value": f"{risk_count}건"},
            {"label": "미해결 티켓", "value": f"{open_tickets}건"},
        ],
    )
