"""Bring an older net up to the feature version the code plays (docs/ml.md, "What the net lacks"), so it plays exactly as
before. Version 3 to 4: zero its weights on the inputs version 3 never filled, which are still what they were drawn as at
the start. Version 4 to 5: War of Light Balanced's seat facts are new globals, so Wg gains zero columns (from 144 to
176). From ml/ after `. ./env.sh`, with --meta a folder the current code wrote meta.json into (src/sim/dc/ml/dump.ts):
  python -m wolml.surgery --in <weights.bin> --out <patched.bin> --meta <dir>
Every older net played or trained under newer code goes through this first."""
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


# version 5's new globals: Wg's inputs, from V4_GLOBALS (src/utils/dc/ml/encode.ts) to the new G
PADDED = {"Wg": 144}


def pad(flat: np.ndarray, shapes: list) -> np.ndarray:
    """A version 4 net's flat weights laid out for version 5's `shapes`: Wg's new input columns are zeros, the rest as
    they were."""
    old = [(name, [shape[0], PADDED[name]] if name in PADDED else shape) for name, shape in shapes]
    if flat.size != sum(int(np.prod(shape)) for _, shape in old):
        raise ValueError(f"{flat.size} weights, a version 4 net has {sum(int(np.prod(shape)) for _, shape in old)}")
    parts, at, done = [], 0, set()
    for (name, shape), (_, was) in zip(shapes, old):
        n = int(np.prod(was))
        w = flat[at:at + n].reshape(was)
        if name in PADDED:
            if shape[1] <= PADDED[name]:
                raise ValueError(f"{name} has {shape[1]} inputs: nothing to pad")
            w = np.concatenate([w, np.zeros((shape[0], shape[1] - PADDED[name]), flat.dtype)], axis=1)
            done.add(name)
        parts.append(w.reshape(-1))
        at += n
    if done != set(PADDED):
        raise ValueError(f"the net lacks {sorted(set(PADDED) - done)}")
    return np.concatenate(parts)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--in", dest="source", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--meta", required=True)
    a = ap.parse_args()
    meta = json.loads((Path(a.meta) / "meta.json").read_text(encoding="utf-8"))
    flat = np.fromfile(a.source, dtype="<f4")
    if meta["featureVersion"] == 5:
        out = pad(flat, meta["shapes"])
        write_atomic(Path(a.out), out.astype("<f4").tobytes())
        return print(f"{a.out}: {out.size - flat.size} zero weights added to {flat.size}")
    if meta["featureVersion"] != 4:
        raise SystemExit(f"{a.meta}/meta.json is feature version {meta['featureVersion']}: this brings a net to version 4 or 5")
    out = surgery(flat, meta["shapes"])
    write_atomic(Path(a.out), out.astype("<f4").tobytes())
    changed = out != flat
    print(f"{a.out}: {int(changed.sum())} weights zeroed (the largest was {float(np.abs(flat[changed]).max()) if changed.any() else 0:.3f}), "
          f"{flat.size} in all")


if __name__ == "__main__":
    main()
