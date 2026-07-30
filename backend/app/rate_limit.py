"""IP 기반 로그인 시도 제한 (메모리 기반)"""
import time
from collections import defaultdict
from fastapi import HTTPException, Request

# {ip: [(timestamp, ...),]}
_attempts: dict[str, list[float]] = defaultdict(list)

MAX_ATTEMPTS = 5
WINDOW_SECONDS = 300  # 5분
LOCKOUT_SECONDS = 600  # 10분 잠금


def get_client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def check_rate_limit(request: Request):
    ip = get_client_ip(request)
    now = time.time()

    # 윈도우 밖의 오래된 기록 제거
    _attempts[ip] = [t for t in _attempts[ip] if now - t < LOCKOUT_SECONDS]

    if len(_attempts[ip]) >= MAX_ATTEMPTS:
        oldest = _attempts[ip][0]
        remaining = int(LOCKOUT_SECONDS - (now - oldest))
        raise HTTPException(
            status_code=429,
            detail=f"로그인 시도가 너무 많습니다. {remaining}초 후에 다시 시도하세요."
        )


def record_failed_attempt(request: Request):
    ip = get_client_ip(request)
    _attempts[ip].append(time.time())


def clear_attempts(request: Request):
    ip = get_client_ip(request)
    _attempts.pop(ip, None)
