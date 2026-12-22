import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.core.database import Base, engine, SessionLocal
from app.models import User, SecurityQuestion, UserSecurityAnswer, BehaviorProfile, BehaviorLog, AuthenticationLog
from app.routes.auth_routes import router as auth_router
from app.routes.security_routes import router as security_router
from app.routes.behavior_routes import router as behavior_router
from app.routes.dashboard_routes import router as dashboard_router
from app.routes.admin_routes import router as admin_router

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description=settings.DESCRIPTION,
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_tags=[
        {"name": "Health", "description": "Health check endpoints"},
        {"name": "Authentication", "description": "User registration and login"},
        {"name": "Security Questions", "description": "Security question management"},
        {"name": "Behavioral Biometrics", "description": "Behavior capture and verification"},
        {"name": "Dashboard", "description": "Dashboard and analytics"},
        {"name": "Admin", "description": "Administrative endpoints"},
    ],
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_origin_regex=settings.CORS_ORIGIN_REGEX,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(security_router)
app.include_router(behavior_router)
app.include_router(dashboard_router)
app.include_router(admin_router)


SECURITY_QUESTIONS = [
    "What is your favorite color?",
    "What is your favorite pet?",
    "What is your favorite food?",
    "What is your favorite movie?",
    "What is your birth city?",
    "What is your favorite teacher?",
    "What was your childhood nickname?",
    "What is your favorite sport?",
    "What is your dream destination?",
    "What is your favorite book?",
]


@app.on_event("startup")
def on_startup():
    os.makedirs(settings.ML_MODEL_DIR, exist_ok=True)
    Base.metadata.create_all(bind=engine)

    db = SessionLocal()
    try:
        existing = db.query(SecurityQuestion).count()
        if existing == 0:
            for question_text in SECURITY_QUESTIONS:
                question = SecurityQuestion(question_text=question_text)
                db.add(question)
            db.commit()
    finally:
        db.close()


@app.get("/api/health", tags=["Health"])
def health_check():
    return {
        "status": "healthy",
        "version": settings.VERSION,
        "service": settings.PROJECT_NAME,
    }
