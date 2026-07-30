# GlobalSoft CRM 복구 가이드

## 1. 사전 요구사항
- Docker, Docker Compose 설치
- Node.js 20+ (pws_auto_sync.js 용)
- Puppeteer 의존성: `npm install puppeteer`

## 2. 복구 절차

```bash
# 1) 저장소 클론
git clone https://github.com/fhqjxm3/globalsoft-crm.git
cd globalsoft-crm

# 2) 환경변수 설정
cp .env.example .env
# .env 파일 수정 (JWT_SECRET 등)

# 3) Docker 빌드 및 실행
docker compose up -d --build

# 4) DB 복원 (데이터 포함)
gunzip -c backend/db_dump.sql.gz | docker exec -i crm-postgres psql -U crmuser globalsoft_crm

# 5) PWS 자동 동기화 크론 등록 (선택)
crontab -e
# 0 3,15 * * * cd /home/globalsoft/globalsoft-crm/backend && /usr/bin/node pws_auto_sync.js >> /var/log/pws_sync.log 2>&1
```

## 3. 접속 정보
- CRM: http://192.168.100.243:8080
- 로그인: jwkim@globalsoft.co.kr / qh4652tjr!

## 4. 주요 서비스
- **crm-backend**: FastAPI (Python) - 포트 8000
- **crm-frontend**: Next.js - 포트 3000
- **crm-postgres**: PostgreSQL - 포트 5432
- **crm-redis**: Redis - 포트 6379
- **crm-nginx**: Nginx reverse proxy - 포트 8080

## 5. PWS 동기화
- PWS MySQL DB: 192.168.100.243:3307 (user: pws / pws12345)
- PWS Dashboard: 192.168.100.239:3000
- 동기화 스크립트: `backend/pws_auto_sync.js`
- 크론: 매일 03:00, 15:00 자동 실행

## 6. Teams 연동
- 설정: `PUT /api/teams/config` (webhook_url, enabled)
- 테스트: `POST /api/teams/test`
