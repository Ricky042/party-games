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
import time
from pathlib import Path
from types import SimpleNamespace

import numpy as np
import torch

from . import procs
from .gates import field_refusal, paired
from .league import CODE, DEFAULTS, SPEED_FIRST, League, Paused, merged, missing_model, meta_changes, sha, speed_check
from .model import Meta, WolNet
from .ppo import PpoConfig, gae, log_odds, losses, normalise, optimisers, prepare, train
from .practice import practice_row, practice_tasks
from .reports import Reports
from .saves import copy_atomic, damaged, load_ckpt, read_jsonl, rewind, rewind_metrics, rewind_yardstick, rotate_log, save_ckpt, thin_snaps, write_atomic
from .shards import PER_DECISION, PER_OPTION, PER_TOKEN, Data, segment_log_softmax
from .surgery import surgery


def check_write_atomic(tmp: Path):
    p = tmp / "a" / "b.json"
    write_atomic(p, "one")
    write_atomic(p, b"two")
    assert p.read_bytes() == b"two"
    copy_atomic(p, p.parent / "c" / "d.bin")
    assert (p.parent / "c" / "d.bin").read_bytes() == b"two"
    assert sorted(x.name for x in p.parent.rglob("*")) == ["b.json", "c", "d.bin"], "a .tmp was left behind"
    print("write_atomic: ok")


def check_checkpoints(tmp: Path):
    run = tmp / "run"
    said: list[str] = []
    load = lambda file: torch.load(file, map_location="cpu", weights_only=True)
    opened = lambda: load_ckpt(run, load, said.append, wait=0)
    assert opened() is None, "a run with no checkpoint"
    for k in range(1, 301):
        if k % 10 == 0 or k == 273:
            buf = io.BytesIO()
            torch.save({"iteration": k, "x": torch.arange(1000.0)}, buf)
            save_ckpt(run, k, buf.getvalue(), 50, 4)
    d = run / "ckpt"
    names = lambda: sorted(p.name for p in d.iterdir())
    assert names() == ["i00150.pt", "i00200.pt", "i00250.pt", "i00300.pt", "latest.pt"], names()
    got, path = opened()
    assert path.name == "latest.pt" and got["iteration"] == 300 and not said

    # what the machine can't do just now is tried again, and if it lasts is raised with every file as it was
    for error in (PermissionError("held by a scanner"), MemoryError(), OSError(23, "read error"),
                  RuntimeError("[enforce fail at alloc_cpu.cpp:1] data. DefaultCPUAllocator: not enough memory: you tried to allocate 8 bytes."),
                  RuntimeError("PytorchStreamReader failed reading file data/0: memory allocation failed"), RuntimeError("something else")):
        left = [2]  # fails twice, then opens

        def flaky(file):
            if left[0]:
                left[0] -= 1
                raise error
            return load(file)

        assert load_ckpt(run, flaky, said.append, wait=0)[1].name == "latest.pt", error
        calls = []

        def broken(file):
            calls.append(1)
            raise error

        before = {p.name: p.read_bytes() for p in d.iterdir()}
        try:
            load_ckpt(run, broken, said.append, tries=4, wait=0)
            raise AssertionError(f"fell back on {error!r}")
        except type(error) as e:
            assert e is error
        assert len(calls) == 4 and {p.name: p.read_bytes() for p in d.iterdir()} == before, (error, calls)

    # damage: the next one back is used, and the damaged file is kept under another name
    cut = (d / "latest.pt").read_bytes()[:500]
    (d / "latest.pt").write_bytes(cut)
    said.clear()
    got, path = opened()
    assert path.name == "i00300.pt" and got["iteration"] == 300 and any("i00300" in s for s in said), (path, said)
    aside = sorted(d.glob("latest.pt.bad-*"))
    assert len(aside) == 1 and aside[0].read_bytes() == cut and not (d / "latest.pt").exists(), names()
    save_ckpt(run, 301, b"new", 50, 4)  # the next save leaves it alone
    assert aside[0].read_bytes() == cut
    (d / "latest.pt").unlink()
    (d / "i00300.pt").write_bytes(b"")
    got, path = opened()
    assert path.name == "i00250.pt" and got["iteration"] == 250
    assert len(list(d.glob("i00300.pt.bad-*"))) == 1
    assert opened()[1].name == "i00250.pt", "latest.pt gone altogether: the backups still count"
    for p in d.glob("*.pt"):
        p.write_bytes(b"junk")
    before = names()
    try:
        opened()
        raise AssertionError("a run whose checkpoints are all broken would start again from nothing")
    except RuntimeError:
        pass
    assert names() == before, "with nothing to fall back on, nothing is renamed"

    # the errors torch really raises for files cut short, blanked or scribbled on are all taken for damage
    buf = io.BytesIO()
    torch.save({"iteration": 1, **{f"w{i}": torch.randn(40, 30) for i in range(8)}}, buf)
    good = buf.getvalue()
    rng = np.random.default_rng(5)
    bad = [good[:n] for n in (0, 1, 4, 100, len(good) // 2, len(good) - 1, len(good) - 100)] + [b"junk", bytes(len(good))]
    for _ in range(600):
        b = bytearray(good)
        at = int(rng.integers(len(good) - 3000, len(good))) if rng.random() < 0.5 else int(rng.integers(len(good)))
        n = len(b[at:at + int(rng.integers(1, 200))])
        b[at:at + n] = bytes(n) if rng.random() < 0.5 else rng.bytes(n)
        bad.append(bytes(b))
    seen = set()
    for b in bad:
        try:
            load(io.BytesIO(b))
        except Exception as e:
            assert damaged(e), f"{type(e).__name__}: {e}"
            seen.add(type(e).__name__)
    assert {"RuntimeError", "EOFError"} <= seen, seen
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


def check_fall_back(tmp: Path):
    """After a fall back nothing from the lost iterations counts, and no test is passed over."""
    run = tmp / "fell"
    league = League.__new__(League)
    league.root, league.dir, league.iteration = tmp, run, 50
    league.net = SimpleNamespace(flat=lambda: np.arange(4, dtype=np.float32))
    league.state = {"decisions": 999, "games": 99, "seconds": 9.0, "entropy0": 0.4, "turns0": 50, "stalling": 2, "alarms": []}
    write_atomic(run / "league.json", "{}")
    rows = [{"iteration": i, "decisions": 100 + i, "games": 10, "seconds": 2} for i in range(75)]
    rows.insert(40, {"iteration": 40, "decisions": 1, "games": 1, "seconds": 1})  # an iteration written twice: the last counts
    write_atomic(run / "metrics.jsonl", "".join(json.dumps(r) + "\n" for r in rows) + '{"iteration": 75, "deci')
    write_atomic(run / "learner" / "i00050.bin", "other weights")
    write_atomic(run / "champions" / "c001" / "weights.bin", "champion")
    write_atomic(run / "best.json", json.dumps({"name": "c001", "number": 1, "iteration": 75, "master": {"elo": 0}, "cells": []}))
    league.fall_back()
    kept = [json.loads(s) for s in (run / "metrics.jsonl").read_text().splitlines()]
    assert [r["iteration"] for r in kept] == list(range(50)) and kept[40]["decisions"] == 140
    lost = (run / "metrics.lost.jsonl").read_text().splitlines()
    assert len(lost) == 26 and lost[-1].startswith('{"iteration": 75')
    want = {"decisions": sum(100 + i for i in range(50)), "games": 500, "seconds": 100}
    state = json.loads((run / "state.json").read_text())
    assert {k: state[k] for k in want} == want and state["stalling"] == 0 and state["entropy0"] == 0.4, state
    assert rewind_metrics(run, 50) == want, "again: the same"
    assert league.weights_path(50).read_bytes() == np.arange(4, dtype=np.float32).tobytes()
    said = (run / "progress.md").read_text()
    assert "back at iteration 50" in said and "c001 is from iteration 75" in said
    assert rewind_metrics(tmp / "no-run", 5) == {}, "with no rows to go by, the totals stay"

    # the run comes to the lost champion's iteration again, with other weights: they are tested
    tests: list[str] = []

    def refused(out: Path, *_a, **_k):
        tests.append(out.name)
        return {"pooled": {"elo": -50, "eloLo": -80, "eloHi": -20, "games": 100}, "sprt": {"verdict": "reject"}, "issues": 0}

    league.run_eval = refused
    league.iteration = 75
    write_atomic(league.weights_path(75), "retrained")
    league.evaluate()
    verdict = json.loads((run / "eval" / "00075" / "verdict.json").read_text())
    assert tests == ["h2h.json"] and not verdict["pass"], (tests, verdict)
    # killed between the crowning and its verdict: the champion's own weights, nothing to test again
    shutil.rmtree(run / "eval")
    write_atomic(league.weights_path(75), "champion")
    league.evaluate()
    verdict = json.loads((run / "eval" / "00075" / "verdict.json").read_text())
    assert tests == ["h2h.json"] and verdict["pass"], (tests, verdict)
    print("fall back: ok")


def check_locks(tmp: Path):
    """One league a machine and one a folder, let go when the process ends however it ends."""
    name = f"Global\\WolLeagueCheck{os.getpid()}"
    folder = tmp / "locked"
    folder.mkdir()
    for take in (lambda: procs.machine_lock(name), lambda: procs.folder_lock(folder)):
        mine = take()
        try:
            take()
            raise AssertionError("taken twice")
        except procs.Held:
            pass
        mine.release()
        take().release()
    # held by another process, which is then killed
    code = ("import sys, time; from pathlib import Path; from wolml import procs; "
            "a = procs.machine_lock(sys.argv[1]); b = procs.folder_lock(Path(sys.argv[2])); print('held', flush=True); time.sleep(60)")
    other = subprocess.Popen([sys.executable, "-c", code, name, str(folder)], cwd=CODE / "ml", stdout=subprocess.PIPE, text=True)
    try:
        assert other.stdout.readline().strip() == "held"
        for take in (lambda: procs.machine_lock(name), lambda: procs.folder_lock(folder)):
            try:
                take()
                raise AssertionError("two processes hold it")
            except procs.Held:
                pass
    finally:
        other.kill()
        other.wait()
        other.stdout.close()
    # (the venv's python.exe is a launcher; the interpreter under it goes a moment after it, long before its sleep ends)
    for attempt in range(100):
        try:
            procs.machine_lock(name).release()
            procs.folder_lock(folder).release()
            break
        except procs.Held:
            assert attempt < 99, "still held ten seconds after the process was killed"
            time.sleep(0.1)

    # a league that can't have both starts nothing and writes nothing
    was, procs.MACHINE_LOCK = procs.MACHINE_LOCK, name
    try:
        args = SimpleNamespace(root=str(tmp / "lr"), run="r", config=None)
        run = tmp / "lr" / "sim-out" / "ml" / "r"
        run.mkdir(parents=True)
        for take, left in ((lambda: procs.machine_lock(), []), (lambda: procs.folder_lock(run), ["league.lock"])):
            other_league = take()
            try:
                League(args)
                raise AssertionError("a second league started")
            except procs.Held:
                pass
            assert sorted(p.name for p in run.iterdir()) == left
            other_league.release()
        procs.machine_lock().release()  # the refused league let go of the machine's
    finally:
        procs.MACHINE_LOCK = was
    print("locks: ok")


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


def check_gates():
    a = [[2, 0, 1.0], [2, 1, 0.0], [4, 0, 0.5], [4, 1, 0.0], [5, 9, 1.0]]
    b = [[4, 1, 0.0], [2, 0, 0.0], [4, 0, 0.25], [2, 1, 0.0]]
    r = paired(a, b)
    # in fair shares: +2, 0, +1, 0; the game only one side finished is left out
    assert r["pairs"] == 4 and abs(r["mean"] - 0.75) < 1e-9, r
    sd = float(np.std([2, 0, 1, 0], ddof=1))
    assert abs(r["sd"] - sd) < 1e-9 and abs((r["hi"] - r["lo"]) / 2 - 1.96 * sd / 2) < 1e-9
    assert r["cells"] == {"2": {"pairs": 2, "mean": 1.0}, "4": {"pairs": 2, "mean": 0.5}}
    same = paired(a, a)
    assert same["pairs"] == 5 and same["mean"] == 0 and same["lo"] == 0
    assert field_refusal(same, -0.005, -0.2) is None, "no worse passes"
    reading = lambda mean, half, n=600: {"pairs": n, "mean": mean, "lo": mean - half, "hi": mean + half}
    assert field_refusal(reading(0.0, 0.17), -0.005, -0.2) is None
    assert "against the field" in field_refusal(reading(-0.01, 0.17), -0.005, -0.2)
    assert field_refusal(reading(0.05, 0.3), -0.005, -0.2), "far noisier than a full test"
    assert "only 1" in field_refusal(reading(1, 0, 1), -0.005, -0.2)
    assert paired([], [])["pairs"] == 0
    print("paired field test: ok")


def toy_league(tmp: Path, name: str) -> League:
    """A league as far as its tests and reports need one: a run folder under its root, champions c000 and c001."""
    league = League.__new__(League)
    league.root = tmp / name
    league.dir = league.root / "sim-out" / "ml" / "r"
    league.iteration = 100
    league.meta = SimpleNamespace(feature_version=4)
    league.state = {"alarms": [], "letter": "F"}
    league.reports = Reports(league)
    league.said = []
    league.status = lambda *a, **k: None
    write_atomic(league.dir / "league.json", "{}")
    for number, name in enumerate(("c000", "c001")):
        d = league.dir / "champions" / name
        write_atomic(d / "weights.bin", f"weights of {name}")
        write_atomic(d / "manifest.json", json.dumps({"iteration": 50 * number, "featureVersion": 4}))
        write_atomic(d / "report.md", f"# {name}\n")
    write_atomic(league.dir / "best.json", json.dumps({"name": "c001", "number": 1, "iteration": 50, "master": {"elo": 0}, "peak": 0, "cells": []}))
    write_atomic(league.weights_path(100), "the learner")
    for model in ("vp.json", "attack.json"):
        write_atomic(league.root / "models" / model, model)
    return league


OLD = ["x:m=models/vp.json,as=vp6", "x:m=models/attack.json,as=attack5"]


def check_field_test(tmp: Path):
    """Head to head, then the field, then Master: who is asked, and what refuses."""
    assert missing_model(tmp, "x:m=nowhere.json,as=a") == "nowhere.json"
    assert missing_model(tmp, "x:m=shipped") is None and missing_model(tmp, "net:nowhere.bin") is None
    league = toy_league(tmp, "field")
    eval_cfg = {"field": {"others": [*OLD, "x:m=models/gone.json,as=gone"]}}
    write_atomic(league.dir / "league.json", json.dumps({"eval": eval_cfg}))
    asked: list = []
    gain = {"cand": 0.5}
    broken = {"how": None}

    def run_eval(out: Path, cand, vs, players, games, extra=(), seed=None):
        asked.append((out.name, vs, tuple(extra), seed))
        if broken["how"] and out.name.startswith("field-"):
            raise broken["how"]
        share = gain["cand"] if out.name == "field-cand.json" else 0.5
        return {"pooled": {"elo": 40, "eloLo": 10, "eloHi": 70, "games": 600}, "sprt": {"verdict": "accept"}, "issues": 0, "table": "t",
                "cells": [], "per": [[2, g, share] for g in range(600)]}

    crowned: list = []
    league.run_eval = run_eval
    league.master_eval = lambda *a: asked.append(("master.json",)) or {"pooled": {"elo": 0, "games": 100}, "cells": [], "issues": 0}
    league.crown = lambda number, weights, folder, m, lines: crowned.append((number, "\n".join(lines)))

    def test(k: int) -> dict:
        asked.clear()
        league.iteration = k
        write_atomic(league.weights_path(k), f"learner {k}")
        league.evaluate()
        return json.loads((league.dir / "eval" / f"{k:05d}" / "verdict.json").read_text())

    v = test(100)
    assert [a[0] for a in asked] == ["h2h.json", "field-cand.json", "field-champ.json", "master.json"], asked
    assert v["pass"] and crowned[0][0] == 2 and v["field"]["pairs"] == 600 and "## Against the field" in crowned[0][1], v
    field = asked[1][1]
    # c000 is both the champion before and the starting net: once
    assert [s.split(",as=")[1] for s in field] == ["champ", "prev", "vp6", "attack5"] and asked[2][1] == field, field
    assert asked[1][3] == asked[2][3] == 500_100 and asked[1][2] == ("--per",), "the same deals"
    assert "field test without x:m=models/gone.json" in (league.dir / "progress.md").read_text()
    assert league.field_specs(league.dir / "eval" / "00100", tmp / "other.bin", {"number": 7}, {"others": []}) == field, "written once"
    gain["cand"] = 0.4
    v = test(125)
    assert not v["pass"] and "against the field" in v["reasons"][0] and [a[0] for a in asked][-1] == "field-champ.json", (v, asked)
    broken["how"] = RuntimeError("node ended 1")
    v = test(150)
    assert not v["pass"] and "the field test failed" in v["reasons"][0] and league.state["alarms"][-1].startswith("i150: the field test failed"), v
    broken["how"] = Paused()
    try:
        test(175)
        raise AssertionError("a pause was taken for a failed test")
    except Paused:
        assert not (league.dir / "eval" / "00175" / "verdict.json").exists()
    broken["how"] = None
    write_atomic(league.dir / "league.json", json.dumps({"eval": {"field": {"enabled": False}}}))
    assert test(200)["pass"] and [a[0] for a in asked] == ["h2h.json", "master.json"], asked
    print("field test in the league: ok")


def check_reports(tmp: Path):
    league = toy_league(tmp, "reports")
    write_atomic(league.dir / "league.json", json.dumps({"yardstick": {"field_init": ["c000", *OLD], "every": 100}}))
    ran: list[str] = []

    def run_eval(out: Path, cand, vs, players, games, extra=(), seed=None):
        ran.append(f"eval {cand.split(',')[0].rsplit('/', 1)[1]} seed {seed} field {len(vs)}")
        result = {"pooled": {"games": 800, "elo": len(ran), "eloLo": -9, "eloHi": 9}, "cells": [{"players": 2, "games": 800, "elo": 1.0, "share": 0.5}], "issues": 0}
        write_atomic(out, json.dumps(result))
        return result

    def node(args: list[str], log: Path):
        ran.append(args[0])
        opt = {args[i]: args[i + 1] for i in range(1, len(args) - 1) if args[i].startswith("--")}
        out = league.root / opt["--out"]
        if args[0] == "discover":
            write_atomic(out, json.dumps([{"id": f"c{i}", "name": f"Card {i}", "seats": 50, "lift": 0.3 - i / 100} for i in range(40)]))
        elif "--trend" in opt:
            write_atomic(out, "trend")
        else:
            ran[-1] = f"habits {opt['--cand'].split('/')[-2]} {'prev ' if '--prev' in opt else ''}{'base' if '--base' in opt else ''}".strip()
            write_atomic(out / "habits.md", "| a table |\n")
            write_atomic(out / "habits.json", json.dumps({"games": 400, "errors": 0, "sums": {}}))

    league.run_eval, league.node = run_eval, node
    cfg = league.config()
    league.reports.run(cfg)
    played = "eval cand.bin seed 777001 field 3"
    # the first champion's checklist stands beside the one before it, which is c000: one column
    assert ran == [played, "discover", "habits c000", "habits", played, "discover", "habits c001 prev", "habits", played, "discover"], ran
    rows = read_jsonl(league.dir / "yardstick.jsonl")
    assert [(r["who"], r["name"]) for r in rows] == [("champion", "c000"), ("champion", "c001"), ("learner", "i00100")], rows
    assert not (league.dir / "yardstick" / "runs").exists(), "the games are dropped once counted"
    made = json.loads((league.dir / "yardstick.json").read_text())
    assert made["names"] == ["c000", "vp6", "attack5"] and all("sim-out/ml/r/yardstick/" in s for s in made["field"]), made
    assert (league.dir / "yardstick" / "vp6.json").read_text() == "vp.json" and (league.dir / "yardstick" / "c000.bin").read_text() == "weights of c000"
    md = (league.dir / "yardstick.md").read_text()
    assert "| F1 (c001) | 50 |" in md and "| learner i00100 | 100 |" in md and "## Cards (F1 (c001))" in md and "Card 0" in md and "Card 39" in md, md
    report = (league.dir / "champions" / "c001" / "report.md").read_text()
    assert report.count("## Yardstick") == 1 and report.count("## Habits") == 1 and "| a table |" in report
    assert [r["label"] for r in read_jsonl(league.dir / "habits.jsonl")] == ["F0 (c000)", "F1 (c001)"] and (league.dir / "habits-trend.md").read_text() == "trend"
    assert not (league.dir / "habits-trend.tmp.jsonl").exists()
    before = list(ran)
    league.reports.run(cfg)
    assert ran == before, "nothing is due twice"
    # killed after a checklist was written and before it was filed: filed, not played again
    write_atomic(league.dir / "habits.jsonl", "")
    league.reports.run(cfg)
    assert ran[len(before):] == ["habits", "habits"] and (league.dir / "champions" / "c001" / "report.md").read_text() == report, ran[len(before):]
    # weights measured before are not played again
    league.iteration = 200
    write_atomic(league.weights_path(200), "weights of c001")
    ran.clear()
    league.reports.run(cfg)
    assert ran == [] and read_jsonl(league.dir / "yardstick.jsonl")[-1]["name"] == "i00200", ran
    # falling back takes the later learner rows away, champions' and the row of the iteration itself stay
    assert rewind_yardstick(league.dir, 100) == 1
    league.reports.yardstick_md()
    assert [r["name"] for r in read_jsonl(league.dir / "yardstick.jsonl")] == ["c000", "c001", "i00100"]
    assert "i00200" not in (league.dir / "yardstick.md").read_text() and "i00200" in (league.dir / "yardstick.lost.jsonl").read_text()
    # one that fails is an alarm, leaves nothing behind and isn't tried again; the others still run; a pause comes through
    league.iteration = 300
    write_atomic(league.weights_path(300), "newer")

    def failing(out: Path, *a, **k):
        write_atomic(out.parent / "rows.jsonl", "half")
        raise RuntimeError("node ended 1")

    league.run_eval = failing
    league.reports.run(cfg)
    assert "yardstick i00300 failed" in league.state["alarms"][-1] and not list((league.dir / "yardstick" / "runs").glob("*"))
    n = len(league.state["alarms"])
    league.reports.run(cfg)
    assert len(league.state["alarms"]) == n
    league.reports = Reports(league)

    def paused(*a, **k):
        raise Paused

    league.run_eval = paused
    try:
        league.reports.run(cfg)
        raise AssertionError("a pause was swallowed")
    except Paused:
        pass
    # a field that can't be had whole is no field: an old net unpatched, or a file gone
    for name, entries, want in (("v3", ["net:old/weights.bin,as=old"], "feature version 3"), ("gone", ["x:m=models/gone.json,as=g"], "no model file"),
                                ("same", ["c000", "c000"], "two of the field")):
        other = toy_league(tmp, name)
        write_atomic(other.root / "old" / "weights.bin", "v3")
        write_atomic(other.root / "old" / "manifest.json", json.dumps({"featureVersion": 3}))
        try:
            other.reports.yardstick_field(merged(DEFAULTS, {"yardstick": {"field_init": entries}}))
            raise AssertionError(name)
        except (ValueError, FileNotFoundError) as e:
            assert want in str(e), e
        assert not (other.dir / "yardstick.json").exists()
    print("yardstick and habits reports: ok")


def main():
    base = CODE / "sim-out" / "ml"
    base.mkdir(parents=True, exist_ok=True)
    tmp = Path(tempfile.mkdtemp(prefix="test-league-", dir=base))
    try:
        check_write_atomic(tmp)
        check_checkpoints(tmp)
        check_rewind(tmp)
        check_fall_back(tmp)
        check_locks(tmp)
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
        check_gates()
        check_field_test(tmp)
        check_reports(tmp)
        check_priority()
        print("all league checks passed")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
