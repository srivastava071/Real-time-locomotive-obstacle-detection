"""Clean a YOLOv8-format dataset exported from Roboflow so it is ready for train.py.

The "Railway track obstacle detection" dataset (Railway Research, CC BY 4.0)
has duplicate classes that differ only in case (car/Car, person/Person, ...).
This merges them case-insensitively, rewrites every label file, and writes a
data.yaml with absolute paths.

    python tools/prepare_dataset.py --src data/rail_dataset_raw --dst data/rail_dataset

Then:  python train.py --data data/rail_dataset/data.yaml --epochs 50
"""
import argparse
import shutil
from collections import Counter
from pathlib import Path

import yaml


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--src", required=True, help="unzipped Roboflow export (contains data.yaml)")
    p.add_argument("--dst", default="data/rail_dataset")
    a = p.parse_args()

    src, dst = Path(a.src), Path(a.dst)
    old_names = yaml.safe_load((src / "data.yaml").read_text())["names"]
    if isinstance(old_names, dict):
        old_names = [old_names[i] for i in sorted(old_names)]

    new_names = sorted({n.strip().lower() for n in old_names})
    remap = {i: new_names.index(n.strip().lower()) for i, n in enumerate(old_names)}
    print("classes:", old_names, "->", new_names)

    counts, splits = Counter(), {}
    for split in ("train", "valid", "test"):
        if not (src / split / "images").exists():
            continue
        splits[split] = 0
        (dst / split / "images").mkdir(parents=True, exist_ok=True)
        (dst / split / "labels").mkdir(parents=True, exist_ok=True)
        for img in (src / split / "images").iterdir():
            shutil.copy2(img, dst / split / "images" / img.name)
            splits[split] += 1
            lbl = src / split / "labels" / (img.stem + ".txt")
            out = []
            if lbl.exists():
                for line in lbl.read_text().splitlines():
                    parts = line.split()
                    if len(parts) < 5:
                        continue
                    c = remap[int(parts[0])]
                    counts[new_names[c]] += 1
                    out.append(" ".join([str(c)] + parts[1:]))
            (dst / split / "labels" / (img.stem + ".txt")).write_text("\n".join(out))

    data = {"path": str(dst.resolve()), "names": dict(enumerate(new_names))}
    for split, key in (("train", "train"), ("valid", "val"), ("test", "test")):
        if split in splits:
            data[key] = f"{split}/images"
    if "test" not in splits:
        data["test"] = data["val"]
    (dst / "data.yaml").write_text(yaml.safe_dump(data, sort_keys=False))

    print("images per split:", splits)
    print("boxes per class:", dict(counts))
    print(f"Wrote {dst / 'data.yaml'}")


if __name__ == "__main__":
    main()
