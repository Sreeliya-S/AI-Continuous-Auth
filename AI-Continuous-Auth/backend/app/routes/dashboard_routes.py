from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.ml.behavior_analyzer import BehaviorAnalyzer
from app.models.user import User
from app.schemas.auth import AuthLogResponse, DashboardResponse
from app.schemas.user import UserResponse
from app.services.behavior_service import BehaviorService
from app.services.admin_service import AdminService
from app.utils.dependencies import get_current_user, require_admin

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


@router.get("/", response_model=DashboardResponse)
def get_dashboard(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    behavior_service = BehaviorService(db)
    analyzer = BehaviorAnalyzer(db)

    profile = behavior_service.get_behavior_profile(current_user.id)
    logs = behavior_service.get_behavior_logs_for_dashboard(current_user.id, hours=24)
    metrics = behavior_service.calculate_risk_metrics(current_user.id)

    similarity_score = None
    trust_meter = None
    risk_level = "UNKNOWN"
    warning_count = metrics.get("warning_count", 0)
    has_profile = profile is not None

    if has_profile and logs:
        latest_log = logs[0]
        if latest_log.similarity_score is not None:
            similarity_score = latest_log.similarity_score
            trust_meter = analyzer.calculate_trust_level(similarity_score)
            risk_level = latest_log.risk_level or "UNKNOWN"
    elif has_profile:
        trust_meter = {"level": "MEDIUM", "percentage": 50.0, "color": "yellow"}
        risk_level = "UNKNOWN"

    recent_logs = []
    for log in logs[:10]:
        recent_logs.append(
            AuthLogResponse(
                id=log.id,
                status=log.risk_level or "UNKNOWN",
                warnings_count=1 if log.risk_level in ("HIGH", "CRITICAL") else 0,
                verification_result=log.risk_level,
                created_at=log.timestamp,
            )
        )

    return DashboardResponse(
        user=UserResponse.model_validate(current_user),
        similarity_score=similarity_score,
        trust_meter=trust_meter,
        risk_level=risk_level,
        warning_count=warning_count,
        recent_logs=recent_logs,
        has_profile=has_profile,
    )


@router.get("/admin")
def get_admin_dashboard(
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    admin_service = AdminService(db)
    user_data = admin_service.get_all_users(page=1, per_page=10)
    analytics = admin_service.get_behavior_analytics()
    incidents = admin_service.get_security_incidents(hours=24)
    suspicious = admin_service.get_suspicious_sessions(hours=24)

    return {
        "total_users": user_data["total"],
        "analytics": analytics,
        "recent_incidents": incidents[:10],
        "suspicious_sessions": suspicious[:10],
    }
