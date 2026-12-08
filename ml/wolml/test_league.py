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

from . import caretaker, procs, reports, tapes
from . import league as looping
from .engines import summary as engines_summary
from .gates import field_refusal, paired
from .league import CODE, DEFAULTS, SPEED_FIRST, League, NodeRun, Paused, boosted, lr_scale, merged, missing_model, meta_changes, refused_streak, sha, speed_check, with_set
from .model import Meta, WolNet
from .order import costs_of, longest_first
from .patch import apply as apply_patch
from .ppo import PpoConfig, gae, log_odds, losses, normalise, optimisers, prepare, train
from .practice import practice_row, practice_tasks
from .reports import Reports
from .rivals import DEFAULTS as RIVALS, Rivals, discovery, elo_between, next_style, offered, settings, stale, style_name, unseated
from .saves import copy_atomic, damaged, load_ckpt, read_jsonl, rewind, rewind_metrics, rewind_yardstick, rotate_log, save_ckpt, thin_snaps, write_atomic
from .shards import PER_DECISION, PER_OPTION, PER_TOKEN, Data, segment_log_softmax
from .surgery import pad, surgery

CONFIGS = Path(__file__).parent / "configs"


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
             "eval/00050/verdict.json", "eval/00075/verdict.json", "eval/c000/master.json", "snap/i00040.bin", "snap/i00050.bin", "snap/i00070.bin", "champions/c001/weights.bin"]
    for f in files:
        write_atomic(run / f, "x")
    gone = rewind(run, 50)
    left = sorted(p.relative_to(run).as_posix() for p in run.rglob("*") if p.is_file())
    assert left == sorted(["learner/i00050.bin", "ckpt/latest.pt", "ckpt/i00050.pt", "iter/00049/status.json", "iter/00049.plan.json",
                           "eval/00050/verdict.json", "eval/c000/master.json", "snap/i00040.bin", "snap/i00050.bin", "champions/c001/weights.bin"]), (left, gone)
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


def check_finish(tmp: Path):
    """A kill anywhere in the end of an iteration loses neither its row nor its totals, nor counts them twice."""
    run = tmp / "finish"
    league = League.__new__(League)
    league.root, league.dir, league.iteration = tmp, run, 0
    write_atomic(run / "league.json", "{}")
    league.state = {"decisions": 0, "games": 0, "seconds": 0.0, "alarms": []}
    row = lambda i: {"iteration": i, "decisions": 100 + i, "games": 10, "seconds": 2}
    rows = lambda: [r["iteration"] for r in read_jsonl(run / "metrics.jsonl")]
    total = lambda n: {"decisions": sum(100 + i for i in range(n)), "games": 10 * n, "seconds": 2 * n}
    totals = lambda: {k: league.state[k] for k in ("decisions", "games", "seconds")}
    league.tally()
    assert totals() == total(0) and not (run / "metrics.jsonl").exists()
    on_disk: list = []
    league.checkpoint = lambda: on_disk.append(rows())
    for i in range(3):
        league.finish(row(i))
    assert on_disk == [[0], [0, 1], [0, 1, 2]] and totals() == total(3), (on_disk, totals())

    def killed():
        raise KeyboardInterrupt

    # killed before the checkpoint: the iteration is to be done again, and its row goes
    league.checkpoint = killed
    try:
        league.finish(row(3))
        raise AssertionError("no kill")
    except KeyboardInterrupt:
        pass
    assert rows() == [0, 1, 2, 3] and totals() == total(3)
    league.iteration = 3
    league.tally()
    assert rows() == [0, 1, 2] and totals() == total(3)
    assert [r["iteration"] for r in read_jsonl(run / "metrics.lost.jsonl")] == [3]
    # killed after the checkpoint, before the totals were saved: they are added up again
    write_atomic(run / "metrics.jsonl", "".join(json.dumps(row(i)) + "\n" for i in range(4)))
    league.iteration = 4
    league.tally()
    assert rows() == [0, 1, 2, 3] and totals() == total(4)
    assert {k: json.loads((run / "state.json").read_text())[k] for k in total(4)} == total(4)
    # a row half written
    with open(run / "metrics.jsonl", "a", encoding="utf-8") as f:
        f.write('{"iteration": 4, "deci')
    league.tally()
    assert rows() == [0, 1, 2, 3] and (run / "metrics.jsonl").read_text().endswith("}\n") and totals() == total(4)
    print("the end of an iteration: ok")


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
    for table in ("eval", "ppo", "practice", "rivals", "yardstick", "habits", "saves", "shake", "tapes", "overlap"):
        assert merged({table: {"a": 1, "b": 2}}, {table: {"b": 3}})[table] == {"a": 1, "b": 3}, table
    assert merged(DEFAULTS, {"decisions": 5})["overlap"] == {"enabled": True}, "a league.json written before the overlap has it on"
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
    league.state = {"letter": "B"}
    league.config = lambda: {"label_from": 11}
    assert league.label("c001", 1) == "B12 (c001)", "a run from B11 goes on from it"
    del league.config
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
    # version 4 to 5: Wg (out x in) grows from 144 inputs to 176, the new columns zero, everything else in place
    v5 = [["W1", [3, 5]], ["Wg", [4, 176]], ["bg", [4]], ["Bn", [3, 12]], ["wob", [1]]]
    grown = pad(flat, v5)
    assert grown.size == flat.size + 4 * 32
    wg = grown[15:15 + 4 * 176].reshape(4, 176)
    assert np.array_equal(wg[:, :144], flat[15:15 + 576].reshape(4, 144)) and not wg[:, 144:].any()
    assert np.array_equal(grown[:15], flat[:15]) and np.array_equal(grown[15 + 704:], flat[15 + 576:])
    for wrong in (flat[:-1], grown):
        try:
            pad(wrong, v5)
            raise AssertionError("a net that isn't version 4 was padded")
        except ValueError:
            pass
    print("surgery: ok")


def check_with_set():
    """--set and --pool reach the commands that play games, only those, once, and War of Light's are as they were."""
    assert with_set(["actors", "--plan", "p"], "wol") == ["actors", "--plan", "p"]
    assert with_set(["eval", "x"], "base") == ["eval", "x", "--set", "base"]
    assert with_set(["actors", "--plan", "p"], "wol", "balanced") == ["actors", "--plan", "p", "--pool", "balanced"]
    assert with_set(["habits", "--pool", "balanced"], "wol", "balanced") == ["habits", "--pool", "balanced"]
    assert with_set(["style", "--rows", "r"], "wol", "balanced") == ["style", "--rows", "r"]
    assert with_set([], "wol", "balanced") == []
    cfg = merged(DEFAULTS, json.loads((CONFIGS / "ppo7b.json").read_text(encoding="utf-8")))
    assert cfg["pool"] == "balanced" and cfg["set"] == "wol" and DEFAULTS["pool"] == "wol"
    print("with_set: ok")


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


def check_ppo_lagged():
    """Games played by weights behind the learner's: each sampled decision weighs the learner's odds of the move over the
    player's, at most is_clip; forced and searched ones weigh 1, as ever."""
    net, behind = toy_net(), toy_net()
    with torch.no_grad():
        behind.wo += torch.linspace(-1, 1, behind.wo.numel())  # (a toy net's odds move with its last layer)
    rows = [row(i % 2, i % 3, float(i % 4 < 2), src=(0, 0, 0, 1, 2)[i % 5], game=i) for i in range(30)]
    data = toy_data(rows, behind)
    try:
        prepare(net, net, data, PpoConfig(), "cpu")
        raise AssertionError("games the learner's own weights didn't play passed without the player's")
    except RuntimeError:
        pass
    label = data.opt0[:-1] + data.cols["label"].astype(np.int64)
    prox, theirs = log_odds(net, data, "cpu")[0][label], log_odds(behind, data, "cpu")[0][label]
    sampled = data.cols["src"] == 0
    ratio = np.exp(prox - theirs)
    assert ratio[sampled].max() > 1.05 > 0.95 > ratio[sampled].min(), "the two nets differ"
    for clip in (2.0, 1.05):
        got = prepare(net, net, data, PpoConfig(is_clip=clip), "cpu", behaviour=behind)
        assert np.allclose(got["isw"][sampled], np.minimum(ratio[sampled], clip), rtol=1e-5) and (got["isw"][~sampled] == 1).all(), got["isw"]
        assert np.isclose(got["behaviour_kl"], (theirs - prox)[sampled].mean(), rtol=1e-4) and got["is_clipped"] == (ratio[sampled] > clip).mean(), got
        assert np.array_equal(got["old_lp"], log_odds(net, data, "cpu")[0]), "the clip is held against the learner's own odds"
    # the loss: the weight times the clipped term, and nothing else touched
    cfg = PpoConfig(ent=0.0, value=0.0)
    idx = np.arange(data.n)
    batch = data.batch(idx)
    b, at = batch[0], batch[1]
    old = torch.from_numpy(log_odds(net, data, "cpu")[0].copy())
    adv = torch.linspace(-1, 1, data.n)
    src = torch.from_numpy(data.cols["src"])
    isw = torch.from_numpy(got["isw"])
    loss = losses(net, batch, old, old, adv, cfg, 0.0, src, isw)[0]
    with torch.no_grad():
        lp = segment_log_softmax(net(b)[0] + b.opt_bias, b.opt_b, data.n)[at]
        r = torch.exp(lp - old[at])
        gain = isw * torch.minimum(r * adv, torch.clamp(r, 0.8, 1.2) * adv)
        gain = torch.where(src == 2, cfg.search_weight * lp, gain)
        assert torch.allclose(loss, -gain.mean()), (loss, -gain.mean())
    for who in (None, src):
        plain, ones = (losses(net, batch, old, old, adv, cfg, 0.05, who, w) for w in (None, torch.ones(data.n)))
        assert all(torch.equal(x, y) for x, y in zip(plain, ones)), "a weight of 1 is today's loss"
    # a net learning from its own games with itself given as the player's: the same iteration
    mine = toy_data(rows, net)
    runs = []
    for given in (False, True):
        a, anchor = toy_net(), toy_net()
        c = PpoConfig(minibatch=1024, epochs=3, lr=3e-3, kl_stop=1e9)
        opt, vopt = optimisers(a, c)
        m = train(a, anchor, opt, vopt, mine, c, 0.05, "cpu", behaviour=toy_net() if given else None)
        runs.append((a.flat(), m))
    (one, m1), (two, m2) = runs
    assert np.array_equal(one, two) and m2.pop("behaviour_kl") == 0 and m2.pop("is_clipped") == 0 and m1 == m2, (m1, m2)
    print("ppo: games played behind the learner are weighed by how much likelier it makes each move: ok")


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
    assert kinds == {"commander", "passive", "opening"}, "lessons there are none of, and look-ahead under a bundle older than it, are commander practice"
    assert {p["hero"] for p in seen if p["kind"] == "commander"} == set(lists["commanderHeroes"])
    assert {p["sv"] for p in seen if p["kind"] == "passive"} == set(lists["situations"])
    assert all(p["p"] == cfg["p"][p["kind"]] and (p.get("turns") == 2) == (p["kind"] == "opening") for p in seen)
    # look-ahead: its own settings, in smaller tasks, the same games at the same tables
    ahead = {**lists, "lookAhead": True}
    looked = [run(k, {"share": 1, "kinds": {"search": 1, "passive": 1}}, seed=k, ls=ahead) for k in range(5)]
    assert all(games(ts) == games(tasks) for ts in looked)
    mine = [t for ts in looked for t in ts if t["practice"]["kind"] == "search"]
    assert mine and all(t["practice"] == {"kind": "search", "p": 0.3, "worlds": 6, "top": 3, "most": 8} and t["to"] - t["from"] == 1 for t in mine)
    assert all(t["to"] - t["from"] == 5 for ts in looked for t in ts if t["practice"]["kind"] == "passive")
    # the kinds still share the games as their weights say, however small look-ahead's tasks are
    played = {kind: sum(t["to"] - t["from"] for ts in looked for t in ts if t["practice"]["kind"] == kind) for kind in ("search", "passive")}
    assert len(mine) == played["search"] and 0.35 < played["search"] / sum(played.values()) < 0.65, played
    lesson = {"hero": "h11", "cards": ["a", "b"]}
    only = run(over={"share": 1, "kinds": {"user": 1}}, lessons=[lesson])
    assert all(t["practice"] == {"kind": "user", "p": cfg["p"]["user"], **lesson} for t in only)
    # the base set: hero practice through hero_list; a kind with no commanders to fall back on stays a plain game
    base = {"heroes": ["batman", "flash"], "commanderHeroes": [], "situations": [], "engines": [], "lookAhead": True, "heroPractice": True}
    hp = [t for k in range(6) for t in run(k, {"share": 1, "kinds": {"hero": 1}, "hero_list": ["batman", "batman", "flash"]}, seed=k, ls=base)]
    assert games(hp) == sorted(games(tasks) * 6) and all(t["practice"]["kind"] == "hero" and t["practice"]["p"] == cfg["p"]["hero"] for t in hp)
    picks = [t["practice"]["hero"] for t in hp]
    assert 0.55 < picks.count("batman") / len(picks) < 0.8, picks.count("batman") / len(picks)
    plain = run(over={"share": 1, "kinds": {"passive": 1}}, ls=base)
    assert games(plain) == games(tasks) and not any("practice" in t for t in plain)
    assert not any("practice" in t for t in run(over={"share": 1, "kinds": {"hero": 1}}, ls={**base, "heroPractice": False}))
    # a small share of a few tasks still comes up, about that often
    few = sum(sum("practice" in t for t in practice_tasks(np.random.default_rng(s), tasks[:3], {**cfg, "share": 0.1}, 0, lists)) for s in range(2000)) / 2 / 2000
    assert 0.27 < few < 0.33, few
    # the league's plan: the same line-ups as without practice, the same every time it is asked
    league = League.__new__(League)
    league.root = league.dir = tmp / "planner"
    league.rivals, league.warned = Rivals(league), set()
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
    # look-ahead tasks lead the plan; the rest still go round the counts
    write_atomic(league.meta_dir / "meta.json", json.dumps(ahead))
    planned = league.plan(3, merged(DEFAULTS, {"practice": {"share": 0.5, "kinds": {"search": 1, "opening": 1}}}))["tasks"]
    first = [t.get("practice", {}).get("kind") == "search" for t in planned]
    assert any(first) and first == sorted(first, reverse=True) and games(planned) == games(without["tasks"])
    rest = [(t["from"], t["players"]) for t, s in zip(planned, first) if not s]
    assert rest == sorted(rest)
    assert practice_row({"games": 200, "practice": {"passive": {"games": 10, "share": 4}}}) == {"passive": {"games": 10, "share": 0.05, "win": 0.4}}
    assert practice_row({"games": 200}) == {}
    # engine practice: the engines in turn, with its own p and turns; commander practice under a bundle that lists none
    engines = {**lists, "engines": ["madness", "mill", "dredge"]}
    mine = {"share": 1, "kinds": {"engine": 1}}
    made = [t["practice"] for t in run(1, mine, ls=engines)]
    assert [p["engine"] for p in made[:4]] == ["mill", "dredge", "madness", "mill"], made[:4]
    assert all(p == {"kind": "engine", "p": 0.5, "engine": p["engine"], "turns": 6} for p in made)
    assert games(run(1, mine, ls=engines)) == games(tasks) and {t["practice"]["kind"] for t in run(1, mine)} == {"commander"}
    # the win in fair shares too, from a bundle that counts it
    row = practice_row({"games": 200, "practice": {"engine:mill": {"games": 10, "share": 4, "fair": 12.5}}})
    assert row == {"engine:mill": {"games": 10, "share": 0.05, "win": 0.4, "fair": 1.25}}, row
    print("practice tasks: ok")


def check_order(tmp: Path):
    """What the actors' workers are handed first (order.py), with the last step's costs and without."""
    task = lambda n, at, size=10, kind=None: {"players": n, "from": at, "to": at + size, "lineup": ["learner"] * n, **({"practice": {"kind": kind}} if kind else {})}
    tasks = [task(5, 10, 5, "engine"), task(2, 10), task(2, 20, 1, "search"), task(5, 0), task(3, 0, 5, "opening"), task(2, 0), task(4, 0, 1, "search")]
    names = lambda ts: [(t.get("practice", {}).get("kind", "plain"), t["players"], t["from"]) for t in ts]
    ahead = [("search", 4, 0), ("search", 2, 20)]
    # none: round the counts, as it always was
    assert names(longest_first(tasks, {})) == [*ahead, ("plain", 2, 0), ("opening", 3, 0), ("plain", 5, 0), ("plain", 2, 10), ("engine", 5, 10)]
    # longest first by games × what one took; engine practice, not seen, as a plain game at its table
    costs = {"plain/2p": 100, "plain/5p": 400, "opening/3p": 1000, "search/2p": 90_000, "search/4p": 1}
    assert names(longest_first(tasks, costs)) == [*ahead, ("opening", 3, 0), ("plain", 5, 0), ("engine", 5, 10), ("plain", 2, 0), ("plain", 2, 10)]
    # a table size not seen at all: the average game
    assert names(longest_first([task(2, 0), task(3, 0), task(5, 0)], {"plain/2p": 100, "plain/5p": 500})) == [("plain", 5, 0), ("plain", 3, 0), ("plain", 2, 0)]
    assert sorted(names(tasks)) == sorted(names(longest_first(tasks, costs))) and tasks[0] == task(5, 10, 5, "engine"), "the tasks themselves are left alone"
    status = tmp / "order" / "status.json"
    assert costs_of(status) == {}
    for text in ('{"state": "do', '{"state": "done"}', "[]", '{"costs": null}'):
        write_atomic(status, text)
        assert costs_of(status) == {}, text
    write_atomic(status, json.dumps({"state": "done", "costs": costs}))
    assert costs_of(status) == costs

    # the league's plan goes by the iteration before it, and holds the same tasks either way
    league = rival_league(tmp, "ordered", {"every": 1000, "decisions": 4000})
    cfg = merged(league.config(), {"decisions": 100_000, "practice": {"share": 0}})
    before = league.plan(100, cfg)["tasks"]
    assert [(t["from"], t["players"]) for t in before] == sorted((t["from"], t["players"]) for t in before)
    slow = {f"plain/{n}p": ms for n, ms in ((2, 1), (3, 1), (4, 1), (5, 10_000))}
    write_atomic(league.dir / "iter" / "00099" / "status.json", json.dumps({"state": "done", "costs": slow}))
    after = league.plan(100, cfg)["tasks"]
    key = lambda t: (t["players"], t["from"])
    assert sorted(before, key=key) == sorted(after, key=key)
    fives = sum(t["players"] == 5 for t in after)
    assert fives and [t["players"] for t in after[:fives]] == [5] * fives, [t["players"] for t in after]
    # a rival's step goes by its own step before
    rec = {"slot": "ra", "kind": "style", "style": None, "steps": 3}
    out = league.rivals.folder("ra") / "iter" / "00003"
    planned = lambda: league.rivals.plan(rec, cfg, settings(cfg), 100, out)["tasks"]
    before = planned()
    assert [(t["from"], t["players"]) for t in before] == sorted((t["from"], t["players"]) for t in before)
    write_atomic(out.with_name("00002") / "status.json", json.dumps({"state": "done", "costs": slow}))
    after = planned()
    assert after[0]["players"] == 5 and sorted(before, key=key) == sorted(after, key=key)
    print("task order: ok")


# ── playing ahead: iterate() with stand-in actors that play the plan's games with the toy net it names ──

class Actors:
    """What League.node_start gives back, for actors that play nothing real. `how` is the way they end: None (done),
    "exit" (the process fails), "failed" or "stopped" (that state), "errors" (done, with too many chunks failed).
    `while_playing` is called while the league waits for them; they stop, as the real ones do, on a STOP in their folder."""

    def __init__(self, league: League, args: list[str], events: list, how: str | None, while_playing=None):
        assert args[0] == "actors" and args[1] == "--plan" and args[3] == "--workers", args
        self.league, self.events, self.how, self.while_playing = league, events, how, while_playing
        self.plan_path = league.root / args[2]
        self.plan = json.loads(self.plan_path.read_text())
        self.out = league.root / self.plan["out"]
        self.polls = 0
        events.append(("start", self.plan["iter"], Path(self.plan["weights"]).stem))

    def running(self) -> bool:
        self.polls += 1
        if self.polls == 1 and self.while_playing:
            self.while_playing()
        return self.polls < 3 and not (self.out / "STOP").exists()

    def wait(self):
        self.events.append(("wait", self.plan["iter"]))
        net = toy_net()
        net.load_flat(np.fromfile(self.league.root / self.plan["weights"], dtype="<f4"))
        rng = np.random.default_rng(self.plan["iter"])
        rows = [row(int(rng.integers(2)), int(rng.integers(3)), float(rng.integers(2)), game=i // 4, turn=i % 4) for i in range(200)]
        write_shard(self.out / "traj" / "a.wls", toy_data(rows, net))
        write_atomic(self.out / "cards.bin", "cards")
        state = "stopped" if (self.out / "STOP").exists() or self.how == "stopped" else "failed" if self.how == "failed" else "done"
        costs = {f"plain/{n}p": 10_000 if n == 5 else 1 for n in (2, 3, 4, 5)}
        write_atomic(self.out / "status.json", json.dumps({
            "state": state, "planSha": sha(self.plan_path), "weightsSha": sha(self.league.root / self.plan["weights"]), "games": 50, "turnsPerGame": 40,
            "errors": 99 if self.how == "errors" else 0, "issues": {}, "fallbacks": 0, "decisionsPerSec": 1000, "seconds": 7, "costs": costs,
            "byPlayers": {"2": {"games": 50, "share": 25.0, "seats": 1}}, "byBot": {"learner": {"seats": 100, "share": 50.0}}}))
        if self.how == "exit":
            raise RuntimeError("node actors ended 1")

    def kill(self):
        self.events.append(("kill", self.plan["iter"]))


def ahead_league(tmp: Path, name: str, **over) -> tuple[League, list, dict]:
    """A league that can iterate on the CPU, at iteration 100: it, what its actors and trainer did, and how the actors
    of an iteration yet to start are to behave (`next_[k]`: (how, while_playing))."""
    league = rival_league(tmp, name, {})
    write_atomic(league.dir / "meta" / "cards.bin", "cards")
    write_atomic(league.dir / "league.json", json.dumps({"rivals": {"enabled": False}, "seats": {"learner": 1, "snapshot": 1}, "ppo": {"minibatch": 64, "lr": 3e-3},
                                                         "decisions": 100_000, "warmup": 0, "snapshot_every": 1000, **over}))
    league.state.update({"decisions_per_seat": 200.0, "card_hash": sha(league.dir / "meta" / "cards.bin"), "decisions": 0, "games": 0, "seconds": 0.0,
                         "entropy0": None, "turns0": None, "commit": "0" * 40})
    league.net, league.anchor = toy_net(5), toy_net(5)
    league.opt, league.value_opt = optimisers(league.net, PpoConfig(**league.config()["ppo"]))
    events: list = []
    next_: dict = {}

    def node_start(args, log):
        k = json.loads((league.root / args[2]).read_text())["iter"]
        how, while_playing = next_.pop(k, (None, None))
        if how == "unstartable":
            raise OSError("no node")
        return Actors(league, args, events, how, while_playing)

    league.node_start = node_start
    return league, events, next_


def check_overlap(tmp: Path):
    real = looping.train
    now: dict = {}

    def watched(*a, behaviour=None, **kw):
        learner = now["league"].dir / "learner"
        name = None if behaviour is None else next(p.stem for p in sorted(learner.glob("i*.bin")) if p.read_bytes() == behaviour.flat().tobytes())
        now["events"].append(("train", name))
        if now["boom"]:
            raise now["boom"]
        return real(*a, behaviour=behaviour, **kw)

    def made(name: str, **over):
        league, events, next_ = ahead_league(tmp, name, **over)
        now.update(league=league, events=events, boom=None)
        return league, events, next_

    def one(league: League, events: list) -> list:
        events.clear()
        league.iterate()
        return list(events)

    rows = lambda league: read_jsonl(league.dir / "metrics.jsonl")
    plan = lambda league, k: json.loads(league.games(k)[1].read_text())
    # (a toy net's value head explains nothing, which has an alarm of its own)
    alarms = lambda league: [a for a in league.state["alarms"] if "value head" not in a]
    folders = lambda league: sorted(p.name for p in (league.dir / "iter").iterdir())
    settings_of = lambda league: json.loads((league.dir / "league.json").read_text())
    change = lambda league, **over: write_atomic(league.dir / "league.json", json.dumps({**settings_of(league), **over}))
    # an iteration that plays its own games afresh, by its own weights, before anything else
    own = lambda k: [("start", k, f"i{k:05d}"), ("wait", k)]
    looping.train = watched
    try:
        # on: the next games start before learning, by the weights that play now, and are played once
        league, events, _ = made("ahead-on")
        got = one(league, events)
        assert got == [*own(100), ("start", 101, "i00100"), ("train", None), ("wait", 101)], got
        assert plan(league, 101)["weights"].endswith("learner/i00100.bin") and plan(league, 101)["iter"] == 101
        fives = [t["players"] == 5 for t in plan(league, 101)["tasks"]]
        assert any(fives) and fives == sorted(fives, reverse=True), "ordered by what iteration 100's games took"
        got = one(league, events)
        assert got == [("start", 102, "i00101"), ("train", "i00100"), ("wait", 102)], got
        first, second = rows(league)
        assert first["overlap"] is True and first["wait_s"] >= 0 and first["act_s"] == 7 and "behaviour_kl" not in first, first
        assert second["overlap"] is True and second["behaviour_kl"] != 0 and 0 <= second["is_clipped"] <= 1, second
        assert second["first_batch"]["approx_kl"] < 1e-5, "the clip is held against the learner's own weights"
        said = (league.dir / "progress.md").read_text(encoding="utf-8")
        assert said.count("(acting 7 s, learning ") == 2 and "beside it, waited " in said, said
        assert not alarms(league), alarms(league)
        assert json.loads((league.dir / "state.json").read_text())["decisions_per_seat"] == 200.0
        # only finished iterations are counted when the old games are cleared away
        got = one(league, events)
        assert got == [("start", 103, "i00102"), ("train", "i00101"), ("wait", 103)], got
        assert folders(league) == ["00101", "00101.plan.json", "00102", "00102.plan.json", "00103", "00103.plan.json"], folders(league)
        # the weights the next learning is held against stay, however few are kept
        change(league, keep_weights=1)
        one(league, events)
        assert sorted(p.stem for p in (league.dir / "learner").glob("i*.bin")) == ["i00103", "i00104"]
        assert ("train", "i00103") in one(league, events), events

        # off: exactly the calls and the row there always were
        league, events, _ = made("ahead-off", overlap={"enabled": False})
        for k in (100, 101):
            got = one(league, events)
            assert got == [*own(k), ("train", None)], got
        assert all(not {"overlap", "wait_s", "behaviour_kl", "is_clipped"} & set(r) for r in rows(league)), rows(league)
        said = (league.dir / "progress.md").read_text(encoding="utf-8")
        assert "beside it" not in said and " s + " in said and folders(league) == ["00100", "00100.plan.json", "00101", "00101.plan.json"]

        # switched off with games already played ahead: played again, by the learner's own weights
        league, events, _ = made("ahead-switched")
        one(league, events)
        change(league, overlap={"enabled": False})
        got = one(league, events)
        assert got == [*own(101), ("train", None)], got

        # a pause or the run's STOP while they are waited for: passed on, no alarm, and they are played again afterwards
        for flag in ("PAUSE", "STOP"):
            league, events, next_ = made(f"ahead-{flag}")
            file = league.root / "sim-out" / "ml" / "PAUSE" if flag == "PAUSE" else league.dir / "STOP"
            next_[101] = (None, lambda: write_atomic(file, "x"))
            assert one(league, events)[-1] == ("wait", 101)
            assert (league.games(101)[0] / "STOP").exists(), flag
            assert json.loads((league.games(101)[0] / "status.json").read_text())["state"] == "stopped" and not alarms(league), alarms(league)
            file.unlink()
            got = one(league, events)
            assert got == [*own(101), ("start", 102, "i00101"), ("train", None), ("wait", 102)], got
            assert not (league.games(101)[0] / "STOP").exists()
            # asked for before learning starts: none are played ahead
            write_atomic(file, "x")
            got = one(league, events)
            assert got == [("train", "i00101")] and "overlap" not in rows(league)[-1], got

        # games played ahead that fail, however they do: an alarm, and their iteration plays them itself
        for how in ("exit", "failed", "stopped", "errors", "unstartable"):
            league, events, next_ = made(f"ahead-{how}")
            next_[101] = (how, None)
            league.iterate()
            said = alarms(league)
            assert league.iteration == 101 and len(said) == 1 and said[0].startswith("i100: ") and "iteration 101" in said[0], (how, said)
            assert not (league.games(101)[0] / "status.json").exists(), how
            got = one(league, events)
            assert got[:2] == own(101) and ("train", None) in got, (how, got)

        # games played ahead whose chunks mostly failed, left by a kill: not taken
        league, events, _ = made("ahead-bad")
        one(league, events)
        status = league.games(101)[0] / "status.json"
        write_atomic(status, json.dumps({**json.loads(status.read_text()), "errors": 99}))
        got = one(league, events)
        assert got[:2] == own(101), got

        # learning fails: the games being played end with the run
        league, events, _ = made("ahead-boom")
        now["boom"] = KeyboardInterrupt()
        try:
            league.iterate()
            raise AssertionError("the error was swallowed")
        except KeyboardInterrupt:
            pass
        assert events[-2:] == [("train", None), ("kill", 101)] and league.iteration == 100, events

        # killed after the games ahead were played: both iterations' games are there on resume, neither is played again
        league, events, _ = made("ahead-killed")
        finish = league.finish

        def killed(_row):
            raise KeyboardInterrupt

        league.finish = killed
        try:
            league.iterate()
            raise AssertionError("no kill")
        except KeyboardInterrupt:
            pass
        league.finish, league.iteration = finish, 100
        league.net.load_flat(np.fromfile(league.weights_path(100), dtype="<f4"))  # as the checkpoint would give it back
        got = one(league, events)
        assert got == [("train", None)], got
        got = one(league, events)
        assert got == [("start", 102, "i00101"), ("train", "i00100"), ("wait", 102)], got

        # new code (rebundle): games played ahead by the old code are played again
        league, events, _ = made("ahead-rebundle")
        one(league, events)
        write_atomic(league.dir / "bundle" / "ml.mjs", "old")
        league.build_bundle = lambda out: write_atomic(out, "new") or out
        league.actors_meta = lambda d: [write_atomic(d / n, (league.meta_dir / n).read_bytes()) for n in ("meta.json", "cards.bin")]
        league.git = lambda *a: "1" * 40
        league.rebundle()
        assert not league.games(101)[1].exists()
        got = one(league, events)
        assert got[:2] == own(101) and ("train", None) in got, got

        # a fall back takes the games played ahead with the rest of what came later
        league, events, _ = made("ahead-back")
        one(league, events)
        league.iteration = 100
        league.fall_back()
        assert folders(league) == ["00100", "00100.plan.json"], folders(league)
    finally:
        looping.train = real

    # the handle itself, on real processes
    start = lambda code, name: NodeRun(procs.spawn([sys.executable, "-c", code]), name, tmp / "n.log")
    sleeper = start("import time; time.sleep(30)", "sleeper")
    assert sleeper.running()
    sleeper.kill()
    assert not sleeper.running()
    try:
        start("raise SystemExit(3)", "failer").wait()
        raise AssertionError("a failed command passed")
    except RuntimeError as ex:
        assert "failer ended 3" in str(ex), ex
    start("pass", "fine").wait()
    print("playing ahead: ok")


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
    league.rivals, league.warned = Rivals(league), set()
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
    # a page a kill left behind its rows is written again
    page = (league.dir / "yardstick.md").read_text()
    write_atomic(league.dir / "yardstick.md", "stale")
    league.reports.refresh()
    assert (league.dir / "yardstick.md").read_text() == page
    # a champion's report has its section before its row is filed, so a kill between the two loses neither
    other = toy_league(tmp, "order")
    other.run_eval = run_eval
    other.node = lambda args, log: write_atomic(other.root / args[args.index("--out") + 1], "[]")
    ocfg = merged(DEFAULTS, {"yardstick": {"field_init": ["c000"]}})
    section = other.dir / "champions" / "c000" / "report.md"
    real = reports.write_atomic

    def killed(path: Path, data):
        if path.name == "yardstick.jsonl":
            raise KeyboardInterrupt
        real(path, data)

    reports.write_atomic = killed
    try:
        other.reports.measure(ocfg, "champion", "c000", 0, other.dir / "champions" / "c000" / "weights.bin", 0)
        raise AssertionError("no kill")
    except KeyboardInterrupt:
        pass
    finally:
        reports.write_atomic = real
    assert "## Yardstick" in section.read_text() and not (other.dir / "yardstick.jsonl").exists()
    other.reports.measure(ocfg, "champion", "c000", 0, other.dir / "champions" / "c000" / "weights.bin", 0)
    assert section.read_text().count("## Yardstick") == 1 and len(read_jsonl(other.dir / "yardstick.jsonl")) == 1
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


def check_rival_decisions():
    """Who is retired, who is reported, and how the games are counted, from made-up numbers."""
    game = lambda b, w, **more: {"n": len(b), "g": 0, "b": b, "w": w, **more}
    lines = [game(["learner", "rx", "s1"], [1, 0, 0]), game(["rx", "learner"], [1, 0]), game(["rx", "learner", "rx"], [0, 0, 1]),
             game(["learner", "s1"], [1, 0]), game(["rx", "learner"], [1, 0], p="passive")]
    # rx: 2 of 4 seats' games won, the learner 1 of 3; the game without rx and the practice game don't count
    elo, games = elo_between(lines, "rx", "learner")
    assert games == 3 and elo == round(400 * np.log10((2 / 4) / (1 / 3)), 1), (elo, games)
    assert elo_between(lines, "ra", "learner") is None
    shut_out = elo_between([game(["rx", "learner"], [0, 1])] * 400, "rx", "learner")
    assert shut_out == (-800.0, 400), shut_out
    s, d = RIVALS["stale"], RIVALS["discover"]
    # an exploiter is judged by its tests against the champion ([step, iteration, champion, Elo, games]), not by its own
    # games, where it samples against best moves
    probes = lambda elos, who="new": [[5 * (i + 1), 30 * i, who, e, 160] for i, e in enumerate(elos)]
    own = [[i, i, "c001", -300, 100] for i in range(1, 41)]
    rx = lambda steps, elos, **more: {"kind": "exploiter", "steps": steps, "born_iter": 0, "fails": 0, "found": None, "champ_hist": own, "probe_hist": probes(elos),
                                      "elo_hist": [], **more}
    assert stale(rx(39, [-100] * 7), 500, s) is None, "not before its 40 steps"
    assert "after 40 steps" in stale(rx(40, [200] * 5 + [5] * 3), 500, s), "the last 3 tests count"
    assert stale(rx(40, [-200] * 5 + [11] * 3), 500, s) is None
    assert stale(rx(40, [-100] * 2), 500, s) is None, "too few tests to say"
    assert stale(rx(40, [], probe_hist=probes([-100, -100], "old") + probes([-100])), 500, s), "older champions were no stronger"
    assert "failed 3 times" in stale(rx(1, [], fails=3), 500, s) and stale(rx(1, [], fails=2), 500, s) is None
    hist = lambda born, k, elo: [[i, elo, 50] for i in range(born, k)]
    st = lambda born, k, elo, **more: {"kind": "style", "steps": 5, "born_iter": born, "fails": 0, "found": None, "champ_hist": [], "elo_hist": hist(born, k, elo), **more}
    assert stale(st(100, 199, -400), 199, s) is None, "99 iterations old"
    assert "against the learner over the last 50" in stale(st(100, 200, -201), 200, s)
    assert stale(st(100, 200, -199), 200, s) is None
    assert stale(st(100, 400, -400, elo_hist=hist(100, 320, -400)), 400, s) is None, "too little read of late (not in the games)"
    assert "1500 iterations old" in stale(st(100, 1600, 100), 1600, s) and stale(st(101, 1600, 100), 1600, s) is None
    assert discovery(st(100, 149, 90), 149, d) is None, "younger than the window"
    assert discovery(st(100, 150, 25), 150, d) is None
    assert discovery(st(100, 150, 30), 150, d) == (30, 25)
    assert discovery(st(100, 150, 180), 150, d) == (180, 175), "the level reached, not only the first"
    assert discovery(st(100, 150, 70, found=25), 150, d) is None and discovery(st(100, 150, 80, found=25), 150, d) == (80, 75)
    assert discovery(rx(5, []), 500, d, "new") is None and discovery(rx(5, [50]), 500, d, "new") is None
    assert discovery(rx(10, [-300, 60]), 500, d, "new") == (60, 50)
    assert discovery(rx(10, [90]), 500, d, "newer") is None, "nothing yet against this champion"
    again = lambda e, **more: discovery(rx(15, [e], found=50, **more), 500, d, "new")
    assert again(101, found_against="new") == (101, 100) and again(99, found_against="new") is None
    assert again(60, found_against="old") == (60, 50), "a new champion: the level starts afresh"
    assert discovery(rx(10, [40, 80]), 500, {**d, "exploiter_window": 2}, "new") == (60, 50)
    r = settings({"rivals": {"stale": {"exploiter_steps": 2}, "ppo": {"lr": 3e-5}}})
    assert r["stale"]["exploiter_steps"] == 2 and r["stale"]["style_elo"] == -200 and r["ppo"] == {"lr": 3e-5} and r["decisions"] == RIVALS["decisions"]
    # styles come in turn, colours rotate, one another rival holds is passed over
    born, count, colours = [], 0, 0
    for _ in range(7):
        style, count, colours = next_style(count, colours, r, set())
        born.append(style_name(style))
    assert born == ["mill", "colour:yellow", "rush", "mill", "colour:black", "rush", "mill"], born
    assert style_name(next_style(0, 0, r, {"mill"})[0]) == "colour:yellow" and style_name(next_style(2, 0, r, {"rush"})[0]) == "mill"
    # engines are listed as engine:<name>, come in turn the same way and are passed over while held
    e = settings({"rivals": {"styles": ["engine:dredge", "rush", "engine:madness"]}})
    born, count = [], 0
    for _ in range(4):
        style, count, _ = next_style(count, 0, e, set())
        born.append(style_name(style))
    assert born == ["engine:dredge", "rush", "engine:madness", "engine:dredge"], born
    assert next_style(0, 0, e, {"engine:dredge", "rush"}) == ({"kind": "engine", "engine": "madness", "beta": 1.5}, 3, 0)
    assert next_style(0, 0, e, {"mill", "colour:yellow"})[0] == {"kind": "engine", "engine": "dredge", "beta": 1.5}
    # the base set's styles: named card lists, in turn with the rest, passed over while held, offered while listed
    vill = {"name": "villains", "kind": "cards", "cards": ["bane"]}
    b = settings({"rivals": {"styles": [vill, "rush", {"name": "equipment", "kind": "cards", "cards": ["batmobile"], "beta": 2}]}})
    born, count = [], 0
    for _ in range(4):
        style, count, _ = next_style(count, 0, b, set())
        born.append(style_name(style))
    assert born == ["villains", "rush", "equipment", "villains"], born
    assert next_style(0, 0, b, {"villains"})[0] == {"kind": "rush", "beta": 1.5}
    assert next_style(2, 0, b, set())[0] == {"name": "equipment", "kind": "cards", "cards": ["batmobile"], "beta": 2}
    assert offered(vill, b["styles"]) and not offered({**vill, "name": "gone"}, b["styles"]) and offered({"kind": "cards", "cards": ["x"]}, b["styles"])
    # a rival whose style the run no longer lists goes at once; one made of the user's cards is never in the list
    for style, before, after in (({"kind": "mill"}, True, False), ({"kind": "colour", "colour": "yellow"}, True, False), ({"kind": "rush"}, True, True),
                                 ({"kind": "engine", "engine": "madness"}, False, True), ({"kind": "engine", "engine": "mill"}, False, False),
                                 ({"kind": "cards", "cards": ["a"]}, True, True)):
        assert (offered(style, r["styles"]), offered(style, e["styles"])) == (before, after), style
        why = stale(st(100, 110, 0, style=style), 110, s, styles=e["styles"])
        assert why == (None if after else "its style is no longer offered"), (style, why)
        assert stale(st(100, 110, 0, style=style), 110, s) is None, "no list to judge by"
    assert stale(rx(1, [], style=None), 500, s, styles=[]) is None, "the exploiter has no style"
    # no seat for rivals (a league.json from before them): off
    assert not settings({"seats": {"learner": 0.6, "snapshot": 0.4}})["enabled"] and not settings({"seats": {"learner": 1, "rival": 0}})["enabled"]
    assert settings({"seats": {"rival": 0.2}})["enabled"] and settings({})["enabled"]
    assert unseated({"seats": {"learner": 1}}) and not unseated({"seats": {"learner": 1}, "rivals": {"enabled": False}})
    # the run being started (configs/ppo5.json): a rival seat, a whole seat mix, and a yardstick of distinct players
    ppo5 = merged(DEFAULTS, json.loads((Path(__file__).parent / "configs" / "ppo5.json").read_text(encoding="utf-8")))
    assert settings(ppo5)["enabled"] and abs(sum(ppo5["seats"].values()) - 1) < 1e-9 and ppo5["seats"]["rival"] == 0.18
    assert ppo5["practice"]["share"] == 0.2 and ppo5["practice"]["kinds"] == DEFAULTS["practice"]["kinds"] and set(ppo5["practice"]["p"]) == set(DEFAULTS["practice"]["p"]) - {"engine", "hero"}
    # the engines' code changes nothing for ppo5 until configs/engines.json is applied: no rotation, the old rivals and
    # styles, no engine practice. As configs/ppo5.json starts it, and as a league.json written before the new keys has it
    older = json.loads(json.dumps(ppo5))
    del older["rivals"]["stale"]["style_rotate"], older["practice"]["engine_turns"]
    for got in (ppo5, merged(DEFAULTS, older)):
        r5 = settings(got)
        assert r5["stale"]["style_rotate"] == 0 and r5["styles"] == ["mill", "colour", "rush"] and r5["every"] == 3
        assert [(x, r5["slots"][x]["weight"], r5["slots"][x]["seat"]) for x in r5["slots"]] == [("rx", 0.5, 0.08), ("ra", 0.25, 0.05), ("rb", 0.25, 0.05)]
        assert got["practice"]["kinds"] == {"commander": 0.3, "passive": 0.3, "opening": 0.2, "user": 0.1, "search": 0.1}
    names = [e.split(",as=")[-1] for e in ppo5["yardstick"]["field_init"]]
    assert names == ["c000", "ppo2c4", "ppo3c2", "vp6", "attack5"] and ppo5["yardstick"]["every"] == DEFAULTS["yardstick"]["every"], names
    print("rival decisions: ok")


def rival_league(tmp: Path, name: str, rivals: dict) -> League:
    """A toy league whose champion and learner are real (toy) nets, for births and steps on the CPU."""
    league = toy_league(tmp, name)
    net = toy_net(5)
    league.meta, league.cards, league.dev = net.meta, net.cards, "cpu"
    league.meta_dir = league.dir / "meta"
    write_atomic(league.meta_dir / "meta.json", "{}")
    write_atomic(league.dir / "champions" / "c001" / "weights.bin", toy_net(6).flat().tobytes())
    write_atomic(league.dir / "champions" / "c000" / "weights.bin", toy_net(7).flat().tobytes())
    write_atomic(league.weights_path(100), toy_net(5).flat().tobytes())
    write_atomic(league.dir / "snap" / "i00090.bin", toy_net(8).flat().tobytes())
    write_atomic(league.dir / "league.json", json.dumps({"rivals": rivals, "ppo": {"minibatch": 64}, "games_per_task": 10}))
    league.state.update({"decisions_per_seat": 200.0, "card_hash": None})
    return league


def check_rivals(tmp: Path):
    league = rival_league(tmp, "rivals", {"every": 1000, "decisions": 4000})
    cfg = league.config()
    files = lambda: {p.relative_to(league.dir).as_posix(): p.read_bytes() for d in ("learner", "champions", "snap") for p in (league.dir / d).rglob("*") if p.is_file()}
    main_files = files()
    unseated_cfg = merged(cfg, {"seats": {**cfg["seats"], "rival": 0}})
    before = len(league.state["alarms"])
    league.rivals.run(unseated_cfg)
    league.rivals.run(unseated_cfg)
    said = league.state["alarms"][before:]
    assert len(said) == 1 and "no `rival` kind" in said[0] and not (league.dir / "rivals").exists(), said
    assert league.rivals.seats(unseated_cfg) == {}
    league.rivals.run(merged(cfg, {"warmup": 200}))
    assert not (league.dir / "rivals").exists(), "no rivals while the run warms up"
    league.rivals.run(cfg)
    recs = {s: league.rivals.record(s) for s in ("rx", "ra", "rb")}
    assert [(r["kind"], style_name(r["style"]), r["born_iter"], r["steps"]) for r in recs.values()] == [
        ("exploiter", "no style", 100, 0), ("style", "mill", 100, 0), ("style", "colour:yellow", 100, 0)], recs
    champion = (league.dir / "champions" / "c001" / "weights.bin").read_bytes()
    assert league.rivals.weights(recs["rx"]).read_bytes() == champion and recs["rx"]["born_from"] == "F1 (c001)"
    assert (league.rivals.folder("ra") / "anchor.bin").read_bytes() == league.weights_path(100).read_bytes()
    seats = league.rivals.seats(cfg)
    assert seats["rx"] == (0.08, "net:sim-out/ml/r/rivals/rx/learner/i00000.bin,sample=1,as=rx", recs["rx"]["id"]), seats["rx"]
    assert seats["ra"][1] == "net:sim-out/ml/r/rivals/ra/learner/i00000.bin,sample=1,style=@sim-out/ml/r/rivals/ra/style.json,as=ra", seats["ra"]
    # the main plan seats them, and says which each slot is; with none, or switched off, the share goes to the rest
    plan = league.plan(100, merged(cfg, {"decisions": 200_000}))
    seated = [spec for t in plan["tasks"] for spec in t["lineup"][1:]]
    share = sum(",as=r" in s for s in seated) / len(seated)
    assert 0.15 < share < 0.28 and plan["rivals"] == {s: recs[s]["id"] for s in recs}, (share, plan.get("rivals"))
    assert not any(s.startswith("x:") for s in seated) and "no seats for x:m=" in (league.dir / "progress.md").read_text()
    off = league.plan(100, merged(cfg, {"rivals": {"enabled": False}}))
    assert "rivals" not in off and not any("rivals/" in s for t in off["tasks"] for s in t["lineup"])
    # a field test meets frozen copies; the new exploiter is the champion again, so it isn't there twice
    folder = league.dir / "eval" / "00100"
    f = {"others": []}
    specs = league.field_specs(folder, league.dir / "champions" / "c001" / "weights.bin", league.champion(), f)
    assert [s.split(",as=")[1] for s in specs] == ["champ", "prev", "ra", "rb"], specs
    assert specs[2] == "net:sim-out/ml/r/eval/00100/field-ra.bin,style=@sim-out/ml/r/eval/00100/field-ra.style.json,as=ra", specs[2]
    league.clean_field(folder)
    assert sorted(p.name for p in folder.iterdir()) == ["field.json"]

    # a step: the rival's own games and training, nothing of the main learner's
    plans: list = []
    broken: dict = {"how": None}

    def play(out: Path, plan_path: Path, weights: Path, make_plan, _cfg):
        if broken["how"]:
            write_atomic(out / "traj" / "half.wls", "half")
            raise broken["how"]
        plan = make_plan()
        plans.append(plan)
        net = toy_net()
        net.load_flat(np.fromfile(weights, dtype="<f4"))
        rng = np.random.default_rng(len(plans))
        rows = [row(int(rng.integers(2)), int(rng.integers(3)), float(rng.integers(2)), game=i // 4, turn=i % 4) for i in range(200)]
        write_shard(out / "traj" / "a.wls", toy_data(rows, net))
        write_atomic(out / "cards.bin", "cards")
        league.state["card_hash"] = sha(out / "cards.bin")
        write_atomic(out / "games.jsonl", "".join(json.dumps({"n": 2, "g": g, "b": ["learner", "champ"], "w": [int(g < 12), int(g >= 12)]}) + "\n" for g in range(20)))
        return {"issues": {}, "games": 20}

    league.play = play
    r = settings(cfg)
    main_net = toy_net(9)
    league.net = main_net
    held = main_net.flat().tobytes()
    weights = lambda slot: league.rivals.weights(league.rivals.record(slot)).read_bytes()
    born = weights("rx")
    league.rivals.train_one(league.rivals.record("rx"), cfg, r, 102)
    rec = league.rivals.record("rx")
    assert rec["steps"] == 1 and rec["decisions"] == 200 and rec["champ_hist"] == [[1, 102, "c001", round(400 * np.log10(12 / 8), 1), 20]], rec
    plan = plans[-1]
    assert "style" not in plan and plan["weights"].endswith("rivals/rx/learner/i00000.bin") and plan["out"].endswith("rivals/rx/iter/00000")
    assert all(t["lineup"][0] == "learner" and all(s == "net:sim-out/ml/r/champions/c001/weights.bin,as=champ" for s in t["lineup"][1:]) for t in plan["tasks"])
    first = weights("rx")
    assert first != born, "the first step trains the value head"
    league.rivals.train_one(rec, cfg, r, 103)
    assert league.rivals.record("rx")["steps"] == 2 and weights("rx") != first
    assert main_net.flat().tobytes() == held and files() == {**main_files, **{k: v for k, v in files().items() if k not in main_files}}
    assert files() == main_files, "the main learner's files are as they were"
    assert (league.rivals.folder("rx") / "anchor.bin").read_bytes() == champion and (league.rivals.folder("rx") / "ckpt" / "latest.pt").exists()
    league.rivals.train_one(league.rivals.record("ra"), cfg, r, 104)
    plan = plans[-1]
    others = {s.split(",as=")[1] for t in plan["tasks"] for s in t["lineup"][1:]}
    assert plan["style"] == {"kind": "mill", "beta": 1.5} and others == {"main", "s00090", "champ"}, others
    # killed between the checkpoint and the record: the checkpoint is the truth, and the step isn't taken twice
    after = league.rivals.record("rx")
    write_atomic(league.rivals.folder("rx") / "rival.json", json.dumps({**after, "steps": 1, "champ_hist": after["champ_hist"][:1], "decisions": 200}))
    n = len(plans)
    league.rivals.train_one(league.rivals.record("rx"), cfg, r, 103)
    got = league.rivals.record("rx")
    assert len(plans) == n and got["steps"] == 2 and got["champ_hist"] == after["champ_hist"] and got["decisions"] == 400, got
    # a damaged checkpoint falls back to an older one, record and weights with it
    for k in range(110, 120):
        league.rivals.train_one(league.rivals.record("rx"), cfg, r, k)
    d = league.rivals.folder("rx")
    assert sorted(p.name for p in (d / "learner").iterdir()) == ["i00010.bin", "i00011.bin", "i00012.bin"]
    assert [p.name for p in (d / "iter").iterdir() if p.is_dir()] == ["00011"] and len(list((d / "iter").glob("*.plan.json"))) <= 1
    (d / "ckpt" / "latest.pt").write_bytes(b"junk")
    league.rivals.train_one(league.rivals.record("rx"), cfg, r, 130)
    got = league.rivals.record("rx")
    assert got["steps"] == 11 and [h[0] for h in got["champ_hist"]] == list(range(1, 12)), (got["steps"], got["champ_hist"])
    assert sorted(p.name for p in (d / "learner").iterdir())[-1] == "i00011.bin"

    # a step that fails is an alarm, three and the rival is born again; a pause comes through
    cfg = merged(cfg, {"rivals": {**cfg["rivals"], "every": 5, "slots": {"rx": RIVALS["slots"]["rx"]}}})
    r = settings(cfg)
    broken["how"] = RuntimeError("node ended 1")
    old = league.rivals.record("rx")
    for k in (135, 140, 145):
        league.iteration = k
        write_atomic(league.weights_path(k), toy_net(5).flat().tobytes())
        league.rivals.run(cfg)
        if k < 145:  # asked again at the same iteration: no second step
            league.rivals.run(cfg)
        assert league.state["rival_step"] == k and "rival rx's step failed" in league.state["alarms"][-1], league.state["alarms"][-1:]
    assert league.rivals.record("rx")["fails"] == 3 and not (d / "iter").exists() and league.rivals.record("rx")["steps"] == 11
    broken["how"] = None
    league.iteration = 146
    write_atomic(league.weights_path(146), toy_net(5).flat().tobytes())
    league.rivals.run(cfg)
    new = league.rivals.record("rx")
    assert new["id"] != old["id"] and new["steps"] == 0 and new["born_iter"] == 146 and not (d / "ckpt").exists(), new
    retired = league.dir / "rivals" / "retired"
    assert (retired / f"rx-{old['id']}.bin").exists() and "failed 3 times" in (retired / f"rx-{old['id']}.json").read_text()
    broken["how"] = Paused()
    league.iteration = 150
    write_atomic(league.weights_path(150), toy_net(5).flat().tobytes())
    try:
        league.rivals.run(cfg)
        raise AssertionError("a pause was swallowed")
    except Paused:
        assert league.state["rival_step"] != 150 and league.rivals.record("rx")["fails"] == 0
    # retired rivals don't pile up
    for k in range(151, 156):
        league.rivals.retire(league.rivals.record("rx"), "a test", {**r, "keep_retired": 3}, k)
    assert len(list(retired.glob("*.json"))) == 3 and len(list(retired.glob("*.bin"))) == 3
    # a broken setting is an alarm, never the end of the run
    league.rivals.run(merged(cfg, {"rivals": {"stale": 4}}))
    assert "the rivals were passed over" in league.state["alarms"][-1]
    print("rivals: births, seats, steps apart from the main learner, kills, failures and retirement: ok")


def check_engine_rivals(tmp: Path):
    """configs/engines.json put on a run with the three rivals of before: the unlisted styles go, engines are born in
    five slots, and from then on the oldest style rival makes way for the next style."""
    league = rival_league(tmp, "engines", {"every": 0})

    def at(k: int) -> dict:
        league.iteration = k
        write_atomic(league.weights_path(k), toy_net(5).flat().tobytes())
        league.rivals.run(league.config())
        assert not league.state["alarms"], league.state["alarms"]
        return {s: (style_name(x["style"]), x["born_iter"]) for s, x in league.rivals.live(settings(league.config())).items()}

    def tune(**over):  # the run's rivals table, changed by hand
        got = json.loads((league.dir / "league.json").read_text())
        got["rivals"].update(over)
        write_atomic(league.dir / "league.json", json.dumps(got))

    old = at(100)
    assert old == {"rx": ("no style", 100), "ra": ("mill", 100), "rb": ("colour:yellow", 100)}, old
    assert at(104) == old, "the new code alone retires nobody"
    exploiter = league.rivals.record("rx")["id"]
    apply_patch(league.dir, CONFIGS / "engines.json", say=lambda line: None)
    tune(every=0)  # no steps here
    got = at(105)
    assert got == {"rx": ("no style", 100), "ra": ("engine:undying", 105), "rb": ("engine:resurrect", 105),
                   "rc": ("engine:madness", 105), "rd": ("engine:devour", 105)}, got
    assert league.rivals.record("rx")["id"] == exploiter
    assert json.loads((league.rivals.folder("rc") / "style.json").read_text()) == {"kind": "engine", "engine": "madness", "beta": 1.5}
    said = (league.dir / "progress.md").read_text()
    assert "rival ra retired (mill): its style is no longer offered" in said and "rival rb retired (colour:yellow): its style is no longer offered" in said, said
    seats = league.rivals.seats(league.config())
    assert list(seats) == ["rx", "ra", "rb", "rc", "rd"] and abs(sum(x[0] for x in seats.values()) - 0.18) < 1e-9, seats
    specs = league.field_specs(league.dir / "eval" / "00105", league.dir / "champions" / "c001" / "weights.bin", league.champion(), {"others": []})
    assert [x.split(",as=")[1] for x in specs] == ["champ", "prev", "ra", "rb", "rc", "rd"], specs

    # rotation: one every 125 iterations, the oldest that is old enough, of those born together the first slot
    assert at(125) == got and "rival_rotated" not in league.state, "none has had long enough"
    got = at(250)
    assert got["ra"] == ("engine:mill", 250) and [born for _, born in got.values()] == [100, 250, 105, 105, 105], got
    assert at(250) == got and league.state["rival_rotated"] == 250, "once an iteration"
    assert "rival ra retired (engine:undying): its turn is over after 145 iterations" in (league.dir / "progress.md").read_text()
    for k, slot, name in ((375, "rb", "engine:delirium"), (500, "rc", "engine:dredge"), (625, "rd", "rush")):
        now = at(k)
        assert now[slot] == (name, k), (k, now)
    league.rivals.repair(625)
    assert league.state["rival_rotated"] == 625
    league.rivals.repair(624)
    assert "rival_rotated" not in league.state, "a run taken up before it rotates again"
    before = at(626)
    tune(stale={"style_rotate": 0})
    assert at(750) == before, "0: never"
    # one made of the user's cards is never rotated out, however old
    tune(stale={"style_rotate": 125})
    league.rivals.write({**league.rivals.record("ra"), "style": {"kind": "cards", "cards": ["a"], "beta": 1.5}, "born_iter": 100})
    got = at(875)
    assert got["ra"] == ("cards:a", 100) and got["rb"][1] == 875 and [got[x] for x in ("rc", "rd")] == [before[x] for x in ("rc", "rd")], got
    print("engine rivals: the switch, five slots, seats, the field and rotation: ok")


def check_patch(tmp: Path):
    """patch.py on a league.json as ppo5's was written: whole tables, from before the engines' keys."""
    run = tmp / "patched"
    full = json.loads(json.dumps(merged(DEFAULTS, json.loads((CONFIGS / "ppo5.json").read_text(encoding="utf-8")))))
    del full["rivals"]["stale"]["style_rotate"], full["practice"]["engine_turns"]
    full["rivals"]["stale"]["style_elo"] = -150  # a setting of the run's own
    write_atomic(run / "league.json", json.dumps(full))
    before = (run / "league.json").read_bytes()
    said: list[str] = []
    found = apply_patch(run, CONFIGS / "engines.json", dry_run=True, say=said.append)
    assert "rivals.every: 3 -> 2" in found and "practice.kinds.engine: (absent) -> 0.2" in found and said[-1] == "dry run: nothing written", said
    assert (run / "league.json").read_bytes() == before and [p.name for p in run.iterdir()] == ["league.json"]
    assert apply_patch(run, CONFIGS / "engines.json", say=said.append) == found
    got = json.loads((run / "league.json").read_text())
    r = settings(merged(DEFAULTS, got))
    assert r["every"] == 2 and list(r["slots"]) == ["rx", "ra", "rb", "rc", "rd"] and abs(sum(x["seat"] for x in r["slots"].values()) - 0.18) < 1e-9, r["slots"]
    assert got["rivals"]["stale"] == {**RIVALS["stale"], "style_elo": -150, "style_rotate": 125}, got["rivals"]["stale"]
    assert got["practice"]["kinds"] == {**full["practice"]["kinds"], "engine": 0.2} and len(got["practice"]["kinds"]) == 6
    assert got["practice"]["p"] == {**full["practice"]["p"], "engine": 0.5} and got["practice"]["engine_turns"] == 6 and got["practice"]["share"] == 0.2
    assert {key for key in got if got[key] != full.get(key)} == {"rivals", "practice"} and set(got) == set(full)
    backups = list(run.glob("league.json.before-engines-*"))
    assert len(backups) == 1 and backups[0].read_bytes() == before, backups
    # applied again: nothing to change, nothing written
    write_atomic(run / "status.json", json.dumps({"state": "running"}))
    after = (run / "league.json").read_bytes()
    said.clear()
    assert apply_patch(run, CONFIGS / "engines.json", say=said.append) == [] and said[0] == "nothing to change" and "the run is going" in said[1], said
    assert (run / "league.json").read_bytes() == after and len(list(run.glob("league.json.before-*"))) == 1
    # one the league couldn't read is refused, and nothing is written
    write_atomic(tmp / "unreadable.json", json.dumps({"rivals": {"stale": 4}}))
    try:
        apply_patch(run, tmp / "unreadable.json", say=said.append)
        raise AssertionError("a table replaced by a number")
    except TypeError:
        pass
    assert (run / "league.json").read_bytes() == after and len(list(run.glob("league.json.before-*"))) == 1
    # the smoke run's patch, on top
    apply_patch(run, CONFIGS / "smoke-engines.json", say=said.append)
    smoke = merged(DEFAULTS, json.loads((run / "league.json").read_text()))
    r = settings(smoke)
    assert r["every"] == 1 and r["stale"]["style_rotate"] == 2 and r["stale"]["style_min_age"] == 1 and r["stale"]["style_elo"] == -150, r
    assert smoke["practice"]["kinds"]["engine"] == 1 and len(smoke["practice"]["kinds"]) == 6
    print("patching a run's settings: ok")


def check_engines_summary(tmp: Path):
    run = tmp / "summary"
    assert "| none yet |" in engines_summary(run), "a run that has written nothing"
    write_atomic(run / "meta" / "meta.json", json.dumps({"engines": ["madness", "mill"]}))
    rec = lambda slot, born, steps, champ: {"slot": slot, "id": str(born), "born_iter": born, "steps": steps, "champ_hist": champ,
                                            "style": {"kind": "engine", "engine": "madness", "beta": 1.5}}
    write_atomic(run / "rivals" / "retired" / "ra-10.json", json.dumps(rec("ra", 10, 40, [[40, 60, "c001", -50, 100]])))
    write_atomic(run / "rivals" / "rc" / "rival.json", json.dumps(rec("rc", 70, 5, [[5, 90, "c001", 12, 100]])))
    rows = [{"iteration": 11, "rivals": {"ra": {"id": "10", "elo": -40}}, "practice": {"engine:madness": {"games": 10, "fair": 1.0}, "commander": {"games": 20, "fair": 0.9}}},
            {"iteration": 71, "rivals": {"ra": {"id": "10", "elo": -20}, "rc": {"id": "70", "elo": 30}}, "practice": {"engine:madness": {"games": 30, "fair": 0.6}}}]
    write_atomic(run / "metrics.jsonl", "".join(json.dumps(x) + "\n" for x in rows))
    write_atomic(run / "discoveries" / "i00071-rc.md", "# a style rival (engine:madness)\n")
    files = lambda: {p.relative_to(run).as_posix(): p.read_bytes() for p in run.rglob("*") if p.is_file()}
    held = files()
    text = engines_summary(run)
    assert "| madness | 2 | 45 | -30, +30 | +12 | 1 | 40 | 0.70 |" in text and "| mill | 0 | 0 | - | - | 0 | 0 | - |" in text, text
    assert "- commander: 20 games, win (fair) 0.90" in text and "- opening: 0 games, win (fair) -" in text, text
    assert files() == held
    print("engines summary: ok")


def check_rival_records(tmp: Path):
    """Their readings against the learner follow metrics.jsonl through a kill or a fall back; discoveries are written."""
    league = rival_league(tmp, "records", {"every": 0, "discover": {"style_window": 2}})
    cfg = league.config()
    league.rivals.run(cfg)
    ids = {s: league.rivals.record(s)["id"] for s in ("rx", "ra", "rb")}
    games = league.dir / "iter" / "games.jsonl"
    write_atomic(games, "".join(json.dumps({"n": 2, "g": g, "b": ["learner", "ra"], "w": [int(g < 4), int(g >= 4)]}) + "\n" for g in range(10)))
    got = league.rivals.elos(ids, games)
    assert got == {"ra": {"id": ids["ra"], "elo": round(400 * np.log10(6 / 4), 1), "games": 10}}, got
    rows = [{"iteration": k, "rivals": {"ra": {"id": ids["ra"], "elo": 40 + k - 100, "games": 10}, "rb": {"id": "another", "elo": 9, "games": 1}}} for k in range(100, 104)]
    for row_ in rows + [rows[-1]]:
        league.rivals.note(row_)
    ra = league.rivals.record("ra")
    assert ra["elo_hist"] == [[k, 40 + k - 100, 10] for k in range(100, 104)] and league.rivals.record("rb")["elo_hist"] == []
    # taken up at 102 (a fall back moved the later rows aside): what the rows say, nothing born later, the step forgotten
    write_atomic(league.dir / "metrics.jsonl", "".join(json.dumps(r) + "\n" for r in rows[:2]))
    write_atomic(league.rivals.folder("ra") / "rival.json", json.dumps({**ra, "elo_hist": ra["elo_hist"][3:], "born_iter": 105}))
    league.state["rival_step"] = 104
    league.rivals.repair(102)
    got = league.rivals.record("ra")
    assert got["elo_hist"] == [[100, 40, 10], [101, 41, 10]] and got["born_iter"] == 102 and "rival_step" not in league.state, got
    assert league.rivals.record("rb")["born_iter"] == 100
    # a style rival over the line for two iterations: a report, once
    write_atomic(league.rivals.folder("ra") / "rival.json", json.dumps({**got, "born_iter": 100}))
    league.iteration = 102
    write_atomic(league.weights_path(102), toy_net(5).flat().tobytes())
    ran: list = []

    def run_eval(out: Path, cand, vs, players, games_, extra=(), seed=None):
        ran.append((cand, vs, players, games_, seed))
        write_atomic(out.parent / "rows.jsonl", "rows")
        return {"pooled": {"games": 300, "elo": 55, "eloLo": 20, "eloHi": 90}, "issues": 0, "table": "| eval table |"}

    def node(args: list[str], log: Path):
        opt = {args[i]: args[i + 1] for i in range(1, len(args) - 1) if args[i].startswith("--")}
        assert args[0] == "discover" and opt["--cand"] == "ra" and opt["--vs"] == "main"
        write_atomic(league.root / opt["--md"], "## How it plays\n\nbody\n")

    league.run_eval, league.node = run_eval, node
    league.rivals.run(cfg)
    assert len(ran) == 1 and ran[0][0] == "net:sim-out/ml/r/discoveries/work/rival.bin,style=@sim-out/ml/r/rivals/ra/style.json,as=ra", ran
    assert ran[0][1].endswith("work/other.bin,as=main") and ran[0][2:] == ("4,5", "150,150", 31013)
    md = (league.dir / "discoveries" / "i00102-ra.md").read_text()
    assert "a style rival (mill)" in md and "**+40 Elo**" in md and "| eval table |" in md and "body" in md and "against the learner (iteration 102)" in md, md
    assert league.rivals.record("ra")["found"] == 25 and league.state["discoveries"][-1]["file"] == "discoveries/i00102-ra.md"
    assert not (league.dir / "discoveries" / "work").exists() and "DISCOVERY ra (mill)" in (league.dir / "progress.md").read_text()
    league.rivals.run(cfg)
    assert len(ran) == 1, "not again until it is 50 further"
    # a report that fails is an alarm, leaves no games behind and isn't tried again before a restart
    rec = league.rivals.record("ra")
    write_atomic(league.rivals.folder("ra") / "rival.json", json.dumps({**rec, "found": None}))

    def failing(out: Path, *a, **k):
        write_atomic(out.parent / "rows.jsonl", "half")
        raise RuntimeError("node ended 1")

    league.run_eval = failing
    league.rivals.run(cfg)
    n = len(league.state["alarms"])
    assert "discovery report of ra" in league.state["alarms"][-1] and not (league.dir / "discoveries" / "work").exists()
    league.rivals.run(cfg)
    assert len(league.state["alarms"]) == n and league.rivals.record("ra")["found"] is None
    # the exploiter is tested against the champion every 5 steps, and that is what reports it
    rx = league.rivals.record("rx")
    champ_file = league.dir / "champions" / "c001" / "weights.bin"
    copy_atomic(league.rivals.weights(rx), league.rivals.folder("rx") / "learner" / "i00005.bin")
    write_atomic(league.rivals.folder("rx") / "rival.json", json.dumps({**rx, "steps": 5, "champ_hist": [[5, 100, "c001", -300, 9]]}))
    asked: list = []
    reading = {"elo": 64.2}

    def tested(out: Path, cand, vs, players, games_, extra=(), seed=None):
        asked.append((out.parent.name, cand, vs, players, games_, seed))
        return {"pooled": {"games": 160, "elo": reading["elo"], "eloLo": 0, "eloHi": 120}, "issues": 0, "table": "t"}

    league.run_eval = tested
    league.node = lambda args, log: write_atomic(league.root / args[args.index("--md") + 1], "body")
    league.rivals.run(cfg)
    probe, told = asked[0], asked[1]
    assert probe == ("probe", "net:sim-out/ml/r/rivals/rx/probe/rival.bin,as=rx", "net:sim-out/ml/r/rivals/rx/probe/champ.bin,as=champ", "2,3,4,5", "10,20,70,60", 41022), probe
    assert told[1:3] == ("net:sim-out/ml/r/discoveries/work/rival.bin,as=rx", "net:sim-out/ml/r/discoveries/work/other.bin,as=champ") and len(asked) == 2, asked
    got = league.rivals.record("rx")
    assert got["probe_hist"] == [[5, 102, sha(champ_file), 64.2, 160]] and got["found"] == 50 and got["found_against"] == sha(champ_file), got
    assert not (league.rivals.folder("rx") / "probe").exists()
    md = (league.dir / "discoveries" / "i00102-rx.md").read_text()
    assert "the exploiter" in md and "over its last test against the champion, best moves on both sides" in md, md
    league.rivals.run(cfg)
    assert len(asked) == 2, "tested once a step, reported once a level"
    # a new champion: not tested again at the same step, and nothing to report until it is
    write_atomic(champ_file, toy_net(11).flat().tobytes())
    league.rivals.run(cfg)
    assert len(asked) == 2
    copy_atomic(league.rivals.weights(got), league.rivals.folder("rx") / "learner" / "i00010.bin")
    write_atomic(league.rivals.folder("rx") / "rival.json", json.dumps({**got, "steps": 10}))
    reading["elo"] = 55
    league.rivals.run(cfg)
    got = league.rivals.record("rx")
    assert len(asked) == 4 and got["probe_hist"][-1][2:4] == [sha(champ_file), 55] and got["found"] == 50 and got["found_against"] == sha(champ_file), got
    # a test that fails is an alarm and the run goes on; a pause comes through
    copy_atomic(league.rivals.weights(got), league.rivals.folder("rx") / "learner" / "i00015.bin")
    write_atomic(league.rivals.folder("rx") / "rival.json", json.dumps({**got, "steps": 15}))
    league.run_eval = failing
    league.rivals.run(cfg)
    assert "against the champion at step 15 failed" in league.state["alarms"][-1] and not (league.rivals.folder("rx") / "probe").exists()
    assert len(league.rivals.record("rx")["probe_hist"]) == 2
    league.rivals.failed.clear()

    def paused(*a, **k):
        raise Paused

    league.run_eval = paused
    try:
        league.rivals.run(cfg)
        raise AssertionError("a pause was swallowed")
    except Paused:
        pass
    # a fall back to an earlier step forgets the later tests
    rec = league.rivals.record("rx")
    league.rivals.sync(rec, 7, {})
    assert [h[0] for h in rec["probe_hist"]] == [5], rec["probe_hist"]
    print("rival records and discoveries: ok")


def check_shake(tmp: Path):
    s = DEFAULTS["shake"]
    # the rates: halved with every second shake-up without a champion, lr never under 1.25e-5, never raised
    assert [lr_scale(n, s, 5e-5) for n in range(7)] == [1, 1, 0.5, 0.5, 0.25, 0.25, 0.25]
    assert lr_scale(40, s, 5e-5) == 0.25 and lr_scale(40, s, 1e-5) == 1.0 and lr_scale(4, {**s, "enabled": False}, 5e-5) == 1.0
    p = DEFAULTS["practice"]
    assert boosted(p, s, [], 500) == p and boosted(p, s, [300], 399)["share"] == 0.2 and boosted(p, s, [100, 300], 400) == p
    assert boosted({**p, "share": 0.7}, s, [300], 300)["share"] == 1.0 and boosted(p, {**s, "enabled": False}, [300], 300) == p

    league = rival_league(tmp, "shake", {"every": 1000, "decisions": 4000})
    cfg = merged(league.config(), {"shake": {"after_evals": 3}})
    verdict = lambda k, passed=False: write_atomic(league.dir / "eval" / f"{k:05d}" / "verdict.json", json.dumps({"iteration": k, "pass": passed, "reasons": []}))
    write_atomic(league.dir / "eval" / "c000" / "master.json", "{}")
    verdict(25), verdict(50, True), verdict(75), verdict(100)
    streak = lambda after, upto: refused_streak(league.dir / "eval", after, upto)
    assert streak(50, 100) == 2 and streak(0, 100) == 2 and streak(75, 100) == 1 and streak(50, 75) == 1 and streak(100, 100) == 0
    league.rivals.run(cfg)
    born = {slot: league.rivals.record(slot)["born_iter"] for slot in ("rx", "ra", "rb")}
    assert born == {"rx": 100, "ra": 100, "rb": 100}
    league.iteration = 100
    league.shake_up(cfg)
    assert "shakes" not in league.state, "two refusals are not three"
    verdict(125)
    league.iteration = 125
    write_atomic(league.weights_path(125), toy_net(9).flat().tobytes())
    league.shake_up(cfg)
    born = {slot: league.rivals.record(slot)["born_iter"] for slot in ("rx", "ra", "rb")}
    assert league.state["shakes"] == [125] and born == {"rx": 125, "ra": 125, "rb": 125} and league.state["lr_scale"] == 1.0, (league.state, born)
    assert len(list((league.dir / "rivals" / "retired").glob("*.json"))) == 3
    league.shake_up(cfg)  # taken up again after a kill: not a second time
    assert league.state["shakes"] == [125]
    for k in (150, 175, 200):
        verdict(k)
    league.iteration = 200
    write_atomic(league.weights_path(200), toy_net(9).flat().tobytes())
    league.shake_up(cfg)
    assert league.state["shakes"] == [125, 200] and league.state["lr_scale"] == 0.5, league.state
    assert league.shakes_since(league.champion()) == [125, 200]
    # a champion ends it: the shake-ups before it count no longer
    assert league.shakes_since({"iteration": 225}) == []
    off = merged(cfg, {"shake": {"enabled": False}})
    for k in (225, 250, 275):
        verdict(k)
    league.iteration = 275
    league.shake_up(off)
    assert league.state["shakes"] == [125, 200]
    print("shake-up: ok")


def check_caretaker_decisions(tmp: Path):
    cfg = caretaker.DEFAULTS
    now = 1_000_000.0
    seen = lambda **kw: {"alive": False, "foreign": False, "stop": None, "status": "running", "resumable": True, **kw}
    ask = lambda restarts=[], gave_up=False, **kw: caretaker.supervise(seen(**kw), restarts, gave_up, cfg, now)[0]
    assert ask(alive=True) == "alive" and ask(alive=None) == "wait" and ask(foreign=True) == "wait"
    assert ask() == "restart" and ask(status="failed") == "restart" and ask(status="paused") == "restart" and ask(status=None) == "restart"
    assert ask(stop="pause.cmd\n") == "user" and ask(stop="") == "user" and ask(stop="mine") == "user" and ask(status="done") == "user"
    assert ask(stop="caretaker: x\n") == "restart"
    assert ask(resumable=False) == "needs_you" and ask(gave_up=True) == "needs_you"
    # at most three restarts in six hours; older ones no longer count
    assert ask([now - 100, now - 200]) == "restart" and ask([now - 100, now - 200, now - 300]) == "needs_you"
    assert ask([now - 100, now - 200, now - 7 * 3600]) == "restart"

    t = 10_000.0
    kill, noted = caretaker.hung_step(None, t - 60, t, t - 600, 30)
    assert not kill and noted is None, "written a minute ago"
    kill, noted = caretaker.hung_step(None, t - 3600, t, t - 600, 30)
    assert not kill and noted == {"at": t, "newest": t - 3600}, "silent: noted first"
    assert caretaker.hung_step(noted, t - 3600, t + 600, t, 30) == (True, noted), "still so ten minutes on"
    assert caretaker.hung_step(noted, t - 3600, t + 60, t, 30)[0] is False, "too soon"
    assert caretaker.hung_step(noted, t + 100, t + 2400, t + 1800, 30) == (False, {"at": t + 2400, "newest": t + 100}), "it wrote since: from the start"
    woke = caretaker.hung_step(noted, t - 3600, t + 8 * 3600, t, 30)
    assert woke == (False, {"at": t + 8 * 3600, "newest": t - 3600}), "the PC slept: look again"
    assert caretaker.hung_step(noted, t - 3600, t + 600, None, 30)[0] is False

    assert caretaker.slow_now(["i40: speed: acting at 3"], 42) and not caretaker.slow_now(["i40: speed: acting at 3"], 60)
    assert not caretaker.slow_now(["i42: entropy low"], 42) and not caretaker.slow_now(["i80: speed: x"], 42) and not caretaker.slow_now([], 1)

    meta = {"featureVersion": 4, "G": 144, "shapes": [["W1", [1, 2]]], "params": 2, "nCards": 3, "cardIds": ["", "a", "b"]}
    decide = lambda **kw: caretaker.follow_decision(**{"relevant": False, "rules_old": "r", "rules_new": "r", "old_meta": meta, "new_meta": meta, "old_cards": "c", "new_cards": "c", **kw})[0]
    assert decide() == "nothing" and decide(relevant=True) == "rebundle"
    assert decide(rules_new="s") == "new_run" and decide(new_cards="d") == "new_run"
    assert decide(new_meta={**meta, "cardIds": ["", "a", "z"]}) == "new_run"
    for changed in ({"featureVersion": 5}, {"G": 150}, {"shapes": []}, {"params": 3}):
        assert decide(new_meta={**meta, **changed}, rules_new="s") == "needs_you", changed
    assert decide(new_meta=None) == "needs_you" and decide(rules_new=None) == "needs_you" and decide(rules_old=None) == "needs_you"

    assert caretaker.next_run("ppo5", lambda n: False) == "ppo6" and caretaker.next_run("ppo9", lambda n: n == "ppo10") == "ppo11"
    assert caretaker.next_run("smoke", lambda n: False) == "smoke2"
    assert [caretaker.next_letter(x) for x in ("E", "F", "Z", "AZ", "")] == ["F", "G", "AA", "BA", ""]
    assert caretaker.still_bad(True, "") and not caretaker.still_bad(True, "ml/wolml/league.py") and not caretaker.still_bad(False, "")
    old = {"decisions": 5, "yardstick": {"field_init": ["c000"], "every": 200}}
    yard = {"field": ["net:sim-out/ml/ppo5/yardstick/c000.bin,as=c000", "net:sim-out/ml/ppo5/yardstick/e0.bin,as=e0", "x:m=sim-out/ml/ppo5/yardstick/vp6.json,as=vp6"]}
    got = caretaker.new_config(old, yard, "ppo5")
    assert got["yardstick"] == {"every": 200, "field_init": ["c000", "net:sim-out/ml/ppo5/yardstick/c000.bin,as=ppo5-c000", yard["field"][1], yard["field"][2]]}, got
    assert got["decisions"] == 5 and old["yardstick"]["field_init"] == ["c000"], "the old settings are left as they were"
    assert caretaker.new_config(old, None, "ppo5")["yardstick"]["field_init"] == ["c000", "net:sim-out/ml/ppo5/champions/c000/weights.bin,as=ppo5-c000"]

    days = ["2026-01-03", "before-switch", "2026-01-01", "2026-01-04", "2026-01-02", "2026-01-05.part"]
    assert caretaker.to_prune(days, 3) == ["2026-01-01"] and caretaker.to_prune(days[:2], 3) == []

    run = tmp / "kept"
    keep = ["best.json", "league.json", "state.json", "ckpt/latest.pt", "init.bin", "champions/c001/weights.bin", "rivals/rx/rival.json", "rivals/rx/ckpt/latest.pt",
            "rivals/ra/style.json", "yardstick.jsonl", "habits-trend.md", *[f"snap/i{k:05d}.bin" for k in range(30, 80, 10)], "learner/i00071.bin"]
    left = ["ckpt/i00050.pt", "snap/i00010.bin", "snap/i00020.bin", "learner/i00070.bin", "iter/00001/status.json", "bundle/ml.mjs", "node.log",
            "champions/c001/style.log", "rivals/rx/iter/status.json"]
    for f in keep + left:
        write_atomic(run / f, "x")
    assert sorted(p.relative_to(run).as_posix() for p in caretaker.backup_files(run)) == sorted(keep)
    print("caretaker decisions: ok")


class Pretend(caretaker.Caretaker):
    """A caretaker whose processes and git are made up: `world` says which runs are alive and takes what it is asked."""

    def __init__(self, root: Path, world: dict, dry: bool = False):
        super().__init__(root, dry)
        self.world = world

    def observe(self, name: str) -> dict:
        status = self.json_of(self.sim / name / "status.json")
        alive = name in self.world["alive"]
        return {"alive": alive, "pid": 7 if alive else None, "foreign": not alive and self.held(), "stop": self.text(self.sim / name / "STOP"),
                "status": status.get("state"), "iteration": status.get("iteration", 0), "updated": status.get("updated"), "resumable": (self.sim / name / "state.json").exists()}

    def held(self) -> bool:
        return bool(self.world["alive"])

    def start(self, worktree: Path, name: str, args: list[str]) -> bool:
        self.world["started"].append((name, args))
        if self.world["dies"]:
            return True
        self.world["alive"].add(name)
        return True

    def kill(self, pid: int):
        self.world["killed"].append(pid)
        self.world["alive"].clear()

    def unfit(self, worktree: str, to: str | None) -> list[str]:
        return []

    def checkout(self, to: str):
        self.world["head"] = to

    def must_git(self, *args: str) -> str:
        return self.world["head"]

    def fetch_tapes(self) -> str | None:  # never the real one: no test asks the database anything
        self.world["fetched"] = self.world.get("fetched", 0) + 1
        return self.world.get("tape_error")


def check_caretaker_calls(tmp: Path):
    root = tmp / "care"
    sim = root / "sim-out" / "ml"
    run = sim / "ppo5"
    world = {"alive": {"ppo5"}, "started": [], "killed": [], "dies": False, "head": "old"}
    status = lambda k, state="running", at="2999-01-01 00:00:00", name="ppo5": write_atomic(sim / name / "status.json", json.dumps({"state": state, "iteration": k, "updated": at}))
    write_atomic(sim / "caretaker.json", json.dumps({"follow_main": False, "backup_dir": str(root / "backups"), "fetch_tapes": False}))
    write_atomic(sim / "current.json", json.dumps({"run": "ppo5", "letter": "F", "worktree": str(CODE), "root": str(root)}))
    write_atomic(run / "state.json", json.dumps({"commit": "old", "letter": "F", "alarms": [], "card_hash": "c"}))
    status(10)

    def call(dry=False) -> Pretend:
        c = Pretend(root, world, dry)
        c.once()
        return c

    c = call()
    assert not world["started"] and "ppo5 (letter F), iteration 10" in (sim / "NOW.md").read_text() and "Paused: no" in (sim / "NOW.md").read_text()
    # the day's tapes: asked for once a day, even when it fails, and the score goes on the page
    settings_file = sim / "caretaker.json"
    quiet = settings_file.read_text()
    write_atomic(settings_file, json.dumps({**json.loads(quiet), "fetch_tapes": True}))
    world["tape_error"] = "not signed in"
    call()
    call()
    assert world["fetched"] == 1 and "fetching the tapes failed: not signed in" in (sim / "NOW.md").read_text() and "against the bot" not in (sim / "NOW.md").read_text()
    write_atomic(root / tapes.DEFAULTS["path"], json.dumps({"a": tape_row(1, 3, 9)}))
    noted = json.loads((sim / "caretaker-state.json").read_text())
    del noted["last_tapes"], world["tape_error"]
    write_atomic(sim / "caretaker-state.json", json.dumps(noted))
    call()
    page = (sim / "NOW.md").read_text()
    assert world["fetched"] == 2 and "fetching the tapes" not in page and "You against the bot: 1 games, you won 1" in page, page
    write_atomic(settings_file, quiet)
    assert list((root / "backups" / "ppo5").glob("*/state.json")), "the daily backup"
    # dead without anyone asking: started again, three times at most
    for n in range(1, 4):
        world["alive"].clear()
        call()
        assert world["started"][-1] == ("ppo5", ["-Resume"]) and len(world["started"]) == n
    world["alive"].clear()
    c = call()
    assert len(world["started"]) == 3 and c.state["gave_up"] and "needs you" in (sim / "NOW.md").read_text()
    world["alive"].add("ppo5")
    assert "gave_up" not in call().state and "needs you" not in (sim / "NOW.md").read_text()
    # somebody's STOP, or a pause: nothing is done
    world.update(alive=set(), started=[])
    write_atomic(sim / "caretaker-state.json", json.dumps({"run": "ppo5"}))
    write_atomic(run / "STOP", "pause.cmd\n")
    call()
    write_atomic(sim / "PAUSE", "x")
    (run / "STOP").unlink()
    c = call()
    assert not world["started"] and "Paused: yes" in (sim / "NOW.md").read_text()
    (sim / "PAUSE").unlink()
    # a STOP of its own with nothing under way is taken away
    write_atomic(run / "STOP", "caretaker: left over\n")
    call()
    assert world["started"] == [("ppo5", ["-Resume"])] and not (run / "STOP").exists()

    # a dry run says what it would do and writes nothing
    world.update(alive=set(), started=[])
    before = {p: p.read_bytes() for p in sim.rglob("*") if p.is_file()}
    call(dry=True)
    assert not world["started"] and before == {p: p.read_bytes() for p in sim.rglob("*") if p.is_file()}

    # silent twice over: killed and started again
    world.update(alive={"ppo5"}, started=[])
    write_atomic(sim / "caretaker-state.json", json.dumps({"run": "ppo5"}))
    long_ago = time.time() - 7200
    for p in run.rglob("*"):
        os.utime(p, (long_ago, long_ago))
    call()
    assert not world["killed"] and world["alive"]
    noted = json.loads((sim / "caretaker-state.json").read_text())
    noted["hung"]["at"] -= 600
    write_atomic(sim / "caretaker-state.json", json.dumps(noted))
    call()
    assert world["killed"] == [7] and world["started"] == [("ppo5", ["-Resume"])], world

    # slow: asked to stop, started again, watched until an iteration is done; only once
    world.update(alive={"ppo5"}, started=[], killed=[])
    status(30)
    write_atomic(run / "state.json", json.dumps({"commit": "old", "letter": "F", "alarms": ["i29: speed: acting at 3"]}))
    c = call()
    assert c.state["switch"]["step"] == "stopping" and (run / "STOP").read_text().startswith("caretaker")
    assert call().state["switch"]["step"] == "stopping" and not world["started"], "it ends by itself"
    world["alive"].clear()
    c = call()
    assert c.state["switch"]["step"] == "watching" and world["started"] == [("ppo5", ["-Resume"])] and not (run / "STOP").exists()
    assert call().state["switch"]["step"] == "watching"
    status(31)
    assert "switch" not in call().state
    c = call()
    assert "switch" not in c.state and "slow again" in c.state["notices"]["speed"]["text"]

    # new code the run doesn't get going with: tried three times, then the old code and run again
    world.update(alive=set(), started=[], dies=True, head="old")
    switch = {"kind": "rebundle", "why": "tools", "old_run": "ppo5", "run": "ppo5", "from": "old", "to": "new", "letter": "F", "step": "stopping", "tries": 0}
    write_atomic(sim / "caretaker-state.json", json.dumps({"run": "ppo5", "switch": switch}))
    write_atomic(run / "STOP", "caretaker: taking new code\n")
    status(40, "stopped")
    for _ in range(12):
        c = call()
        if "switch" not in c.state or c.state["switch"]["step"] == "back":
            break
    assert c.state["switch"]["step"] == "back" and [a for _, a in world["started"]] == [["-Resume", "-Rebundle"]] * 3 and world["head"] == "new", world
    world["dies"] = False
    c = call()
    assert "switch" not in c.state and world["head"] == "old" and c.state["bad_commit"] == "new" and "didn't get going" in c.state["notices"]["main"]["text"], c.state

    # new rules: a new run is started with its letter, champion and settings, then resumed if it has to be
    world.update(alive=set(), started=[], dies=True, head="old")
    switch = {"kind": "new_run", "why": "rules", "old_run": "ppo5", "run": "ppo6", "from": "old", "to": "new", "letter": "G", "init": "champ.bin", "config": "six.json", "step": "stopping", "tries": 0}
    write_atomic(sim / "caretaker-state.json", json.dumps({"run": "ppo5", "switch": switch}))
    status(40, "stopped")
    call()
    assert world["started"] == [("ppo6", ["-Letter", "G", "-Init", "champ.bin", "-Config", "six.json"])], world
    write_atomic(sim / "ppo6" / "state.json", "{}")
    call()  # found dead
    call()
    assert world["started"][-1] == ("ppo6", ["-Resume"]), world
    # somebody stops it while the change is under way: the change is dropped, the STOP stays
    write_atomic(sim / "ppo6" / "STOP", "pause.cmd\n")
    n = len(world["started"])
    assert "switch" not in call().state and len(world["started"]) == n and (sim / "ppo6" / "STOP").exists()
    print("caretaker calls: ok")


def tape_row(at: float, champion: int, human: int, **over) -> dict:
    """A fetched row: a two-player game as the app sends one (src/utils/dc/ml/tape.ts)."""
    buys = [[1, "a"], [2, "a"], [3, "b"], [4, "vp"], [5, "b"], [6, "b"], [8, "bad id"], [9, "a"], [10, "sv"]]
    seat = lambda k, hero, vp, bought: {"k": k, "hero": hero, "w": False, "vp": vp, "called": -1, "buys": bought, "fed": 0, "own": {}}
    tape = {"v": 1, "n": 2, "build": "abc", "champ": "shipped", "partial": False, "turns": 20, "seats": [seat("c", "h1", champion, [[1, "z"]]), seat("h", "h2", human, buys)]}
    return {"v": 1, "at": at, "t": json.dumps({**tape, **over})}


def check_tapes(tmp: Path):
    root = tmp / "learner-root"
    file = root / tapes.DEFAULTS["path"]
    assert tapes.load(file) == [], "no file yet"
    kicked = json.loads(tape_row(0, 1, 9)["t"])["seats"]
    kicked[1]["x"] = True
    rows = {"won": tape_row(2, 30, 41), "lost": tape_row(1, 30, 30), "partial": tape_row(3, 1, 9, partial=True), "no net": tape_row(4, 1, 9, champ=""),
            "kicked": tape_row(5, 1, 9, seats=kicked), "junk": {"v": 1, "at": 6, "t": "{"}, "odd": tape_row(7, 1, 9, seats=[{"k": "c"}]), "number": {"v": 1, "at": 8, "t": 3},
            "deep": {"v": 1, "at": 9, "t": "[" * 50_000}, "endless": tape_row(10, 1, 9, seats=[{**kicked[0], "vp": float("inf")}, kicked[1]]), "no time": {"v": 1, "t": "{}"}}
    # fetched from an export instead of the database: merged by id, and a tape already there stays
    export = tmp / "export.json"
    fetch = lambda got: (write_atomic(export, json.dumps(got)), subprocess.run(["node", str(CODE / "tools" / "ml" / "fetch-tapes.mjs"), "--root", str(root), "--from", str(export)],
                                                                                 capture_output=True, text=True, check=True).stdout)[1]
    assert f"{len(rows) - 1} new" in fetch({k: v for k, v in rows.items() if k != "number"})
    assert "0 new, 10 in all" in fetch({"won": tape_row(2, 99, 0)}) and "0 new" in fetch(None)
    got = tapes.load(file)
    assert [[s["vp"] for s in t["seats"]] for t in got] == [[30, 30], [30, 41]], got
    assert tapes.score_line(got) == "You against the bot: 2 games, you won 1"
    assert tapes.lessons(got, ["h2"]) == [{"hero": "h2", "cards": ["a", "a", "b", "b", "b"]}], "the winner's early buys, Kicks and bad ids left out"
    assert tapes.lessons(got, ["h1"]) == [], "a hero the run doesn't know"
    rare = {"buy.a": 1, "buy.b": 1, "buy.z": 98, "seats": 10}
    assert tapes.style_cards(got, rare) == ["a", "b"]
    assert tapes.style_cards(got, {"buy.a": 50, "buy.b": 1, "buy.z": 49}) == [], "only one card stands out"
    assert tapes.style_cards(got, {"seats": 10}) == [] and tapes.style_cards([], rare) == [], "an older checklist; no games"
    write_atomic(tmp / "broken.json", "[1, 2")
    assert tapes.load(tmp / "broken.json") == []

    # the league: lessons for practice, cards for a style rival, once for the same cards
    league = rival_league(tmp, "learner-root", {})
    cfg = league.config()
    assert league.lesson_cards(cfg) == [], "no champion's checklist yet"
    write_atomic(league.dir / "champions" / "c001" / "habits.json", json.dumps({"sums": rare}))
    assert league.lesson_cards(cfg) == ["a", "b"] and league.lesson_cards(merged(cfg, {"tapes": {"user_rival": False}})) == []
    assert league.tapes(merged(cfg, {"tapes": {"enabled": False}})) == [] and len(league.tapes(cfg)) == 2
    lists = {"heroes": ["h1", "h2"], "commanderHeroes": ["h1"], "situations": ["butcher"]}
    write_atomic(league.meta_dir / "meta.json", json.dumps(lists))
    plan = league.plan(100, merged(cfg, {"decisions": 200_000, "practice": {"share": 1, "kinds": {"user": 1}}}))
    assert {(t["practice"]["kind"], t["practice"]["hero"]) for t in plan["tasks"]} == {("user", "h2")}
    r = settings(cfg)
    style, count, colours = next_style(1, 0, r, set(), ["a", "b"])
    assert style == {"kind": "cards", "cards": ["a", "b"], "beta": r["beta"]} and (count, colours) == (1, 0), "no style's turn is taken"
    assert next_style(0, 0, r, {"cards:q,r"}, ["a", "b"])[0]["kind"] == "mill"
    league.rivals.birth("ra", "style", r, 100)
    league.rivals.birth("rb", "style", r, 100)
    assert [style_name(league.rivals.record(s)["style"]) for s in ("ra", "rb")] == ["cards:a,b", "mill"] and league.state["user_cards"] == ["a", "b"]
    league.rivals.birth("ra", "style", r, 100)
    assert style_name(league.rivals.record("ra")["style"]) == "colour:yellow", "the same cards make no second rival"
    print("tapes: ok")


def main():
    base = CODE / "sim-out" / "ml"
    base.mkdir(parents=True, exist_ok=True)
    tmp = Path(tempfile.mkdtemp(prefix="test-league-", dir=base))
    try:
        check_write_atomic(tmp)
        check_checkpoints(tmp)
        check_rewind(tmp)
        check_fall_back(tmp)
        check_finish(tmp)
        check_locks(tmp)
        check_thinning(tmp)
        check_rotate(tmp)
        check_merged()
        check_root(tmp)
        check_meta(tmp)
        check_speed()
        check_surgery()
        check_with_set()
        check_ppo_gae()
        check_ppo_unforced()
        check_ppo_forced()
        check_ppo_search()
        check_ppo_bias(tmp)
        check_ppo_lagged()
        check_practice(tmp)
        check_order(tmp)
        check_overlap(tmp)
        check_gates()
        check_field_test(tmp)
        check_reports(tmp)
        check_rival_decisions()
        check_rivals(tmp)
        check_engine_rivals(tmp)
        check_patch(tmp)
        check_engines_summary(tmp)
        check_rival_records(tmp)
        check_shake(tmp)
        check_tapes(tmp)
        check_caretaker_decisions(tmp)
        check_caretaker_calls(tmp)
        check_priority()
        print("all league checks passed")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
