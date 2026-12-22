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


class TestModalityChecks:
    def test_baselines_ignore_zero_samples(self):
        from app.ml.modality_checker import compute_baselines

        captures = [
            create_test_capture(scroll_speed=0.0),
            create_test_capture(scroll_speed=200.0),
            create_test_capture(scroll_speed=400.0),
        ]
        assert compute_baselines(captures)["scroll_speed"] == pytest.approx(300.0)

    def test_similar_behaviour_is_within_threshold(self):
        from app.ml.modality_checker import check_modality

        result = check_modality("mouse_speed", 400.0, 520.0)
        assert result["within_threshold"] is True
        assert result["risk_level"] in ("LOW", "MEDIUM")

    def test_much_faster_and_much_slower_are_anomalies(self):
        from app.ml.modality_checker import check_modality

        faster = check_modality("mouse_speed", 400.0, 1400.0)
        slower = check_modality("click_duration", 100.0, 30.0)
        assert faster["within_threshold"] is False
        assert slower["within_threshold"] is False
        assert "faster" in faster["message"]
        assert "shorter" in slower["message"]

    def test_missing_data_is_skipped(self):
        from app.ml.modality_checker import check_modalities

        results = check_modalities(
            {"mouse_speed": 400.0, "click_duration": None, "scroll_speed": 200.0},
            {"mouse_speed": None, "click_duration": 90.0, "scroll_speed": 210.0},
        )
        assert [r["modality"] for r in results] == ["scroll_speed"]

    def test_consistent_user_gets_tighter_tolerance_than_variable_user(self):
        from app.ml.modality_checker import compute_tolerances

        steady = [create_test_capture(mouse_speed=v) for v in (400, 410, 395, 405, 400)]
        erratic = [create_test_capture(mouse_speed=v) for v in (200, 650, 300, 900, 400)]
        assert compute_tolerances(steady)["mouse_speed"] < compute_tolerances(erratic)["mouse_speed"]

    def test_tolerance_is_clamped_and_defaults_with_few_samples(self):
        from app.ml.modality_checker import MODALITIES, compute_tolerances

        wild = [create_test_capture(scroll_speed=v) for v in (10, 5000, 20, 8000)]
        few = [create_test_capture(click_duration=0.0), create_test_capture(click_duration=90.0)]
        assert compute_tolerances(wild)["scroll_speed"] == MODALITIES["scroll_speed"][4][1]
        assert compute_tolerances(few)["click_duration"] == MODALITIES["click_duration"][1]

    def test_a_few_outlier_windows_do_not_loosen_limits(self):
        from app.ml.modality_checker import MODALITIES, compute_baselines, compute_tolerances

        # Mostly steady hold times plus two odd windows (e.g. a single long keypress).
        values = [95, 100, 92, 98, 104, 97, 101, 96, 99, 103, 400, 20]
        captures = [create_test_capture(hold_time=v) for v in values]
        assert compute_tolerances(captures)["hold_time"] < MODALITIES["hold_time"][4][1]
        assert compute_baselines(captures)["hold_time"] == pytest.approx(98.5)

    def test_too_few_samples_for_a_spread_stay_lenient(self):
        from app.ml.modality_checker import MODALITIES, compute_tolerances

        few = [create_test_capture(mouse_speed=v) for v in (300, 310, 305)]
        assert compute_tolerances(few)["mouse_speed"] == MODALITIES["mouse_speed"][4][1]

    def test_personal_tolerance_changes_the_verdict(self):
        from app.ml.modality_checker import check_modality

        assert check_modality("hold_time", 100.0, 160.0, tolerance=1.5)["within_threshold"] is False
        assert check_modality("hold_time", 100.0, 160.0, tolerance=2.0)["within_threshold"] is True


class TestProfileLearning:
    def _stats(self):
        from app.ml.profile_learning import init_learning_state

        base = {"baseline": {"hold_time": 100.0, "mouse_speed": 400.0, "click_duration": 100.0, "scroll_speed": 200.0},
                "tolerance": {"hold_time": 1.6, "mouse_speed": 2.0, "click_duration": 1.6, "scroll_speed": 2.5}}
        samples = {"hold_time": [95, 100, 105], "mouse_speed": [380, 400, 420], "click_duration": [98, 100, 102], "scroll_speed": [190, 200, 210]}
        return init_learning_state(base, samples)

    def test_new_profile_starts_uncalibrated(self):
        stats = self._stats()
        assert stats["calibrated"] is False
        assert stats["reference"] == stats["baseline"]

    def test_calibration_merges_real_world_samples(self):
        from app.ml.profile_learning import calibrate

        stats = calibrate(self._stats(), {"mouse_speed": [600, 620, 640, 610]})
        assert stats["calibrated"] is True
        assert 400 < stats["baseline"]["mouse_speed"] < 620
        assert stats["reference"]["mouse_speed"] == stats["baseline"]["mouse_speed"]
        assert len(stats["samples"]["mouse_speed"]) == 7

    def test_calibrated_typing_baseline_blends_and_needs_three_readings(self):
        from app.ml.profile_learning import calibrated_typing_baseline

        assert calibrated_typing_baseline(50.0, [70, 72]) == 50.0
        assert calibrated_typing_baseline(50.0, [70, 72, 68]) == 60.0

    def test_genuine_window_nudges_baseline_slowly(self):
        from app.ml.profile_learning import adapt

        stats, updated = adapt(self._stats(), {"hold_time": 110.0})
        assert updated == ["hold_time"]
        assert stats["baseline"]["hold_time"] == pytest.approx(100.5)
        assert stats["adapt_count"] == 1

    def test_suspicious_window_is_never_learned(self):
        from app.ml.profile_learning import adapt

        stats, updated = adapt(self._stats(), {"mouse_speed": 1500.0, "click_duration": 40.0})
        assert updated == []
        assert stats["baseline"]["mouse_speed"] == 400.0

    def test_repeated_adaptation_cannot_drift_past_the_bound(self):
        from app.ml.profile_learning import MAX_DRIFT, adapt

        stats = self._stats()
        for _ in range(500):
            # Always just inside the confident zone, trying to drag the baseline upward.
            stats, _ = adapt(stats, {"hold_time": stats["baseline"]["hold_time"] * 1.2})
        assert stats["baseline"]["hold_time"] <= 100.0 * (1 + MAX_DRIFT) + 1e-6

    def test_typing_adaptation_rules(self):
        from app.ml.profile_learning import adapt_typing

        assert adapt_typing(50.0, 50.0, 55.0) == pytest.approx(50.25)
        assert adapt_typing(50.0, 50.0, 80.0) is None
        # Already at the +25% bound: cannot move higher.
        assert adapt_typing(62.5, 50.0, 70.0) == pytest.approx(62.5)
