# Project Guide: Real-Time Obstacle Detection and Collision Avoidance System for Locomotives Using Forward-Facing Cameras

Team: **Himanshu Srivastava**, **Anurag Patel**, **Siddhank**

---

## 1. Understanding the topic

**Problem.** Trains need a very long distance to stop. At 100 km/h, a passenger train needs roughly 400–600 m, and a loaded freight train needs over 1 km. Drivers often see obstacles too late, especially at night, in fog or on curves. Obstacles include people at unmanned crossings, cattle and elephants on the line, stalled vehicles, fallen trees and boulders. Indian Railways reports thousands of cattle-run-over cases every year, plus frequent elephant deaths in forest sections, so the problem is real and locally relevant. Projects such as *Kavach* handle train-to-train collisions using signals and radio, but they do **not** see unexpected obstacles on the track. A camera can.

**What our system does, as four questions answered every frame:**

| Question | CV technique | Module |
|---|---|---|
| Where is the track? | Classical CV: CLAHE, Canny edges, Hough transform, line fitting | `track_roi.py` |
| What objects are in front? | Deep learning: YOLOv8 detector + ByteTrack tracker | `pipeline.py` |
| How far away are they? | Monocular geometry: pinhole size prior + ground-plane projection | `distance.py` |
| Is a collision likely, and what should the driver do? | Physics: stopping distance, time-to-collision, rule-based decisions | `risk.py` |

Mixing classical CV, deep learning and geometry is a strength for a CV course project: you can explain every stage.

**Scope (be honest about this in the paper):** this is a **driver-assistance / warning** prototype. It does not control real brakes. It is evaluated on recorded videos plus a synthetic ground-truth scene, not on a real locomotive.

---

## 2. What's already built (in this folder)

| Done | Item |
|---|---|
| ✅ | Full working pipeline: rail detection → YOLOv8 detection + tracking → distance → risk → HUD video |
| ✅ | Risk engine with 5 levels and debouncing, which suppresses one-frame false alarms |
| ✅ | **"Approaching track" alert:** warns *before* a person or animal steps onto the rails, using the shrinking lateral gap to the corridor (normalised by corridor width, so perspective cancels out). Static classes (tree, rock, trash) never trigger it |
| ✅ | Lower confidence threshold for people (0.25 vs 0.35), the most important obstacle |
| ✅ | **Track re-linking:** fast, blurred people often get a new ByteTrack ID every few frames; a new ID that appears where a track was lost < 0.5 s ago inherits its history, so debouncing and approach detection are not reset |
| ✅ | Event-level scorer for the real train-camera clip (`tools/score_events.py`) |
| ✅ | Synthetic test-video generator with **exact ground-truth distances** (for measurable results) |
| ✅ | Evaluator that produces metrics + paper figures |
| ✅ | Fine-tuning script for a railway dataset |
| ✅ | Unit tests for geometry and risk logic |

See [README.md](README.md) for the commands.

### First measured results (synthetic scene, train at 30 km/h, stopping distance 51.4 m, laptop CPU)

| YOLO input size | FPS (CPU) | Max detection range | First WARNING at | First EMERGENCY at | False alarms (bystander 4.5 m off track) |
|---|---|---|---|---|---|
| 640 | 13.7 | 21 m | 20 m (too late) | 20 m | 0 |
| 1280 | 5.6 | 52 m | 51 m | 47 m | 0 |
| 1280 (after approach alert + person conf 0.25) | ~5 | 58 m | **57 m** | 50 m | 0 |

**Key finding for the paper:** detection range, not detection accuracy, is the bottleneck. A larger input size doubles the range but halves the FPS. At higher train speeds even 52 m is not enough. This is the motivation for the future work: a telephoto camera, tiled or region-of-interest inference along the track corridor, and a GPU / Jetson.

### Fine-tuned detector (YOLOv8n, 30 epochs, CPU, Railway Research dataset, CC BY 4.0)

Test set: 67 images, 445 boxes. Weights: `runs/detect/rail/weights/best.pt`.

| Class | Precision | Recall | mAP@0.5 | mAP@0.5:0.95 |
|---|---|---|---|---|
| **All** | 0.938 | 0.911 | **0.960** | 0.565 |
| animal | 0.893 | 0.903 | 0.965 | 0.552 |
| person | 0.948 | 0.815 | 0.929 | 0.443 |
| trash | 0.952 | 0.935 | 0.952 | 0.568 |
| tree | 0.959 | 0.991 | 0.995 | 0.696 |

Car and rock don't appear in the test split. The training set has only 11 car and 3 rock boxes, so report this imbalance as a limitation.

**Stock vs fine-tuned, person class, same 67 test images:**

| Model | Precision | Recall | AP@0.5 | AP@0.5:0.95 |
|---|---|---|---|---|
| YOLOv8n (COCO, stock) | 0.722 | 0.316 | 0.383 | 0.126 |
| YOLOv8n (fine-tuned) | 0.948 | 0.815 | **0.929** | **0.443** |

Part of this gain is domain adaptation (railway viewpoint, small and partly occluded people). Part may come from this dataset's labelling style, so present it as "on this dataset."

**Real videos with the fine-tuned model:**
- Indian EMU (1,436 frames): 0 warnings or emergencies on clear track (`results/figures/india_emu_clear_track.jpg`).
- Near-miss compilation: correctly raised EMERGENCY for a person crossing in front of a train-mounted night camera (`results/figures/true_positive_person_on_track_night.jpg`). There were also false alarms on **platform CCTV shots** (not train cameras) and on a news caption box detected as a "tree." Use these in the failure analysis: the system assumes a forward-facing train camera.

**Train-camera demo clip** (`data/videos/train_cam_people_on_track_demo.mp4`, seconds 48–106 of the near-miss video, train-front camera only, 1,450 frames):

| Model | WARNING frames | EMERGENCY frames | Notes |
|---|---|---|---|
| Fine-tuned | 3 | 5 | Missed several people in blurry night shots; once labelled a cyclist "animal" |
| Stock COCO (YOLOv8n) | 9 | 14 | Cyclist approaching crossing → WARNING; people crossing (day and night) → EMERGENCY |

**Event-level results after the approach alert + re-linking** (6 hand-labelled crossing events in the clip, scored with `tools/score_events.py`):

| Model (640 px, CPU) | Events → WARNING/EMERGENCY | Events → at least CAUTION (horn) | Alert frames outside events | FPS | Clear Indian EMU track alerts | Synthetic bystander false alarms |
|---|---|---|---|---|---|---|
| YOLOv8n, before fixes | 3 / 6 | 5 / 6 | 0 | ~11 | 0 | 0 |
| YOLOv8n, after fixes | 4 / 6 | 5 / 6 | 0 | ~11 | 0 | 0 |
| **YOLOv8s, after fixes** | **5 / 6** | **6 / 6** | 8 (car at a level crossing, person beside track at night — borderline real) | ~7.6 | 0 | 0 |
| YOLOv8m, before fixes | 3 / 6 | 5 / 6 | 11 | 2.4 | — | — |

YOLOv8s on the synthetic scene at 640 px: detection range 26.7 m (YOLOv8n: 21 m), distance MAE 0.24 m. **Recommended demo model: YOLOv8s.** The remaining misses are detector limits: a small person beside a *curving* track (straight-line rail fit), and a person visible on track for only one frame. Caveat for the paper: the logic was improved while looking at this clip, so these numbers are optimistic. Validate on a fresh clip for a fair number.

Earlier check: all alert frames were checked by eye and were real people at or about to enter the track (`results/figures/train_cam_alerts_grid.jpg`). **Finding for the paper:** the fine-tuned model scores higher on its own test set, but the stock COCO model generalises better to real people in other footage. The fine-tuning dataset is small and has a narrow style. Clear-track Indian EMU after the changes: still 0 warnings/emergencies.

**Data leakage found and fixed.** The Roboflow dataset is made of bursts of near-identical photos, and 46 of the 67 original test images had a near-duplicate in training (perceptual-hash check, `tools/group_split.py`). The data was re-split by scene into `data/rail_dataset_grouped/` (433 / 124 / 62 images, 0 test images with a twin in training) and YOLOv8n was retrained with the same settings (`runs/detect/rail_grouped_v2/`, ~1.5 h). **These are the numbers to quote:**

| Model, scene-grouped test split (62 images, 580 boxes) | Precision | Recall | mAP@0.5 | mAP@0.5:0.95 |
|---|---|---|---|---|
| Fine-tuned YOLOv8n, all classes | 0.895 | 0.854 | **0.909** | 0.488 |
| Fine-tuned YOLOv8n, person | 0.883 | 0.819 | 0.859 | 0.338 |
| Stock YOLOv8n (COCO), person | 0.443 | 0.323 | 0.295 | 0.072 |

The leak inflated mAP@0.5 by about five points (0.960 → 0.909). Box counts in the earlier dataset table were also undercounted (label files without a trailing newline); the corrected counts are in the report. Weights of the final model: `runs/detect/rail_grouped_v2/weights/best.pt`.

All paper-ready figures are collected in `results/figures/`.

**Caveat (say this in the paper):** distance error on the synthetic scene is tiny (MAE 0.1–0.3 m) because the scene is rendered with the same camera model the estimator assumes. It only checks that the maths is implemented correctly. For a real accuracy number, do the **real-world distance experiment** in Step C.

---

## 3. What you still need to do

### Step A: Get real cab-view footage (1 day) ✅ partly done

Already in `data/videos/` (all true front-mounted camera views, 720p):

| File | Source (cite in paper) | Use |
|---|---|---|
| `india_emu_roof_camera.mp4` | YouTube, "Railway Rendezvous", id ug2oOtRep8k | Indian daytime, multi-track yard; no false alarms in first test |
| `india_loco_track_camera_night.mp4` | YouTube, "Elixir Engineering", id BCVY4SzeViU | Real onboard 4MP track camera on an Indian EMD loco, night |
| `near_misses_people_on_track.mp4` | YouTube, news.com.au, id R5whANuB8a4 | Real people on track (obstacle test). Some shots are CCTV, not train cameras |
| `uk_drivers_eye_3min.mp4` | YouTube, "RailMart", id aL7RkcpQ3Fc (05:00–08:00) | Clean daytime, straight track |
| `swiss_curved_track_3min.mp4` | YouTube, "AKSense - Zurich", id kUDxhIyaCEA (10:00–13:00) | Curves, level crossings |

**Lesson learned:** most YouTube "cab ride" videos are filmed from *behind the driver*. In our tests the system then flags the loco pilot as an obstacle. The camera must be windscreen- or front-mounted; say this in the paper.

**For training:** `tools/extract_frames.py --prelabel` already extracted 531 frames into `data/frames/` with draft labels. These videos contain few obstacles (mostly empty track), so they are better for **testing** (false alarms, rail detection, night, curves) than for **training**. For training, combine them with a labelled railway obstacle dataset from Roboflow Universe.

Original guidance:
- Download 3–5 **driver's-eye-view / cab ride** videos of Indian Railways from YouTube (search "cab ride WAP-7", "loco pilot view", "train front view cattle"). Use `yt-dlp` and cut 30–60 s clips with obstacles on or near the track. Include one day, one dusk or night, one curve and one station or level crossing.
- Optional datasets to cite or use: **RailSem19** (8,500 rail scene images with track segmentation; register at wilddash.cc), **Roboflow Universe** railway obstacle datasets (already in YOLO format), **OSDaR23** (German rail multi-sensor dataset).
- Put clips in `data/videos/` and run `run.py` on each. Save screenshots of good detections and of failure cases for the paper.

### Step B: Fine-tune YOLOv8 (2–3 days, use Google Colab GPU)
- Stock YOLOv8 (COCO) already detects person, car, cow, dog, horse, elephant and similar classes. Fine-tuning on a railway dataset adds classes such as rocks or trees and improves accuracy on cab-view images.
- Run `train.py` on Colab. Record **mAP@0.5, mAP@0.5:0.95, precision and recall** for the paper, plus the confusion matrix and PR curve that Ultralytics saves automatically.
- Compare YOLOv8n against YOLOv8s (speed vs accuracy). This gives you a results table.

### Step C: Experiments for the Results section (2 days)
1. **Detection accuracy:** stock vs fine-tuned model (mAP table).
2. **Distance accuracy:** synthetic scene MAE by distance range (`tools/evaluate.py`). Then a **real-world check**: mount a phone at a known height (e.g. 1.5 m) and pitch, have a teammate stand at 5, 10, 15, 20, 30 and 40 m (measure with a tape), and record a few seconds at each spot. Run the system with `--cam-height 1.5 --hfov <your phone's FOV>` and tabulate estimated vs true distance. This gives your paper genuine experimental data.
3. **Alert correctness:** distance at which WARNING and EMERGENCY fire vs the stopping distance; zero false alarms for the person *beside* the track.
4. **Speed:** FPS / latency on your laptop CPU (and on a Colab GPU if possible).
5. **Speed sweep:** run at 30 / 60 / 100 km/h and show that higher speed raises the alert earlier.
6. **Failure analysis:** night, fog, curves, small far objects. Be honest; reviewers like it.

### Step D: Write-ups (in parallel with C)
Outlines are in sections 5–7 below.

---

## 4. Suggested work split

Equal split: each member owns two technical modules (for the viva), presents 5–6 slides, owns about a third of the report, and takes an equal share of the remaining jobs (about 8 hours each).

| | **Himanshu** | **Anurag** | **Siddhank** |
|---|---|---|---|
| **Modules to own and explain** | Risk engine + alerts (`risk.py`), pipeline integration and HUD (`pipeline.py`, `run.py`) | Dataset + YOLOv8 fine-tuning (`prepare_dataset.py`, `train.py`), detection + ByteTrack tracking and mAP results | Rail detection (`track_roi.py`), distance estimation (`distance.py`) and synthetic evaluation (`evaluate.py`) |
| **PPT slides to present** (order: Anurag → Himanshu → Siddhank) | 7–12 (detection + tracking, distance, decision logic, dataset, accuracy, synthetic alert timing) | 1–6 (title, problem, objectives, existing systems, proposed system, rail detection) | 13–17 (real-footage results, live demo, limitations + future scope, references, conclusion) |
| **Report chapters to review and personalise** | 1 Introduction, 5 System design (architecture, DFD, flowchart), 6.4–6.5 Implementation: risk + pipeline, 9 Conclusion | Abstract + acknowledgement, 3 Literature survey, 4 System requirements, 6.2 Implementation: detection, tracking + training | 6.1 + 6.3 Implementation: rail + distance, 7 Testing, 8 Results, 10 References + appendix (how to run) |
| **Paper jobs** | Fill author block (college, emails); verify refs [1]–[6] | Verify refs [7]–[13] | Verify refs [14]–[19]; run the plagiarism check |
| **Distance experiment (1 h, together)** | Measures distances with tape; records the true-vs-estimated table | Stands as the test subject at 5–30 m | Sets up the phone camera and runs `run.py` on the clips |
| **Demo and presentation** | Runs the live demo on presentation day; fills guide name on slide 1 | Records the backup demo video (Win + G) | Tests every demo command on the presentation laptop the day before |

Everyone should still be able to explain the whole pipeline in the viva (section 8 questions); each person answers questions on their own modules first.

---

## 5. Research paper outline (follows your sample IEEE paper's structure)

Use the **IEEE conference template** (two-column, Times New Roman 10 pt; download it from ieee.org → "Manuscript Templates for Conference Proceedings"). Same section order as the sample:

**Title:** Real-Time Obstacle Detection and Collision Avoidance System for Locomotives Using Forward-Facing Cameras

**Abstract** (150–250 words): problem → proposed system (YOLOv8 + rail-corridor ROI + monocular distance + physics-based risk) → key results (FPS, distance MAE, mAP, zero false alarms off-track) → significance.

**Keywords:** Railway safety, Obstacle detection, YOLOv8, Collision avoidance, Monocular depth estimation, Computer vision

**I. Introduction:** stopping-distance problem; Indian context (cattle run-overs, elephant deaths, unmanned crossings); limits of existing systems (Kavach, track circuits, LiDAR cost); contributions list (3–4 bullets).

**II. Literature Review:** 12–18 references, one short paragraph each, numbered [1], [2] like the sample. Topics to cover:
- Classical rail track detection (Hough / edge-based)
- Deep-learning rail segmentation (RailSem19, RailNet)
- Object detectors: YOLO family, Faster R-CNN, SSD; YOLO for railway obstacle detection
- Multi-sensor systems (LiDAR + camera, thermal for night): SMART project (EU Shift2Rail), OSDaR23
- Monocular distance estimation for vehicles and trains
- Automotive ADAS / forward collision warning (TTC methods)
- End with a **research gap** paragraph: most works detect objects but do not combine track-corridor reasoning, distance and stopping-distance-aware decisions in one real-time, low-cost camera-only system.

**III. Methodology**
- A. System architecture / flowchart (Fig. 1), drawn from the pipeline diagram in README
- B. Algorithm, as numbered steps like the sample: (1) frame acquisition, (2) rail detection and corridor, (3) detection and tracking, (4) distance estimation (give both equations), (5) on-track test, (6) risk assessment (stopping-distance and TTC equations, level table), (7) alert output
- C. Dataset: real videos + synthetic ground-truth scene + fine-tuning dataset (table of sources and image counts)
- D. Models used: YOLOv8n/s (architecture summary), ByteTrack, Hough transform

**IV. Results and Discussion**
- A. Comparison table: our system vs manual driver vigilance, LiDAR systems and track circuits (columns: cost, range, obstacle types, night, real-time, needs infrastructure?)
- B. Detection results table (mAP, P, R, FPS for YOLOv8n vs s, stock vs fine-tuned)
- C. Distance estimation table and graph (`distance_vs_gt.png`, `distance_error.png`)
- D. Alert timing graph (`risk_timeline.png`) + latency (`latency.png`)
- E. Qualitative results: annotated frames from real videos (one success per scenario + one failure case)
- F. Discussion: limitations (detection range vs stopping distance at high speed, night, fog, curves)

**V. Conclusion and Future Scope:** thermal camera for night, telephoto + wide camera pair for long range, semantic segmentation of tracks for curves, deployment on Jetson Nano / Orin, integration with Kavach.

**References:** IEEE style.

> ⚠️ Write in your own words and cite every source. Run a plagiarism check before submission. Do not invent numbers: every number in the paper should come from `metrics.json`, `summary.json` or the training logs.

---

## 6. Project report (document) outline

1. Title page, certificate, acknowledgement, abstract
2. Introduction (problem, motivation, objectives, scope)
3. Literature survey (longer version of the paper's)
4. System requirements (hardware: laptop / webcam / optional Jetson; software: Python 3, PyTorch, Ultralytics, OpenCV)
5. System design: architecture diagram, data flow diagram (DFD level 0/1), flowchart, module descriptions
6. Implementation: one subsection per module with key code snippets and equations
7. Testing: unit tests, synthetic evaluation, real-video tests, test-case table (input → expected → actual)
8. Results: tables, graphs, screenshots
9. Conclusion, limitations, future scope
10. References, appendix (how to run)

---

## 7. PPT outline (12–15 slides)

1. Title + team names
2. Problem statement (photo of cattle or elephant on track; stopping-distance numbers)
3. Objectives
4. Existing systems and their gaps
5. Proposed system: architecture diagram
6. Rail track detection (before/after edge + Hough images)
7. Object detection and tracking (YOLOv8 + ByteTrack, sample frames)
8. Distance estimation (two equations + diagram of camera geometry)
9. Collision risk logic (stopping distance formula + 5-level table with colours)
10. Dataset and training (mAP chart)
11. Results: distance accuracy, alert timing, FPS
12. Demo video (embed `runs/.../*_out.mp4`)
13. Limitations and future scope
14. Conclusion
15. References / Thank you

---

## 8. Viva questions you should be ready for

- Why YOLOv8 instead of Faster R-CNN? (single-stage, real-time; trade-off table)
- How do you get distance from a single camera? What are its error sources?
- Why check the bottom edge of the bounding box for "on track"?
- What happens on a curve? At night? In fog?
- At 100 km/h the stopping distance is ~500 m. Can your camera see that far? (Honest answer: no, not with a wide lens and YOLOv8n. That is why we propose a telephoto camera and thermal imaging as future work. Our synthetic results show the detection range we actually achieve.)
- What is debouncing and why do you need it?
- What is ByteTrack and why track at all? (stable IDs → closing speed and TTC estimation)
