"""Recalculate the per-block detail budget after exporting or patching tiles."""
import gzip
import hashlib
import json
from pathlib import Path
import subprocess

import numpy as np

OUT = Path("web/public/data")


def source_digest(meta):
    digest = hashlib.sha256((OUT / "zones.bin").read_bytes())
    level = next(l for l in meta["tiles"]["levels"] if l["s"] == 1)
    for y in range(level["ny"]):
        for x in range(level["nx"]):
            digest.update((OUT / "tiles" / "1" / f"{x}_{y}.bin").read_bytes())
    return digest.hexdigest()


def update(zones):
    meta = json.loads((OUT / "meta.json").read_text())
    w, d, n = meta["W"], meta["D"], meta["tiles"]["N"]
    raw = gzip.decompress((OUT / "zones.bin").read_bytes())
    blocks = np.frombuffer(raw, "<u2", w * d).reshape(d, w)
    rows = json.loads(subprocess.check_output(["node", "web/tools/cost1m.mjs"]))["rows"]
    # Share a tile's measured triangles among its blocks by footprint.
    # Edge tiles cover fewer than n*n columns.
    costs = np.zeros(len(zones["blocks"]) + 1)
    for row in rows:
        x, y = row["tx"] * n, row["ty"] * n
        tile = blocks[y:y+n, x:x+n]
        costs += np.bincount(tile.ravel(), minlength=len(costs)) * (row["tris"] / tile.size)
    for i, block in enumerate(zones["blocks"], 1):
        block[7:] = [round(costs[i])]
    zones["costSource"] = source_digest(meta)
    (OUT / "zones.json").write_text(json.dumps(zones))
    print(len(rows), "tiles,", sum(r["tris"] for r in rows), "triangles at 1 m")


if __name__ == "__main__":
    update(json.loads((OUT / "zones.json").read_text()))
