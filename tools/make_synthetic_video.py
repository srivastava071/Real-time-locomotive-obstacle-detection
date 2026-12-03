"""Generate a physically consistent synthetic cab-view test video.

Rails, sleepers and obstacles are projected with the same pinhole camera
model the system assumes (FOV, mounting height, pitch), so every frame has an
exact ground-truth distance. This lets us measure distance-estimation error
and alert timing, which is impossible with ordinary YouTube footage.

Scenario: the train runs at --speed km/h towards
  * a person standing ON the track (should trigger CAUTION -> WARNING -> EMERGENCY)
  * a person standing BESIDE the track, 4.5 m to the right (must NOT trigger an alarm)

Output: data/synthetic/synthetic.mp4 and ground_truth.csv
"""
import argparse
import csv
import math
from pathlib import Path

import cv2
import numpy as np
import ultralytics

W, H = 1280, 720
GAUGE = 1.676          # Indian broad gauge (m)


class Cam:
    def __init__(self, hfov=60.0, height=3.0, pitch=2.0):
        self.f = (W / 2) / math.tan(math.radians(hfov) / 2)
        self.h = height
        self.p = math.radians(pitch)

    def project(self, X, D, Y=0.0):
        """World point X metres right, D metres ahead, Y metres above rail -> pixel."""
        down = self.h - Y
        zc = D * math.cos(self.p) + down * math.sin(self.p)
        yc = down * math.cos(self.p) - D * math.sin(self.p)
        return W / 2 + self.f * X / zc, H / 2 + self.f * yc / zc


def person_sprite():
    """Cut a real person out of the sample image that ships with ultralytics."""
    img = cv2.imread(str(Path(ultralytics.__file__).parent / "assets" / "bus.jpg"))
    return img[398:902, 48:245]   # standing pedestrian, 197 x 504 px


def draw_background(cam):
    frame = np.zeros((H, W, 3), np.uint8)
    _, horizon = cam.project(0, 1e6)
    horizon = int(horizon)
    frame[:horizon] = (235, 206, 160)      # sky
    frame[horizon:] = (60, 120, 70)        # grass
    # Ballast bed
    poly = [cam.project(-2.2, d) for d in (4, 2000)] + [cam.project(2.2, d) for d in (2000, 4)]
    cv2.fillPoly(frame, [np.int32(poly)], (110, 110, 115))
    # Sleepers every 0.6 m
    d = 4.0
    while d < 250:
        a, b = cam.project(-1.4, d), cam.project(1.4, d)
        th = max(1, int(cam.f * 0.25 / d))
        cv2.line(frame, np.int32(a), np.int32(b), (70, 80, 95), th)
        d += 0.6
    # Rails
    for x in (-GAUGE / 2, GAUGE / 2):
        pts = [cam.project(x, d) for d in np.geomspace(4, 2000, 200)]
        cv2.polylines(frame, [np.int32(pts)], False, (200, 200, 210), 3)
    noise = np.random.default_rng(0).normal(0, 6, frame.shape)
    return np.clip(frame + noise, 0, 255).astype(np.uint8)


def paste(frame, sprite, cam, X, D, real_h=1.70):
    xb, yb = cam.project(X, D)
    _, yt = cam.project(X, D, real_h)
    h_px = int(round(yb - yt))
    if h_px < 4:
        return None
    w_px = max(2, int(round(h_px * sprite.shape[1] / sprite.shape[0])))
    s = cv2.resize(sprite, (w_px, h_px), interpolation=cv2.INTER_AREA)
    x1, y1 = int(xb - w_px / 2), int(yb - h_px)
    x2, y2 = x1 + w_px, y1 + h_px
    cx1, cy1, cx2, cy2 = max(x1, 0), max(y1, 0), min(x2, W), min(y2, H)
    if cx1 >= cx2 or cy1 >= cy2:
        return None
    frame[cy1:cy2, cx1:cx2] = s[cy1 - y1:cy2 - y1, cx1 - x1:cx2 - x1]
    return x1, y1, x2, y2


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--speed", type=float, default=30.0, help="train speed km/h")
    p.add_argument("--start", type=float, default=120.0, help="initial obstacle distance (m)")
    p.add_argument("--end", type=float, default=8.0, help="final obstacle distance (m)")
    p.add_argument("--fps", type=float, default=25.0)
    p.add_argument("--out", default="data/synthetic")
    a = p.parse_args()

    cam = Cam()
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    bg = draw_background(cam)
    sprite = person_sprite()
    v = a.speed / 3.6
    n_frames = int((a.start - a.end) / v * a.fps)

    vw = cv2.VideoWriter(str(out / "synthetic.mp4"), cv2.VideoWriter_fourcc(*"mp4v"), a.fps, (W, H))
    with open(out / "ground_truth.csv", "w", newline="") as f:
        gt = csv.writer(f)
        gt.writerow(["frame", "time_s", "object", "lateral_m", "distance_m",
                     "x1", "y1", "x2", "y2"])
        for i in range(n_frames):
            t = i / a.fps
            frame = bg.copy()
            d_on = a.start - v * t
            d_side = d_on - 25.0          # bystander is 25 m nearer than the on-track person
            for name, X, D in (("on_track", 0.0, d_on), ("beside_track", 4.5, d_side)):
                if D < 4:
                    continue
                box = paste(frame, sprite, cam, X, D)
                if box:
                    gt.writerow([i, f"{t:.3f}", name, X, f"{D:.2f}", *box])
            vw.write(frame)
    vw.release()
    print(f"Wrote {n_frames} frames to {out / 'synthetic.mp4'} "
          f"(train {a.speed} km/h, obstacle {a.start} m -> {a.end} m)")


if __name__ == "__main__":
    main()
