"""Checks for the PPO learner, on a few real self-play games: from ml/ after `. ./env.sh`,
  python -m wolml.test_ppo [--bundle ../sim-out/bundle/ml.mjs] [--weights <trained weights.bin>]
(bundle first: src/sim/dc/ml/cli.ts, see its header)."""
from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import tempfile
import time
from pathlib import Path

import numpy as np
import torch

from .league import CODE as REPO, sha
from .model import Meta, WolNet, load_cards
from .ppo import VALUE_PARAMS, PpoConfig, check_logp, gae, log_odds, losses, normalise, optimisers, prepare, train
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


def run_node(bundle, *args, engine: str | None = None):
    env = {**os.environ, **({"WOL_NET_ENGINE": engine} if engine else {})}
    r = subprocess.run(["node", str(bundle), *args], cwd=REPO, capture_output=True, text=True, env=env)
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


def check_pool(bundle: Path, weights: Path, tmp: Path):
    """The actors' one pool of workers: every task's shard, the same bytes however many workers there are and whichever
    maths the net runs on, failed tasks counted one by one, and a STOP file after which no task is handed out."""
    rel = lambda p: Path(p).resolve().relative_to(REPO).as_posix()
    task = lambda n, at, games=2, **more: {"players": n, "from": at, "to": at + games, "lineup": ["learner"] * n, **more}
    six = [task(2, 0), task(3, 0), task(4, 0), task(2, 2), task(3, 2), task(5, 0, practice={"kind": "opening", "turns": 2, "p": 1.0})]

    def planned(name: str, tasks: list[dict]) -> tuple[Path, Path]:
        out = tmp / name / "games"
        out.mkdir(parents=True)
        plan = out.parent / "plan.json"
        plan.write_text(json.dumps({"iter": 0, "seed": 5, "weights": rel(weights), "temp": 1, "moveCap": 600, "out": rel(out), "tasks": tasks}))
        return out, plan

    status = lambda out: json.loads((out / "status.json").read_text())
    shards = lambda out: {p.name: p.read_bytes() for p in sorted((out / "traj").glob("*.wls"))}

    def played(name: str, tasks: list[dict], workers: int, engine: str | None = None) -> Path:
        out, plan = planned(name, tasks)
        run_node(bundle, "actors", "--plan", rel(plan), "--workers", str(workers), engine=engine)
        return out

    out = played("pool", six, 2, "auto")
    s = status(out)
    assert s["state"] == "done" and s["errors"] == 0 and s["games"] == s["of"] == 12 and s["tasks"] == 6, s
    got = shards(out)
    assert sorted(got) == sorted(f"self-5-{t['players']}p-{t['from']}-0000.wls" for t in six), sorted(got)
    assert 0 < s["utilisation"] <= 1.01 and s["busySec"] >= 0, s
    assert sorted(s["costs"]) == ["opening/5p", "plain/2p", "plain/3p", "plain/4p"] and all(v > 0 for v in s["costs"].values()), s["costs"]
    lines = sorted((out / "games.jsonl").read_text().splitlines())
    for name, workers, engine in (("alone", 1, "plain"), ("crowd", 6, "ts")):
        other = played(name, six, workers, engine)
        assert shards(other) == got, f"{workers} workers on the {engine} maths wrote other shards"
        assert sorted((other / "games.jsonl").read_text().splitlines()) == lines
    print("one pool: every shard, the same bytes on 1, 2 and 6 workers and on all three maths: ok")

    bad = lambda at: {"players": 2, "from": at, "to": at + 1, "lineup": ["learner", "no-such-bot"]}
    out = played("broken", [bad(10), task(2, 0), bad(11), task(2, 2)], 2)
    s = status(out)
    assert s["state"] == "done" and s["errors"] == 2 and "no-such-bot" in s["firstError"] and s["games"] == 4, s

    out, plan = planned("stopped", six)
    (out / "STOP").write_text("test")
    run_node(bundle, "actors", "--plan", rel(plan), "--workers", "2")
    s = status(out)
    assert s["state"] == "stopped" and s["games"] == 0 and s["errors"] == 0 and not shards(out) and not (out / "games.jsonl").exists(), s

    # put there while one worker plays: what it has is finished, and nothing more goes out
    many = [task(4, at, 4) for at in range(0, 40, 4)]
    out, plan = planned("stopping", many)
    p = subprocess.Popen(["node", str(bundle), "actors", "--plan", rel(plan), "--workers", "1"], cwd=REPO, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    try:
        until = time.time() + 120
        while not list((out / "traj").glob("*.wls")):
            assert p.poll() is None and time.time() < until, "no shard came"
            time.sleep(0.01)
        (out / "STOP").write_text("test")
        said, _ = p.communicate(timeout=120)
    finally:
        if p.poll() is None:
            p.kill()
    assert p.returncode == 0 and "STOP found" in said, said[-2000:]
    s = status(out)
    done = len(shards(out))
    assert s["state"] == "stopped" and 1 <= done <= 3 and s["games"] == 4 * done == 4 * s["files"], (done, s)
    print(f"a STOP file: none at the start, {done} of {len(many)} tasks when put there while playing: ok")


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


def check_behaviour(bundle: Path, data: Data, run: Path, weights: Path, tmp: Path):
    """Games played ahead (docs/ml.md "Playing ahead"): learned from by weights one update past the ones that played.
    `data`: games `weights` played."""
    dev = "cuda" if torch.cuda.is_available() else "cpu"
    meta = Meta.load(run)

    def make(file: Path) -> WolNet:
        n = WolNet(meta, load_cards(run, meta))
        n.load_flat(np.fromfile(file, dtype="<f4"))
        return n.to(dev)

    cfg = PpoConfig(minibatch=512, epochs=2)

    def iteration(games: Data, player: WolNet | None) -> tuple[np.ndarray, dict]:
        net, anchor = make(weights), make(weights)
        opt, vopt = optimisers(net, cfg)
        m = train(net, anchor, opt, vopt, games, cfg, 0.05, dev, behaviour=player)
        return net.flat(), m

    # (a) the player's weights are the learner's own: today's iteration
    flat, m = iteration(data, None)
    same_flat, same = iteration(data, make(weights))
    assert "behaviour_kl" not in m and same.pop("behaviour_kl") == 0 and same.pop("is_clipped") == 0, same
    assert sorted(same) == sorted(m) and same["epochs"] == m["epochs"], (m, same)
    for key in ("first_batch", "mean"):
        assert np.allclose([same[key][k] for k in m[key]], list(m[key].values()), rtol=1e-4, atol=1e-5), (key, m[key], same[key])
    # (two runs of the very same training already differ a little in their sums, so: next to how far it moved)
    gap, moved = (float(np.abs(x - flat).max()) for x in (same_flat, np.fromfile(weights, dtype="<f4")))
    assert gap < 0.05 * moved, (gap, moved)

    # (c) a weight of 1 is today's loss
    net = make(weights)
    fixed = prepare(net, net, data, cfg, dev)
    idx = np.arange(min(256, data.n))
    batch, at = data.batch(idx, dev), data.opt_index(idx)
    to = lambda x: torch.from_numpy(x).to(dev)
    given = (net, batch, to(fixed["old_lp"][at]), to(fixed["anchor_lp"][at]), to(fixed["adv"][idx]), cfg, 0.05, to(data.cols["src"][idx]))
    with torch.no_grad():
        plain, ones = losses(*given), losses(*given, torch.ones(len(idx), device=dev))
    assert all(torch.allclose(x, y, rtol=1e-6, atol=1e-7) for x, y in zip(plain, ones)), (plain[2], ones[2])

    # (b) games played by weights a step away from the learner's, as far as an update or a few take them
    start = np.fromfile(weights, dtype="<f4")
    noise = np.random.default_rng(11).standard_normal(start.size).astype("<f4") * (np.abs(start) + start.std())
    first = data.opt0[:-1]
    learner_lp = log_odds(make(weights), data, dev)[0]

    def apart(file: Path) -> float:
        """The mean KL from the file's policy to the learner's, over the decisions at hand."""
        lp = log_odds(make(file), data, dev)[0]
        return float(np.add.reduceat(np.exp(lp) * (lp - learner_lp), first).mean())

    player = tmp / "behind.bin"
    low, high, scale = 0.0, None, 0.01
    for _ in range(40):
        (start + np.float32(scale) * noise).astype("<f4").tofile(player)
        kl = apart(player)
        if 0.01 <= kl <= 0.04:
            break
        low, high = (scale, high) if kl < 0.01 else (low, scale)
        scale = scale * 2 if high is None else (low + high) / 2
    assert 0.01 <= kl <= 0.04, (scale, kl)
    out = tmp / "behind" / "games"
    out.parent.mkdir()
    games = play(bundle, player, out)
    fixed = prepare(make(weights), make(weights), games, cfg, dev, behaviour=make(player))  # (the check passes: theirs)
    try:
        prepare(make(weights), make(weights), games, cfg, dev)
        raise AssertionError("other weights' games passed for the learner's")
    except RuntimeError as ex:
        assert "wrong weights" in str(ex), ex
    sampled = games.cols["src"] == 0
    mean = float(fixed["isw"][sampled].mean())
    assert 0.9 < mean < 1.1 and fixed["isw"].max() <= cfg.is_clip, (mean, fixed["isw"].max())
    assert 0 < fixed["behaviour_kl"] < 0.1 and 0 <= fixed["is_clipped"] < 0.05, (fixed["behaviour_kl"], fixed["is_clipped"])
    _, m = iteration(games, make(player))
    assert np.isfinite(list(m["mean"].values())).all() and m["behaviour_kl"] == fixed["behaviour_kl"] and abs(m["first_batch"]["approx_kl"]) < 1e-5, m
    print(f"games played behind the learner (KL {kl:.3f} apart): importance weights mean {mean:.3f}, most {fixed['isw'].max():.2f}, "
          f"behaviour KL {fixed['behaviour_kl']:.4f}, clipped {fixed['is_clipped']:.4f}: ok")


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
        check_pool(Path(a.bundle).resolve(), weights, tmp)
        data = play(Path(a.bundle).resolve(), weights, out)
        check_net(data, out, weights)
        check_behaviour(Path(a.bundle).resolve(), data, out, weights, tmp)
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
