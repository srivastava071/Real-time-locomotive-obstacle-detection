"""Evaluate a RailGuard run against synthetic ground truth and make paper figures.

    python tools/evaluate.py --run runs/synthetic --gt data/synthetic/ground_truth.csv --speed 30

Produces in <run>/eval/:
    metrics.json            detection recall, distance error, alert timing, false alarms
    distance_vs_gt.png      estimated vs true distance over time
    distance_error.png      absolute error by distance range
    risk_timeline.png       risk level per frame against the ideal braking point
    latency.png             mean / p95 processing latency per frame
"""
import argparse
import json
import sys
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from railguard.config import TrainConfig  # noqa: E402
from railguard.risk import LEVEL_NAMES, stopping_distance  # noqa: E402


def iou(a, b):
    x1, y1 = max(a[0], b[0]), max(a[1], b[1])
    x2, y2 = min(a[2], b[2]), min(a[3], b[3])
    inter = max(0, x2 - x1) * max(0, y2 - y1)
    union = (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - inter
    return inter / union if union > 0 else 0.0


def match(log, gt):
    """Attach the best-IoU prediction (IoU >= 0.3) to every ground-truth box."""
    rows = []
    by_frame = {f: g for f, g in log.groupby("frame")}
    for _, g in gt.iterrows():
        preds = by_frame.get(g.frame)
        best, best_iou = None, 0.3
        if preds is not None:
            gbox = (g.x1, g.y1, g.x2, g.y2)
            for _, p in preds.iterrows():
                v = iou(gbox, (p.x1, p.y1, p.x2, p.y2))
                if v > best_iou:
                    best, best_iou = p, v
        rows.append(dict(frame=g.frame, time_s=g.time_s, object=g.object,
                         gt_distance=g.distance_m, gt_height_px=g.y2 - g.y1,
                         detected=best is not None,
                         est_distance=best.distance_m if best is not None else np.nan,
                         on_track=bool(best.on_track) if best is not None else False,
                         level=best.level if best is not None else "NONE"))
    return pd.DataFrame(rows)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--run", required=True)
    ap.add_argument("--gt", required=True)
    ap.add_argument("--speed", type=float, default=30.0)
    ap.add_argument("--decel", type=float, default=1.0)
    a = ap.parse_args()

    run = Path(a.run)
    out = run / "eval"
    out.mkdir(exist_ok=True)
    log = pd.read_csv(run / "log.csv")
    gt = pd.read_csv(a.gt)
    m = match(log, gt)
    d_stop = stopping_distance(TrainConfig(speed_kmph=a.speed, decel_mps2=a.decel))

    metrics = {"stopping_distance_m": round(d_stop, 1)}
    for obj, g in m.groupby("object"):
        det = g[g.detected]
        err = (det.est_distance - det.gt_distance).abs()
        bins = [0, 20, 40, 60, 80, 1e9]
        labels = ["0-20", "20-40", "40-60", "60-80", "80+"]
        by_range = det.assign(err=err, rel=err / det.gt_distance,
                              rng=pd.cut(det.gt_distance, bins, labels=labels))
        metrics[obj] = {
            "frames": int(len(g)),
            "recall": round(float(g.detected.mean()), 3),
            "max_detection_range_m": round(float(det.gt_distance.max()), 1) if len(det) else None,
            "distance_MAE_m": round(float(err.mean()), 2) if len(det) else None,
            "distance_MAPE_pct": round(float((err / det.gt_distance).mean() * 100), 1) if len(det) else None,
            "MAE_by_range_m": {k: round(float(v), 2) for k, v in
                               by_range.groupby("rng", observed=True).err.mean().items()},
            "on_track_rate": round(float(det.on_track.mean()), 3) if len(det) else None,
            "frames_per_level": g.level.value_counts().to_dict(),
        }

    on = m[m.object == "on_track"]
    emerg = on[on.level == "EMERGENCY"]
    warn = on[on.level.isin(["WARNING", "EMERGENCY"])]
    metrics["on_track"]["first_warning_at_m"] = round(float(warn.gt_distance.iloc[0]), 1) if len(warn) else None
    metrics["on_track"]["first_emergency_at_m"] = round(float(emerg.gt_distance.iloc[0]), 1) if len(emerg) else None
    side = m[m.object == "beside_track"]
    metrics["beside_track"]["false_alarm_frames"] = int(side.level.isin(["WARNING", "EMERGENCY"]).sum())

    summary_path = run / "summary.json"
    if summary_path.exists():
        metrics["runtime"] = json.loads(summary_path.read_text())

    (out / "metrics.json").write_text(json.dumps(metrics, indent=2, default=str))
    print(json.dumps(metrics, indent=2, default=str))

    # ---------------------------------------------------------------- figures
    plt.rcParams.update({"figure.dpi": 150, "font.size": 9})

    fig, ax = plt.subplots(figsize=(6, 3.2))
    for obj, style in (("on_track", "-"), ("beside_track", "--")):
        g = m[m.object == obj]
        ax.plot(g.time_s, g.gt_distance, "k" + style, lw=1, label=f"{obj} (ground truth)")
        ax.plot(g.time_s, g.est_distance, style, lw=1.5, label=f"{obj} (estimated)")
    ax.axhline(d_stop, color="r", ls=":", lw=1, label="stopping distance")
    ax.set_xlabel("time (s)"); ax.set_ylabel("distance (m)")
    ax.set_title("Estimated vs. true obstacle distance"); ax.legend(fontsize=7)
    fig.tight_layout(); fig.savefig(out / "distance_vs_gt.png"); plt.close(fig)

    det = m[m.detected & (m.object == "on_track")]
    det = det.assign(err=(det.est_distance - det.gt_distance).abs(),
                     rng=pd.cut(det.gt_distance, [0, 20, 40, 60, 80, 1e9],
                                labels=["0-20", "20-40", "40-60", "60-80", "80+"]))
    fig, ax = plt.subplots(figsize=(4.5, 3))
    det.groupby("rng", observed=True).err.mean().plot.bar(ax=ax, color="#3b6ea5")
    ax.set_xlabel("true distance range (m)"); ax.set_ylabel("mean abs. error (m)")
    ax.set_title("Distance estimation error by range")
    fig.tight_layout(); fig.savefig(out / "distance_error.png"); plt.close(fig)

    lvl = on.level.map({n: i for i, n in enumerate(LEVEL_NAMES)}).fillna(-1)
    fig, ax = plt.subplots(figsize=(6, 2.6))
    ax.step(on.gt_distance, lvl, where="post", color="#c0392b")
    ax.axvline(d_stop, color="k", ls=":", lw=1, label="stopping distance")
    ax.set_yticks(range(-1, 5), ["none"] + LEVEL_NAMES)
    ax.invert_xaxis(); ax.set_xlabel("true distance to on-track obstacle (m)")
    ax.set_title("Risk level as the train approaches"); ax.legend(fontsize=7)
    fig.tight_layout(); fig.savefig(out / "risk_timeline.png"); plt.close(fig)

    fig, ax = plt.subplots(figsize=(4.5, 3))
    # Latency is not in log.csv per frame; approximate from summary if available
    if "runtime" in metrics:
        r = metrics["runtime"]
        ax.bar(["mean", "p95"], [r["mean_latency_ms"], r["p95_latency_ms"]], color="#27ae60")
        ax.axhline(40, color="r", ls=":", lw=1, label="25 FPS budget (40 ms)")
        ax.set_ylabel("latency per frame (ms)"); ax.legend(fontsize=7)
        ax.set_title("Processing latency (CPU)")
        fig.tight_layout(); fig.savefig(out / "latency.png")
    plt.close(fig)
    print(f"Figures written to {out.resolve()}")


if __name__ == "__main__":
    main()
