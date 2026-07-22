from typing import Dict, List, Union
import numpy as np
from app.schemas.behavior import BehaviorCapture


class FeatureExtractor:
    """Extracts and normalizes behavioral biometric features from raw input data."""

    def __init__(self):
        self.feature_order = [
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

    def extract_keyboard_features(self, raw_keyboard_data: List[dict]) -> dict:
        if not raw_keyboard_data:
            return {
                "typing_speed": 0.0,
                "hold_time": 0.0,
                "flight_time": 0.0,
                "digraph_time": 0.0,
                "trigraph_time": 0.0,
                "error_rate": 0.0,
                "backspace_ratio": 0.0,
            }

        typing_speeds = [d.get("typing_speed", 0.0) for d in raw_keyboard_data]
        hold_times = [d.get("hold_time", 0.0) for d in raw_keyboard_data]
        flight_times = [d.get("flight_time", 0.0) for d in raw_keyboard_data]
        digraph_times = [d.get("digraph_time", 0.0) for d in raw_keyboard_data]
        trigraph_times = [d.get("trigraph_time", 0.0) for d in raw_keyboard_data]
        error_rates = [d.get("error_rate", 0.0) for d in raw_keyboard_data]
        backspace_ratios = [d.get("backspace_ratio", 0.0) for d in raw_keyboard_data]

        return {
            "typing_speed": float(np.mean(typing_speeds)),
            "hold_time": float(np.mean(hold_times)),
            "flight_time": float(np.mean(flight_times)),
            "digraph_time": float(np.mean(digraph_times)),
            "trigraph_time": float(np.mean(trigraph_times)),
            "error_rate": float(np.mean(error_rates)),
            "backspace_ratio": float(np.mean(backspace_ratios)),
        }

    def extract_mouse_features(self, raw_mouse_data: List[dict]) -> dict:
        if not raw_mouse_data:
            return {
                "speed": 0.0,
                "acceleration": 0.0,
                "click_duration": 0.0,
                "cursor_curvature": 0.0,
                "idle_time": 0.0,
                "travel_distance": 0.0,
            }

        speeds = [d.get("speed", 0.0) for d in raw_mouse_data]
        accelerations = [d.get("acceleration", 0.0) for d in raw_mouse_data]
        click_durations = [d.get("click_duration", 0.0) for d in raw_mouse_data]
        cursor_curvatures = [d.get("cursor_curvature", 0.0) for d in raw_mouse_data]
        idle_times = [d.get("idle_time", 0.0) for d in raw_mouse_data]
        travel_distances = [d.get("travel_distance", 0.0) for d in raw_mouse_data]

        return {
            "speed": float(np.mean(speeds)),
            "acceleration": float(np.mean(accelerations)),
            "click_duration": float(np.mean(click_durations)),
            "cursor_curvature": float(np.mean(cursor_curvatures)),
            "idle_time": float(np.mean(idle_times)),
            "travel_distance": float(np.mean(travel_distances)),
        }

    def extract_scroll_features(self, raw_scroll_data: List[dict]) -> dict:
        if not raw_scroll_data:
            return {
                "speed": 0.0,
                "distance": 0.0,
                "pause_duration": 0.0,
                "frequency": 0.0,
            }

        speeds = [d.get("speed", 0.0) for d in raw_scroll_data]
        distances = [d.get("distance", 0.0) for d in raw_scroll_data]
        pause_durations = [d.get("pause_duration", 0.0) for d in raw_scroll_data]
        frequencies = [d.get("frequency", 0.0) for d in raw_scroll_data]

        return {
            "speed": float(np.mean(speeds)),
            "distance": float(np.mean(distances)),
            "pause_duration": float(np.mean(pause_durations)),
            "frequency": float(np.mean(frequencies)),
        }

    def normalize_features(self, features: dict, stats: dict) -> np.ndarray:
        normalized = []
        for key in self.feature_order:
            value = features.get(key, 0.0)
            mean = stats.get("mean", {}).get(key, 0.0)
            std = stats.get("std", {}).get(key, 1.0)
            if std == 0:
                std = 1.0
            normalized_value = (value - mean) / std
            normalized.append(normalized_value)
        return np.array(normalized).reshape(1, -1)

    def features_to_vector(self, behavior_capture: BehaviorCapture) -> dict:
        kb = behavior_capture.keyboard.model_dump()
        ms = behavior_capture.mouse.model_dump()
        sc = behavior_capture.scroll.model_dump()

        return {
            "typing_speed": kb["typing_speed"],
            "hold_time": kb["hold_time"],
            "flight_time": kb["flight_time"],
            "digraph_time": kb["digraph_time"],
            "trigraph_time": kb["trigraph_time"],
            "error_rate": kb["error_rate"],
            "backspace_ratio": kb["backspace_ratio"],
            "mouse_speed": ms["speed"],
            "mouse_acceleration": ms["acceleration"],
            "click_duration": ms["click_duration"],
            "cursor_curvature": ms["cursor_curvature"],
            "mouse_idle_time": ms["idle_time"],
            "travel_distance": ms["travel_distance"],
            "scroll_speed": sc["speed"],
            "scroll_distance": sc["distance"],
            "scroll_pause_duration": sc["pause_duration"],
            "scroll_frequency": sc["frequency"],
        }

    def batch_features_to_vectors(
        self, captures: List[BehaviorCapture]
    ) -> np.ndarray:
        vectors = []
        for capture in captures:
            feature_dict = self.features_to_vector(capture)
            vector = [feature_dict[k] for k in self.feature_order]
            vectors.append(vector)
        return np.array(vectors)
