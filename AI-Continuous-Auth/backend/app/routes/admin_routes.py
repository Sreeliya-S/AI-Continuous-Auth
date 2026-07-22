from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.user import UserList, UserResponse
from app.services.admin_service import AdminService
from app.utils.dependencies import require_admin

router = APIRouter(prefix="/api/admin", tags=["Admin"])


@router.get("/users", response_model=UserList)
def list_all_users(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    current_user=Depends(require_admin),
    db: Session = Depends(get_db),
):
    admin_service = AdminService(db)
    result = admin_service.get_all_users(page=page, per_page=per_page)
    return UserList(
        users=[UserResponse.model_validate(u) for u in result["users"]],
        total=result["total"],
    )


@router.get("/sessions/suspicious")
def get_suspicious_sessions(
    hours: int = Query(24, ge=1, le=168),
    current_user=Depends(require_admin),
    db: Session = Depends(get_db),
):
    admin_service = AdminService(db)
    return admin_service.get_suspicious_sessions(hours=hours)


@router.get("/logs")
def get_authentication_logs(
    page: int = Query(1, ge=1),
    per_page: int = Query(50, ge=1, le=100),
    current_user=Depends(require_admin),
    db: Session = Depends(get_db),
):
    admin_service = AdminService(db)
    result = admin_service.get_authentication_logs(page=page, per_page=per_page)
    return {
        "logs": [
            {
                "id": log.id,
                "user_id": log.user_id,
                "status": log.status,
                "warnings_count": log.warnings_count,
                "verification_result": log.verification_result,
                "ip_address": log.ip_address,
                "created_at": log.created_at.isoformat() if log.created_at else None,
            }
            for log in result["logs"]
        ],
        "total": result["total"],
    }


@router.get("/analytics/behavior")
def get_behavior_analytics(
    current_user=Depends(require_admin),
    db: Session = Depends(get_db),
):
    admin_service = AdminService(db)
    return admin_service.get_behavior_analytics()


@router.get("/analytics/risk")
def get_risk_analytics(
    hours: int = Query(24, ge=1, le=168),
    current_user=Depends(require_admin),
    db: Session = Depends(get_db),
):
    admin_service = AdminService(db)
    return admin_service.get_risk_analytics(hours=hours)


@router.get("/incidents")
def get_security_incidents(
    hours: int = Query(24, ge=1, le=168),
    current_user=Depends(require_admin),
    db: Session = Depends(get_db),
):
    admin_service = AdminService(db)
    return admin_service.get_security_incidents(hours=hours)
