from typing import List, Optional

from pydantic import BaseModel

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
from app.ml.modality_checker import check_modalities, sample_values
from app.ml import profile_learning
from app.services.behavior_service import BehaviorService
from app.utils.dependencies import get_current_user

router = APIRouter(prefix="/api/behavior", tags=["Behavioral Biometrics"])


class ModalityCheckRequest(BaseModel):
    """Recent (windowed) averages; omit a field when there wasn't enough activity."""

    hold_time: Optional[float] = None
    mouse_speed: Optional[float] = None
    click_duration: Optional[float] = None
    scroll_speed: Optional[float] = None


class CalibrateRequest(BaseModel):
    captures: List[BehaviorCapture] = []
    typing_speeds: List[float] = []


class AdaptRequest(ModalityCheckRequest):
    typing_speed: Optional[float] = None


def _profile_or_404(db: Session, user_id: int):
    profile = BehaviorService(db).get_behavior_profile(user_id)
    if not profile or not (profile.feature_stats or {}).get("baseline"):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No behavior profile. Please enroll first.")
    return profile


@router.get("/status")
def get_learning_status(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = BehaviorService(db).get_behavior_profile(current_user.id)
    stats = (profile.feature_stats or {}) if profile else {}
    return {
        "has_profile": bool(stats.get("baseline")),
        # Profiles enrolled before calibration existed count as calibrated.
        "calibrated": bool(stats.get("calibrated", True)),
        "adapt_count": int(stats.get("adapt_count", 0)),
        "calibration_seconds": profile_learning.CALIBRATION_SECONDS,
    }


@router.post("/calibrate")
def calibrate_profile(
    request: CalibrateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = _profile_or_404(db, current_user.id)
    # Calibration is a one-time step right after enrollment. Allowing it later would
    # let anyone holding the session token re-baseline the profile to themselves.
    if profile.feature_stats.get("calibrated", True):
        raise HTTPException(status_code=409, detail="Profile is already calibrated")
    new_samples = sample_values(request.captures)
    stats = profile_learning.calibrate(profile.feature_stats, new_samples)
    typing = profile_learning.calibrated_typing_baseline(current_user.typing_baseline, request.typing_speeds)
    if typing:
        current_user.typing_baseline = typing
        stats["typing_reference"] = typing
    profile.feature_stats = stats
    db.commit()
    return {
        "calibrated": True,
        "samples_added": sum(len(v) for v in new_samples.values()) + len([s for s in request.typing_speeds if s > 0]),
        "baseline": stats["baseline"],
        "tolerance": stats["tolerance"],
        "typing_baseline": current_user.typing_baseline,
    }


@router.post("/adapt")
def adapt_profile(
    request: AdaptRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = _profile_or_404(db, current_user.id)
    if not profile.feature_stats.get("calibrated", True):
        return {"updated": [], "adapt_count": int(profile.feature_stats.get("adapt_count", 0))}
    stats, updated = profile_learning.adapt(profile.feature_stats, request.model_dump())
    reference = stats.get("typing_reference") or current_user.typing_baseline
    typing = profile_learning.adapt_typing(current_user.typing_baseline, reference, request.typing_speed)
    if typing:
        current_user.typing_baseline = typing
        stats["typing_reference"] = reference
        if not updated:
            stats["adapt_count"] = int(stats.get("adapt_count", 0)) + 1
        updated.append("typing_speed")
    if updated:
        profile.feature_stats = stats
        db.commit()
    return {"updated": updated, "adapt_count": int(stats.get("adapt_count", 0))}


@router.post("/check-modalities")
def check_behavior_modalities(
    request: ModalityCheckRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = BehaviorService(db).get_behavior_profile(current_user.id)
    stats = (profile.feature_stats or {}) if profile else {}
    baselines = stats.get("baseline")
    if not baselines:
        return {"has_baseline": False, "checks": []}
    return {
        "has_baseline": True,
        "checks": check_modalities(baselines, request.model_dump(), stats.get("tolerance")),
    }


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
