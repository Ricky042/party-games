"""Behaviour cloning (docs/ml.md stage b): teach the net Master's options from shards labelled by the teacher
(src/sim/dc/ml/teacher.ts), and its value head the games' results.

  python -m wolml.bc --data ../sim-out/ml/bc1 [--data ../sim-out/ml/dagger1 ...] --out ../sim-out/ml/bc1/net
         [--init <weights.bin>] [--epochs 6] [--batch 2048] [--lr 1e-3] [--value 0.1] [--limit N]

(A heavier value weight learns each training game's result by heart: its held-out loss ends above a coin's.)

Games are split, not decisions: 4% of games (by a hash of the file and game) are held out, and agreement (the net's best
option is Master's) is measured on them. Writes weights.bin (the flat order net.ts reads) and manifest.json after each
epoch that beats the best agreement so far."""
from __future__ import annotations

import argparse
import hashlib
import json
import time
from pathlib import Path

import numpy as np
import torch

from .model import Meta, WolNet, load_cards
from .shards import Data, prefetch, segment_argmax, segment_log_softmax


def card_hash(run: Path) -> str:
    return hashlib.sha256((run / "cards.bin").read_bytes()).hexdigest()[:16]


def losses(net: WolNet, batch: tuple, value_w: float):
    """The loss of one batch (Data.batch), with its two parts and whether each decision's best option is the label."""
    b, label, nopt, value, _ = batch
    dev = label.device
    logits, v = net(b)
    n = len(label)
    lp = segment_log_softmax(logits, b.opt_b, n)
    pol = -lp[label].mean()
    mask = torch.isfinite(v)
    lv = torch.log_softmax(v, dim=1).masked_fill(~mask, 0.0)
    val = -(value * lv).sum(1).mean()
    first = torch.cat([torch.zeros(1, dtype=torch.long, device=dev), torch.cumsum(nopt, 0)[:-1]])
    best = segment_argmax(logits.detach(), b.opt_b, n, first)
    agree = (best == label).float()
    return pol + value_w * val, pol.detach(), val.detach(), agree


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", action="append", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--init")
    ap.add_argument("--epochs", type=int, default=6)
    ap.add_argument("--batch", type=int, default=2048)
    ap.add_argument("--lr", type=float, default=1e-3)
    ap.add_argument("--value", type=float, default=0.1)
    ap.add_argument("--limit", type=int)
    ap.add_argument("--seed", type=int, default=0)
    a = ap.parse_args()
    dev = "cuda" if torch.cuda.is_available() else "cpu"
    runs = [Path(d) for d in a.data]
    meta = Meta.load(runs[0])
    for r in runs[1:]:
        assert card_hash(r) == card_hash(runs[0]) and Meta.load(r).feature_version == meta.feature_version, f"{r}: other features than {runs[0]}"
    paths = sorted(p for r in runs for p in (r / "traj").glob("*.wls"))
    if a.limit:  # a fair slice: shards taken at random (by name they come count by count)
        paths = [paths[i] for i in np.random.default_rng(a.seed).permutation(len(paths))]
    t0 = time.time()
    data = Data.load(paths, a.limit)
    held = data.held_out()
    val_idx = np.nonzero(held)[0]
    tr_idx = np.nonzero(~held)[0]
    print(f"{data.n} decisions from {len(paths)} shards ({time.time() - t0:.0f} s): {len(tr_idx)} to train, {len(val_idx)} held out; {dev}")

    net = WolNet(meta, load_cards(runs[0], meta))
    if a.init:
        net.load_flat(np.fromfile(a.init, dtype="<f4"))
    else:
        net.init_fresh(a.seed)
    net.to(dev)
    opt = torch.optim.AdamW(net.parameters(), lr=a.lr, weight_decay=1e-5)
    steps = a.epochs * (len(tr_idx) // a.batch)
    sched = torch.optim.lr_scheduler.OneCycleLR(opt, max_lr=a.lr, total_steps=max(1, steps), pct_start=0.05)
    rng = np.random.default_rng(a.seed)
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    best = -1.0
    log = []

    def evaluate():
        net.eval()
        tot = {"pol": 0.0, "val": 0.0, "agree": 0.0, "n": 0}
        hit, seen = np.zeros(meta.NK), np.zeros(meta.NK)
        with torch.no_grad():
            chunks = [val_idx[i:i + 4096] for i in range(0, len(val_idx), 4096)]
            for idx, batch in prefetch(data, chunks, dev):
                _, pol, val, agree = losses(net, batch, a.value)
                tot["pol"] += pol.item() * len(idx); tot["val"] += val.item() * len(idx); tot["agree"] += agree.sum().item(); tot["n"] += len(idx)
                # by the kind of the option Master took (encode.ts KIND): where the net still differs
                kind = data.cols["optKind"][data.opt0[idx] + data.cols["label"][idx]]
                np.add.at(seen, kind, 1)
                np.add.at(hit, kind, agree.cpu().numpy())
        net.train()
        n = max(1, tot["n"])
        kinds = {int(k): [int(seen[k]), round(float(hit[k] / seen[k]), 4)] for k in np.nonzero(seen)[0]}
        return {"pol": tot["pol"] / n, "val": tot["val"] / n, "agree": tot["agree"] / n, "kinds": kinds}

    for ep in range(a.epochs):
        rng.shuffle(tr_idx)
        t1 = time.time()
        run_pol = run_agree = 0.0
        nb = len(tr_idx) // a.batch
        for k, (_, batch) in enumerate(prefetch(data, (tr_idx[k * a.batch:(k + 1) * a.batch] for k in range(nb)), dev)):
            loss, pol, _, agree = losses(net, batch, a.value)
            opt.zero_grad(set_to_none=True)
            loss.backward()
            torch.nn.utils.clip_grad_norm_(net.parameters(), 1.0)
            opt.step()
            sched.step()
            run_pol = 0.98 * run_pol + 0.02 * pol.item() if k else pol.item()
            run_agree = 0.98 * run_agree + 0.02 * agree.mean().item() if k else agree.mean().item()
            if k % 500 == 0:
                print(f"  epoch {ep + 1} batch {k}/{nb}: policy loss {run_pol:.3f}, agreement {run_agree:.3f}", flush=True)
        e = evaluate()
        e.update(epoch=ep + 1, seconds=round(time.time() - t1))
        log.append(e)
        print(f"epoch {ep + 1}: held-out agreement {e['agree']:.4f}, policy loss {e['pol']:.4f}, value loss {e['val']:.4f} ({e['seconds']} s)", flush=True)
        if e["agree"] > best:
            best = e["agree"]
            net.flat().tofile(out / "weights.bin")
            (out / "manifest.json").write_text(json.dumps({
                "featureVersion": meta.feature_version, "cardHash": card_hash(runs[0]), "params": int(sum(p.numel() for p in net.parameters())),
                "data": [str(r) for r in runs], "decisions": int(data.n), "init": a.init, "best": e, "log": log,
            }, indent=1))
    print(f"by the kind taken (kind: decisions, agreement), last epoch: {log[-1]['kinds']}")
    print(f"best held-out agreement {best:.4f}; weights in {out / 'weights.bin'}")


if __name__ == "__main__":
    main()
