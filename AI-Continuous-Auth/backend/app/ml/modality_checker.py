"""Per-modality behavioural checks (key hold time, mouse speed, click duration, scroll speed).

Each live measurement is compared with the user's enrollment baseline using the
log-ratio |ln(current / baseline)|, so "2x faster" and "2x slower" count as the
same deviation.

Tolerances are personal: enrollment records many short windows of behaviour, and
the spread of a user's own values sets how far a live value may drift before it
counts as an anomaly. A consistent user gets tight limits; a variable one gets
looser limits. Each modality has a floor and ceiling so a profile can never
become impossibly strict or uselessly lax.
"""

import math
from typing import Dict, List, Optional

import numpy as np

from app.schemas.behavior import BehaviorCapture

# name -> (label, default ratio tolerated, unit, wording, (min, max) personal tolerance)
MODALITIES = {
    "hold_time": ("Key hold time", 1.8, "ms", ("longer", "shorter"), (1.5, 2.5)),
    "mouse_speed": ("Mouse movement", 2.2, "px/s", ("faster", "slower"), (1.8, 3.0)),
    "click_duration": ("Click timing", 2.0, "ms", ("longer", "shorter"), (1.6, 2.6)),
    "scroll_speed": ("Scrolling", 3.0, "units/s", ("faster", "slower"), (2.2, 4.0)),
}

# How many (robust) standard deviations in log space of the user's own variation to allow.
SPREAD_FACTOR = 3.0
MIN_SAMPLES_FOR_PERSONAL_TOLERANCE = 3
RELIABLE_SAMPLES = 5


def _values(captures: List[BehaviorCapture], name: str) -> List[float]:
    getters = {
        "hold_time": lambda c: c.keyboard.hold_time,
        "mouse_speed": lambda c: c.mouse.speed,
        "click_duration": lambda c: c.mouse.click_duration,
        "scroll_speed": lambda c: c.scroll.speed,
    }
    return [v for v in (getters[name](c) for c in captures) if v and v > 0]


def baseline_from_values(values: List[float]) -> Optional[float]:
    present = [v for v in values if v and v > 0]
    # Median, so a few odd windows (one keypress, a barely-moved mouse) don't skew it.
    return float(np.median(present)) if present else None


def tolerance_from_values(name: str, values: List[float]) -> float:
    """Personal tolerance ratio from the spread of a user's own samples."""
    _, default, _, _, (low, high) = MODALITIES[name]
    present = [v for v in values if v and v > 0]
    if len(present) < MIN_SAMPLES_FOR_PERSONAL_TOLERANCE:
        return default
    if len(present) < RELIABLE_SAMPLES:
        # Too few windows to measure a spread reliably: stay lenient until
        # calibration adds real-world samples.
        return high
    # Robust spread (median absolute deviation, scaled to match a standard deviation):
    # real enrollment data has a few outlier windows, and a plain std lets them push
    # every limit to its ceiling.
    logs = np.log(present)
    spread = 1.4826 * float(np.median(np.abs(logs - np.median(logs))))
    return round(float(np.clip(math.exp(SPREAD_FACTOR * spread), low, high)), 2)


def sample_values(captures: List[BehaviorCapture]) -> Dict[str, List[float]]:
    """Non-zero values per modality, rounded, for storage in the profile."""
    return {name: [round(v, 2) for v in _values(captures, name)] for name in MODALITIES}


def compute_baselines(captures: List[BehaviorCapture]) -> Dict[str, Optional[float]]:
    """Baseline per modality from enrollment samples.

    Samples taken before a behaviour was exercised (e.g. no scrolling yet during
    the typing step) report 0 and are ignored, so they don't drag the baseline down.
    """
    return {name: baseline_from_values(_values(captures, name)) for name in MODALITIES}


def compute_tolerances(captures: List[BehaviorCapture]) -> Dict[str, float]:
    """Personal tolerance ratio per modality from the spread of enrollment windows."""
    return {name: tolerance_from_values(name, _values(captures, name)) for name in MODALITIES}


def severity(name: str, baseline: float, current: float, tolerance: Optional[float]) -> float:
    """0 = identical to baseline, 1 = exactly at the tolerance limit."""
    tolerance = tolerance if tolerance and tolerance > 1 else MODALITIES[name][1]
    return abs(math.log(current / baseline)) / math.log(tolerance)


def _risk(severity: float) -> str:
    if severity <= 0.5:
        return "LOW"
    if severity <= 1.0:
        return "MEDIUM"
    if severity <= 1.5:
        return "HIGH"
    return "CRITICAL"


def check_modality(
    name: str,
    baseline: Optional[float],
    current: Optional[float],
    tolerance: Optional[float] = None,
) -> Optional[dict]:
    """Compare one live value with its baseline. Returns None when either is missing."""
    if name not in MODALITIES or not baseline or not current or baseline <= 0 or current <= 0:
        return None

    label, default_tolerance, unit, (more, less), _ = MODALITIES[name]
    tolerance = tolerance if tolerance and tolerance > 1 else default_tolerance
    ratio = current / baseline
    sev = severity(name, baseline, current, tolerance)
    within = sev <= 1.0

    factor = ratio if ratio >= 1 else 1 / ratio
    direction = more if ratio >= 1 else less
    if within:
        message = f"{label} is normal ({factor:.1f}x {direction} than your baseline)"
    else:
        message = f"{label} is {factor:.1f}x {direction} than your baseline"

    return {
        "modality": name,
        "label": label,
        "unit": unit,
        "baseline": round(baseline, 1),
        "current": round(current, 1),
        "ratio": round(ratio, 2),
        "tolerance": round(tolerance, 2),
        # Same scale as the typing check, whose tolerance is 40%.
        "deviation_percent": round(sev * 40, 1),
        "within_threshold": within,
        "risk_level": _risk(sev),
        "message": message,
    }


def check_modalities(
    baselines: Dict[str, Optional[float]],
    current: Dict[str, Optional[float]],
    tolerances: Optional[Dict[str, float]] = None,
) -> List[dict]:
    tolerances = tolerances or {}
    results = []
    for name in MODALITIES:
        result = check_modality(name, baselines.get(name), current.get(name), tolerances.get(name))
        if result:
            results.append(result)
    return results
