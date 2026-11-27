"""TS and PyTorch must be the same net: python -m wolml.parity <dir written by src/sim/dc/ml/dump.ts>"""
import json
import sys
from pathlib import Path

import numpy as np
import torch

from .model import Meta, WolNet, batch_from_json, load_cards


def main(d: Path) -> int:
    meta = Meta.load(d)
    net = WolNet(meta, load_cards(d, meta)).double()
    net.load_flat(np.fromfile(d / "weights.bin", dtype="<f4"))
    rows = [json.loads(l) for l in (d / "decisions.jsonl").read_text().splitlines() if l.strip()]
    b = batch_from_json(rows, meta.K)
    b = type(b)(*(t.double() if t.is_floating_point() else t for t in (getattr(b, f) for f in b.__dataclass_fields__)))
    with torch.no_grad():
        logits, v = net(b)
    want_l = torch.tensor([x for r in rows for x in r["logits"]], dtype=torch.float64)
    want_v = [torch.tensor(r["value"], dtype=torch.float64) for r in rows]
    got_v = torch.softmax(v, dim=1)
    err_l = (logits - want_l).abs().max().item()
    err_v = max((got_v[i, : len(w)] - w).abs().max().item() for i, w in enumerate(want_v))
    print(f"{len(rows)} decisions, {len(want_l)} options: max logit error {err_l:.2e}, max win-share error {err_v:.2e}")
    return 0 if err_l < 1e-4 and err_v < 1e-4 else 1


if __name__ == "__main__":
    sys.exit(main(Path(sys.argv[1] if len(sys.argv) > 1 else "../sim-out/ml/parity")))
