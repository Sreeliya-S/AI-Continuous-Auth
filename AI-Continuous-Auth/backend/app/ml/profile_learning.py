"""How a behaviour profile keeps learning after enrollment.

Calibration: right after enrollment, a few minutes of real-world use (in any
app) are merged into the profile, because enrollment exercises are artificial.

Adaptation: during normal monitoring, windows that clearly match the user nudge
the baselines slowly (exponential moving average), so the profile follows
natural drift such as tiredness or a new keyboard. Two safeguards stop an
intruder from "teaching" the system their behaviour:
  * the server re-checks every update and only learns from windows well inside
    the user's limits (severity <= ADAPT_MAX_SEVERITY), and
  * a baseline can never drift more than MAX_DRIFT from the calibrated reference.
"""

import copy
from statistics import median
from typing import Dict, List, Optional

from app.ml.modality_checker import (
    MODALITIES,
    baseline_from_values,
    severity,
    tolerance_from_values,
)

CALIBRATION_SECONDS = 180
MAX_STORED_SAMPLES = 120
ADAPT_RATE = 0.05
ADAPT_MAX_SEVERITY = 0.5
MAX_DRIFT = 0.25
TYPING_ADAPT_MAX_DEVIATION = 0.20


def _bounded(value: float, reference: float) -> float:
    return min(max(value, reference * (1 - MAX_DRIFT)), reference * (1 + MAX_DRIFT))


def init_learning_state(stats: dict, samples: Dict[str, List[float]]) -> dict:
    """Fields added to a freshly enrolled profile."""
    stats = copy.deepcopy(stats)
    stats["samples"] = samples
    stats["reference"] = dict(stats.get("baseline") or {})
    stats["calibrated"] = False
    stats["adapt_count"] = 0
    return stats


def calibrate(stats: dict, new_samples: Dict[str, List[float]]) -> dict:
    """Merge real-world samples; recompute baselines, limits and the drift reference."""
    stats = copy.deepcopy(stats)
    samples = stats.get("samples") or {}
    baseline = stats.get("baseline") or {}
    tolerance = stats.get("tolerance") or {}
    for name in MODALITIES:
        values = list(samples.get(name) or ([baseline[name]] if baseline.get(name) else []))
        values += [v for v in new_samples.get(name, []) if v and v > 0]
        values = values[-MAX_STORED_SAMPLES:]
        samples[name] = values
        baseline[name] = baseline_from_values(values)
        tolerance[name] = tolerance_from_values(name, values)
    stats.update(
        samples=samples,
        baseline=baseline,
        tolerance=tolerance,
        reference=dict(baseline),
        calibrated=True,
    )
    return stats


def calibrated_typing_baseline(current: Optional[float], speeds: List[float]) -> Optional[float]:
    """Blend the enrolled WPM with the median real-world WPM (needs 3+ readings)."""
    speeds = [s for s in speeds if s and s > 0]
    if len(speeds) < 3:
        return current
    real = float(median(speeds))
    return round(real if not current else 0.5 * current + 0.5 * real, 1)


def adapt(stats: dict, current: Dict[str, Optional[float]]) -> (dict, List[str]):
    """Slowly move baselines toward confidently-genuine live values."""
    stats = copy.deepcopy(stats)
    baseline = stats.get("baseline") or {}
    reference = stats.get("reference") or dict(baseline)
    tolerance = stats.get("tolerance") or {}
    updated = []
    for name in MODALITIES:
        value, base = current.get(name), baseline.get(name)
        if not value or not base or value <= 0:
            continue
        if severity(name, base, value, tolerance.get(name)) > ADAPT_MAX_SEVERITY:
            continue
        moved = (1 - ADAPT_RATE) * base + ADAPT_RATE * value
        baseline[name] = round(_bounded(moved, reference.get(name) or base), 2)
        updated.append(name)
    if updated:
        stats["baseline"] = baseline
        stats["reference"] = reference
        stats["adapt_count"] = int(stats.get("adapt_count", 0)) + 1
    return stats, updated


def adapt_typing(baseline: Optional[float], reference: Optional[float], wpm: Optional[float]) -> Optional[float]:
    """Same rule for the typing-speed baseline (stored on the user)."""
    if not baseline or not wpm or wpm <= 0:
        return None
    if abs(wpm - baseline) / baseline > TYPING_ADAPT_MAX_DEVIATION:
        return None
    moved = (1 - ADAPT_RATE) * baseline + ADAPT_RATE * wpm
    return round(_bounded(moved, reference or baseline), 2)
