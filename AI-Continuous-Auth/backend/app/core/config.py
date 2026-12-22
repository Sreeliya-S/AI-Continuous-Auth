import secrets
from typing import List, Optional
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    PROJECT_NAME: str = "AI Continuous Authentication"
    VERSION: str = "1.0.0"
    DESCRIPTION: str = "Behavioral Biometrics Authentication System"

    DATABASE_URL: str = "sqlite:///./biometric_auth.db"
    SECRET_KEY: str = secrets.token_urlsafe(64)
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60

    REDIS_URL: Optional[str] = None

    ML_MODEL_DIR: str = "ml_models"
    SIMILARITY_THRESHOLD: float = 0.70
    MAX_WARNINGS: int = 2
    MAX_VERIFICATION_ATTEMPTS: int = 3

    # Extra allowed origins as a regex, e.g. r"https://bioauth.*\.vercel\.app" for Vercel previews.
    CORS_ORIGIN_REGEX: Optional[str] = None

    CORS_ORIGINS: List[str] = [
        "http://localhost:3000",
        "http://localhost:5173",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:5173",
    ]

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"
        case_sensitive = True


settings = Settings()

# Hosts like Render hand out "postgres://" or "postgresql://" URLs. Name the driver
# explicitly: SQLAlchemy 2.1 defaults to psycopg 3, but requirements.txt installs psycopg2.
for prefix in ("postgres://", "postgresql://"):
    if settings.DATABASE_URL.startswith(prefix):
        settings.DATABASE_URL = "postgresql+psycopg2://" + settings.DATABASE_URL[len(prefix):]
        break
