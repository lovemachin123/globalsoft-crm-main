from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager

from app.database import engine, Base
from app.models import *  # noqa: ensure all models registered

from app.routers import auth, customers, vendors, licenses, opportunities, tickets, dashboard, ai, reports, admin, quotes, market, tech_support, memos, search, autodesk, teams, erp


@asynccontextmanager
async def lifespan(app: FastAPI):
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    # 스킬 초기화
    from app.routers.admin import init_skills
    from app.database import async_session
    async with async_session() as session:
        await init_skills(session)
    # Autodesk 자동 동기화 스케줄러 시작
    from app.services import autodesk_api
    autodesk_api.start_scheduler(async_session)
    yield
    autodesk_api.stop_scheduler()


app = FastAPI(title="GlobalSoft CRM API", version="1.0.0", lifespan=lifespan)

from app.config import get_settings as _get_settings
_cors_origins = [o.strip() for o in _get_settings().CORS_ORIGINS.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

app.include_router(auth.router)
app.include_router(customers.router)
app.include_router(vendors.router)
app.include_router(licenses.router)
app.include_router(opportunities.router)
app.include_router(tickets.router)
app.include_router(dashboard.router)
app.include_router(ai.router)
app.include_router(reports.router)
app.include_router(admin.router)
app.include_router(quotes.router)
app.include_router(market.router)
app.include_router(tech_support.router)
app.include_router(memos.router)
app.include_router(search.router)
app.include_router(autodesk.router)
app.include_router(teams.router)
app.include_router(erp.router)


@app.get("/api/health")
async def health_check():
    return {"status": "healthy", "service": "GlobalSoft CRM"}
