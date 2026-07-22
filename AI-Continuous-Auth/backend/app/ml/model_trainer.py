import os
from typing import Any, Dict, Optional, Tuple
import numpy as np
import joblib
from sklearn.ensemble import IsolationForest, RandomForestClassifier
from sklearn.svm import OneClassSVM
from sklearn.preprocessing import StandardScaler


class BehaviorModelTrainer:
    """Trains and manages ML models for behavioral biometric authentication."""

    def train(self, data: np.ndarray) -> Tuple[Any, Dict]:
        if data.ndim == 1:
            data = data.reshape(1, -1)

        mean_vals = {}
        std_vals = {}
        for i in range(data.shape[1]):
            col_mean = float(np.mean(data[:, i]))
            col_std = float(np.std(data[:, i]))
            if col_std == 0:
                col_std = 1.0
            mean_vals[str(i)] = col_mean
            std_vals[str(i)] = col_std

        feature_names = [
            "typing_speed",
            "hold_time",
            "flight_time",
            "digraph_time",
            "trigraph_time",
            "error_rate",
            "backspace_ratio",
            "mouse_speed",
            "mouse_acceleration",
            "click_duration",
            "cursor_curvature",
            "mouse_idle_time",
            "travel_distance",
            "scroll_speed",
            "scroll_distance",
            "scroll_pause_duration",
            "scroll_frequency",
        ]
        stats = {
            "mean": {name: mean_vals[str(i)] for i, name in enumerate(feature_names)},
            "std": {name: std_vals[str(i)] for i, name in enumerate(feature_names)},
        }

        model = IsolationForest(
            contamination=0.1,
            random_state=42,
            n_estimators=100,
            max_samples="auto",
        )
        model.fit(data)

        return model, stats

    def save_model(
        self, model: Any, stats: Dict, user_id: int, model_dir: str = "ml_models"
    ) -> str:
        os.makedirs(model_dir, exist_ok=True)
        model_path = os.path.join(model_dir, f"user_{user_id}_behavior_model.joblib")
        joblib.dump({"model": model, "stats": stats}, model_path)
        return model_path

    def load_model(self, model_path: str) -> Tuple[Any, Dict]:
        if not os.path.exists(model_path):
            raise FileNotFoundError(f"Model not found at {model_path}")
        data = joblib.load(model_path)
        return data["model"], data["stats"]

    def predict(self, model: Any, features: np.ndarray) -> Tuple[int, float]:
        if features.ndim == 1:
            features = features.reshape(1, -1)
        prediction = model.predict(features)
        score = model.decision_function(features)
        label = int(prediction[0])
        confidence = float(abs(score[0]))
        return label, confidence


class OneClassSVMTrainer:
    """Alternative model using One-Class SVM."""

    def train(self, data: np.ndarray) -> Tuple[Any, Dict]:
        if data.ndim == 1:
            data = data.reshape(1, -1)

        feature_names = [
            "typing_speed",
            "hold_time",
            "flight_time",
            "digraph_time",
            "trigraph_time",
            "error_rate",
            "backspace_ratio",
            "mouse_speed",
            "mouse_acceleration",
            "click_duration",
            "cursor_curvature",
            "mouse_idle_time",
            "travel_distance",
            "scroll_speed",
            "scroll_distance",
            "scroll_pause_duration",
            "scroll_frequency",
        ]
        mean_vals = {}
        std_vals = {}
        for i in range(data.shape[1]):
            col_mean = float(np.mean(data[:, i]))
            col_std = float(np.std(data[:, i]))
            if col_std == 0:
                col_std = 1.0
            mean_vals[feature_names[i]] = col_mean
            std_vals[feature_names[i]] = col_std

        stats = {"mean": mean_vals, "std": std_vals}

        scaler = StandardScaler()
        scaled_data = scaler.fit_transform(data)

        model = OneClassSVM(kernel="rbf", gamma="auto", nu=0.1)
        model.fit(scaled_data)

        return {"model": model, "scaler": scaler}, stats

    def save_model(
        self, model_bundle: Any, stats: Dict, user_id: int, model_dir: str = "ml_models"
    ) -> str:
        os.makedirs(model_dir, exist_ok=True)
        model_path = os.path.join(model_dir, f"user_{user_id}_behavior_model.joblib")
        joblib.dump({"model": model_bundle, "stats": stats}, model_path)
        return model_path

    def load_model(self, model_path: str) -> Tuple[Any, Dict]:
        if not os.path.exists(model_path):
            raise FileNotFoundError(f"Model not found at {model_path}")
        data = joblib.load(model_path)
        return data["model"], data["stats"]

    def predict(self, model_bundle: Any, features: np.ndarray) -> Tuple[int, float]:
        if features.ndim == 1:
            features = features.reshape(1, -1)
        model = model_bundle["model"]
        scaler = model_bundle["scaler"]
        scaled = scaler.transform(features)
        prediction = model.predict(scaled)
        score = model.decision_function(scaled)
        label = int(prediction[0])
        confidence = float(abs(score[0]))
        return label, confidence


class RandomForestTrainer:
    """Alternative model using Random Forest with synthetic anomaly data for training."""

    def train(self, data: np.ndarray) -> Tuple[Any, Dict]:
        if data.ndim == 1:
            data = data.reshape(1, -1)

        feature_names = [
            "typing_speed",
            "hold_time",
            "flight_time",
            "digraph_time",
            "trigraph_time",
            "error_rate",
            "backspace_ratio",
            "mouse_speed",
            "mouse_acceleration",
            "click_duration",
            "cursor_curvature",
            "mouse_idle_time",
            "travel_distance",
            "scroll_speed",
            "scroll_distance",
            "scroll_pause_duration",
            "scroll_frequency",
        ]

        mean_vals = {}
        std_vals = {}
        for i in range(data.shape[1]):
            col_mean = float(np.mean(data[:, i]))
            col_std = float(np.std(data[:, i]))
            if col_std == 0:
                col_std = 1.0
            mean_vals[feature_names[i]] = col_mean
            std_vals[feature_names[i]] = col_std
        stats = {"mean": mean_vals, "std": std_vals}

        n_normal = data.shape[0]
        n_anomaly = max(int(n_normal * 0.3), 10)

        anomaly_data = np.random.normal(
            loc=0, scale=3.0, size=(n_anomaly, data.shape[1])
        ) + np.mean(data, axis=0)

        X = np.vstack([data, anomaly_data])
        y = np.array([1] * n_normal + [-1] * n_anomaly)

        model = RandomForestClassifier(
            n_estimators=100, random_state=42, max_depth=10
        )
        model.fit(X, y)

        return model, stats

    def save_model(
        self, model: Any, stats: Dict, user_id: int, model_dir: str = "ml_models"
    ) -> str:
        os.makedirs(model_dir, exist_ok=True)
        model_path = os.path.join(model_dir, f"user_{user_id}_behavior_model.joblib")
        joblib.dump({"model": model, "stats": stats}, model_path)
        return model_path

    def load_model(self, model_path: str) -> Tuple[Any, Dict]:
        if not os.path.exists(model_path):
            raise FileNotFoundError(f"Model not found at {model_path}")
        data = joblib.load(model_path)
        return data["model"], data["stats"]

    def predict(self, model: Any, features: np.ndarray) -> Tuple[int, float]:
        if features.ndim == 1:
            features = features.reshape(1, -1)
        prediction = model.predict(features)
        proba = model.predict_proba(features)
        label = int(prediction[0])
        confidence = float(max(proba[0]))
        return label, confidence


def get_model(model_type: str = "isolation_forest"):
    trainers = {
        "isolation_forest": BehaviorModelTrainer,
        "one_class_svm": OneClassSVMTrainer,
        "random_forest": RandomForestTrainer,
    }
    trainer_class = trainers.get(model_type)
    if trainer_class is None:
        raise ValueError(
            f"Unknown model type: {model_type}. Available: {list(trainers.keys())}"
        )
    return trainer_class()
