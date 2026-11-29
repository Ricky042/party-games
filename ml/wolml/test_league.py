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
from .saves import load_ckpt, rewind, rotate_log, save_ckpt, thin_snaps, write_atomic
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
        check_priority()
        print("all league checks passed")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
