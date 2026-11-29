"""Checks for the PPO learner, on a few real self-play games: from ml/ after `. ./env.sh`,
  python -m wolml.test_ppo [--bundle ../sim-out/bundle/ml.mjs] [--weights <trained weights.bin>]
(bundle first: src/sim/dc/ml/cli.ts, see its header)."""
from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import tempfile
from pathlib import Path

import numpy as np
import torch

from .league import CODE as REPO, sha
from .model import Meta, WolNet, load_cards
from .ppo import VALUE_PARAMS, PpoConfig, check_logp, gae, losses, normalise, optimisers, prepare, train
from .shards import Data, segment_log_softmax


def check_gae():
    v = np.array([0.2, 0.9, 0.4, 0.5, 0.7], dtype=np.float32)
    ret = np.array([1.0, 0.0, 1.0, 0.0, 1.0], dtype=np.float32)
    # two sequences, interleaved: rows 0, 2, 4 and rows 1, 3
    group = np.array([7, 3, 7, 3, 7])
    turn = np.array([0, 0, 0, 1, 1])
    whole = gae(v, ret, group, turn, 1.0, 1.0)
    assert np.allclose(whole, ret - v), f"λ 1 is the return less the value: {whole}"
    one = gae(v, ret, group, turn, 0.0, 0.0)
    assert np.allclose(one, [0.4 - 0.2, 0.5 - 0.9, 0.7 - 0.4, 0.0 - 0.5, 1.0 - 0.7]), f"λ 0 is one step: {one}"
    cut = gae(v, ret, group, turn, 0.5, 1.0)
    # sequence 7: row 4 ends it (0.3); row 2 → 4 is a new turn (0.3 + 0.5 × 0.3); row 0 → 2 the same turn
    assert np.allclose(cut[[4, 2, 0]], [0.3, 0.45, 0.65]), f"the turn boundary: {cut}"
    assert np.allclose(cut[[3, 1]], [-0.5, -0.4 + 0.5 * -0.5]), f"the other sequence: {cut}"
    n = normalise(np.array([1.0, 2.0, 3.0, 10.0, 30.0], dtype=np.float32), np.array([2, 2, 2, 3, 3]))
    assert abs(n[:3].mean()) < 1e-5 and abs(n[3:].mean()) < 1e-5 and abs(n[3:].std() - 1) < 1e-3
    print("gae: ok")


def run_node(bundle, *args):
    r = subprocess.run(["node", str(bundle), *args], cwd=REPO, capture_output=True, text=True)
    assert r.returncode == 0, r.stdout[-2000:] + r.stderr[-3000:]


def play(bundle: Path, weights: Path, out: Path, style: str | None = None, practice: bool = False) -> Data:
    """A few self-play games as a league iteration plays them; with `style`, as a rival's step does; with `practice`,
    each task a practice one, its forced moves taken every time, and two more: look-ahead and engine practice."""
    rel = lambda p: Path(p).resolve().relative_to(REPO).as_posix()
    tasks = [{"players": 2, "from": 0, "to": 2, "lineup": ["learner", "learner"]},
             {"players": 3, "from": 0, "to": 2, "lineup": ["learner", "hard", "learner"]},
             {"players": 4, "from": 0, "to": 1, "lineup": ["learner", f"net:{rel(weights)},sample=1,as=s00000", "hard", "learner"]}]
    if practice:
        for t, p in zip(tasks, ({"kind": "commander", "hero": "wlhBlackHand"}, {"kind": "passive", "sv": "butcher"}, {"kind": "opening", "turns": 2})):
            t["practice"] = {**p, "p": 1.0}
        tasks.append({"players": 2, "from": 2, "to": 3, "lineup": ["learner", "learner"], "practice": {"kind": "search", "p": 1.0, "worlds": 2, "top": 2}})
        # (60 turns, not the run's 6: a fresh net mostly ends a turn with cards left to play, so it is seldom done)
        tasks.append({"players": 2, "from": 3, "to": 4, "lineup": ["learner", "learner"],
                      "practice": {"kind": "engine", "engine": "madness", "p": 1.0, "turns": 60}})
    plan = {"iter": 0, "seed": 5, "weights": rel(weights), "temp": 1, "moveCap": 1500, "out": rel(out), "tasks": tasks,
            **({"style": style} if style else {})}
    (out.parent / "plan.json").write_text(json.dumps(plan))
    run_node(bundle, "actors", "--plan", rel(out.parent / "plan.json"), "--workers", "3")
    status = json.loads((out / "status.json").read_text())
    assert status["state"] == "done" and status["errors"] == 0, status
    assert status["weightsSha"] == sha(weights)
    lines = (out / "games.jsonl").read_text().splitlines()
    assert len(lines) == (7 if practice else 5), lines
    data = Data.load(sorted((out / "traj").glob("*.wls")))
    print(f"self-play{f' ({style})' if style else ''}: {data.n} decisions from {status['games']} games, {status['issues']}")
    forced = int((data.cols["src"] == 1).sum())
    assert set(data.cols["src"].tolist()) == ({0, 1, 2} if practice else {0}), "moves are forced or thought out in practice games only"
    if practice:
        assert sorted(status["practice"]) == ["commander", "engine:madness", "opening", "passive", "search"] and status["byBot"]["practice"]["seats"] == 7, status
        engine = Data.load(sorted((out / "traj").glob("self-5-2p-3-*.wls")))
        assert (engine.cols["src"] == 1).any() and not engine.cols["optBias"].any(), "engine practice forces its buys, and records no nudge"
        print(f"practice: {forced} forced moves, {int((data.cols['src'] == 2).sum())} by look-ahead")
    assert bool(data.cols["optBias"].any()) == bool(style), "nudges are recorded when there is a style, only then"
    return data


def check_net(data: Data, run: Path, weights: Path):
    dev = "cuda" if torch.cuda.is_available() else "cpu"
    meta = Meta.load(run)
    make = lambda: (lambda n: (n.load_flat(np.fromfile(weights, dtype="<f4")), n.to(dev))[1])(WolNet(meta, load_cards(run, meta)))
    net, anchor = make(), make()
    cfg = PpoConfig(minibatch=512, epochs=2, ent=0.0, value=0.0)
    fixed = prepare(net, anchor, data, cfg, dev)
    print(f"recorded log odds: max {fixed['logp_error']['max']:.1e}, mean {fixed['logp_error']['mean']:.1e}")
    bad = data.cols["logp"].copy()
    data.cols["logp"][:] = bad - 0.5
    try:
        check_logp(data, fixed["old_lp"])
        raise AssertionError("wrong log odds passed")
    except RuntimeError:
        pass
    data.cols["logp"][:] = bad

    idx = np.random.default_rng(1).choice(data.n, 256, replace=False)
    batch = data.batch(idx, dev)
    b, label = batch[0], batch[1]
    at = data.opt_index(idx)
    assert torch.equal(torch.from_numpy(data.cols["optKind"][at].astype(np.int64)).to(dev), b.opt_kind), "opt_index gathers another order"
    to = lambda x: torch.from_numpy(x).to(dev)
    old, anc, adv = to(fixed["old_lp"][at]), to(fixed["anchor_lp"][at]), to(fixed["adv"][idx])
    loss, _, stats = losses(net, batch, old, anc, adv, cfg, 0.0)
    pg, _, ent, kl, approx, clip, rmax, agree = stats.tolist()
    assert abs(rmax - 1) < 1e-3 and clip == 0 and abs(approx) < 1e-6, f"ratio at the start: max {rmax}, clip {clip}, KL {approx}"
    assert abs(kl) < 1e-6 and agree == 1, f"KL to itself {kl}, agreement {agree}"
    loss.backward()
    clipped = [p.grad.clone() for p in net.parameters() if p.grad is not None]
    net.zero_grad()
    logits, _ = net(b)
    logits = logits + b.opt_bias
    (-(adv * segment_log_softmax(logits, b.opt_b, len(idx))[label]).mean()).backward()
    plain = [p.grad.clone() for p in net.parameters() if p.grad is not None]
    # the value head takes no part in either (its weight is 0): compare the policy's gradients
    gap = max(float((x - y).abs().max()) for x, y in zip(clipped, plain) if x.shape == y.shape)
    assert gap < 1e-4, f"the clipped loss's gradient at the start is the policy gradient's: {gap}"
    net.zero_grad()
    lp = segment_log_softmax(logits, b.opt_b, len(idx)).detach().cpu().numpy()
    seg = b.opt_b.cpu().numpy()
    brute = np.mean([-(np.exp(lp[seg == i]) * lp[seg == i]).sum() for i in range(len(idx))])
    assert abs(brute - ent) < 1e-4, f"entropy {ent} against {brute}"
    print("ratio, gradient, KL, entropy, option order: ok")

    cfg = PpoConfig(minibatch=512, epochs=2)
    opt, vopt = optimisers(net, cfg)
    before = {n: p.detach().clone() for n, p in net.named_parameters()}
    m = train(net, anchor, opt, vopt, data, cfg, 0.05, dev, value_only=True)
    moved = [n for n, p in net.named_parameters() if not torch.equal(p, before[n])]
    assert sorted(moved) == sorted(VALUE_PARAMS), f"the warm-up moved {moved}"
    m = train(net, anchor, opt, vopt, data, cfg, 0.05, dev, check=False)
    assert np.isfinite(list(m["mean"].values())).all() and m["mean"]["approx_kl"] < 0.5, m["mean"]
    assert (m["forced_share"] > 0) == bool((data.cols["src"] == 1).any()) and (m["search_share"] > 0) == bool((data.cols["src"] == 2).any())
    print(f"an iteration: KL {m['mean']['approx_kl']:.4f}, entropy {m['mean']['entropy']:.3f}, value explains {m['value']}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--bundle", default=str(REPO / "sim-out" / "bundle" / "ml.mjs"))
    ap.add_argument("--weights")
    a = ap.parse_args()
    check_gae()
    base = REPO / "sim-out" / "ml"
    base.mkdir(parents=True, exist_ok=True)
    tmp = Path(tempfile.mkdtemp(prefix="test-ppo-", dir=base))
    try:
        out = tmp / "games"
        weights = tmp / "weights.bin"
        if a.weights:
            shutil.copyfile(a.weights, weights)
        else:
            # a fresh net: an empty plan writes meta.json and cards.bin, from which the shapes
            meta_dir = tmp / "meta"
            meta_dir.mkdir()
            rel = lambda p: p.resolve().relative_to(REPO).as_posix()
            np.zeros(1, dtype="<f4").tofile(weights)
            (tmp / "meta.plan.json").write_text(json.dumps({"iter": -1, "seed": 0, "weights": rel(weights), "out": rel(meta_dir), "tasks": []}))
            run_node(a.bundle, "actors", "--plan", rel(tmp / "meta.plan.json"), "--workers", "1")
            meta = Meta.load(meta_dir)
            net = WolNet(meta, load_cards(meta_dir, meta))
            net.init_fresh(3)
            net.flat().tofile(weights)
        data = play(Path(a.bundle).resolve(), weights, out)
        check_net(data, out, weights)
        styled = tmp / "styled" / "games"
        styled.parent.mkdir()
        data = play(Path(a.bundle).resolve(), weights, styled, "mill")
        check_net(data, styled, weights)
        leaning = tmp / "engine" / "games"
        leaning.parent.mkdir()
        data = play(Path(a.bundle).resolve(), weights, leaning, "engine:madness")
        nudges = sorted(set(data.cols["optBias"].tolist()))
        assert nudges == [0.0, 0.75, 1.5], f"the whole nudge on an engine's own cards, half on its partners': {nudges}"
        check_net(data, leaning, weights)
        practice = tmp / "practice" / "games"
        practice.parent.mkdir()
        data = play(Path(a.bundle).resolve(), weights, practice, practice=True)
        check_net(data, practice, weights)
        print("all PPO checks passed")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
