# GlobalSoft CRM

소프트웨어 유통 전문 CRM 시스템 — AI 기반 고객 관리, 라이선스 생애주기, 영업 파이프라인 통합 플랫폼

## 기술 스택

| 구성 | 기술 |
|------|------|
| Frontend | Next.js 14 + TypeScript + Tailwind CSS |
| Backend | FastAPI + SQLAlchemy (async) |
| Database | PostgreSQL 16 |
| Cache | Redis 7 |
| AI | 기존 LLM 서비스 (localhost:3000, Ollama 호환) |
| Proxy | Nginx |
| Container | Docker Compose |

## 빠른 시작

```bash
cd ~/globalsoft-crm
cp .env.example .env
# .env 파일에서 비밀번호/시크릿 수정
docker-compose up -d --build
```

접속: http://localhost:3001 (또는 http://서버IP)

## 기본 계정

| 이메일 | 비밀번호 | 역할 |
|--------|----------|------|
| admin@globalsoft.co.kr | Admin1234! | 관리자 |

## 포트 구성

| 서비스 | 포트 |
|--------|------|
| Frontend | 3001 |
| Backend API | 8000 |
| PostgreSQL | 5432 |
| Redis | 6379 |
| Nginx | 80 |
| LLM (기존) | 3000 (건드리지 않음) |

## 모듈

1. **대시보드** — 전사 KPI, 실시간 위젯, 경영진 모드
2. **고객사 관리** — 360도 뷰, 담당자 관리, 등급 분류
3. **라이선스 생애주기** — 만료 알림, 잉여 감지, 캘린더
4. **영업 파이프라인** — 칸반 보드, 견적서 생성, 크로스셀
5. **기술지원 티켓** — SLA 추적, 자동 분류, 지식베이스
6. **벤더 관리** — 제품 카탈로그, 가격 변동, CAD 비교
7. **AI 분석** — 브리핑 카드, 이탈 리스크, 이메일 생성
8. **수익성 리포트** — 고객별 순이익, Excel/PDF 내보내기
9. **관리자 설정** — RBAC, 모듈 토글, 시스템 로그

## 개발 모드

```bash
# Backend
cd backend && pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

# Frontend
cd frontend && npm install && npm run dev -- -p 3001

# DB 시딩
cd backend && python seed.py
```
