# RailGuard: Real-Time Obstacle Detection and Collision Avoidance for Locomotives

A computer vision system that watches the track through a forward-facing cab camera. It detects obstacles (people, animals, vehicles) on the rails, estimates how far away each one is, and decides whether the driver needs to sound the horn, slow down or apply the emergency brake.

**Team:** Himanshu Srivastava · Anurag Patel · Siddhank Kashyap
Computer Vision course project, School of Computer Science and Engineering, Lovely Professional University. Course instructor: Jobanpreet Singh.

![EMERGENCY alert for a person crossing at night](results/figures/true_positive_person_on_track_night.jpg)

## Results

| What | Result |
|---|---|
| Detector (YOLOv8n fine-tuned, scene-grouped test split) | **0.909 mAP@0.5**, 0.488 mAP@0.5:0.95, P 0.895, R 0.854 |
| Person detection, stock COCO → fine-tuned | AP@0.5 0.295 → 0.859 |
| Distance error (synthetic scene, 0–60 m) | MAE 0.33 m |
| Alert timing at 30 km/h (stopping distance 51.4 m) | WARNING at 57.3 m, EMERGENCY at 50.0 m |
| Real train-camera clip, 6 people-crossing events | 5 / 6 warned (YOLOv8s), every event at least a horn |
| Clear Indian EMU track, 1,436 frames | 0 false alarms |
| Speed on a laptop CPU | ~11 FPS (YOLOv8n) · ~7.6 FPS (YOLOv8s) |

The original dataset split leaked near-duplicate photos into the test set (46 of 67 test images had a twin in training), which inflated mAP@0.5 to 0.960. The numbers above come from a scene-grouped re-split (`tools/group_split.py`) with no leakage. The main limitation is range: about 60 m with one wide camera, enough at low speed but not for high-speed running.

## Pipeline

```
Camera frame
   │
   ├─► Rail track detection (CLAHE → Canny → Hough → rail line fit → EMA smoothing)
   │        └─► Danger corridor (area between rails + locomotive width margin)
   │
   ├─► YOLOv8 object detection ──► ByteTrack multi-object tracking (stable IDs)
   │
   ├─► Monocular distance  (size prior  D = f·H/h   fused with ground-plane geometry)
   │
   ├─► On-track test       (does the object's ground contact point lie in the corridor?)
   │
   └─► Risk engine         stopping distance d = v·t_r + v²/2a,  TTC = D / v_closing
            └─► CLEAR / MONITOR / CAUTION (horn) / WARNING (slow down) / EMERGENCY (brake)
```

## Setup (Windows)

```bash
python -m venv .venv
```

```bash
.venv\Scripts\pip install -r requirements.txt
```

The stock YOLOv8 weights (`yolov8n.pt`, `yolov8s.pt`) download automatically the first time you use them. Our fine-tuned model is included as `models/railguard_yolov8n.pt`.

## Data

Videos and datasets are not in this repository (size and copyright):

- **Fine-tuning dataset:** [Railway track obstacle detection](https://universe.roboflow.com/railway-research/railway-track-obstacle-detection-gca3w) by Railway Research on Roboflow Universe (CC BY 4.0). Export it in YOLOv8 format, then run `tools/prepare_dataset.py` and `tools/group_split.py`.
- **Test videos:** public train-front camera footage from YouTube; the sources are listed in [PROJECT_GUIDE.md](PROJECT_GUIDE.md). Put them in `data/videos/`.
- **Synthetic test scene:** included in `data/synthetic/` (or regenerate it with `tools/make_synthetic_video.py`).

## Run

```bash
.venv\Scripts\python run.py --source path\to\cab_ride.mp4 --speed 60 --show
```

| Flag | Meaning |
|---|---|
| `--source` | video file, image, or webcam index (`0`) |
| `--speed` | train speed in km/h (sets the stopping distance) |
| `--model` | YOLO weights, e.g. `models/railguard_yolov8n.pt` (fine-tuned) or `yolov8s.pt` (stock, best on unseen footage) |
| `--hfov`, `--cam-height` | camera field of view (deg) and mounting height (m) |
| `--show` | live preview window (press `q` to quit) |

Each run writes `runs/<name>/` containing the annotated video, `log.csv` (every detection with distance, TTC and risk level) and `summary.json` (FPS and latency).

## Quantitative evaluation (synthetic ground truth)

Real cab videos have no distance labels, so we render a synthetic scene with the same camera model. Every frame then has an exact ground-truth distance.

```bash
.venv\Scripts\python tools\make_synthetic_video.py --speed 30
```

```bash
.venv\Scripts\python run.py --source data\synthetic\synthetic.mp4 --speed 30 --name synthetic
```

```bash
.venv\Scripts\python tools\evaluate.py --run runs\synthetic --gt data\synthetic\ground_truth.csv --speed 30
```

This produces `runs/synthetic/eval/metrics.json` and the paper figures.

## Fine-tuning on railway data

See the docstring in [train.py](train.py). Download a YOLO-format railway obstacle dataset (e.g. from Roboflow Universe), then run:

```bash
.venv\Scripts\python tools\group_split.py --src data\rail_dataset --dst data\rail_dataset_grouped
```

```bash
.venv\Scripts\python train.py --data data\rail_dataset_grouped\data.yaml --epochs 30 --batch 8 --name rail_grouped
```

## Tests

```bash
.venv\Scripts\python -m pytest tests -q
```

## Project layout

```
railguard/
  config.py      camera, train and risk parameters, object height priors
  track_roi.py   rail detection and danger corridor
  distance.py    monocular distance estimation
  risk.py        stopping distance, TTC, risk levels, debouncing
  pipeline.py    per-frame pipeline + HUD drawing
run.py           CLI entry point
train.py         YOLOv8 fine-tuning
tools/           dataset preparation and re-split, synthetic video, evaluation, event scoring
tests/           unit tests
models/          fine-tuned weights
results/figures/ figures used in the paper and report
paper/           IEEE-style research paper, presentation, and the scripts that generate them
report/          project report and its generator
```

## Documents

- Research paper: [paper/RailGuard_Research_Paper.docx](paper/RailGuard_Research_Paper.docx)
- Project report: [report/RailGuard_Project_Report.docx](report/RailGuard_Project_Report.docx)
- Presentation: [paper/RailGuard_Presentation_v2.pptx](paper/RailGuard_Presentation_v2.pptx)
