from typing import Dict, List, Optional
import numpy as np
from sqlalchemy.orm import Session

from app.core.config import settings
from app.ml.feature_extractor import FeatureExtractor
from app.ml.model_trainer import get_model
from app.ml.modality_checker import compute_baselines, compute_tolerances, sample_values
from app.ml.profile_learning import init_learning_state
from app.models.behavior import BehaviorLog, BehaviorProfile
from app.schemas.behavior import BehaviorCapture


class BehaviorAnalyzer:
    """Analyzes behavioral biometrics for continuous authentication."""

    def __init__(self, db: Session):
        self.db = db
        self.extractor = FeatureExtractor()
        self.trainer = get_model("isolation_forest")

    def create_profile(
        self, user_id: int, training_data: List[BehaviorCapture]
    ) -> BehaviorProfile:
        features_array = self.extractor.batch_features_to_vectors(training_data)
        model, stats = self.trainer.train(features_array)
        model_path = self.trainer.save_model(
            model, stats, user_id, settings.ML_MODEL_DIR
        )

        feature_stats = {
            "mean": {k: float(v) for k, v in stats["mean"].items()},
            "std": {k: float(v) for k, v in stats["std"].items()},
            # Per-modality baselines used by the live mouse/click/scroll checks.
            "baseline": compute_baselines(training_data),
            "tolerance": compute_tolerances(training_data),
        }
        feature_stats = init_learning_state(feature_stats, sample_values(training_data))

        existing = (
            self.db.query(BehaviorProfile)
            .filter(BehaviorProfile.user_id == user_id)
            .first()
        )

        if existing:
            existing.model_path = model_path
            existing.feature_stats = feature_stats
            self.db.commit()
            self.db.refresh(existing)
            return existing

        profile = BehaviorProfile(
            user_id=user_id,
            model_path=model_path,
            feature_stats=feature_stats,
        )
        self.db.add(profile)
        self.db.commit()
        self.db.refresh(profile)
        return profile

    def verify_behavior(
        self, user_id: int, current_data: BehaviorCapture
    ) -> dict:
        profile = (
            self.db.query(BehaviorProfile)
            .filter(BehaviorProfile.user_id == user_id)
            .first()
        )

        if profile is None or profile.model_path is None:
            return {
                "similarity_score": 0.5,
                "confidence_score": 0.0,
                "risk_level": "MEDIUM",
                "verified": True,
            }

        try:
            model, stats = self.trainer.load_model(profile.model_path)
        except FileNotFoundError:
            return {
                "similarity_score": 0.5,
                "confidence_score": 0.0,
                "risk_level": "MEDIUM",
                "verified": True,
            }

        feature_dict = self.extractor.features_to_vector(current_data)
        features = self.extractor.normalize_features(feature_dict, stats)

        label, anomaly_confidence = self.trainer.predict(model, features)

        similarity_score = self._anomaly_to_similarity(label, anomaly_confidence)
        confidence_score = min(anomaly_confidence, 1.0)
        risk_level = self._determine_risk_level(similarity_score)
        verified = similarity_score >= settings.SIMILARITY_THRESHOLD

        return {
            "similarity_score": round(similarity_score, 4),
            "confidence_score": round(confidence_score, 4),
            "risk_level": risk_level,
            "verified": verified,
        }

    def calculate_trust_level(self, similarity_score: float) -> dict:
        percentage = max(0.0, min(similarity_score * 100, 100.0))

        if percentage >= 80:
            level = "HIGH"
            color = "green"
        elif percentage >= 60:
            level = "MEDIUM"
            color = "yellow"
        elif percentage >= 40:
            level = "LOW"
            color = "orange"
        else:
            level = "CRITICAL"
            color = "red"

        return {
            "level": level,
            "percentage": round(percentage, 2),
            "color": color,
        }

    def _anomaly_to_similarity(self, label: int, confidence: float) -> float:
        if label == 1:
            similarity = 0.7 + min(confidence, 1.0) * 0.3
        else:
            similarity = max(0.0, 0.5 - min(confidence, 1.0) * 0.5)
        return float(min(max(similarity, 0.0), 1.0))

    def _determine_risk_level(self, similarity_score: float) -> str:
        if similarity_score >= 0.8:
            return "LOW"
        elif similarity_score >= 0.6:
            return "MEDIUM"
        elif similarity_score >= 0.4:
            return "HIGH"
        else:
            return "CRITICAL"
