"""Collision risk assessment and avoidance decision.

Stopping distance of the locomotive:
    d_stop = v * t_reaction + v^2 / (2 * a)

Time to collision for a tracked obstacle:
    TTC = D / v_closing
where v_closing is estimated from the obstacle's distance history (linear
regression over ~1 s). If there is not enough history yet, the obstacle is
assumed static, so v_closing = train speed.

An off-track object whose lateral gap to the corridor is shrinking fast
enough to enter it within a short time (someone about to cross) is
"approaching": CAUTION if far, WARNING inside the warning band.
"""
from collections import deque
from dataclasses import dataclass
import math

import numpy as np

from .config import RiskConfig, TrainConfig

CLEAR, MONITOR, CAUTION, WARNING, EMERGENCY = range(5)
LEVEL_NAMES = ["CLEAR", "MONITOR", "CAUTION", "WARNING", "EMERGENCY"]
ACTIONS = [
    "Proceed",
    "Proceed - object near track",
    "Sound horn",
    "Reduce speed - service brake",
    "APPLY EMERGENCY BRAKE",
]


def stopping_distance(train: TrainConfig):
    v = train.speed_mps
    return v * train.reaction_s + v * v / (2 * train.decel_mps2)


@dataclass
class Assessment:
    level: int
    distance: float
    ttc: float
    closing_mps: float
    on_track: bool
    approaching: bool = False
    gap: float = math.inf


class _TrackState:
    def __init__(self, maxlen, gap_maxlen):
        self.history = deque(maxlen=maxlen)          # (t, distance)
        self.gap_history = deque(maxlen=gap_maxlen)  # (t, lateral gap)
        self.on_track_count = 0                      # consecutive on-track frames
        self.approach_count = 0                      # consecutive approaching frames
        self.last_t = 0.0
        self.box = None


class RiskAssessor:
    def __init__(self, train: TrainConfig, risk: RiskConfig, fps=25.0,
                 history_s=1.0, confirm_frames=3, relink_s=0.5):
        self.train = train
        self.risk = risk
        self.fps = fps
        self.states = {}   # track id -> _TrackState
        self.lost = {}     # recently lost track id -> _TrackState
        self.maxlen = max(3, int(history_s * fps))
        self.gap_maxlen = max(5, int(0.6 * fps))
        # Debounce: an obstacle must be on track for this many consecutive
        # frames before WARNING/EMERGENCY fire, suppressing one-frame false
        # positives from the detector.
        self.confirm_frames = confirm_frames
        # Fast, motion-blurred people often get a new tracker ID every few
        # frames. A new ID that appears where a track was lost less than
        # relink_s ago inherits its history, so the debounce and approach
        # tests are not reset by every ID switch.
        self.relink_s = relink_s

    def _state(self, tid, t, box):
        st = self.states.get(tid)
        if st is not None:
            return st
        st = self._relink(t, box) or _TrackState(self.maxlen, self.gap_maxlen)
        self.states[tid] = st
        return st

    def _relink(self, t, box):
        if box is None:
            return None
        cx, cy = (box[0] + box[2]) / 2, (box[1] + box[3]) / 2
        size = max(box[2] - box[0], box[3] - box[1])
        best, best_d = None, math.inf
        for lid, st in self.lost.items():
            if st.box is None or t - st.last_t > self.relink_s:
                continue
            lx, ly = (st.box[0] + st.box[2]) / 2, (st.box[1] + st.box[3]) / 2
            d = math.hypot(cx - lx, cy - ly)
            if d < 1.5 * size and d < best_d:
                best, best_d = lid, d
        return self.lost.pop(best) if best is not None else None

    def closing_speed(self, tid):
        st = self.states.get(tid)
        if st is None or len(st.history) < 5:
            return self.train.speed_mps
        t, d = np.array(st.history).T
        slope = np.polyfit(t, d, 1)[0]   # metres per second (negative = approaching)
        return -slope

    def approach_rate(self, tid):
        """Rate (corridor widths / s) at which the lateral gap is closing."""
        st = self.states.get(tid)
        if st is None or len(st.gap_history) < 5:
            return 0.0
        t, g = np.array(st.gap_history).T
        if t[-1] - t[0] < 0.2:
            return 0.0
        return -np.polyfit(t, g, 1)[0]

    def assess(self, tid, t, distance, overlap, gap=math.inf, can_move=True, box=None):
        st = self._state(tid, t, box)
        st.last_t, st.box = t, box
        if math.isfinite(distance):
            st.history.append((t, distance))

        on_track = overlap >= 0.3
        st.on_track_count = st.on_track_count + 1 if on_track else 0
        confirmed = st.on_track_count >= self.confirm_frames

        if math.isfinite(gap):
            st.gap_history.append((t, gap))
        rate = self.approach_rate(tid)
        approaching = (can_move and not on_track and gap <= self.risk.approach_gap and rate > 0.2
                       and gap / rate <= self.risk.approach_time_s)
        st.approach_count = st.approach_count + 1 if approaching else 0
        approaching = st.approach_count >= self.confirm_frames

        closing = self.closing_speed(tid)
        ttc = distance / closing if closing > 0.3 else math.inf
        d_stop = stopping_distance(self.train)

        if approaching:
            level = WARNING if distance <= self.risk.warning_factor * d_stop else CAUTION
        elif not on_track:
            level = MONITOR if overlap > 0 else CLEAR
        elif not confirmed:
            level = CAUTION
        elif distance <= d_stop or ttc <= self.risk.ttc_emergency_s:
            level = EMERGENCY
        elif distance <= self.risk.warning_factor * d_stop or ttc <= self.risk.ttc_warning_s:
            level = WARNING
        else:
            level = CAUTION
        return Assessment(level, distance, ttc, closing, on_track, approaching, gap)

    def forget(self, active_ids):
        for tid in list(self.states):
            if tid not in active_ids:
                self.lost[tid] = self.states.pop(tid)
        if self.lost:
            now = max(st.last_t for st in self.lost.values())
            for tid in [k for k, st in self.lost.items() if now - st.last_t > self.relink_s]:
                del self.lost[tid]
