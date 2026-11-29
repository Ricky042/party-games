"""Checks for the league's own workings, needing neither a GPU nor a bundle: from ml/ after `. ./env.sh`,
  python -m wolml.test_league"""
from __future__ import annotations

import io
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from types import SimpleNamespace

import numpy as np
import torch

from .league import CODE, DEFAULTS, SPEED_FIRST, League, Paused, merged, meta_changes, sha, speed_check
from .model import Meta, WolNet
from .ppo import PpoConfig, gae, log_odds, losses, normalise, optimisers, prepare, train
from .practice import practice_row, practice_tasks
from .saves import load_ckpt, rewind, rotate_log, save_ckpt, thin_snaps, write_atomic
from .shards import PER_DECISION, PER_OPTION, PER_TOKEN, Data, segment_log_softmax
from .surgery import surgery


def check_write_atomic(tmp: Path):
    p = tmp / "a" / "b.json"
    write_atomic(p, "one")
    write_atomic(p, b"two")
    assert p.read_bytes() == b"two"
    assert [x.name for x in p.parent.iterdir()] == ["b.json"], "a .tmp was left behind"
    print("write_atomic: ok")


def check_checkpoints(tmp: Path):
    run = tmp / "run"
    said: list[str] = []
    load = lambda p: torch.load(p, map_location="cpu", weights_only=True)
    assert load_ckpt(run, load, said.append) is None, "a run with no checkpoint"
    for k in range(1, 301):
        if k % 10 == 0 or k == 273:
            buf = io.BytesIO()
            torch.save({"iteration": k, "x": torch.arange(1000.0)}, buf)
            save_ckpt(run, k, buf.getvalue(), 50, 4)
    names = sorted(p.name for p in (run / "ckpt").iterdir())
    assert names == ["i00150.pt", "i00200.pt", "i00250.pt", "i00300.pt", "latest.pt"], names
    got, path = load_ckpt(run, load, said.append)
    assert path.name == "latest.pt" and got["iteration"] == 300 and not said
    (run / "ckpt" / "latest.pt").write_bytes((run / "ckpt" / "latest.pt").read_bytes()[:500])  # cut short
    got, path = load_ckpt(run, load, said.append)
    assert path.name == "i00300.pt" and got["iteration"] == 300 and any("i00300" in s for s in said), (path, said)
    (run / "ckpt" / "i00300.pt").write_bytes(b"")
    got, path = load_ckpt(run, load, said.append)
    assert path.name == "i00250.pt" and got["iteration"] == 250
    (run / "ckpt" / "latest.pt").unlink()  # gone altogether: the backups still count
    assert load_ckpt(run, load, said.append)[1].name == "i00250.pt"
    for p in (run / "ckpt").iterdir():
        p.write_bytes(b"junk")
    try:
        load_ckpt(run, load, said.append)
        raise AssertionError("a run whose checkpoints are all broken would start again from nothing")
    except RuntimeError:
        pass
    print("checkpoints: ok")


def check_rewind(tmp: Path):
    run = tmp / "back"
    files = ["learner/i00050.bin", "learner/i00071.bin", "ckpt/latest.pt", "ckpt/i00050.pt", "ckpt/i00100.pt",
             "iter/00049/status.json", "iter/00049.plan.json", "iter/00070/status.json", "iter/00070.plan.json",
             "eval/00050/verdict.json", "eval/00075/verdict.json", "eval/c000/master.json", "snap/i00070.bin", "champions/c001/weights.bin"]
    for f in files:
        write_atomic(run / f, "x")
    gone = rewind(run, 50)
    left = sorted(p.relative_to(run).as_posix() for p in run.rglob("*") if p.is_file())
    assert left == sorted(["learner/i00050.bin", "ckpt/latest.pt", "ckpt/i00050.pt", "iter/00049/status.json", "iter/00049.plan.json",
                           "eval/00050/verdict.json", "eval/c000/master.json", "snap/i00070.bin", "champions/c001/weights.bin"]), (left, gone)
    print("rewind: ok")


def check_thinning(tmp: Path):
    d = tmp / "snap"
    d.mkdir()
    for k in range(0, 801, 10):
        (d / f"i{k:05d}.bin").write_bytes(b"x")
    have = lambda: sorted(int(p.stem[1:]) for p in d.glob("i*.bin"))
    thin_snaps(d, 800, 300, 100)
    want = [0, 100, 200, 300, 400, 500] + list(range(510, 801, 10))
    assert have() == want, have()
    assert thin_snaps(d, 800, 300, 100) == [], "thinning twice takes more"
    for k in range(810, 901, 10):
        (d / f"i{k:05d}.bin").write_bytes(b"x")
        thin_snaps(d, k, 300, 100)
    assert have() == [0, 100, 200, 300, 400, 500, 600] + list(range(610, 901, 10)), have()
    print("snapshot thinning: ok")


def check_rotate(tmp: Path):
    p = tmp / "node.log"
    assert not rotate_log(p, 0.001), "a log that isn't there"
    p.write_bytes(b"a" * 500)
    assert not rotate_log(p, 0.001) and p.exists()
    p.write_bytes(b"b" * 3000)
    assert rotate_log(p, 0.001) and not p.exists() and (tmp / "node.log.1").read_bytes() == b"b" * 3000
    p.write_bytes(b"c" * 3000)
    assert rotate_log(p, 0.001) and (tmp / "node.log.1").read_bytes() == b"c" * 3000
    assert sorted(x.name for x in tmp.glob("node.log*")) == ["node.log.1"]
    print("log rotation: ok")


def check_merged():
    base = {"players": {"2": 1, "3": 1}, "seats": {"learner": 1, "hard": 1}, "eval": {"h2h_elo": 30, "h2h": ["2", "10"]},
            "practice": {"share": 0.1, "kinds": {"a": 1, "b": 2}}, "decisions": 10}
    got = merged(base, {"players": {"4": 1}, "seats": {"learner": 2}, "eval": {"h2h_elo": 20}, "practice": {"kinds": {"a": 5}},
                        "saves": {"keep": 1}, "decisions": 20})
    assert got["players"] == {"4": 1} and got["seats"] == {"learner": 2}, "a mix is replaced whole"
    assert got["eval"] == {"h2h_elo": 20, "h2h": ["2", "10"]}, got["eval"]
    assert got["practice"] == {"share": 0.1, "kinds": {"a": 5}}, "one level deep: a mix inside a table is replaced whole"
    assert got["saves"] == {"keep": 1} and got["decisions"] == 20
    assert base["eval"]["h2h_elo"] == 30, "the base is left as it was"
    for table in ("eval", "ppo", "practice", "rivals", "yardstick", "habits", "saves", "shake", "tapes"):
        assert merged({table: {"a": 1, "b": 2}}, {table: {"b": 3}})[table] == {"a": 1, "b": 3}, table
    smoke = merged(DEFAULTS, json.loads((CODE / "ml/wolml/configs/smoke.json").read_text(encoding="utf-8")))
    assert smoke["saves"]["snap_recent"] == 300 and smoke["saves"]["ckpt_every"] == 2 and "x:" not in json.dumps(smoke["seats"])
    print("merged: ok")


def check_root(tmp: Path):
    """Node gets paths from the run's root, wherever that is from the code."""
    root = tmp / "other-root"
    league = League.__new__(League)
    league.root = root
    league.dir = root / "sim-out" / "ml" / "r"
    assert league.rel(league.dir / "learner" / "i00000.bin") == "sim-out/ml/r/learner/i00000.bin"
    assert "\\" not in league.rel(CODE / "src")
    assert (root / league.rel(CODE / "src")).resolve() == (CODE / "src").resolve(), "a path outside the root still leads there"
    league.check_pause()
    write_atomic(root / "sim-out" / "ml" / "PAUSE", "x")
    try:
        league.check_pause()
        raise AssertionError("PAUSE ignored")
    except Paused:
        pass
    # a test's part that has its file is read; one that hasn't doesn't start while paused
    write_atomic(league.dir / "eval" / "h2h.json", '{"a": 1}')
    assert league.run_eval(league.dir / "eval" / "h2h.json", "a", "b", "2", "1") == {"a": 1}
    try:
        league.run_eval(league.dir / "eval" / "master.json", "a", "b", "2", "1")
        raise AssertionError("a test started while paused")
    except Paused:
        pass
    league.state = {"letter": "F"}
    assert league.label("c001", 1) == "F1 (c001)"
    league.state = {}
    assert league.label("c001", 1) == "c001"
    print("--root, PAUSE, letters: ok")


def check_meta(tmp: Path):
    old, new = tmp / "meta", tmp / "meta-next"
    meta = {"featureVersion": 3, "G": 144, "shapes": [["W1", [2, 2]]], "nCards": 3}
    for d in (old, new):
        write_atomic(d / "meta.json", json.dumps(meta))
        write_atomic(d / "cards.bin", b"cards")
    card = sha(old / "cards.bin")
    assert meta_changes(old, new, card) == []
    write_atomic(new / "meta.json", json.dumps({**meta, "heroes": ["x"]}))
    assert meta_changes(old, new, card) == [], "a new key is no change"
    write_atomic(new / "meta.json", json.dumps({**meta, "shapes": [["W1", [2, 3]]], "featureVersion": 4}))
    write_atomic(new / "cards.bin", b"other")
    assert meta_changes(old, new, card) == ["featureVersion", "shapes", "cards.bin"]
    print("rebundle's meta check: ok")


def check_speed():
    state: dict = {}
    for i in range(SPEED_FIRST):
        assert speed_check(state, 1000.0 + i) is None
    assert state["speed_ref"] == 1000 + (SPEED_FIRST - 1) / 2 and "speed_first" not in state
    assert speed_check(state, 600) is None
    assert "under half" in speed_check(state, 400)
    json.dumps(state)  # it lives in state.json
    print("speed alarm: ok")


def check_surgery():
    """Only the columns of version 4's inputs are zeroed: Wg from global 136 on, Bn from option number 10 on."""
    shapes = [["W1", [3, 5]], ["Wg", [4, 144]], ["bg", [4]], ["Bn", [3, 12]], ["wob", [1]]]
    flat = np.arange(1, 15 + 576 + 4 + 36 + 1 + 1, dtype="<f4")
    was = flat.copy()
    out = surgery(flat, shapes)
    assert np.array_equal(flat, was), "the input is left as it was"
    wg = np.zeros(flat.size, bool)
    wg[15:15 + 576] = (np.arange(576) % 144) >= 136
    bn = np.zeros(flat.size, bool)
    bn[595:595 + 36] = (np.arange(36) % 12) >= 10
    gone = wg | bn
    assert int(gone.sum()) == 4 * 8 + 3 * 2
    assert np.array_equal(out == 0, gone) and np.array_equal(out[~gone], was[~gone])
    for wrong in (flat[:-1], flat):
        try:
            surgery(wrong, shapes if wrong.size < flat.size else [["W1", [int(flat.size)]]])
            raise AssertionError("a net that doesn't fit was operated on")
        except ValueError:
            pass
    print("surgery: ok")


def check_priority():
    if sys.platform != "win32":
        return print("priority: skipped (Windows only)")
    import ctypes

    from .procs import POWER_THROTTLING, _kernel32, _throttling_state, normal_priority, spawn

    normal_priority()
    k32 = _kernel32()
    assert k32.GetPriorityClass(k32.GetCurrentProcess()) == 0x20
    p = spawn([sys.executable, "-c", "import time; time.sleep(30)"], creationflags=0, stdout=subprocess.DEVNULL)
    try:
        h = int(p._handle)
        assert k32.GetPriorityClass(h) == 0x20, hex(k32.GetPriorityClass(h))
        k32.GetProcessInformation.argtypes = k32.SetProcessInformation.argtypes
        s = _throttling_state()(1, 0, 0)
        if k32.GetProcessInformation(h, POWER_THROTTLING, ctypes.byref(s), ctypes.sizeof(s)):
            assert s.ControlMask & 1 and not s.StateMask & 1, (s.ControlMask, s.StateMask)
            print("priority and power throttling of a child: ok")
        else:
            print(f"priority of a child: ok (throttling can't be read back here, error {ctypes.get_last_error()})")
    finally:
        p.kill()
        p.wait()


# ── PPO's rules for who chose a decision (src) and the options' nudges, on a toy net and made-up decisions ──

def toy_net(seed: int = 1) -> WolNet:
    """A few dozen weights in the real net's shape. Its value head is zeroed: a 2-player seat is always worth 0.5."""
    G, K, NK, Z, E1, E, H, H3, HO, HV, CARD, NC = 6, 3, 4, 2, 5, 4, 8, 8, 6, 5, 4, 6
    shapes = [["W1", [E1, CARD]], ["b1", [E1]], ["W2", [E, E1]], ["b2", [E]], ["Wz", [Z, H, E]], ["Wg", [H, G]], ["bg", [H]],
              ["lnG", [H]], ["lnB", [H]], ["W3", [H3, H]], ["b3", [H3]], ["A", [HO, H3]], ["bo", [HO]], ["B1", [HO, E]],
              ["B2", [HO, E]], ["Bk", [NK, HO]], ["Bn", [HO, K]], ["wo", [HO]], ["wob", [1]], ["V1", [HV, H3]], ["bv1", [HV]],
              ["V2", [5, HV]], ["bv2", [5]]]
    cards = torch.rand((NC, CARD), generator=torch.Generator().manual_seed(7))
    net = WolNet(Meta(G, K, NK, Z, 5, CARD, NC, shapes, 4), cards)
    net.init_fresh(seed)
    with torch.no_grad():
        net.V2.zero_()
        net.bv2.zero_()
    return net


def row(state: int, label: int, ret: float, src: int = 0, bias=(0.0, 0.0, 0.0), game: int | None = None, turn: int = 0) -> dict:
    """A 2-player decision with three options, in one of two situations."""
    return {"state": state, "label": label, "ret": ret, "src": src, "bias": bias, "game": game, "turn": turn}


def toy_data(rows: list[dict], net: WolNet | None = None) -> Data:
    """`rows` as Data. Each is its own game unless it names one. With `net`, logp is what that net would have recorded."""
    n = len(rows)
    glob = np.array([[1, 0, 0, 0, r["state"], 1 - r["state"]] for r in rows], dtype=np.float32)
    value = np.zeros((n, 5), dtype=np.float32)
    value[:, 0] = [r["ret"] for r in rows]
    value[:, 1] = 1 - value[:, 0]
    col = lambda k, d: np.array([r[k] for r in rows], dtype=d)
    cols = {
        "glob": glob, "players": np.full(n, 2, np.uint8), "nTok": np.ones(n, np.uint16), "nOpt": np.full(n, 3, np.uint16),
        "label": col("label", np.uint16), "logp": np.zeros(n, np.float32), "value": value,
        "game": np.array([i if r["game"] is None else r["game"] for i, r in enumerate(rows)], np.uint32),
        "seat": np.zeros(n, np.uint8), "turn": col("turn", np.uint16), "end": np.zeros(n, np.uint8), "src": col("src", np.uint8),
        "tokZ": np.array([r["state"] for r in rows], np.uint8), "tokC": np.array([1 + r["state"] for r in rows], np.uint16),
        "optKind": np.tile(np.array([0, 1, 2], np.uint8), n),
        "optC1": np.array([c for r in rows for c in ([1, 2, 3] if r["state"] else [4, 5, 1])], np.uint16),
        "optC2": np.zeros(3 * n, np.uint16),
        "optNum": np.tile(np.eye(3, dtype=np.float32), (n, 1)),
        "optBias": np.array([x for r in rows for x in r["bias"]], np.float32),
    }
    data = Data(cols, np.arange(n + 1), np.arange(n + 1) * 3, n, np.zeros(n, np.int64))
    if net is not None:
        lp, _ = log_odds(net, data, "cpu")
        cols["logp"] = lp[data.opt0[:-1] + cols["label"].astype(np.int64)].copy()
    return data


# four decisions in situation 0 the net chose itself, whose PPO terms cancel out: each of two moves wins once, loses once
BALANCED = [row(0, 0, 1.0), row(0, 0, 0.0), row(0, 1, 1.0), row(0, 1, 0.0)]


def odds(net: WolNet, state: int) -> np.ndarray:
    """The odds of the three options in a situation."""
    return np.exp(log_odds(net, toy_data([row(state, 0, 0.0)]), "cpu")[0])


def trained(rows: list[dict]) -> tuple[np.ndarray, np.ndarray, dict]:
    """Situation 1's odds before and after an iteration on `rows`, policy terms alone."""
    net, anchor = toy_net(), toy_net()
    cfg = PpoConfig(minibatch=1024, epochs=4, lr=3e-3, ent=0.0, value=0.0, weight_decay=0.0, kl_stop=1e9)
    data = toy_data(rows, net)
    before = odds(net, 1)
    opt, vopt = optimisers(net, cfg)
    m = train(net, anchor, opt, vopt, data, cfg, 0.0, "cpu")
    return before, odds(net, 1), m


def check_ppo_gae():
    v = np.array([0.2, 0.6, 0.3, 0.8], np.float32)
    ret = np.ones(4, np.float32)
    group, turn = np.zeros(4, np.int64), np.zeros(4, np.int64)
    plain = gae(v, ret, group, turn, 1.0, 1.0)
    assert np.array_equal(gae(v, ret, group, turn, 1.0, 1.0, np.zeros(4, np.uint8)), plain)
    assert np.array_equal(gae(v, ret, group, turn, 1.0, 1.0, np.array([0, 0, 2, 0], np.uint8)), plain), "a look-ahead row cuts nothing"
    cut = gae(v, ret, group, turn, 1.0, 1.0, np.array([0, 0, 1, 0], np.uint8))
    # row 2 is forced: rows 2 and 3 as before; row 1 keeps its own step (0.3 - 0.6) alone; row 0 builds on row 1's
    assert np.allclose(cut, [0.4 - 0.3, -0.3, plain[2], plain[3]]), cut
    # a forced row in another sequence cuts nothing here
    two = gae(v, ret, np.array([0, 0, 1, 1]), turn, 1.0, 1.0, np.array([0, 0, 1, 0], np.uint8))
    assert np.allclose(two[:2], ret[:2] - v[:2]), two
    adv, players = np.array([1.0, 2.0, 3.0, 50.0], np.float32), np.full(4, 2)
    got = normalise(adv, players, np.array([True, True, True, False]))
    assert abs(got[:3].mean()) < 1e-6 and abs(got[:3].std() - 1) < 1e-3 and got[3] > 10, got
    assert np.array_equal(normalise(adv, players, np.ones(4, bool)), normalise(adv, players))
    assert np.array_equal(normalise(adv, players, np.array([True, False, False, False])), normalise(adv, players)), "one row is no scale"
    print("ppo: nothing flows back through a forced move, and the sampled rows set the scale: ok")


def check_ppo_unforced():
    """With no forced or searched rows and no nudges, every number is the plain PPO's, to the bit."""
    net, anchor = toy_net(1), toy_net(2)
    rng = np.random.default_rng(3)
    rows = [row(int(rng.integers(2)), int(rng.integers(3)), float(rng.integers(2)), game=i // 3, turn=i % 3) for i in range(60)]
    data = toy_data(rows, net)
    cfg = PpoConfig()
    fixed = prepare(net, anchor, data, cfg, "cpu")
    c = data.cols
    raw = gae(np.full(60, 0.5, np.float32), c["value"][:, 0], data.game_keys() * 8, c["turn"].astype(np.int64), cfg.lam_turn, cfg.lam_step)
    want = (raw - raw.mean()) / (raw.std() + 1e-6)
    assert np.array_equal(fixed["adv"], want) and fixed["adv_std"] == float(raw.std())
    idx = np.arange(60)
    batch = data.batch(idx)
    b, label, _, value, _ = batch
    old = torch.from_numpy(fixed["old_lp"]) - 0.1 * torch.rand(180, generator=torch.Generator().manual_seed(4))
    anc = torch.from_numpy(fixed["anchor_lp"])
    adv = torch.from_numpy(fixed["adv"])
    loss, _, stats = losses(net, batch, old, anc, adv, cfg, 0.05)
    logits, v = net(b)
    lp = segment_log_softmax(logits, b.opt_b, 60)
    diff = lp[label] - old[label]
    ratio = torch.exp(diff)
    pg = -torch.minimum(ratio * adv, torch.clamp(ratio, 1 - cfg.eps, 1 + cfg.eps) * adv).mean()
    per = lambda x: torch.zeros(60, dtype=x.dtype).index_add(0, b.opt_b, x)
    ent, kl = -per(torch.exp(lp) * lp).mean(), per(torch.exp(anc) * (anc - lp)).mean()
    val = -(value * torch.log_softmax(v, dim=1).masked_fill(~torch.isfinite(v), 0.0)).sum(1).mean()
    assert torch.equal(loss, pg - cfg.ent * ent + 0.05 * kl + cfg.value * val)
    assert torch.equal(stats[4], (ratio - 1 - diff).mean()) and torch.equal(stats[6], ratio.max())
    zero = losses(net, batch, old, anc, adv, cfg, 0.05, torch.zeros(60, dtype=torch.uint8))
    assert torch.equal(zero[0], loss) and torch.equal(zero[2], stats), "all rows marked sampled is the same as unmarked"
    print("ppo: an unforced game gives the plain numbers exactly: ok")


def check_ppo_forced():
    for wins, way in ((1, "less"), (3, "more")):
        forced = [row(1, 0, float(i < wins), src=1) for i in range(4)]
        before, after, m = trained(BALANCED + forced)
        assert (after[0] < before[0]) if way == "less" else (after[0] > before[0]), f"{wins} wins of 4 forced: {before[0]:.4f} to {after[0]:.4f}"
        assert m["forced_share"] == 0.5 and m["search_share"] == 0.0 and np.isfinite(list(m["mean"].values())).all()
        print(f"ppo: a move forced and won {wins} times of 4 becomes {way} likely ({before[0]:.3f} to {after[0]:.3f}): ok")
    # the forced rows leave the sampled ones' advantages alone, and carry forced_weight of their own
    net = toy_net()
    cfg = PpoConfig()
    alone = prepare(net, net, toy_data(BALANCED, net), cfg, "cpu")
    both = prepare(net, net, toy_data(BALANCED + [row(1, 0, 0.0, src=1), row(1, 0, 1.0, src=1)], net), cfg, "cpu")
    assert np.array_equal(both["adv"][:4], alone["adv"]) and both["adv_std"] == alone["adv_std"]
    assert np.allclose(both["adv"][4:], [-cfg.forced_weight, cfg.forced_weight], atol=1e-5), both["adv"][4:]


def check_ppo_search():
    # a move look-ahead chose is learned as the move to make, however the game went
    before, after, m = trained(BALANCED + [row(1, 2, 0.0, src=2) for _ in range(4)])
    assert after[2] > before[2] and m["search_share"] == 0.5, (before, after)
    net = toy_net()
    cfg = PpoConfig(ent=0.0, value=0.0)
    data = toy_data(BALANCED + [row(1, 2, 0.0, src=2)], net)
    batch = data.batch(np.arange(5))
    b, label = batch[0], batch[1]
    old = torch.from_numpy(log_odds(net, data, "cpu")[0].copy())
    adv = torch.tensor([1.0, -1.0, 1.0, -1.0, 0.0])
    src = torch.from_numpy(data.cols["src"])
    want = losses(net, batch, old, old, adv, cfg, 0.0, src)[0]
    wild = adv.clone()
    wild[4] = 1e6
    hopeless = old.clone()
    hopeless[label[4]] = -1000.0  # all but impossible when it was chosen: no ratio is taken of it
    loss, _, stats = losses(net, batch, hopeless, old, wild, cfg, 0.0, src)
    assert torch.equal(loss, want) and torch.isfinite(stats).all(), (loss, want, stats)
    loss.backward()
    assert all(torch.isfinite(p.grad).all() for p in net.parameters() if p.grad is not None)
    with torch.no_grad():
        lp = segment_log_softmax(net(b)[0], b.opt_b, 5)[label]
        ratio = torch.exp(lp[:4] - old[label[:4]])
        gain = torch.minimum(ratio * adv[:4], torch.clamp(ratio, 0.8, 1.2) * adv[:4])
        assert torch.allclose(loss, -(gain.sum() + cfg.search_weight * lp[4]) / 5)
    only = losses(net, data.batch(np.array([4])), old[12:], old[12:], wild[4:], cfg, 0.0, src[4:])[2]
    assert torch.isfinite(only).all(), "a batch with no sampled row"
    print("ppo: look-ahead moves are learned by cross-entropy alone: ok")


def check_ppo_bias(tmp: Path):
    net = toy_net()
    nudge = (0.0, 1.5, 0.0)
    plain, nudged = toy_data([row(1, 1, 1.0)], net), toy_data([row(1, 1, 1.0, bias=nudge)], net)
    p = odds(net, 1)
    q = p * np.exp(nudge)
    assert np.allclose(np.exp(nudged.cols["logp"][0]), q[1] / q.sum(), atol=1e-6) and nudged.cols["logp"][0] > plain.cols["logp"][0]
    prepare(net, net, nudged, PpoConfig(), "cpu")  # the recorded odds are the nudged ones: the check passes
    # shards written before src and optBias existed read as zeros beside newer ones
    old, new = tmp / "wls" / "a" / "t" / "old.wls", tmp / "wls" / "a" / "t" / "new.wls"
    data = toy_data([row(1, 1, 1.0, src=1, bias=nudge), row(0, 0, 0.0)])
    write_shard(old, data, drop=("src", "optBias"))
    write_shard(new, data)
    got = Data.load([old, new])
    assert got.n == 4 and got.cols["src"].tolist() == [0, 0, 1, 0]
    assert got.cols["optBias"].tolist() == [0.0] * 6 + [0.0, 1.5, 0.0, 0.0, 0.0, 0.0]
    assert got.batch(np.array([2]))[0].opt_bias.tolist() == [0.0, 1.5, 0.0]
    print("ppo: nudges are part of the policy, and old shards still load: ok")


def write_shard(path: Path, data: Data, drop: tuple = ()):
    """`data` as src/sim/dc/ml/shard.ts writes it (the columns the trainer reads)."""
    cols, body = [], bytearray()
    for name in PER_DECISION + PER_TOKEN + PER_OPTION:
        if name not in drop:
            a = data.cols[name]
            cols.append({"name": name, "dtype": a.dtype.str[1:], "shape": list(a.shape), "offset": len(body)})
            body += a.tobytes() + bytes(-a.nbytes % 16)
    head = json.dumps({"n": data.n, "t": len(data.cols["tokC"]), "o": len(data.cols["optKind"]), "cols": cols}).encode()
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(b"WLS1" + len(head).to_bytes(4, "little") + head + bytes(body))


def check_practice(tmp: Path):
    lists = {"heroes": [f"h{i}" for i in range(12)], "commanderHeroes": [f"h{i}" for i in range(11)], "situations": ["butcher", "atrocitus", "krona", "parallax", "antiMonitor"]}
    tasks = [{"players": n, "from": t * 10, "to": (t + 1) * 10, "lineup": ["learner"] * n} for n in (2, 3, 4, 5) for t in range(10)]
    cfg = DEFAULTS["practice"]
    games = lambda ts: sorted((t["players"], g) for t in ts for g in range(t["from"], t["to"]))
    run = lambda k=0, over={}, seed=1, ls=lists, lessons=(): practice_tasks(np.random.default_rng(seed), tasks, {**cfg, **over}, k, ls, list(lessons))
    assert run(over={"share": 0}) == tasks and run(ls={"featureVersion": 4}) == tasks, "no share, or a bundle older than practice"
    got = run(over={"share": 0.25})
    made = [t for t in got if "practice" in t]
    assert games(got) == games(tasks), "the same games at the same tables"
    assert len(made) == 20 and all(t["to"] - t["from"] == 5 for t in made) and tasks[0] == {"players": 2, "from": 0, "to": 10, "lineup": ["learner"] * 2}, "10 of 40 tasks, halved"
    seen = [t["practice"] for k in range(40) for t in run(k, {"share": 1}, seed=k) if "practice" in t]
    kinds = {p["kind"] for p in seen}
    assert kinds == {"commander", "passive", "opening"}, "look-ahead and lessons there are none of are commander practice"
    assert {p["hero"] for p in seen if p["kind"] == "commander"} == set(lists["commanderHeroes"])
    assert {p["sv"] for p in seen if p["kind"] == "passive"} == set(lists["situations"])
    assert all(p["p"] == cfg["p"][p["kind"]] and (p.get("turns") == 2) == (p["kind"] == "opening") for p in seen)
    lesson = {"hero": "h11", "cards": ["a", "b"]}
    only = run(over={"share": 1, "kinds": {"user": 1}}, lessons=[lesson])
    assert all(t["practice"] == {"kind": "user", "p": cfg["p"]["user"], **lesson} for t in only)
    # a small share of a few tasks still comes up, about that often
    few = sum(sum("practice" in t for t in practice_tasks(np.random.default_rng(s), tasks[:3], {**cfg, "share": 0.1}, 0, lists)) for s in range(2000)) / 2 / 2000
    assert 0.27 < few < 0.33, few
    # the league's plan: the same line-ups as without practice, the same every time it is asked
    league = League.__new__(League)
    league.root = league.dir = tmp / "planner"
    league.meta_dir = league.dir / "meta"
    league.state = {"decisions_per_seat": 200.0}
    write_atomic(league.meta_dir / "meta.json", json.dumps(lists))
    write_atomic(league.dir / "snap" / "i00000.bin", b"x")
    with_p, without = league.plan(3, DEFAULTS), league.plan(3, merged(DEFAULTS, {"practice": {"share": 0}}))
    assert with_p == league.plan(3, DEFAULTS) and games(with_p["tasks"]) == games(without["tasks"])
    by = {(t["players"], t["from"]): t["lineup"] for t in without["tasks"]}
    assert all(t["lineup"] == by[(t["players"], t["from"] // 10 * 10)] for t in with_p["tasks"])
    share = sum(t["to"] - t["from"] for t in with_p["tasks"] if "practice" in t) / len(games(with_p["tasks"]))
    assert 0.08 < share < 0.12, share
    assert practice_row({"games": 200, "practice": {"passive": {"games": 10, "share": 4}}}) == {"passive": {"games": 10, "share": 0.05, "win": 0.4}}
    assert practice_row({"games": 200}) == {}
    print("practice tasks: ok")


def main():
    base = CODE / "sim-out" / "ml"
    base.mkdir(parents=True, exist_ok=True)
    tmp = Path(tempfile.mkdtemp(prefix="test-league-", dir=base))
    try:
        check_write_atomic(tmp)
        check_checkpoints(tmp)
        check_rewind(tmp)
        check_thinning(tmp)
        check_rotate(tmp)
        check_merged()
        check_root(tmp)
        check_meta(tmp)
        check_speed()
        check_surgery()
        check_ppo_gae()
        check_ppo_unforced()
        check_ppo_forced()
        check_ppo_search()
        check_ppo_bias(tmp)
        check_practice(tmp)
        check_priority()
        print("all league checks passed")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
