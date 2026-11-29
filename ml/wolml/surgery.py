"""Bring a feature version 3 net to version 4 (docs/ml.md, "What the net lacks"): zero its weights on the inputs version
3 never filled, which are still what they were drawn as at the start, so it plays exactly as before. From ml/ after
`. ./env.sh`, with --meta a folder the version 4 code wrote meta.json into (src/sim/dc/ml/dump.ts):
  python -m wolml.surgery --in <weights.bin> --out <patched.bin> --meta <dir>
Every version 3 net played or trained under the version 4 code goes through this first."""
from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np

from .saves import write_atomic

# where version 4's inputs begin (V3_GLOBALS and V3_NUMS in src/utils/dc/ml/encode.ts), by weight matrix (out x in)
NEW_INPUTS = {"Wg": 136, "Bn": 10}


def surgery(flat: np.ndarray, shapes: list) -> np.ndarray:
    """A copy of the flat weights with the new inputs' columns zeroed, and nothing else touched."""
    sizes = [int(np.prod(shape)) for _, shape in shapes]
    if flat.size != sum(sizes):
        raise ValueError(f"{flat.size} weights, the net has {sum(sizes)}")
    out = flat.copy()
    at = 0
    done = set()
    for (name, shape), n in zip(shapes, sizes):
        if name in NEW_INPUTS:
            out[at:at + n].reshape(shape)[:, NEW_INPUTS[name]:] = 0
            done.add(name)
        at += n
    if done != set(NEW_INPUTS):
        raise ValueError(f"the net lacks {sorted(set(NEW_INPUTS) - done)}")
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--in", dest="source", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--meta", required=True)
    a = ap.parse_args()
    meta = json.loads((Path(a.meta) / "meta.json").read_text(encoding="utf-8"))
    if meta["featureVersion"] != 4:
        raise SystemExit(f"{a.meta}/meta.json is feature version {meta['featureVersion']}: this brings a net to version 4")
    flat = np.fromfile(a.source, dtype="<f4")
    out = surgery(flat, meta["shapes"])
    write_atomic(Path(a.out), out.astype("<f4").tobytes())
    changed = out != flat
    print(f"{a.out}: {int(changed.sum())} weights zeroed (the largest was {float(np.abs(flat[changed]).max()) if changed.any() else 0:.3f}), "
          f"{flat.size} in all")


if __name__ == "__main__":
    main()
