import pytest
import numpy as np
from app.ml.feature_extractor import FeatureExtractor
from app.ml.model_trainer import BehaviorModelTrainer, get_model
from app.ml.behavior_analyzer import BehaviorAnalyzer
from app.schemas.behavior import BehaviorCapture, KeyboardData, MouseData, ScrollData


@pytest.fixture
def feature_extractor():
    return FeatureExtractor()


@pytest.fixture
def model_trainer():
    return BehaviorModelTrainer()


def create_test_capture(
    typing_speed=60.0,
    hold_time=0.08,
    flight_time=0.12,
    digraph_time=0.15,
    trigraph_time=0.25,
    error_rate=0.02,
    backspace_ratio=0.05,
    mouse_speed=400.0,
    mouse_acceleration=800.0,
    click_duration=0.07,
    cursor_curvature=0.3,
    mouse_idle_time=0.5,
    travel_distance=500.0,
    scroll_speed=200.0,
    scroll_distance=1000.0,
    scroll_pause_duration=0.3,
    scroll_frequency=2.0,
):
    return BehaviorCapture(
        keyboard=KeyboardData(
            typing_speed=typing_speed,
            hold_time=hold_time,
            flight_time=flight_time,
            digraph_time=digraph_time,
            trigraph_time=trigraph_time,
            error_rate=error_rate,
            backspace_ratio=backspace_ratio,
        ),
        mouse=MouseData(
            speed=mouse_speed,
            acceleration=mouse_acceleration,
            click_duration=click_duration,
            cursor_curvature=cursor_curvature,
            idle_time=mouse_idle_time,
            travel_distance=travel_distance,
        ),
        scroll=ScrollData(
            speed=scroll_speed,
            distance=scroll_distance,
            pause_duration=scroll_pause_duration,
            frequency=scroll_frequency,
        ),
    )


class TestFeatureExtraction:
    def test_feature_extraction_keyboard(self, feature_extractor):
        raw_data = [
            {"typing_speed": 60.0, "hold_time": 0.08, "flight_time": 0.12,
             "digraph_time": 0.15, "trigraph_time": 0.25, "error_rate": 0.02,
             "backspace_ratio": 0.05},
            {"typing_speed": 65.0, "hold_time": 0.09, "flight_time": 0.11,
             "digraph_time": 0.14, "trigraph_time": 0.23, "error_rate": 0.03,
             "backspace_ratio": 0.04},
            {"typing_speed": 55.0, "hold_time": 0.07, "flight_time": 0.13,
             "digraph_time": 0.16, "trigraph_time": 0.27, "error_rate": 0.01,
             "backspace_ratio": 0.06},
        ]
        features = feature_extractor.extract_keyboard_features(raw_data)
        assert features["typing_speed"] == pytest.approx(60.0, rel=0.01)
        assert features["hold_time"] == pytest.approx(0.08, abs=0.01)
        assert features["error_rate"] == pytest.approx(0.02, abs=0.01)

    def test_feature_extraction_empty_keyboard(self, feature_extractor):
        features = feature_extractor.extract_keyboard_features([])
        assert features["typing_speed"] == 0.0
        assert features["hold_time"] == 0.0

    def test_feature_extraction_mouse(self, feature_extractor):
        raw_data = [
            {"speed": 400.0, "acceleration": 800.0, "click_duration": 0.07,
             "cursor_curvature": 0.3, "idle_time": 0.5, "travel_distance": 500.0},
            {"speed": 350.0, "acceleration": 700.0, "click_duration": 0.08,
             "cursor_curvature": 0.4, "idle_time": 0.6, "travel_distance": 400.0},
        ]
        features = feature_extractor.extract_mouse_features(raw_data)
        assert features["speed"] == pytest.approx(375.0, rel=0.01)
        assert features["acceleration"] == pytest.approx(750.0, rel=0.01)
        assert features["click_duration"] == pytest.approx(0.075, abs=0.01)

    def test_feature_extraction_scroll(self, feature_extractor):
        raw_data = [
            {"speed": 200.0, "distance": 1000.0, "pause_duration": 0.3, "frequency": 2.0},
            {"speed": 250.0, "distance": 1200.0, "pause_duration": 0.4, "frequency": 3.0},
        ]
        features = feature_extractor.extract_scroll_features(raw_data)
        assert features["speed"] == pytest.approx(225.0, rel=0.01)
        assert features["distance"] == pytest.approx(1100.0, rel=0.01)
        assert features["frequency"] == pytest.approx(2.5, rel=0.01)

    def test_features_to_vector(self, feature_extractor):
        capture = create_test_capture()
        vector = feature_extractor.features_to_vector(capture)
        assert "typing_speed" in vector
        assert "mouse_speed" in vector
        assert "scroll_speed" in vector
        assert vector["typing_speed"] == 60.0
        assert vector["mouse_speed"] == 400.0
        assert vector["scroll_speed"] == 200.0

    def test_batch_features_to_vectors(self, feature_extractor):
        captures = [create_test_capture() for _ in range(5)]
        vectors = feature_extractor.batch_features_to_vectors(captures)
        assert vectors.shape == (5, 17)


class TestModelTraining:
    def test_model_training(self, model_trainer):
        np.random.seed(42)
        training_data = np.random.normal(loc=0, scale=1, size=(20, 17))
        model, stats = model_trainer.train(training_data)
        assert model is not None
        assert "mean" in stats
        assert "std" in stats

    def test_model_prediction(self, model_trainer):
        np.random.seed(42)
        training_data = np.random.normal(loc=0, scale=1, size=(20, 17))
        model, stats = model_trainer.train(training_data)

        test_point = np.random.normal(loc=0, scale=1, size=(1, 17))
        label, confidence = model_trainer.predict(model, test_point)
        assert label in (-1, 1)
        assert confidence >= 0.0

    def test_model_save_and_load(self, model_trainer, tmp_path):
        np.random.seed(42)
        training_data = np.random.normal(loc=0, scale=1, size=(20, 17))
        model, stats = model_trainer.train(training_data)

        model_path = model_trainer.save_model(
            model, stats, user_id=999, model_dir=str(tmp_path)
        )
        loaded_model, loaded_stats = model_trainer.load_model(model_path)
        assert loaded_model is not None
        assert "mean" in loaded_stats


class TestRiskLevelCalculation:
    def test_risk_level_calculation(self):
        from app.ml.behavior_analyzer import BehaviorAnalyzer

        high_similarity = BehaviorAnalyzer.calculate_trust_level(None, 0.9)
        assert high_similarity["level"] == "HIGH"
        assert high_similarity["color"] == "green"

        medium_similarity = BehaviorAnalyzer.calculate_trust_level(None, 0.65)
        assert medium_similarity["level"] == "MEDIUM"
        assert medium_similarity["color"] == "yellow"

        low_similarity = BehaviorAnalyzer.calculate_trust_level(None, 0.45)
        assert low_similarity["level"] == "LOW"
        assert low_similarity["color"] == "orange"

        critical_similarity = BehaviorAnalyzer.calculate_trust_level(None, 0.2)
        assert critical_similarity["level"] == "CRITICAL"
        assert critical_similarity["color"] == "red"

    def test_risk_level_boundary_values(self):
        from app.ml.behavior_analyzer import BehaviorAnalyzer

        boundary_high = BehaviorAnalyzer.calculate_trust_level(None, 0.8)
        assert boundary_high["level"] == "HIGH"

        boundary_medium = BehaviorAnalyzer.calculate_trust_level(None, 0.6)
        assert boundary_medium["level"] == "MEDIUM"

        boundary_low = BehaviorAnalyzer.calculate_trust_level(None, 0.4)
        assert boundary_low["level"] == "LOW"

        boundary_critical = BehaviorAnalyzer.calculate_trust_level(None, 0.0)
        assert boundary_critical["level"] == "CRITICAL"


class TestModelTypeSelection:
    def test_get_isolation_forest(self):
        trainer = get_model("isolation_forest")
        assert isinstance(trainer, BehaviorModelTrainer)

    def test_get_one_class_svm(self):
        from app.ml.model_trainer import OneClassSVMTrainer
        trainer = get_model("one_class_svm")
        assert isinstance(trainer, OneClassSVMTrainer)

    def test_get_random_forest(self):
        from app.ml.model_trainer import RandomForestTrainer
        trainer = get_model("random_forest")
        assert isinstance(trainer, RandomForestTrainer)

    def test_invalid_model_type(self):
        with pytest.raises(ValueError):
            get_model("invalid_model")
