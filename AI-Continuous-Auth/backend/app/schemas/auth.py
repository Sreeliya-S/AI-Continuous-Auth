from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel
from app.schemas.user import UserResponse


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class AuthLogResponse(BaseModel):
    id: int
    status: str
    warnings_count: int
    verification_result: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class DashboardResponse(BaseModel):
    user: UserResponse
    similarity_score: Optional[float] = None
    trust_meter: Optional[dict] = None
    risk_level: str = "UNKNOWN"
    warning_count: int = 0
    recent_logs: List[AuthLogResponse] = []
    has_profile: bool = False
