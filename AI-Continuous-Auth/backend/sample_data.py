"""
Sample data generator for behavioral biometrics testing.
Generates realistic keyboard, mouse, and scroll data for enrollment
and verification testing.
"""
import random
import json
from typing import Dict, List


def _generate_keyboard_sample(
    typing_speed_base: float = 60.0,
    hold_time_base: float = 0.08,
    flight_time_base: float = 0.12,
    variance: float = 0.1,
) -> dict:
    return {
        "typing_speed": typing_speed_base + random.gauss(0, typing_speed_base * variance),
        "hold_time": hold_time_base + random.gauss(0, hold_time_base * variance),
        "flight_time": flight_time_base + random.gauss(0, flight_time_base * variance),
        "digraph_time": (hold_time_base + flight_time_base)
        + random.gauss(0, (hold_time_base + flight_time_base) * variance),
        "trigraph_time": (hold_time_base + flight_time_base) * 2
        + random.gauss(0, (hold_time_base + flight_time_base) * variance),
        "error_rate": max(0.0, 0.02 + random.gauss(0, 0.01)),
        "backspace_ratio": max(0.0, 0.05 + random.gauss(0, 0.02)),
    }


def _generate_mouse_sample(
    speed_base: float = 400.0,
    acceleration_base: float = 800.0,
    variance: float = 0.15,
) -> dict:
    return {
        "speed": max(50.0, speed_base + random.gauss(0, speed_base * variance)),
        "acceleration": max(
            100.0, acceleration_base + random.gauss(0, acceleration_base * variance)
        ),
        "click_duration": max(0.02, 0.07 + random.gauss(0, 0.01)),
        "cursor_curvature": max(
            0.0, min(1.0, 0.3 + random.gauss(0, 0.08))
        ),
        "idle_time": max(0.05, 0.5 + random.gauss(0, 0.15)),
        "travel_distance": max(50.0, 500.0 + random.gauss(0, 100.0)),
    }


def _generate_scroll_sample(
    speed_base: float = 200.0,
    variance: float = 0.15,
) -> dict:
    return {
        "speed": max(50.0, speed_base + random.gauss(0, speed_base * variance)),
        "distance": max(100.0, 1000.0 + random.gauss(0, 200.0)),
        "pause_duration": max(0.05, 0.3 + random.gauss(0, 0.08)),
        "frequency": max(0.5, 2.0 + random.gauss(0, 0.4)),
    }


def generate_normal_behavior(num_samples: int = 50) -> List[dict]:
    """Generate normal behavioral samples consistent with a single user's pattern."""
    typing_speed = random.uniform(55.0, 70.0)
    hold_time = random.uniform(0.06, 0.10)
    flight_time = random.uniform(0.10, 0.15)
    mouse_speed = random.uniform(350.0, 450.0)
    mouse_acceleration = random.uniform(700.0, 900.0)
    scroll_speed = random.uniform(180.0, 240.0)

    samples = []
    for _ in range(num_samples):
        kb = _generate_keyboard_sample(
            typing_speed_base=typing_speed,
            hold_time_base=hold_time,
            flight_time_base=flight_time,
            variance=0.08,
        )
        ms = _generate_mouse_sample(
            speed_base=mouse_speed,
            acceleration_base=mouse_acceleration,
            variance=0.10,
        )
        sc = _generate_scroll_sample(
            speed_base=scroll_speed,
            variance=0.10,
        )
        samples.append({"keyboard": kb, "mouse": ms, "scroll": sc})
    return samples


def generate_abnormal_behavior(num_samples: int = 50) -> List[dict]:
    """Generate abnormal behavioral samples that differ significantly from the normal pattern."""
    typing_speed = random.uniform(30.0, 100.0)
    hold_time = random.uniform(0.03, 0.20)
    flight_time = random.uniform(0.05, 0.30)
    mouse_speed = random.uniform(200.0, 800.0)
    mouse_acceleration = random.uniform(400.0, 1500.0)
    scroll_speed = random.uniform(100.0, 400.0)

    samples = []
    for _ in range(num_samples):
        kb = _generate_keyboard_sample(
            typing_speed_base=typing_speed,
            hold_time_base=hold_time,
            flight_time_base=flight_time,
            variance=0.4,
        )
        ms = _generate_mouse_sample(
            speed_base=mouse_speed,
            acceleration_base=mouse_acceleration,
            variance=0.35,
        )
        sc = _generate_scroll_sample(
            speed_base=scroll_speed,
            variance=0.35,
        )
        samples.append({"keyboard": kb, "mouse": ms, "scroll": sc})
    return samples


def generate_sample_enrollment_data() -> dict:
    """Generate a complete sample dataset with both normal and abnormal behavior."""
    normal_samples = generate_normal_behavior(num_samples=60)
    abnormal_samples = generate_abnormal_behavior(num_samples=60)
    return {
        "normal": normal_samples,
        "abnormal": abnormal_samples,
    }


def generate_api_enrollment_payload() -> dict:
    """Generate data formatted for the /api/behavior/enroll endpoint."""
    normal = generate_normal_behavior(num_samples=20)
    captures = []
    for sample in normal:
        captures.append(
            {
                "keyboard": sample["keyboard"],
                "mouse": sample["mouse"],
                "scroll": sample["scroll"],
            }
        )
    return captures


def generate_api_verification_payload() -> dict:
    """Generate data formatted for the /api/behavior/verify endpoint."""
    sample = generate_normal_behavior(num_samples=1)[0]
    return {
        "keyboard": sample["keyboard"],
        "mouse": sample["mouse"],
        "scroll": sample["scroll"],
    }


if __name__ == "__main__":
    data = generate_sample_enrollment_data()
    print(f"Generated {len(data['normal'])} normal samples")
    print(f"Generated {len(data['abnormal'])} abnormal samples")
    print("\nSample normal data point:")
    print(json.dumps(data["normal"][0], indent=2))
    print("\nSample abnormal data point:")
    print(json.dumps(data["abnormal"][0], indent=2))
