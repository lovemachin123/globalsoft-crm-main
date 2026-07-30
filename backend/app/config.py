from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    DATABASE_URL: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/globalsoft_crm"
    DATABASE_URL_SYNC: str = "postgresql+psycopg2://postgres:postgres@localhost:5432/globalsoft_crm"
    REDIS_URL: str = "redis://localhost:6379/0"
    JWT_SECRET: str = "globalsoft-crm-secret-key-change-in-production"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 480
    LLM_BASE_URL: str = "http://localhost:3000"
    LLM_MODEL: str = "llama3"
    AUTODESK_CLIENT_ID: str = ""
    AUTODESK_CLIENT_SECRET: str = ""
    AUTODESK_CALLBACK_URL: str = "http://127.0.0.1:8080"
    AUTODESK_PARTNER_CSN: str = ""
    CORS_ORIGINS: str = "http://localhost:8080,http://localhost:3001"

    class Config:
        env_file = ".env"
        extra = "allow"


@lru_cache()
def get_settings() -> Settings:
    return Settings()
