"""Re-split a YOLO dataset by scene so near-duplicate images never cross splits.

The Railway Research dataset is made of bursts of phone photos of the same
scene. Its random train/valid/test split puts near-copies of one shot on both
sides (39 of 67 test images had a near-twin in train), which inflates mAP.

Each image gets a 512-bit perceptual hash (16x16 average hash + 16x16
difference hash). Images within HAMMING bits of each other are joined into one
scene group (union-find), and whole groups are assigned to train/valid/test.

    python tools/group_split.py --src data/rail_dataset --dst data/rail_dataset_grouped

Then:  python train.py --data data/rail_dataset_grouped/data.yaml --name rail_grouped
"""
import argparse
import random
import shutil
from collections import Counter
from pathlib import Path

import cv2
import numpy as np
import yaml

HAMMING = 40   # cluster count is stable from 30 to 60 bits; 40 sits in the middle


def phash(path):
    g = cv2.imread(str(path), cv2.IMREAD_GRAYSCALE)
    a = cv2.resize(g, (16, 16), interpolation=cv2.INTER_AREA)
    d = cv2.resize(g, (17, 16), interpolation=cv2.INTER_AREA)
    return np.concatenate([(a > a.mean()).ravel(), (d[:, 1:] > d[:, :-1]).ravel()])


def group(hashes, max_dist):
    n = len(hashes)
    parent = list(range(n))

    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    dist = (hashes[:, None, :] != hashes[None, :, :]).sum(2)
    for i, j in zip(*np.where(np.triu(dist <= max_dist, 1))):
        parent[find(i)] = find(j)
    return [find(i) for i in range(n)]


def labels_of(img):
    lbl = img.parent.parent / "labels" / (img.stem + ".txt")
    return lbl, (lbl.read_text().splitlines() if lbl.exists() else [])


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--src", default="data/rail_dataset")
    p.add_argument("--dst", default="data/rail_dataset_grouped")
    p.add_argument("--frac", type=float, nargs=3, default=(0.7, 0.2, 0.1), help="train valid test")
    p.add_argument("--seed", type=int, default=0)
    a = p.parse_args()

    src, dst = Path(a.src), Path(a.dst)
    meta = yaml.safe_load((src / "data.yaml").read_text())
    names = meta["names"]
    imgs = [f for s in ("train", "valid", "test") if (src / s / "images").exists()
            for f in sorted((src / s / "images").iterdir())]
    roots = group(np.array([phash(f) for f in imgs]), HAMMING)

    groups = {}
    for img, r in zip(imgs, roots):
        groups.setdefault(r, []).append(img)
    groups = list(groups.values())
    random.Random(a.seed).shuffle(groups)
    # Largest groups first, each to the split furthest below its target share.
    groups.sort(key=len, reverse=True)
    splits = ("train", "valid", "test")
    target = {s: f * len(imgs) for s, f in zip(splits, a.frac)}
    assigned = {s: [] for s in splits}
    for g in groups:
        s = max(splits, key=lambda s: (target[s] - len(assigned[s])) / target[s])
        assigned[s].extend(g)

    if dst.exists():
        shutil.rmtree(dst)
    for s in splits:
        (dst / s / "images").mkdir(parents=True)
        (dst / s / "labels").mkdir(parents=True)
        counts = Counter()
        for img in assigned[s]:
            shutil.copy2(img, dst / s / "images" / img.name)
            lbl, lines = labels_of(img)
            counts.update(names[int(l.split()[0])] for l in lines if l.strip())
            (dst / s / "labels" / (img.stem + ".txt")).write_text("\n".join(lines))
        print(f"{s:5s} {len(assigned[s]):4d} images  boxes: {dict(sorted(counts.items()))}")

    data = {"path": str(dst.resolve()), "names": names,
            "train": "train/images", "val": "valid/images", "test": "test/images"}
    (dst / "data.yaml").write_text(yaml.safe_dump(data, sort_keys=False))
    print(f"{len(groups)} scene groups (largest {len(groups[0])} images). Wrote {dst / 'data.yaml'}")


if __name__ == "__main__":
    main()
