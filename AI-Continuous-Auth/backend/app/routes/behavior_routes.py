from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.user import User
from app.schemas.behavior import (
    BehaviorCapture,
    BehaviorProfileResponse,
    BehaviorVerifyRequest,
    BehaviorVerifyResponse,
)
from app.services.behavior_service import BehaviorService
from app.utils.dependencies import get_current_user

router = APIRouter(prefix="/api/behavior", tags=["Behavioral Biometrics"])


@router.post("/enroll", response_model=BehaviorProfileResponse)
def enroll_behavior(
    captures: List[BehaviorCapture],
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if len(captures) < 5:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="At least 5 behavior samples are required for enrollment",
        )
    service = BehaviorService(db)
    profile = service.enroll_behavior(current_user.id, captures)
    return profile


@router.post("/capture")
def capture_behavior(
    data: BehaviorCapture,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    service = BehaviorService(db)
    log = service.capture_behavior(current_user.id, data)
    return {
        "id": log.id,
        "timestamp": log.timestamp.isoformat() if log.timestamp else None,
        "message": "Behavior data captured successfully",
    }


@router.post("/verify", response_model=BehaviorVerifyResponse)
def verify_behavior(
    request: BehaviorVerifyRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    service = BehaviorService(db)
    behavior_data = BehaviorCapture(
        keyboard=request.keyboard,
        mouse=request.mouse,
        scroll=request.scroll,
    )
    result = service.verify_behavior(current_user.id, behavior_data)
    return result


@router.get("/profile", response_model=BehaviorProfileResponse)
def get_behavior_profile(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    service = BehaviorService(db)
    profile = service.get_behavior_profile(current_user.id)
    if not profile:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No behavior profile found. Please enroll first.",
        )
    return profile


@router.get("/logs")
def get_behavior_logs(
    limit: int = 50,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    service = BehaviorService(db)
    logs = service.get_behavior_logs(current_user.id, limit=limit)
    return [
        {
            "id": log.id,
            "typing_speed": log.typing_speed,
            "mouse_speed": log.mouse_speed,
            "scroll_speed": log.scroll_speed,
            "similarity_score": log.similarity_score,
            "confidence_score": log.confidence_score,
            "risk_level": log.risk_level,
            "timestamp": log.timestamp.isoformat() if log.timestamp else None,
        }
        for log in logs
    ]


@router.get("/analytics")
def get_behavior_analytics(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    service = BehaviorService(db)
    metrics = service.calculate_risk_metrics(current_user.id)
    return metrics
