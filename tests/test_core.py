"""Unit tests for the model-free parts: geometry, stopping distance, risk logic."""
import math
import sys
from pathlib import Path

import numpy as np
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from railguard.config import CameraConfig, RiskConfig, TrainConfig  # noqa: E402
from railguard.distance import (distance_from_ground, distance_from_height,  # noqa: E402
                                estimate_distance, focal_px)
from railguard.risk import (CAUTION, CLEAR, EMERGENCY, MONITOR, WARNING,  # noqa: E402
                            RiskAssessor, stopping_distance)
from railguard.track_roi import TrackDetector  # noqa: E402


def test_focal_length_60deg():
    assert focal_px(1280, 60) == pytest.approx(1108.5, abs=0.1)


def test_height_prior_distance():
    # 1.7 m person, 1108.5 px focal length, 94.2 px tall -> 20 m
    assert distance_from_height(94.2, 1.7, 1108.5) == pytest.approx(20.0, rel=0.01)


def test_ground_plane_distance_roundtrip():
    cam = CameraConfig(hfov_deg=60, height_m=3.0, pitch_deg=2.0)
    f = focal_px(1280, 60)
    for D in (10, 30, 60):
        angle = math.atan(cam.height_m / D) - math.radians(cam.pitch_deg)
        y = 360 + f * math.tan(angle)
        assert distance_from_ground(y, 720, f, cam) == pytest.approx(D, rel=1e-6)


def test_above_horizon_is_infinite():
    cam = CameraConfig()
    assert math.isinf(distance_from_ground(100, 720, focal_px(1280, 60), cam))


def test_fused_distance_reasonable():
    cam = CameraConfig(hfov_deg=60, height_m=3.0, pitch_deg=2.0)
    f = focal_px(1280, 60)
    D = 25.0
    yb = 360 + f * math.tan(math.atan(3.0 / D) - math.radians(2))
    hp = f * 1.7 / D
    est = estimate_distance((600, yb - hp, 640, yb), "person", 1280, 720, cam)
    assert est == pytest.approx(D, rel=0.05)


def test_stopping_distance_formula():
    t = TrainConfig(speed_kmph=72, decel_mps2=1.0, reaction_s=2.0)  # 20 m/s
    assert stopping_distance(t) == pytest.approx(20 * 2 + 400 / 2)


def make_assessor(speed=36):
    return RiskAssessor(TrainConfig(speed_kmph=speed), RiskConfig(), fps=10, confirm_frames=3)


def test_off_track_never_alarms():
    r = make_assessor()
    for i in range(20):
        a = r.assess(1, i / 10, 5.0, overlap=0.0)
    assert a.level == CLEAR
    a = r.assess(2, 0, 5.0, overlap=0.1)
    assert a.level == MONITOR


def test_debounce_then_emergency():
    r = make_assessor(speed=36)   # 10 m/s, stop dist = 20 + 50 = 70 m
    levels = [r.assess(1, i / 10, 30.0 - i, overlap=1.0).level for i in range(5)]
    assert levels[0] == CAUTION and levels[1] == CAUTION   # not yet confirmed
    assert levels[2] == EMERGENCY                          # 28 m < 70 m


def test_far_obstacle_is_caution_then_warning():
    r = make_assessor(speed=36)   # stop 70 m, warning band up to 105 m
    for i in range(3):
        a = r.assess(1, i / 10, 300.0, overlap=1.0)
    assert a.level == CAUTION
    for i in range(3):
        a = r.assess(2, i / 10, 95.0, overlap=1.0)
    assert a.level == WARNING


def test_closing_speed_regression():
    r = make_assessor()
    for i in range(10):
        a = r.assess(1, i / 10, 100.0 - 1.5 * i, overlap=1.0)  # 15 m/s closing
    assert a.closing_mps == pytest.approx(15.0, rel=1e-3)


def test_track_detector_finds_synthetic_rails():
    import cv2
    h, w = 720, 1280
    img = np.full((h, w, 3), 90, np.uint8)
    cv2.line(img, (420, 719), (620, 330), (255, 255, 255), 4)
    cv2.line(img, (860, 719), (660, 330), (255, 255, 255), 4)
    td = TrackDetector(smoothing=0.0)
    assert td.update(img)
    xl, xr = td.rails_x(1.0)
    assert xl * w == pytest.approx(420, abs=15)
    assert xr * w == pytest.approx(860, abs=15)
    # An object standing between the rails is on track, one far right is not.
    assert td.overlap((620, 500, 660, 600), w, h) == pytest.approx(1.0)
    assert td.overlap((1150, 500, 1200, 600), w, h) == 0.0


def test_person_walking_onto_track_triggers_approach_warning():
    r = make_assessor(speed=36)   # stop 70 m
    # 40 m ahead, gap shrinking 0.8 -> 0.2 corridor widths in 0.6 s
    for i in range(7):
        a = r.assess(1, i / 10, 40.0, overlap=0.0, gap=0.8 - 0.1 * i)
    assert a.approaching and a.level == WARNING


def test_static_bystander_is_not_approaching():
    r = make_assessor(speed=36)
    for i in range(20):
        a = r.assess(1, i / 10, 40.0 - i, overlap=0.0, gap=0.6)
    assert not a.approaching and a.level == CLEAR


def test_gap_is_zero_on_track_and_positive_beside():
    import cv2
    h, w = 720, 1280
    img = np.full((h, w, 3), 90, np.uint8)
    cv2.line(img, (420, 719), (620, 330), (255, 255, 255), 4)
    cv2.line(img, (860, 719), (660, 330), (255, 255, 255), 4)
    td = TrackDetector(smoothing=0.0)
    td.update(img)
    assert td.gap((620, 500, 660, 600), w, h) == 0.0
    assert td.gap((1150, 500, 1200, 600), w, h) > 0.3


def test_new_id_near_lost_track_inherits_debounce():
    r = make_assessor(speed=36)
    box = (600, 400, 640, 500)
    r.assess(1, 0.0, 30.0, overlap=1.0, box=box)
    r.assess(1, 0.1, 29.0, overlap=1.0, box=box)
    r.forget({1})
    r.forget(set())          # tracker drops ID 1 ...
    a = r.assess(2, 0.2, 28.0, overlap=1.0, box=(605, 402, 645, 502))  # ... and re-detects as ID 2
    assert a.level == EMERGENCY   # 3rd on-track frame overall, not reset to CAUTION
