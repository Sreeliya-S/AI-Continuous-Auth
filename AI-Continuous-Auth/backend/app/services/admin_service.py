from datetime import datetime, timedelta, timezone
from typing import Dict, List, Optional

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.authentication import AuthenticationLog
from app.models.behavior import BehaviorLog, BehaviorProfile
from app.models.user import User


class AdminService:
    def __init__(self, db: Session):
        self.db = db

    def get_all_users(self, page: int = 1, per_page: int = 20) -> dict:
        total = self.db.query(User).count()
        offset = (page - 1) * per_page
        users = (
            self.db.query(User)
            .order_by(User.created_at.desc())
            .offset(offset)
            .limit(per_page)
            .all()
        )
        return {"users": users, "total": total}

    def get_suspicious_sessions(self, hours: int = 24) -> List[dict]:
        cutoff = datetime.now(timezone.utc) - timedelta(hours=hours)
        logs = (
            self.db.query(BehaviorLog)
            .filter(
                BehaviorLog.timestamp >= cutoff,
                BehaviorLog.risk_level.in_(["HIGH", "CRITICAL"]),
            )
            .order_by(BehaviorLog.timestamp.desc())
            .all()
        )

        result = []
        for log in logs:
            user = self.db.query(User).filter(User.id == log.user_id).first()
            result.append(
                {
                    "id": log.id,
                    "user_id": log.user_id,
                    "user_name": user.name if user else "Unknown",
                    "user_email": user.email if user else "Unknown",
                    "similarity_score": log.similarity_score,
                    "confidence_score": log.confidence_score,
                    "risk_level": log.risk_level,
                    "timestamp": log.timestamp.isoformat() if log.timestamp else None,
                }
            )
        return result

    def get_authentication_logs(
        self, page: int = 1, per_page: int = 50
    ) -> dict:
        total = self.db.query(AuthenticationLog).count()
        offset = (page - 1) * per_page
        logs = (
            self.db.query(AuthenticationLog)
            .order_by(AuthenticationLog.created_at.desc())
            .offset(offset)
            .limit(per_page)
            .all()
        )
        return {"logs": logs, "total": total}

    def get_behavior_analytics(self) -> dict:
        total_users = self.db.query(User).count()
        profiles = self.db.query(BehaviorProfile).count()
        total_logs = self.db.query(BehaviorLog).count()

        recent_logs = (
            self.db.query(BehaviorLog)
            .order_by(BehaviorLog.timestamp.desc())
            .limit(100)
            .all()
        )

        avg_similarity = 0.0
        if recent_logs:
            similarities = [
                l.similarity_score
                for l in recent_logs
                if l.similarity_score is not None
            ]
            if similarities:
                avg_similarity = sum(similarities) / len(similarities)

        risk_counts = {"LOW": 0, "MEDIUM": 0, "HIGH": 0, "CRITICAL": 0}
        for log in recent_logs:
            if log.risk_level in risk_counts:
                risk_counts[log.risk_level] += 1

        return {
            "total_users": total_users,
            "users_with_profiles": profiles,
            "total_behavior_logs": total_logs,
            "average_similarity_score": round(avg_similarity, 4),
            "risk_distribution": risk_counts,
        }

    def get_risk_analytics(self, hours: int = 24) -> dict:
        cutoff = datetime.now(timezone.utc) - timedelta(hours=hours)

        logs = (
            self.db.query(BehaviorLog)
            .filter(BehaviorLog.timestamp >= cutoff)
            .all()
        )

        total = len(logs)
        risk_counts = {"LOW": 0, "MEDIUM": 0, "HIGH": 0, "CRITICAL": 0}
        similarities = []
        for log in logs:
            if log.risk_level in risk_counts:
                risk_counts[log.risk_level] += 1
            if log.similarity_score is not None:
                similarities.append(log.similarity_score)

        avg_similarity = sum(similarities) / len(similarities) if similarities else 0.0

        hourly_data = {}
        for log in logs:
            if log.timestamp:
                hour_key = log.timestamp.strftime("%Y-%m-%d %H:00")
                if hour_key not in hourly_data:
                    hourly_data[hour_key] = {
                        "total": 0,
                        "high_risk": 0,
                        "avg_similarity": 0.0,
                        "scores": [],
                    }
                hourly_data[hour_key]["total"] += 1
                if log.risk_level in ("HIGH", "CRITICAL"):
                    hourly_data[hour_key]["high_risk"] += 1
                if log.similarity_score is not None:
                    hourly_data[hour_key]["scores"].append(log.similarity_score)

        for key in hourly_data:
            scores = hourly_data[key]["scores"]
            hourly_data[key]["avg_similarity"] = (
                round(sum(scores) / len(scores), 4) if scores else 0.0
            )
            del hourly_data[key]["scores"]

        return {
            "period_hours": hours,
            "total_sessions": total,
            "average_similarity": round(avg_similarity, 4),
            "risk_distribution": risk_counts,
            "hourly_breakdown": hourly_data,
        }

    def get_security_incidents(self, hours: int = 24) -> List[dict]:
        cutoff = datetime.now(timezone.utc) - timedelta(hours=hours)

        auth_logs = (
            self.db.query(AuthenticationLog)
            .filter(
                AuthenticationLog.created_at >= cutoff,
                AuthenticationLog.status.in_(["failure", "warning"]),
            )
            .order_by(AuthenticationLog.created_at.desc())
            .all()
        )

        behavior_incidents = (
            self.db.query(BehaviorLog)
            .filter(
                BehaviorLog.timestamp >= cutoff,
                BehaviorLog.risk_level.in_(["HIGH", "CRITICAL"]),
            )
            .order_by(BehaviorLog.timestamp.desc())
            .all()
        )

        incidents = []
        for log in auth_logs:
            user = self.db.query(User).filter(User.id == log.user_id).first()
            incidents.append(
                {
                    "type": "authentication",
                    "id": log.id,
                    "user_id": log.user_id,
                    "user_name": user.name if user else "Unknown",
                    "user_email": user.email if user else "Unknown",
                    "status": log.status,
                    "warnings_count": log.warnings_count,
                    "ip_address": log.ip_address,
                    "created_at": log.created_at.isoformat() if log.created_at else None,
                }
            )

        for log in behavior_incidents:
            user = self.db.query(User).filter(User.id == log.user_id).first()
            incidents.append(
                {
                    "type": "behavior",
                    "id": log.id,
                    "user_id": log.user_id,
                    "user_name": user.name if user else "Unknown",
                    "user_email": user.email if user else "Unknown",
                    "similarity_score": log.similarity_score,
                    "risk_level": log.risk_level,
                    "timestamp": log.timestamp.isoformat() if log.timestamp else None,
                }
            )

        incidents.sort(key=lambda x: x.get("created_at") or x.get("timestamp") or "", reverse=True)
        return incidents
