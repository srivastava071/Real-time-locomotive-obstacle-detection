"""Fine-tune YOLOv8 on a railway obstacle dataset (YOLO format).

1. Download a railway obstacle dataset in "YOLOv8" format, e.g. from
   Roboflow Universe (search "railway obstacle" / "rail track obstacle"),
   or label your own frames from cab-ride videos with Roboflow / CVAT / LabelImg.
2. Unzip it to data/rail_dataset/ so it contains data.yaml, train/, valid/, test/.
3. Run:  python train.py --data data/rail_dataset/data.yaml --epochs 50
4. Use the result:  python run.py --source video.mp4 --model runs/detect/rail/weights/best.pt

Without a GPU, keep --epochs small (10-20) or use Google Colab (free T4 GPU):
upload this folder, then `!pip install ultralytics` and run the same command.
"""
import argparse

from ultralytics import YOLO


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--data", required=True, help="path to data.yaml")
    p.add_argument("--model", default="yolov8n.pt", help="starting weights")
    p.add_argument("--epochs", type=int, default=50)
    p.add_argument("--imgsz", type=int, default=640)
    p.add_argument("--batch", type=int, default=16)
    p.add_argument("--name", default="rail")
    a = p.parse_args()

    model = YOLO(a.model)
    model.train(data=a.data, epochs=a.epochs, imgsz=a.imgsz, batch=a.batch,
                name=a.name, patience=15, plots=True)
    # mAP@0.5, mAP@0.5:0.95, precision, recall -> put these in the paper's results table
    metrics = model.val(data=a.data, split="test")
    print(f"mAP50={metrics.box.map50:.3f}  mAP50-95={metrics.box.map:.3f}  "
          f"P={metrics.box.mp:.3f}  R={metrics.box.mr:.3f}")


if __name__ == "__main__":
    main()
