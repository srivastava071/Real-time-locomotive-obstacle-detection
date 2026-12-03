"""End-to-end per-frame pipeline:

    frame -> track (rail) detection -> YOLO detection + ByteTrack tracking
          -> distance estimation -> corridor test -> risk assessment
          -> overall decision + annotated frame
"""
import time

import cv2
import numpy as np
from ultralytics import YOLO

from .config import Config, OBSTACLE_HEIGHTS, STATIC_CLASSES
from .distance import estimate_distance
from .risk import (ACTIONS, CLEAR, EMERGENCY, LEVEL_NAMES, WARNING,
                   RiskAssessor, stopping_distance)
from .track_roi import TrackDetector

LEVEL_COLORS = [(0, 200, 0), (0, 200, 200), (0, 215, 255), (0, 128, 255), (0, 0, 255)]


class RailGuard:
    def __init__(self, cfg: Config, fps=25.0):
        self.cfg = cfg
        self.model = YOLO(cfg.model)
        names = self.model.names
        # Stock COCO model: keep only railway-relevant classes.
        if len(names) == 80:
            self.classes = [i for i, n in names.items() if n in OBSTACLE_HEIGHTS]
        else:
            self.classes = None
        self.track = TrackDetector(margin=cfg.risk.corridor_margin)
        self.risk = RiskAssessor(cfg.train, cfg.risk, fps=fps)

    def process(self, frame, t):
        h, w = frame.shape[:2]
        t0 = time.perf_counter()

        self.track.update(frame)
        res = self.model.track(frame, persist=True, tracker="bytetrack.yaml",
                               conf=min(self.cfg.conf, self.cfg.person_conf), imgsz=self.cfg.imgsz,
                               classes=self.classes, verbose=False)[0]

        objects = []
        if res.boxes is not None and len(res.boxes):
            boxes = res.boxes.xyxy.cpu().numpy()
            clss = res.boxes.cls.cpu().numpy().astype(int)
            confs = res.boxes.conf.cpu().numpy()
            ids = (res.boxes.id.cpu().numpy().astype(int) if res.boxes.id is not None
                   else -np.arange(1, len(boxes) + 1))
            for box, c, conf, tid in zip(boxes, clss, confs, ids):
                name = res.names[c]
                if conf < (self.cfg.person_conf if name == "person" else self.cfg.conf):
                    continue
                dist = estimate_distance(box, name, w, h, self.cfg.camera)
                overlap = self.track.overlap(box, w, h)
                gap = self.track.gap(box, w, h)
                a = self.risk.assess(int(tid), t, dist, overlap, gap,
                                     can_move=name not in STATIC_CLASSES, box=box)
                objects.append(dict(id=int(tid), cls=name, conf=float(conf),
                                    box=box, overlap=overlap, assess=a))
        self.risk.forget({o["id"] for o in objects})

        level = max((o["assess"].level for o in objects), default=CLEAR)
        approaching = any(o["assess"].approaching and o["assess"].level == level
                          for o in objects)
        latency_ms = (time.perf_counter() - t0) * 1000
        return dict(objects=objects, level=level, approaching=approaching, latency_ms=latency_ms,
                    rails_found=self.track.detected)

    # ------------------------------------------------------------------ drawing
    def draw(self, frame, out):
        h, w = frame.shape[:2]
        level = out["level"]

        overlay = frame.copy()
        cv2.fillPoly(overlay, [self.track.corridor_polygon(w, h)], LEVEL_COLORS[level])
        frame = cv2.addWeighted(overlay, 0.25, frame, 0.75, 0)
        for rail in (self.track.left, self.track.right):
            p1 = (int((rail[0] * 1.0 + rail[1]) * w), h)
            yt = self.track.top()
            p2 = (int((rail[0] * yt + rail[1]) * w), int(yt * h))
            cv2.line(frame, p1, p2, (255, 255, 0), 2)

        for o in out["objects"]:
            a = o["assess"]
            x1, y1, x2, y2 = map(int, o["box"])
            col = LEVEL_COLORS[a.level]
            cv2.rectangle(frame, (x1, y1), (x2, y2), col, 2)
            ttc = f"{a.ttc:.1f}s" if np.isfinite(a.ttc) else "-"
            label = f"#{o['id']} {o['cls']} {a.distance:.0f}m TTC {ttc}"
            if a.approaching:
                label += " -> TRACK"
            cv2.putText(frame, label, (x1, max(15, y1 - 6)),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.5, col, 2)

        # Head-up display
        train = self.cfg.train
        cv2.rectangle(frame, (0, 0), (w, 64), (20, 20, 20), -1)
        action = ACTIONS[level] + (" (object approaching track)" if out["approaching"] else "")
        cv2.putText(frame, f"{LEVEL_NAMES[level]}: {action}", (10, 26),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.8, LEVEL_COLORS[level], 2)
        info = (f"Speed {train.speed_kmph:.0f} km/h | Stop dist {stopping_distance(train):.0f} m"
                f" | Rails {'locked' if out['rails_found'] else 'estimated'}"
                f" | {out['latency_ms']:.0f} ms/frame")
        cv2.putText(frame, info, (10, 52), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (230, 230, 230), 1)
        if level >= WARNING:
            cv2.rectangle(frame, (0, 0), (w - 1, h - 1), LEVEL_COLORS[level],
                          12 if level == EMERGENCY else 6)
        return frame
