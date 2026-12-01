"""TypeScript and PyTorch must be the same net: python -m wolaz.parity <dir written by src/sim/dc/az/parity.ts>.

The directory holds a model (manifest.json, weights.bin, cards.bin) and decisions.jsonl: encoded decisions with what
net.ts says of each (logits, win shares, side outputs). They are run in batches of several sizes (one at a time, mixed
batches, all at once) on the CPU in float32 and float64 and, where there is one, on the GPU in float32. Each output must
be within LIMIT of TypeScript's. The weights are also written back (weights_back.bin) for the caller to compare."""
from __future__ import annotations

import json
import sys
from pathlib import Path

import torch

from .model import AzNet, collate, side_loss, side_mask, value_loss

LIMIT = 1e-4
BATCHES = (1, 7, 64, 100000)


def worst(net: AzNet, rows: list[dict], dev: str, dtype: torch.dtype, size: int) -> dict:
    """The largest absolute error of each output over `rows`, in batches of `size`."""
    err = {"logits": 0.0, "value": 0.0, "side": 0.0}
    seats = net.meta.SEATS
    for at in range(0, len(rows), size):
        part = rows[at:at + size]
        b = collate(part, net.meta).to(dev, dtype)
        with torch.no_grad():
            logits, value, side = net(b)
        logits, share, side = logits.double().cpu(), torch.softmax(value.double(), dim=1).cpu(), side.double().cpu()
        want_l = torch.tensor([x for r in part for x in r["logits"]], dtype=torch.float64)
        if want_l.shape != logits.shape:
            raise AssertionError(f"{logits.numel()} logits for {want_l.numel()}")
        if want_l.numel():
            err["logits"] = max(err["logits"], (logits - want_l).abs().max().item())
        for i, r in enumerate(part):
            want_v = torch.tensor(r["value"], dtype=torch.float64)
            err["value"] = max(err["value"], (share[i, : len(want_v)] - want_v).abs().max().item())
            if share[i, len(want_v):].abs().sum().item() != 0:
                raise AssertionError("a seat that isn't in the game has a share")
            there = side_mask(torch.tensor([r["players"]]), seats)[0]
            if side[i][~there].abs().sum().item() != 0:
                raise AssertionError("a seat that isn't in the game has a side output")
            err["side"] = max(err["side"], (side[i] - torch.tensor(r["side"], dtype=torch.float64))[there].abs().max().item())
        # NaN compares false with everything: say so rather than pass
        if not (torch.isfinite(logits).all() and torch.isfinite(side).all()):
            raise AssertionError("a number that isn't finite")
    return err


def absent_seats(net: AzNet, rows: list[dict]) -> list[str]:
    """What is wrong with how seats that aren't in a game are left out, over a batch of 2 to 5 players: a plain
    cross-entropy over all five columns must stay finite, and the loss helpers must not read those seats' targets."""
    b = collate(rows, net.meta)
    _, value, side = net(b)
    seats = net.meta.SEATS
    present = torch.arange(seats)[None, :] < b.players[:, None]
    mask = side_mask(b.players, seats)
    bad = []
    if int(b.players.min()) >= seats:
        bad.append("no decision here has an absent seat")
    target = torch.zeros_like(value)
    target[:, 0] = 0.75
    target[:, 1] = 0.25
    # as a trainer might write it
    plain = -(target * torch.log_softmax(value, dim=1)).sum(dim=1).mean()
    plain.backward(retain_graph=True)
    if not torch.isfinite(plain) or not all(torch.isfinite(p.grad).all() for p in net.parameters() if p.grad is not None):
        bad.append("a plain cross-entropy over the five seats is not finite")
    if not torch.allclose(value_loss(value, target, b.players), plain):
        bad.append("value_loss differs from the cross-entropy over the seats present")
    if not torch.equal(value_loss(value, target.masked_fill(~present, 9.0), b.players), value_loss(value, target, b.players)):
        bad.append("value_loss reads an absent seat's target")
    if not (side[~mask] == 0).all():
        bad.append("an absent seat has a side output")
    want = torch.linspace(-1, 1, side.numel()).reshape(side.shape)
    got = side_loss(side, want, b.players)
    junk = side_loss(side, want.masked_fill(~mask, 1e6), b.players)
    # by hand: each head's mean over the seats present, then over the batch
    heads = (("vp", slice(0, seats)), ("turns", slice(seats, seats + 1)), ("beaten", slice(seats + 1, 2 * seats + 1)))
    for name, at in heads:
        by_hand = torch.stack([(side[i, at][mask[i, at]] - want[i, at][mask[i, at]]).square().mean()
                               for i in range(len(rows))]).mean()
        if not torch.equal(got[name], junk[name]):
            bad.append(f"side_loss reads an absent seat's {name} target")
        if not torch.allclose(got[name], by_hand):
            bad.append(f"side_loss's {name} is not the mean over the seats present")
    net.zero_grad(set_to_none=True)
    return bad


def main(d: Path) -> int:
    rows = [json.loads(line) for line in (d / "decisions.jsonl").read_text().splitlines() if line.strip()]
    net = AzNet.load(d)
    net.save_weights(d / "weights_back.bin")
    n_opt = sum(len(r["optKind"]) for r in rows)
    n_tok = [len(r["tokCard"]) for r in rows]
    print(f"{len(rows)} decisions, {n_opt} options, up to {max(n_tok)} tokens and {max(len(r['optKind']) for r in rows)} options; "
          f"{net.meta.params} parameters; torch {torch.__version__}")
    runs = [("cpu", torch.float32), ("cpu", torch.float64)]
    if torch.cuda.is_available():
        runs.append(("cuda", torch.float32))
    else:
        print("no GPU here: CPU only")
    failed = False
    for dev, dtype in runs:
        net = net.to(dev, dtype)
        total = {"logits": 0.0, "value": 0.0, "side": 0.0}
        for size in BATCHES:
            # one at a time is slow and says nothing new after a while: every 5th decision
            part = rows[::5] + rows[-8:] if size == 1 else rows
            for k, v in worst(net, part, dev, dtype, size).items():
                total[k] = max(total[k], v)
        name = torch.cuda.get_device_name(0) if dev == "cuda" else "CPU"
        ok = all(v < LIMIT for v in total.values())
        failed |= not ok
        print(f"{name} {str(dtype).split('.')[-1]}: max error logits {total['logits']:.2e}, win share {total['value']:.2e}, "
              f"side {total['side']:.2e}{'' if ok else '  FAILED'}")
        net = net.to("cpu", torch.float32)
    # every parameter takes a gradient (a detached branch would train nothing)
    net = AzNet.load(d)
    logits, value, side = net(collate(rows[-24:], net.meta))
    (logits.square().sum() + torch.softmax(value, dim=1).square().sum() + side.square().sum()).backward()
    dead = [n for n in net.names if getattr(net, n).grad is None or not getattr(net, n).grad.abs().sum().item() > 0]
    if dead:
        print(f"no gradient: {', '.join(dead)}  FAILED")
        failed = True
    for why in absent_seats(AzNet.load(d), rows[-8:]):
        print(f"{why}  FAILED")
        failed = True
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(Path(sys.argv[1])))
