"""Run RailGuard on a video file, webcam, or image.

Examples:
    python run.py --source data/cab_ride.mp4 --speed 80
    python run.py --source 0 --show                 # webcam
    python run.py --source data/test.jpg

Outputs go to runs/<name>/: annotated video (or image), per-object log.csv,
and summary.json with FPS, latency and alert statistics.
"""
import argparse
import csv
import json
import time
from pathlib import Path

import cv2
import numpy as np

from railguard.config import Config
from railguard.pipeline import RailGuard
from railguard.risk import LEVEL_NAMES, stopping_distance

IMAGE_EXT = {".jpg", ".jpeg", ".png", ".bmp", ".webp"}


def parse_args():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--source", required=True, help="video/image path or webcam index")
    p.add_argument("--model", default="yolov8n.pt", help="YOLO weights (stock or fine-tuned)")
    p.add_argument("--speed", type=float, default=60.0, help="train speed in km/h")
    p.add_argument("--decel", type=float, default=1.0, help="braking deceleration m/s^2")
    p.add_argument("--conf", type=float, default=0.35)
    p.add_argument("--imgsz", type=int, default=640, help="YOLO inference size (1280 = longer range, slower)")
    p.add_argument("--hfov", type=float, default=60.0, help="camera horizontal FOV (deg)")
    p.add_argument("--cam-height", type=float, default=3.0, help="camera height (m)")
    p.add_argument("--max-frames", type=int, default=0, help="stop after N frames (0 = all)")
    p.add_argument("--show", action="store_true", help="display a live window")
    p.add_argument("--name", default=None, help="output folder name under runs/")
    return p.parse_args()


def build_config(a):
    cfg = Config(model=a.model, conf=a.conf, imgsz=a.imgsz)
    cfg.train.speed_kmph = a.speed
    cfg.train.decel_mps2 = a.decel
    cfg.camera.hfov_deg = a.hfov
    cfg.camera.height_m = a.cam_height
    return cfg


def main():
    a = parse_args()
    cfg = build_config(a)
    src = int(a.source) if a.source.isdigit() else a.source
    name = a.name or (Path(a.source).stem if isinstance(src, str) else f"webcam{src}")
    out_dir = Path("runs") / name
    out_dir.mkdir(parents=True, exist_ok=True)

    is_image = isinstance(src, str) and Path(src).suffix.lower() in IMAGE_EXT
    if is_image:
        frames = iter([cv2.imread(src)])
        fps = 25.0
    else:
        cap = cv2.VideoCapture(src)
        if not cap.isOpened():
            raise SystemExit(f"Cannot open source {a.source}")
        fps = cap.get(cv2.CAP_PROP_FPS) or 25.0

        def gen():
            while True:
                ok, f = cap.read()
                if not ok:
                    return
                yield f
        frames = gen()

    guard = RailGuard(cfg, fps=fps)
    writer = None
    log_f = open(out_dir / "log.csv", "w", newline="")
    log = csv.writer(log_f)
    log.writerow(["frame", "time_s", "track_id", "class", "conf", "x1", "y1", "x2", "y2",
                  "overlap", "on_track", "distance_m", "ttc_s", "closing_mps", "level", "approaching", "gap"])

    latencies, frame_levels, n = [], [], 0
    wall0 = time.perf_counter()
    for frame in frames:
        if frame is None:
            raise SystemExit(f"Cannot read {a.source}")
        t = n / fps
        out = guard.process(frame, t)
        vis = guard.draw(frame, out)
        latencies.append(out["latency_ms"])
        frame_levels.append(out["level"])

        for o in out["objects"]:
            s = o["assess"]
            log.writerow([n, f"{t:.3f}", o["id"], o["cls"], f"{o['conf']:.3f}",
                          *[f"{v:.1f}" for v in o["box"]], f"{o['overlap']:.2f}",
                          int(s.on_track), f"{s.distance:.2f}",
                          f"{s.ttc:.2f}" if np.isfinite(s.ttc) else "inf",
                          f"{s.closing_mps:.2f}", LEVEL_NAMES[s.level], int(s.approaching),
                          f"{s.gap:.2f}" if np.isfinite(s.gap) else "inf"])

        if is_image:
            cv2.imwrite(str(out_dir / f"{name}_out.jpg"), vis)
        else:
            if writer is None:
                h, w = vis.shape[:2]
                writer = cv2.VideoWriter(str(out_dir / f"{name}_out.mp4"),
                                         cv2.VideoWriter_fourcc(*"mp4v"), fps, (w, h))
            writer.write(vis)
        if a.show:
            cv2.imshow("RailGuard", vis)
            if cv2.waitKey(1) & 0xFF == ord("q"):
                break
        n += 1
        if a.max_frames and n >= a.max_frames:
            break

    wall = time.perf_counter() - wall0
    log_f.close()
    if writer is not None:
        writer.release()
    cv2.destroyAllWindows()

    lat = np.array(latencies)
    summary = dict(
        source=str(a.source), frames=n, model=a.model,
        train_speed_kmph=a.speed, stopping_distance_m=round(stopping_distance(cfg.train), 1),
        mean_latency_ms=round(float(lat.mean()), 1),
        p95_latency_ms=round(float(np.percentile(lat, 95)), 1),
        pipeline_fps=round(1000 / float(lat.mean()), 1),
        end_to_end_fps=round(n / wall, 1),
        frames_per_level={LEVEL_NAMES[i]: int(frame_levels.count(i)) for i in range(5)},
    )
    (out_dir / "summary.json").write_text(json.dumps(summary, indent=2))
    print(json.dumps(summary, indent=2))
    print(f"Outputs written to {out_dir.resolve()}")


if __name__ == "__main__":
    main()
