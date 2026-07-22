from typing import Dict, List, Optional
from datetime import datetime, timedelta, timezone

from sqlalchemy.orm import Session

from app.core.config import settings
from app.ml.behavior_analyzer import BehaviorAnalyzer
from app.models.behavior import BehaviorLog, BehaviorProfile
from app.schemas.behavior import (
    BehaviorCapture,
    BehaviorVerifyRequest,
    BehaviorVerifyResponse,
)


class BehaviorService:
    def __init__(self, db: Session):
        self.db = db
        self.analyzer = BehaviorAnalyzer(db)

    def capture_behavior(self, user_id: int, behavior_data: BehaviorCapture) -> BehaviorLog:
        kb = behavior_data.keyboard
        ms = behavior_data.mouse
        sc = behavior_data.scroll

        log = BehaviorLog(
            user_id=user_id,
            typing_speed=kb.typing_speed,
            hold_time=kb.hold_time,
            flight_time=kb.flight_time,
            digraph_time=kb.digraph_time,
            trigraph_time=kb.trigraph_time,
            error_rate=kb.error_rate,
            backspace_ratio=kb.backspace_ratio,
            mouse_speed=ms.speed,
            mouse_acceleration=ms.acceleration,
            click_duration=ms.click_duration,
            cursor_curvature=ms.cursor_curvature,
            mouse_idle_time=ms.idle_time,
            travel_distance=ms.travel_distance,
            scroll_speed=sc.speed,
            scroll_distance=sc.distance,
            scroll_pause_duration=sc.pause_duration,
            scroll_frequency=sc.frequency,
            timestamp=datetime.now(timezone.utc),
        )

        self.db.add(log)
        self.db.commit()
        self.db.refresh(log)
        return log

    def enroll_behavior(
        self, user_id: int, enrollment_data: List[BehaviorCapture]
    ) -> BehaviorProfile:
        profile = self.analyzer.create_profile(user_id, enrollment_data)
        return profile

    def verify_behavior(
        self, user_id: int, behavior_data: BehaviorCapture
    ) -> BehaviorVerifyResponse:
        result = self.analyzer.verify_behavior(user_id, behavior_data)

        response = BehaviorVerifyResponse(
            similarity_score=result["similarity_score"],
            confidence_score=result["confidence_score"],
            risk_level=result["risk_level"],
            verified=result["verified"],
        )

        log = self.capture_behavior(user_id, behavior_data)
        log.similarity_score = result["similarity_score"]
        log.confidence_score = result["confidence_score"]
        log.risk_level = result["risk_level"]
        self.db.commit()

        return response

    def get_behavior_profile(self, user_id: int) -> Optional[BehaviorProfile]:
        return (
            self.db.query(BehaviorProfile)
            .filter(BehaviorProfile.user_id == user_id)
            .first()
        )

    def get_behavior_logs(self, user_id: int, limit: int = 50) -> List[BehaviorLog]:
        return (
            self.db.query(BehaviorLog)
            .filter(BehaviorLog.user_id == user_id)
            .order_by(BehaviorLog.timestamp.desc())
            .limit(limit)
            .all()
        )

    def get_behavior_logs_for_dashboard(
        self, user_id: int, hours: int = 24
    ) -> List[BehaviorLog]:
        cutoff = datetime.now(timezone.utc) - timedelta(hours=hours)
        return (
            self.db.query(BehaviorLog)
            .filter(
                BehaviorLog.user_id == user_id,
                BehaviorLog.timestamp >= cutoff,
            )
            .order_by(BehaviorLog.timestamp.desc())
            .all()
        )

    def calculate_risk_metrics(self, user_id: int) -> dict:
        logs = self.get_behavior_logs_for_dashboard(user_id, hours=24)

        if not logs:
            return {
                "total_sessions": 0,
                "avg_similarity": 0.0,
                "warning_count": 0,
                "risk_distribution": {
                    "LOW": 0,
                    "MEDIUM": 0,
                    "HIGH": 0,
                    "CRITICAL": 0,
                },
            }

        total_sessions = len(logs)
        similarity_scores = [
            log.similarity_score for log in logs if log.similarity_score is not None
        ]
        avg_similarity = (
            sum(similarity_scores) / len(similarity_scores)
            if similarity_scores
            else 0.0
        )

        warning_count = sum(
            1 for log in logs if log.risk_level in ("HIGH", "CRITICAL")
        )

        risk_distribution = {"LOW": 0, "MEDIUM": 0, "HIGH": 0, "CRITICAL": 0}
        for log in logs:
            if log.risk_level in risk_distribution:
                risk_distribution[log.risk_level] += 1

        return {
            "total_sessions": total_sessions,
            "avg_similarity": round(avg_similarity, 4),
            "warning_count": warning_count,
            "risk_distribution": risk_distribution,
        }
