"""Shards read back right: python -m wolml.check_shards <run dir> <weights.bin of the net that played them>
Recomputes each decision's log odds of the option taken with the PyTorch net and compares with what TS recorded."""
import sys
from pathlib import Path

import numpy as np
import torch

from .model import Meta, WolNet, load_cards
from .shards import Data, segment_log_softmax


def main(run: Path, weights: Path) -> int:
    meta = Meta.load(run)
    net = WolNet(meta, load_cards(run, meta)).double()
    net.load_flat(np.fromfile(weights, dtype="<f4"))
    data = Data.load(sorted((run / "traj").glob("*.wls")), limit=20000)
    idx = np.arange(min(data.n, 20000))
    b, label, nopt, value, logp = data.batch(idx)
    b = type(b)(*(t.double() if t.is_floating_point() else t for t in (getattr(b, f) for f in b.__dataclass_fields__)))
    with torch.no_grad():
        logits, _ = net(b)
        lp = segment_log_softmax(logits + b.opt_bias, b.opt_b, len(idx))[label]
    want = logp.double()
    err = (lp - want).abs()
    ok_v = bool(torch.allclose(value.sum(1), torch.ones(len(idx), dtype=value.dtype), atol=1e-5))
    print(f"{len(idx)} decisions from {data.n} loaded: max log-odds error {err.max().item():.2e} (float32 logp, clamped at 1e-12), value rows sum to 1: {ok_v}")
    return 0 if err.max().item() < 1e-4 and ok_v else 1


if __name__ == "__main__":
    sys.exit(main(Path(sys.argv[1]), Path(sys.argv[2])))
