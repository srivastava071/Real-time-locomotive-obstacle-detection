"""Extract frames from videos to build a labelled training dataset.

YOLO trains on labelled images, not raw video. This tool samples one frame
every --every seconds from each video and, with --prelabel, writes YOLO-format
label files predicted by the current model. Upload the folder to Roboflow or
CVAT, correct the boxes (add missed obstacles, delete wrong ones, add custom
classes such as "cow" or "rock"), then export as "YOLOv8" and run train.py.

    python tools/extract_frames.py --videos data/videos --every 2 --prelabel

Output: data/frames/images/<video>_<frame>.jpg  (+ data/frames/labels/*.txt)
"""
import argparse
from pathlib import Path

import cv2


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--videos", default="data/videos")
    p.add_argument("--out", default="data/frames")
    p.add_argument("--every", type=float, default=2.0, help="seconds between saved frames")
    p.add_argument("--prelabel", action="store_true", help="write YOLO labels from yolov8n")
    p.add_argument("--model", default="yolov8n.pt")
    p.add_argument("--conf", type=float, default=0.3)
    a = p.parse_args()

    img_dir = Path(a.out) / "images"
    lbl_dir = Path(a.out) / "labels"
    img_dir.mkdir(parents=True, exist_ok=True)
    model = None
    if a.prelabel:
        from ultralytics import YOLO
        lbl_dir.mkdir(parents=True, exist_ok=True)
        model = YOLO(a.model)
        # classes.txt lets Roboflow / CVAT map class ids to names on import
        (lbl_dir / "classes.txt").write_text("\n".join(model.names[i] for i in range(len(model.names))))

    total = 0
    for video in sorted(Path(a.videos).glob("*.mp4")):
        cap = cv2.VideoCapture(str(video))
        fps = cap.get(cv2.CAP_PROP_FPS) or 25.0
        step = max(1, int(round(a.every * fps)))
        n = saved = 0
        while True:
            ok, frame = cap.read()
            if not ok:
                break
            if n % step == 0:
                name = f"{video.stem}_{n:06d}"
                cv2.imwrite(str(img_dir / f"{name}.jpg"), frame)
                if model is not None:
                    r = model(frame, conf=a.conf, verbose=False)[0]
                    lines = [f"{int(c)} {x:.6f} {y:.6f} {w:.6f} {h:.6f}"
                             for c, (x, y, w, h) in zip(r.boxes.cls.tolist(), r.boxes.xywhn.tolist())]
                    (lbl_dir / f"{name}.txt").write_text("\n".join(lines))
                saved += 1
            n += 1
        print(f"{video.name}: {saved} frames")
        total += saved
    print(f"Total {total} frames in {img_dir.resolve()}")


if __name__ == "__main__":
    main()
