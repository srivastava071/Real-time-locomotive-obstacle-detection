"""Event-level scoring of alerts on the train-camera demo clip.

Each event is a time window (seconds) in which a person crosses or is about
to cross in front of the train, labelled by watching the clip second by
second. An event counts as caught if any detection in the window reaches the
given level; alerts outside every window (with 1 s slack) count as false.

    python tools/score_events.py runs/demo_train_cam_stock [more runs...]
"""
import json
import sys
from pathlib import Path

import pandas as pd

# data/videos/train_cam_people_on_track_demo.mp4
EVENTS = {
    "cyclist crossing (day)": (3.0, 5.0),
    "people crossing at station (night)": (10.0, 15.0),
    "two people crossing (night)": (27.5, 30.0),
    "person crossing (day)": (35.5, 38.5),
    "runner crossing close (dusk)": (46.0, 50.0),
    "person at level crossing (day)": (55.0, 57.0),
}
RANK = {"CLEAR": 0, "MONITOR": 1, "CAUTION": 2, "WARNING": 3, "EMERGENCY": 4}


def score(run):
    log = pd.read_csv(Path(run) / "log.csv")
    log["rank"] = log.level.map(RANK)
    rows = {}
    in_any = pd.Series(False, index=log.index)
    for name, (a, b) in EVENTS.items():
        w = log[(log.time_s >= a) & (log.time_s <= b)]
        in_any |= (log.time_s >= a - 1) & (log.time_s <= b + 1)
        rows[name] = max(w["rank"], default=0)
    caught_warn = sum(r >= RANK["WARNING"] for r in rows.values())
    caught_horn = sum(r >= RANK["CAUTION"] for r in rows.values())
    false_frames = log[~in_any & (log["rank"] >= RANK["WARNING"])].frame.nunique()
    summary = json.loads((Path(run) / "summary.json").read_text())
    return dict(run=Path(run).name, fps=summary["pipeline_fps"],
                events=len(EVENTS), caught_warning_or_more=caught_warn,
                caught_caution_or_more=caught_horn, false_alert_frames=int(false_frames),
                per_event={k: [n for n, v in RANK.items() if v == r][0] for k, r in rows.items()})


if __name__ == "__main__":
    for run in sys.argv[1:]:
        print(json.dumps(score(run), indent=2))
