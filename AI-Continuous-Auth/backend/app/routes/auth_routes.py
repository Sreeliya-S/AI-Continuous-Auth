from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.models.user import User
from app.schemas.user import UserCreate, UserLogin, UserResponse
from app.schemas.auth import TokenResponse
from app.services.auth_service import AuthService
from app.utils.dependencies import get_current_user

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


class TypingBaselineRequest(BaseModel):
    typing_speed: float


class SpeedCheckRequest(BaseModel):
    current_speed: float


class SpeedCheckResponse(BaseModel):
    baseline: float
    current: float
    deviation_percent: float
    within_threshold: bool
    risk_level: str
    message: str


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register_user(user_data: UserCreate, db: Session = Depends(get_db)):
    service = AuthService(db)
    try:
        token_response = service.register_user(user_data)
        return token_response
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e),
        )


@router.post("/login", response_model=TokenResponse)
def login_user(credentials: UserLogin, db: Session = Depends(get_db)):
    service = AuthService(db)
    try:
        token_response = service.login_user(credentials.email, credentials.password)
        return token_response
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=str(e),
        )


@router.post("/logout")
def logout_user(current_user: User = Depends(get_current_user)):
    return {"message": "Successfully logged out"}


@router.get("/me", response_model=UserResponse)
def get_current_user_profile(current_user: User = Depends(get_current_user)):
    return current_user


@router.post("/typing-baseline")
def save_typing_baseline(
    request: TypingBaselineRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    current_user.typing_baseline = request.typing_speed
    db.commit()
    return {"message": "Typing baseline saved", "baseline": request.typing_speed}


@router.post("/check-speed", response_model=SpeedCheckResponse)
def check_typing_speed(
    request: SpeedCheckRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.typing_baseline is None or current_user.typing_baseline == 0:
        return SpeedCheckResponse(
            baseline=0,
            current=request.current_speed,
            deviation_percent=0,
            within_threshold=True,
            risk_level="LOW",
            message="No baseline set yet. Please complete enrollment first.",
        )

    baseline = current_user.typing_baseline
    current = request.current_speed

    if baseline > 0:
        deviation = abs(current - baseline) / baseline * 100
    else:
        deviation = 0

    threshold = 40.0
    within = deviation <= threshold

    if deviation <= 20:
        risk = "LOW"
    elif deviation <= 40:
        risk = "MEDIUM"
    elif deviation <= 70:
        risk = "HIGH"
    else:
        risk = "CRITICAL"

    if within:
        msg = f"Typing speed is normal ({deviation:.1f}% deviation from baseline)"
    else:
        msg = f"Unusual typing speed detected! {deviation:.1f}% deviation from your baseline"

    return SpeedCheckResponse(
        baseline=round(baseline, 1),
        current=round(current, 1),
        deviation_percent=round(deviation, 1),
        within_threshold=within,
        risk_level=risk,
        message=msg,
    )
