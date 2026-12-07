# RailGuard: Real-Time Obstacle Detection and Collision Avoidance for Locomotives

![Python](https://img.shields.io/badge/Python-3.13-3776AB?logo=python&logoColor=white)
![YOLOv8](https://img.shields.io/badge/YOLOv8-Ultralytics%208.4-111F68)
![OpenCV](https://img.shields.io/badge/OpenCV-5.0-5C3EE8?logo=opencv&logoColor=white)
![Tests](https://img.shields.io/badge/tests-15%20passing-2E9E5B)
![Hardware](https://img.shields.io/badge/runs%20on-laptop%20CPU-F5A623)

RailGuard watches the track through a camera mounted on the front of a train. It finds the rails, detects people, animals, vehicles and other obstacles in the train's path, estimates how far away they are, and tells the driver whether to sound the horn, slow down or apply the emergency brake. It runs on an ordinary laptop CPU, with no GPU and no track-side equipment.

![EMERGENCY alert for a person crossing in front of a train at night](results/figures/true_positive_person_on_track_night.jpg)

**Team:** Himanshu Srivastava · Anurag Patel · Siddhank Kashyap
**Course:** Computer Vision, School of AI and Emerging Technologies, Lovely Professional University
**Course instructor:** Jobanpreet Singh

---

## Contents

- [Why this project](#why-this-project)
- [How it works](#how-it-works)
- [Results](#results)
- [Repository structure](#repository-structure)
- [Installation](#installation)
- [Quick start](#quick-start)
- [Training the detector](#training-the-detector)
- [Evaluation](#evaluation)
- [Configuration](#configuration)
- [Documents](#documents)
- [Limitations and future work](#limitations-and-future-work)
- [Acknowledgements](#acknowledgements)

---

## Why this project

A train cannot steer around an obstacle; it can only brake. With a 2 s reaction time and 1.0 m/s² emergency deceleration it needs about **172 m to stop from 60 km/h** and **441 m from 100 km/h**. Indian Railways records more than 26,000 cattle run-over cases a year, and systems such as Kavach protect against signal violations and train-to-train collisions but do not look for unexpected obstacles on the line. RailGuard explores how much a single, low-cost camera can do to fill that gap.

## How it works

Every frame passes through five stages:

<p align="center"><img src="docs/paper/fig_flowchart.png" alt="RailGuard processing pipeline" width="300"></p>

| Stage | What it does | Technique | Code |
|---|---|---|---|
| 1. Rail detection | Finds the two running rails and builds the **danger corridor** (rails + 35% margin each side) | CLAHE → Canny → probabilistic Hough → innermost-line selection → line fit → EMA smoothing | [`railguard/track_roi.py`](railguard/track_roi.py) |
| 2. Detection and tracking | Detects obstacles and follows each one with an ID; re-links IDs lost by fast, blurred people | YOLOv8 + ByteTrack + re-linking | [`railguard/pipeline.py`](railguard/pipeline.py), [`railguard/risk.py`](railguard/risk.py) |
| 3. Distance | Estimates distance from one camera | Object-size prior `D = f·H/h` blended with ground-plane geometry | [`railguard/distance.py`](railguard/distance.py) |
| 4. On-track / approach test | Is the object's ground contact inside the corridor, or will it enter it within 1.5 s? | Bottom-edge overlap ≥ 30%; lateral gap in corridor widths | [`railguard/track_roi.py`](railguard/track_roi.py) |
| 5. Risk and alert | Compares distance and time to collision with the stopping distance | `d_stop = v·t_r + v²/2a`, `TTC = D / v_closing`, 3-frame debounce | [`railguard/risk.py`](railguard/risk.py) |

**Alert levels**

| Level | Condition | Action shown to the driver |
|---|---|---|
| 🟢 CLEAR | Nothing in or near the corridor | Proceed |
| 🔵 MONITOR | Object touching the corridor edge | Stay alert |
| 🟡 CAUTION | On track but far, or approaching while far | Sound horn |
| 🟠 WARNING | On track within 1.5 × stopping distance or TTC ≤ 8 s, or approaching within that band | Reduce speed |
| 🔴 EMERGENCY | Confirmed on track within the stopping distance or TTC ≤ 4 s | Apply emergency brake |

## Results

![Alerts on real train-camera footage](results/figures/train_cam_alerts_grid.jpg)

| What was measured | Result |
|---|---|
| Detector, YOLOv8n fine-tuned, scene-grouped test split (62 images, 580 boxes) | **0.909 mAP@0.5**, 0.488 mAP@0.5:0.95, precision 0.895, recall 0.854 |
| Person detection, stock COCO model → fine-tuned | AP@0.5 **0.295 → 0.859** |
| Distance error on a synthetic scene with exact ground truth (0–60 m) | Mean absolute error **0.33 m** |
| Alert timing at 30 km/h (stopping distance 51.4 m), 1280 px input | WARNING at an estimated **57.3 m**, EMERGENCY at 50.0 m |
| Real train-camera clip, 6 people-crossing events (YOLOv8s) | **5 / 6** reached WARNING or EMERGENCY, all 6 at least CAUTION |
| Clear Indian EMU track, 1,436 frames | **0** CAUTION, WARNING or EMERGENCY alerts |
| Speed on an Intel Core i5-1235U laptop CPU | ~11 FPS (YOLOv8n, 640 px) · ~7.6 FPS (YOLOv8s) · ~4.7 FPS (YOLOv8n, 1280 px) |

> **About the accuracy figure.** The dataset is made of bursts of near-identical photos, and 46 of the 67 images in its original test split had a near-duplicate in training, which inflated mAP@0.5 to 0.960. We re-split the data by scene with [`tools/group_split.py`](tools/group_split.py) so that no test scene appears in training; 0.909 is the score on that clean split.

**Main limitation:** detection range. With one 60° camera a person is detected up to about 58 m (1280 px input), which is enough at 30 km/h but far short of the 172 m needed at 60 km/h. Longer range needs better optics (telephoto, thermal), not just a bigger detector.

## Repository structure

```
.
├── railguard/                  core library
│   ├── config.py               camera, train and threshold settings, object height priors
│   ├── track_roi.py            rail detection, danger corridor, overlap and gap tests
│   ├── distance.py             monocular distance estimation
│   ├── risk.py                 stopping distance, TTC, alert levels, debounce, approach test, re-linking
│   └── pipeline.py             per-frame pipeline and on-screen display
├── run.py                      command-line entry point (video, image or webcam)
├── train.py                    YOLOv8 fine-tuning
├── tools/
│   ├── prepare_dataset.py      clean a Roboflow export (merge duplicate class names)
│   ├── group_split.py          re-split a dataset by scene to remove near-duplicate leakage
│   ├── extract_frames.py       sample frames from videos (optionally pre-labelled)
│   ├── make_synthetic_video.py synthetic test scene with exact ground-truth distances
│   ├── evaluate.py             metrics and graphs against the synthetic ground truth
│   └── score_events.py         event-level scoring on the real train-camera clip
├── tests/test_core.py          15 unit tests (geometry, risk logic, rail detection)
├── models/
│   └── railguard_yolov8n.pt    fine-tuned detector (scene-grouped split)
├── data/synthetic/             synthetic test video + ground truth
├── results/figures/            graphs and example frames used in the paper and report
├── docs/
│   ├── RailGuard_Report_with_Research_Paper.pdf   project report with the paper attached
│   ├── paper/                  research paper (.docx), figures, generator scripts
│   ├── report/                 project report (full and concise .docx), diagrams, generators
│   └── presentation/           slides (.pptx) and generator
├── PROJECT_GUIDE.md            project notes: plan, experiments, video sources, viva questions
└── requirements.txt
```

## Installation

Python 3.11+ (tested with 3.13) on Windows, Linux or macOS.

```bash
git clone https://github.com/srivastava071/Real-time-locomotive-obstacle-detection.git
```

```bash
cd Real-time-locomotive-obstacle-detection
```

```bash
python -m venv .venv
```

On Windows:

```bash
.venv\Scripts\pip install -r requirements.txt
```

On Linux or macOS:

```bash
.venv/bin/pip install -r requirements.txt
```

The stock YOLOv8 weights (`yolov8n.pt`, `yolov8s.pt`) download automatically the first time they are used. The fine-tuned model is included as `models/railguard_yolov8n.pt`.

> On Windows PowerShell, `activate` may be blocked by the execution policy. Calling `.venv\Scripts\python.exe` directly, as below, avoids that.

## Quick start

**Synthetic test scene** (included in the repository): a person on the track at 30 km/h; watch the alert rise from CAUTION to EMERGENCY.

```bash
.venv\Scripts\python.exe run.py --source data/synthetic/synthetic.mp4 --speed 30 --imgsz 1280 --show
```

**Live webcam**: walk into the centre of the frame, then step aside.

```bash
.venv\Scripts\python.exe run.py --source 0 --speed 10 --cam-height 1.0 --show
```

**Your own train-camera video**: the camera must face forward from the front of the train.

```bash
.venv\Scripts\python.exe run.py --source path/to/video.mp4 --model yolov8s.pt --speed 60 --show
```

Press `q` to stop. Each run writes `runs/<name>/` containing the annotated video, `log.csv` (every detection with distance, TTC and alert level) and `summary.json` (frame rate, latency, frames per level).

| Option | Meaning | Default |
|---|---|---|
| `--source` | video file, image, or webcam index (`0`) | required |
| `--model` | YOLO weights, e.g. `models/railguard_yolov8n.pt` or `yolov8s.pt` | `yolov8n.pt` |
| `--speed` | train speed in km/h (sets the stopping distance) | 60 |
| `--decel` | emergency braking deceleration in m/s² | 1.0 |
| `--imgsz` | YOLO input size; 1280 gives longer range but is slower | 640 |
| `--hfov`, `--cam-height` | camera horizontal field of view (°) and mounting height (m) | 60, 3.0 |
| `--conf` | detection confidence threshold (people use 0.25) | 0.35 |
| `--show` | live preview window | off |
| `--name` | output folder name under `runs/` | from the source |

## Training the detector

1. Download the [Railway Track Obstacle Detection](https://universe.roboflow.com/railway-research/railway-track-obstacle-detection-gca3w) dataset (Railway Research, Roboflow Universe, CC BY 4.0) in **YOLOv8** format.
2. Clean it (merges class names that differ only in case):
   ```bash
   .venv\Scripts\python.exe tools/prepare_dataset.py --src path/to/roboflow_export --dst data/rail_dataset
   ```
3. Re-split it by scene so near-duplicate photos never appear in both training and testing:
   ```bash
   .venv\Scripts\python.exe tools/group_split.py --src data/rail_dataset --dst data/rail_dataset_grouped
   ```
4. Fine-tune YOLOv8n (about 1.5 h on a laptop CPU):
   ```bash
   .venv\Scripts\python.exe train.py --data data/rail_dataset_grouped/data.yaml --epochs 30 --batch 8 --name rail_grouped
   ```

The script evaluates on the test split at the end; the weights are saved in `runs/detect/rail_grouped/weights/best.pt`.

## Evaluation

**Distance accuracy and alert timing** against the synthetic ground truth:

```bash
.venv\Scripts\python.exe run.py --source data/synthetic/synthetic.mp4 --speed 30 --imgsz 1280 --name synthetic
```

```bash
.venv\Scripts\python.exe tools/evaluate.py --run runs/synthetic --gt data/synthetic/ground_truth.csv --speed 30
```

This writes `runs/synthetic/eval/metrics.json` and graphs of distance error, alert timeline and latency. To regenerate the synthetic scene, run `tools/make_synthetic_video.py`.

**Event-level scoring** on a labelled train-camera clip: [`tools/score_events.py`](tools/score_events.py) counts how many labelled crossing events reached each alert level. The clip itself comes from public footage and is not included (see `PROJECT_GUIDE.md` for sources).

**Unit tests:**

```bash
.venv\Scripts\python.exe -m pytest -q tests
```

## Configuration

All physical parameters are in [`railguard/config.py`](railguard/config.py):

| Setting | Default | Meaning |
|---|---|---|
| `CameraConfig.hfov_deg` / `height_m` / `pitch_deg` | 60° / 3.0 m / 2° | camera geometry used for distance |
| `TrainConfig.speed_kmph` / `decel_mps2` / `reaction_s` | 60 / 1.0 / 2.0 | stopping-distance model |
| `RiskConfig.warning_factor` | 1.5 | WARNING band as a multiple of stopping distance |
| `RiskConfig.ttc_emergency_s` / `ttc_warning_s` | 4 / 8 s | time-to-collision thresholds |
| `RiskConfig.corridor_margin` | 0.35 | corridor widening on each side of the rails |
| `RiskConfig.approach_gap` / `approach_time_s` | 1.0 / 1.5 s | approach-test thresholds |
| `OBSTACLE_HEIGHTS` | person 1.7 m, cow 1.5 m, tree 3 m… | height priors for size-based distance |

## Documents

| Document | File |
|---|---|
| Project report with the research paper attached (PDF) | [`docs/RailGuard_Report_with_Research_Paper.pdf`](docs/RailGuard_Report_with_Research_Paper.pdf) |
| Research paper (IEEE format) | [`docs/paper/RailGuard_Research_Paper.docx`](docs/paper/RailGuard_Research_Paper.docx) |
| Project report (full / concise) | [`docs/report/RailGuard_Project_Report.docx`](docs/report/RailGuard_Project_Report.docx) · [`docs/report/RailGuard_Project_Report_Concise.docx`](docs/report/RailGuard_Project_Report_Concise.docx) |
| Presentation | [`docs/presentation/RailGuard_Presentation.pptx`](docs/presentation/RailGuard_Presentation.pptx) |

The `.docx` and `.pptx` files are generated by the Node.js scripts next to them (`make_paper_rewritten.js`, `make_report.js`, `make_ppt.js`), which need the `docx` and `pptxgenjs` npm packages.

## Limitations and future work

- **Range** of about 60 m with one wide camera: add a telephoto camera on a pan-tilt mount and corridor-focused high-resolution inference.
- **Night and fog**: add a thermal camera.
- **Sharp curves**: straight-line rail fitting struggles; train a rail segmentation model on RailSem19.
- **Data**: few cars and rocks in the training set; record Indian footage of cattle, elephants and level crossings.
- **Validation**: measure real-world distance error against surveyed distances, and test on unseen footage.
- **Deployment**: embedded GPU (e.g. NVIDIA Jetson); any link to braking would need certified integration with train protection such as Kavach.

RailGuard is a research prototype for a course project. It is not a certified safety system and must not be used to control a train.

## Acknowledgements

- [Ultralytics YOLOv8](https://github.com/ultralytics/ultralytics) and [ByteTrack](https://github.com/ifzhang/ByteTrack)
- [OpenCV](https://opencv.org/) and [PyTorch](https://pytorch.org/)
- Railway Research, *Railway Track Obstacle Detection* dataset, Roboflow Universe, CC BY 4.0
- Public train-camera footage used for testing (sources listed in `PROJECT_GUIDE.md`)
