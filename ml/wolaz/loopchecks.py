"""The loop's checks (docs/az.md, S8 and S9): python -m wolaz.loopchecks <dir> [--quick]

src/sim/dc/az/loop.test.ts calls this (AZ_PARITY=1). Under <dir> it makes a small git repository to build from, holds
and ends processes of its own, drives idle control with readings made up here, and makes a run home in which a short
two-arm trial is trained from the repository this file is in: started, refused a second time, its loop ended without
warning, workers of its players killed, paused, resumed, stopped, gone on with as at a logon and run into its disk cap.
It takes some minutes, holds locks of its own (never training's), moves no mouse and presses no key, and leaves no
process behind. --quick leaves out the trial. It prints a line of JSON with what it measured and exits 1 at the first
thing that is wrong."""
from __future__ import annotations

import json
import os
import shutil
import signal
import stat
import subprocess
import sys
import threading
import time
from pathlib import Path

from wolml import procs, saves

from . import boot, builds, cli, control, idle, machine, plan, winctl
from .shards import read_columns

QUIET = lambda _message: None
REPO = Path(__file__).resolve().parents[2]


def must(what: bool, why: str):
    if not what:
        raise AssertionError(why)


def check_spawn():
    """Children that end at once are no trouble (git does)."""
    for _ in range(12):
        p = machine.spawn(["cmd", "/c", "exit 0"] if os.name == "nt" else ["true"])
        must(p.wait(30) == 0, "a short child")


# ── the plan ──
def play_out(cfg: dict, tick: float) -> list[str]:
    """The arms of the blocks a run goes through, the loop's ticks adding up."""
    state, order = plan.new_state(cfg), []
    while (name := plan.next_block(cfg, state)) is not None:
        state["block"] = {"arm": name, "active": 0.0}
        order.append(name)
        while not plan.block_over(cfg, state):
            state["block"]["active"] += tick
            state["arms"][name]["active"] += tick
        state["block"] = None
        must(len(order) < 200, "the blocks never end")
    for name, a in state["arms"].items():
        must(a["active"] >= plan.budget_secs(cfg) - 0.5, f"{name} ended short of its hours")
    return order


def check_plan():
    cfg = plan.new_run("t", "trial")
    must(cfg["hours"] == 12 and plan.arms_of(cfg) == ("az", "ppo"), "a trial: two arms of 12 h")
    must(plan.new_run("t", "az")["hours"] == 0, "a run of one arm has no limit")
    must(plan.filled({"name": "t", "mode": "ppo"})["workers"] == plan.DEFAULTS["workers"], "missing settings are filled")
    for bad in ({"workers": 0}, {"workers": 1.5}, {"p1": 2}, {"ppo_train_workers": 99}, {"export_secs": -1},
                {"follow": 1}, {"nothing": 1}, {"idle": 1}, {"idle_secs": 0}, {"ram_floor_gb": 8}, {"slow_share": 1}):
        try:
            plan.new_run("t", "az", sets=bad)
        except ValueError:
            continue
        must(False, f"taken: {bad}")
    must(not plan.follows(cfg) and plan.follows(plan.new_run("t", "az"))
         and not plan.follows(plan.new_run("t", "ppo", sets={"follow": False})), "a trial never follows main")
    got = plan.new_run("t", "az", sets={"learner_options.az.window": 5})
    must(got["learner_options"]["az"] == {"window": 5} and plan.DEFAULTS["learner_options"]["az"] == {},
         "an arm's options, the defaults left alone")
    for name in ("", "..", "a/b", "a b"):
        try:
            plan.check_name(name)
        except ValueError:
            continue
        must(False, f"a name taken: {name!r}")

    must(play_out(cfg, 1.9) == ["az", "ppo"] * 12, "12 blocks each, in turns, none of a few seconds")
    for tick in (0.5, 0.51, 1.7):
        must(play_out(plan.new_run("t", "trial", 0.0667, {"block_hours": 2 / 60}), tick) == ["az", "ppo"] * 2,
             "no last block of seconds")
        must(play_out(plan.new_run("t", "trial", 100 / 3600, {"block_hours": 25 / 3600}), tick) == ["az", "ppo"] * 4,
             "short blocks take turns too")
    state = plan.new_state(cfg)
    state["block"] = {"arm": "ppo", "active": 10.0}
    must(plan.next_block(cfg, state) == "ppo", "a block cut off goes on")
    state["arms"]["az"]["active"] = state["arms"]["ppo"]["active"] = 12 * 3600
    state["block"] = None
    must(plan.next_block(cfg, state) is None, "finished")
    cfg["hours"] = 24
    must(plan.next_block(cfg, state) == "az", "extended")
    at = [0.0]
    worked = plan.Worked(lambda: at[0])
    for gap in (0.5, 0.5, 30.0, 0.5):  # the 30 s: held still
        at[0] += gap
        worked()
    must(worked() == 1.5 + plan.GAP_MAX, f"a hold counts as a moment: {worked()}")

    az = plan.new_run("t", "az")
    must([plan.search_share(az, "az", h * 3600) for h in (0, 1, 2, 9)] == [0.1, 0.175, 0.25, 0.25], "p ramps over 2 h")
    must(plan.search_share(az, "ppo", 9999) == 0, "PPO searches nothing")
    must(plan.crossed(3599.0, 1, 1) is None and plan.crossed(3599.7, 1, 1) == 1 and plan.crossed(7300, 1, 1) == 2,
         "the hours crossed")
    pool = [{"dir": f"s{i}", "hours": i, "sha": str(i)} for i in range(30)]
    kept, gone = plan.drop_old(pool, 29, 24)
    must([e["dir"] for e in gone] == [f"s{i}" for i in range(5)] and len(kept) == 25, "older than 24 h leave")
    pick = plan.pick_snapshots(kept, 3, 1, "az", 7, "29")
    must(pick == plan.pick_snapshots(kept, 3, 1, "az", 7, "29") and len(set(pick)) == 3 and "s29" not in pick,
         "a seeded pick, never the current net")
    must(plan.pick_snapshots(kept[:1], 3, 1, "az", 1, "5") == [], "the current net alone is no older net")
    names = [f"step-{i:08d}" for i in range(6)]
    must(plan.models_to_drop(names, 3, {names[0]}) == names[1:3], "the newest and those in use stay")
    must(plan.may_restart([0, 1], 10, 3) and not plan.may_restart([1, 2, 3], 10, 3)
         and plan.may_restart([1, 2, 3], 4000, 3), "three restarts an hour")


def check_control(d: Path):
    home = d / "control"
    home.mkdir()
    c = control.make_controller(home, {"idle": False}, {})
    must(c.want().state == control.RUN and not c.holding(), "nothing said: run")
    control.write_commands(home, paused=True)
    must(c.want().state == control.RELEASE, "paused")
    control.write_commands(home, stop=True)
    must(c.want().state == control.EXIT, "stop goes before pause")
    (home / control.FILE).write_text("{half")
    must(c.want().state == control.EXIT, "a file being written changes nothing")
    must(control.write_commands(home, paused=False)["stop"] is False, "a damaged file is written anew")


# ── processes ──
def sleeper(secs: float = 90, child: bool = True, stay: bool = True, note: Path | None = None) -> list[str]:
    """A command that starts one of its own (its number written to `note`) and sleeps, or ends and leaves it."""
    code = "import subprocess,sys,time\n"
    if child:
        code += f"k = subprocess.Popen([sys.executable, '-c', 'import time; time.sleep({secs})'])\n"
        if note:
            code += f"open({str(note)!r}, 'w').write(str(k.pid))\n"
    code += f"time.sleep({secs if stay else 0.5})\n"
    return [sys.executable, "-c", code]


def gone(pids, secs: float = 10) -> bool:
    end = time.monotonic() + secs
    while any(alive(p) for p in pids):
        if time.monotonic() > end:
            return False
        time.sleep(0.05)
    return True


def check_trees(d: Path):
    p = machine.spawn(sleeper(), tree=True)
    pids = wait(lambda: (got := machine.tree_pids(p)) and len(got) >= 2 and got, "a child and its own", 20)
    time.sleep(1)
    pids = machine.tree_pids(p)
    must(set(pids) <= set(machine.job_pids()), f"a child's own job is listed in ours: {pids}, {machine.job_pids()}")
    machine.kill_tree(p)
    must(gone(pids), "ending a child ends all it started")
    machine.close_tree(p)
    note = d / "grandchild"
    p = machine.spawn(sleeper(stay=False, note=note), tree=True)
    p.wait(30)
    left = int(note.read_text())
    must(alive(left), "left behind")
    machine.close_tree(p)
    must(gone([left]), "and ended when its parent's job is let go")

    # the builder's commands: cancelled, too slow, or failed
    cancel = d / "cancel"
    note.unlink()
    threading.Timer(2.0, cancel.write_text, ["now"]).start()
    began = time.monotonic()
    try:
        builds.run(sleeper(note=note), cancel=cancel)
        must(False, "not cancelled")
    except builds.Cancelled:
        pass
    must(time.monotonic() - began < 8 and gone([int(note.read_text())]), "cancelled at once, its own with it")
    cancel.unlink()
    for command, options, kind in ((sleeper(child=False), {"timeout": 1.0}, builds.TooSlow),
                                   ([sys.executable, "-c", "print('Test timed out in 5000ms'); raise SystemExit(1)"],
                                    {}, builds.NoVerdict),
                                   ([sys.executable, "-c", "raise SystemExit(1)"], {}, builds.BuildError)):
        try:
            builds.run(command, **options)
            must(False, f"no complaint: {kind.__name__}")
        except builds.BuildError as e:
            must(type(e) is kind, f"{type(e).__name__}, not {kind.__name__}")
    must(not machine.job_pids(), f"nothing left: {machine.job_pids()}")


# ── idle control ──
def check_brain():
    cfg = plan.new_run("t", "az")
    clock = [1000.0]

    def see(brain, secs: float, override: bool = False, idle_for: float = 700, ram: float = 20, gpu: float = 0,
            cpu: float = 0, **more) -> str:
        for _ in range(max(1, int(secs / 2))):
            clock[0] += 2
            r = idle.Reading(idle=idle_for, ram_free_gb=ram, **more)
            if brain.wants_load(idle_for, override):
                r.gpu, r.cpu = gpu, cpu
            brain.step(r, clock[0], override)
        return brain.state

    def leaves(brain, secs: float, **more) -> str:
        """Nobody touches anything for `secs`, from an input just now."""
        for t in range(2, int(secs) + 1, 2):
            see(brain, 2, idle_for=t, **more)
        return brain.state

    b = idle.Brain(cfg)
    must(see(b, 60, idle_for=10) == "waiting" and "keyboard" in b.why, f"someone is there: {b.why}")
    must(leaves(b, 598) == "waiting", "not ten minutes yet")
    must(see(b, 6, idle_for=602) == "running", f"free: {b.why}")
    b = idle.Brain(cfg)
    must(see(b, 30) == "waiting" and "measuring" in b.why, f"the others' load is measured first: {b.why}")
    must(see(b, 30) == "running", "then it starts")
    for more, word in (({"gpu": 60}, "graphics card"), ({"cpu": 60}, "processor"), ({"display": True}, "screen on"),
                       ({"full_screen": True}, "full screen"), ({"pad": True}, "controller"),
                       ({"ram": 11}, "memory")):
        b = idle.Brain(cfg)
        must(see(b, 200, **more) == "waiting" and word in b.why, f"{word}: {b.state}, {b.why}")
        want = b.want()
        must(want.state == control.RELEASE and want.quick and want.waiting, "nothing runs while waiting")

    def running() -> idle.Brain:
        b = idle.Brain(cfg)
        must(see(b, 70) == "running", "running")
        return b

    b = running()
    must(see(b, 2, gpu=100, cpu=100) == "running", "training's own load doesn't count against it")
    must(see(b, 2, idle_for=0.3) == "held" and b.want().state == control.SOFT, "an input holds it at once")
    must(leaves(b, 598) == "held", "held until free again, a short visit never ends the processes")
    must(see(b, 6, idle_for=604) == "running", f"goes on: {b.why}")
    for more in ({"idle_for": 1}, {"display": True}, {"pad": True}):
        b = running()
        see(b, 2, **more)
        must(see(b, 1190, **more) == "held", f"not yet twenty minutes: {more}")
        for _ in range(6):
            if see(b, 2, **more) != "held":
                break
        must(b.state == "waiting" and "held for 20 min" in b.why and b.want().quick, f"ended: {b.state}, {b.why}")

    b = running()  # they leave, but a game or a render goes on: its memory is given back all the same
    see(b, 2, idle_for=0.3)
    leaves(b, 598, gpu=60)
    must(see(b, 590, idle_for=602, gpu=60) == "held" and "graphics card" in b.why, f"held for load: {b.why}")
    for _ in range(10):
        if see(b, 2, idle_for=700, gpu=60) != "held":
            break
    must(b.state == "waiting" and "held for" in b.why and "graphics card" in b.why, f"ended: {b.state}, {b.why}")
    b = running()  # visit after visit, none of them long: one hold all the same
    for n in range(3):
        must(b.state == ("running" if n == 0 else "held"), f"visit {n}: {b.state}")
        see(b, 2, idle_for=0.3)
        leaves(b, 410)
    must(b.state == "waiting", f"ended after twenty minutes of visits: {b.state}, {b.why}")

    b = running()
    must(see(b, 8, ram=3) == "running", "a moment short of memory is nothing")
    must(see(b, 6, ram=3) == "held" and "memory" in b.why, "held for memory")
    must(see(b, 100, ram=5) == "held", "and not let go just over the floor")
    must(see(b, 2, ram=7) == "running", f"let go once there is room: {b.why}")
    must(see(b, 320, ram=3) == "waiting" and "memory" in b.why, f"ended when it stays short: {b.why}")
    must(see(b, 200, ram=11) == "waiting", "started only with plenty")
    must(see(b, 40, ram=20) == "waiting" and "resting" in b.why, f"and after a rest: {b.why}")
    must(see(b, 120, ram=20) == "running", f"then again: {b.why}")
    must(see(b, 320, ram=3) == "waiting", "short again")
    must(see(b, 560, ram=20) == "waiting", "a longer rest the second time")
    must(see(b, 120, ram=20) == "running" and see(b, 2000) == "running" and b.shortages == 0, "forgotten after a while")

    b = idle.Brain(cfg)
    must(see(b, 2, override=True, idle_for=0, gpu=99, display=True) == "running", "az now: who is there doesn't matter")
    must(see(b, 14, override=True, idle_for=0, ram=3) == "held", "memory still does")
    must(see(b, 2, override=True, idle_for=0, ram=7) == "running", "and goes on")
    must(see(b, 2, idle_for=0) == "held", "az now over: the person counts again")
    must(see(b, 2, override=True, idle_for=0) == "running", "az now on a held run lets it go")


def check_holding(d: Path, out: dict):
    """IdleControl on made-up readings, holding real processes."""
    home = d / "idle"
    home.mkdir()
    fake = home / "sensors.json"
    sense = lambda **what: saves.write_atomic(fake, json.dumps({"ram_free_gb": 20, **what}))
    away = lambda: sense(input_at=time.time() - 100)
    cfg = plan.new_run("t", "az", sets={"idle_secs": 3, "load_secs": 1, "presence_secs": 600})
    told = []
    away()
    c = idle.IdleControl(home, cfg, {"fake_sensors": str(fake)}, log=QUIET)
    children: list = []

    def ticker(name: str):
        mark = home / name
        code = (f"import time\nwhile True:\n    open({str(mark)!r}, 'a').write('.')\n    time.sleep(0.02)")
        children.append(machine.spawn([sys.executable, "-c", code], tree=True))
        return lambda: mark.stat().st_size if mark.exists() else 0

    def moves(size, secs: float = 0.5) -> bool:
        was = size()
        time.sleep(secs)
        return size() > was

    try:
        c.bind(lambda: [p for k in children for p in machine.tree_pids(k)], lambda: told.append(1))
        first = ticker("one")
        wait(lambda: c.want().state == control.RUN, "free", 10)
        wait(first, "the ticker", 20)
        began = time.monotonic()
        sense(input_at=time.time())
        wait(lambda: c.want().state == control.SOFT and c.holding(), "the hold", 5)
        out["hold_s"] = round(time.monotonic() - began, 2)
        must(out["hold_s"] < 2 and told, f"held within 2 s: {out['hold_s']}")
        must(not moves(first), "and standing still")
        must(not c.resume() and not moves(first, 0.2), "it stays held while someone is there")
        second = ticker("two")
        time.sleep(0.6)
        must(not moves(second), "one started during a hold is held too")
        sense(input_at=time.time())  # (still there)
        away()
        wait(lambda: c.want().state == control.RUN, "free again", 10)
        must(c.holding() and c.resume() and not c.holding(), "let go by the loop")
        must(moves(first) and moves(second), "going on")
        sense(input_at=time.time())
        wait(lambda: c.holding(), "held again", 5)
        control.write_commands(home, paused=True)
        paused = lambda: c.want().state == control.RELEASE and not c.want().waiting
        wait(lambda: paused() and c.want().quick, "pause goes before all, quickly with someone there", 5)
        must(not moves(first), "still held until the loop lets go")
        must(c.resume() and moves(first), "a paused one is let go, to end")
        time.sleep(0.6)
        must(not c.holding() and moves(first), "held that once: the learner gets to save")
        away()
        control.write_commands(home, paused=False)
        wait(lambda: c.want().state == control.RUN, "free once more", 10)
        control.write_commands(home, paused=True)
        wait(paused, "paused with nobody there", 5)
        time.sleep(0.6)
        must(not c.want().quick and not c.holding() and moves(first), "it ends in its own time")
        sense(input_at=time.time())
        wait(lambda: c.holding() and c.want().quick, "then someone comes: held, to end quickly", 5)
        must(not moves(first) and c.resume() and moves(first), "and let go to end")
        control.write_commands(home, paused=False, now_until=time.time() + 60)
        wait(lambda: c.want().state == control.RUN, "az now: training with someone there", 10)
        fake.write_text("{half")
        control.write_commands(home, now_until=None)
        wait(lambda: c.want().state == control.SOFT, "a sensor that can't be read counts as someone there", 5)
    finally:
        c.close()
        pids = machine.job_pids()
        for k in children:
            machine.kill_tree(k)
            machine.close_tree(k)
        must(gone(pids) and not c.holding(), "nothing left held or running")

    was = winctl.keep_awake(True)
    on = winctl.keep_awake(False)
    after = winctl.keep_awake(False)
    must(on & winctl.ES_SYSTEM_REQUIRED and not after & winctl.ES_SYSTEM_REQUIRED, f"keep-awake: {was:#x} {on:#x} {after:#x}")
    r = idle.Sensors(QUIET).read(lambda _idle: True, 0.0)
    must(r.idle >= 0 and r.ram_free_gb > 0, f"the real sensors: {r}")
    out["sensors"] = {"idle_s": round(r.idle), "full_screen": r.full_screen, "display": r.display, "pad": r.pad,
                      "gpu": r.gpu}


# ── the builder, on a repository of three files ──
class Small(builds.Steps):
    """The real git steps; the bundle is the one source file, and a check that fails when it says so."""

    def __init__(self):
        super().__init__(QUIET, None)
        self.checks = 0

    def install(self, tree: Path):
        pass

    def bundle(self, tree: Path, out: Path) -> list[str]:
        text = (tree / "src" / "game.ts").read_text()
        for name in builds.ENTRIES:
            (out / f"{name}.mjs").write_text(text)
        return ["src/game.ts"]

    def check(self, build: Path, tree: Path, exports, tmp: Path) -> dict:
        self.checks += 1
        text = (build / "actors.mjs").read_text()
        if "broken" in text:
            raise builds.BuildError("the games failed")
        if "slow" in text:
            raise builds.TooSlow("the games took too long")
        if "stopped" in text:
            raise builds.Cancelled("cancelled")
        return {"engineHash": "x", "seconds": {}}


def check_builder(d: Path):
    repo, home, tree = d / "repo", d / "built", d / "tree"
    steps = Small()
    git = lambda *a, at=repo: steps.git(at, "-c", "user.name=check", "-c", "user.email=check@invalid", *a)
    repo.mkdir()
    git("init", "--quiet", "--initial-branch=main")

    def commit(files: dict, message: str) -> str:
        for name, text in files.items():
            (repo / name).parent.mkdir(parents=True, exist_ok=True)
            (repo / name).write_text(text)
        git("add", "-A")
        git("commit", "--quiet", "-m", message)
        return git("rev-parse", "HEAD")

    config = {"repo": str(repo), "worktree": str(tree)}
    ensure = lambda **more: builds.ensure(home, config, steps=steps, log=QUIET, **more)
    commit({"README.md": "x"}, "nothing to build")
    got = ensure()
    must(not got["ok"] and got["build"] is None, f"a repository without the code builds nothing: {got}")

    first = commit({"src/game.ts": "v1", "ml/wolaz/loop.py": "a = 1", "ml/wolml/saves.py": "b = 1",
                    "package-lock.json": "{}"}, "v1")
    got = ensure()
    must(got["ok"] and got["changed"] and got["commit"] == first and steps.checks == 1, f"the first build: {got}")
    one = got["build"]
    must(builds.current(home)["build"] == one and (tree / ".git").is_file(), "named, from a worktree")
    got = ensure()
    must(got["ok"] and not got["changed"] and steps.checks == 1, "nothing new")
    other = commit({"README.md": "y"}, "something else")
    got = ensure()
    must(got["build"] == one and steps.checks == 1 and builds.current(home)["commit"] == other,
         "a change elsewhere builds nothing")

    commit({"src/game.ts": "v2"}, "v2")
    got = ensure()
    two = got["build"]
    must(got["ok"] and got["changed"] and two != one and (tree / "src" / "game.ts").read_text() == "v2", "taken up")
    builds.freeze(home, home / "runs" / "pinned", two)  # a trial's: never pruned

    commit({"src/game.ts": "broken"}, "broken")
    got = ensure()
    must(not got["ok"] and got["build"] == two and builds.current(home)["build"] == two, f"the old build stays: {got}")
    must((home / "builds" / "failed.json").exists() and not (home / "builds" / "_partial").exists(), "said, and tidied")
    seen = steps.checks
    must(not ensure()["ok"] and steps.checks == seen, "a commit that failed isn't tried again by itself")
    must(not ensure(retry=True)["ok"] and steps.checks == seen + 1, "but is when asked")
    old = json.loads((home / "builds" / "failed.json").read_text())
    (home / "builds" / "failed.json").write_text(json.dumps({**old, "time": old["time"] - builds.RETRY_SECS - 1}))
    must(not ensure()["ok"] and steps.checks == seen + 2, "and again after some hours")

    commit({"ml/wolaz/loop.py": "a = 2", "src/game.ts": "v3"}, "mended")
    junk = home / "builds" / "_partial"
    junk.mkdir()
    (junk / "half").write_text("left by a build that was cut off")
    got = ensure()
    must(got["ok"] and got["build"] not in (one, two) and not (home / "builds" / "failed.json").exists(), "mended")
    three = got["build"]

    # too slow or cancelled says nothing about the commit
    failed = home / "builds" / "failed.json"
    commit({"src/game.ts": "slow"}, "slow")
    seen = steps.checks
    got = ensure()
    must(not got["ok"] and got["build"] == three and json.loads(failed.read_text())["commit"] is None, f"slow: {got}")
    must(not ensure()["ok"] and steps.checks == seen + 2, "tried again at the next look")
    failed.unlink()
    commit({"src/game.ts": "stopped"}, "stopped")
    got = ensure()
    must(got.get("cancelled") and got["build"] == three and not failed.exists(), f"cancelled: {got}")
    steps.cancel = home / "cancel"
    steps.cancel.write_text("held")
    commit({"src/game.ts": "v4"}, "v4")
    seen = steps.checks
    got = ensure()
    must(got.get("cancelled") and steps.checks == seen and not failed.exists(), f"cancelled before it starts: {got}")
    steps.cancel.unlink()
    steps.cancel = None
    got = ensure()
    must(got["ok"] and got["build"] != three, f"taken up at the next look: {got}")

    # the worktree is training's own: whatever was cut off half way is put right
    gitdir = Path(git("rev-parse", "--absolute-git-dir", at=tree))
    number = [4]

    def again(what: str):
        number[0] += 1
        commit({"src/game.ts": f"v{number[0]}"}, what)
        got = ensure()
        must(got["ok"] and got["changed"] and (tree / "src" / "game.ts").read_text() == f"v{number[0]}",
             f"{what}: {got}")

    (tree / "src" / "game.ts").write_text("half written")
    again("files left half written")
    (gitdir / "index.lock").write_text("")
    (gitdir / "HEAD.lock").write_text("")
    again("stale locks")
    (tree / ".git").unlink()
    again("a folder with no .git")
    gitdir = Path(git("rev-parse", "--absolute-git-dir", at=tree))
    shutil.rmtree(gitdir)
    again("a folder git no longer knows")
    shutil.rmtree(tree)
    again("a folder that is gone, still on git's list")
    must(len(list(d.glob("tree.broken-*"))) >= 1, "what was broken is set aside")

    # anything training didn't make is left alone
    def refused(why: str, **more):
        got = builds.ensure(home, {**config, **more}, steps=steps, log=QUIET, retry=True)
        must(not got["ok"] and why in got["why"], f"{why}: {got}")

    commit({"src/game.ts": "w1"}, "w1")
    git("checkout", "--quiet", "-b", "mine", at=tree)
    refused("branch")
    git("checkout", "--quiet", "--detach", at=tree)
    (tree / builds.MARKER).unlink()
    (tree / "src" / "game.ts").write_text("someone's work")
    refused("lacks training's mark")
    must((tree / "src" / "game.ts").read_text() == "someone's work", "untouched")
    for p in tree.iterdir():  # a making cut off before the mark: nothing but .git
        if p.is_dir():
            shutil.rmtree(p)
        elif p.name != ".git":
            p.unlink()
    got = ensure(retry=True)
    must(got["ok"] and (tree / builds.MARKER).is_file() and (tree / "src" / "game.ts").read_text() == "w1", f"{got}")
    commit({"src/game.ts": "w1b"}, "w1b")
    mark = home / "builds" / "worktree.json"
    kept = mark.read_text()
    mark.unlink()
    (tree / "src" / "game.ts").write_text("someone's work")
    refused("didn't make it")
    must((tree / "src" / "game.ts").read_text() == "someone's work", "untouched")
    mark.write_text(kept)
    theirs = d / "theirs"
    theirs.mkdir()
    git("init", "--quiet", at=theirs)
    refused("repository of its own", worktree=str(theirs))
    plain = d / "plain"
    plain.mkdir()
    (plain / "notes").write_text("keep")
    refused("didn't make it", worktree=str(plain))
    must((plain / "notes").read_text() == "keep" and (theirs / ".git").is_dir(), "left as they were")
    got = ensure(retry=True)
    must(got["ok"], f"put right: {got}")

    # a look says whether main has changed what a build is made from, and builds nothing
    seen, built = steps.checks, got["build"]
    must(builds.look(home, config, built, steps)["moved"] is False, "not moved")
    commit({"README.md": "z"}, "elsewhere")
    must(builds.look(home, config, built, steps)["moved"] is False, "a change elsewhere")
    commit({"src/game.ts": "w2"}, "w2")
    saw = builds.look(home, config, built, steps)
    must(saw["moved"] is True and steps.checks == seen and builds.current(home)["build"] == built, f"moved: {saw}")
    must(json.loads((home / "builds" / "moved.json").read_text())["build"] == built, "written down")

    # the fetch is a git outside training's job, which nothing of ours ends
    git("remote", "add", "origin", str(repo))
    p = builds.start_fetch(repo, home / "builds" / "fetch.log")
    must(p.pid not in machine.job_pids() and p.wait(60) == 0, "the fetch")
    git("remote", "remove", "origin")

    # origin/main ahead of main is what is built; behind or aside, main is
    git("checkout", "--quiet", "-b", "ahead")
    ahead = commit({"src/game.ts": "v5, merged on the server"}, "v5")
    git("update-ref", "refs/remotes/origin/main", ahead)
    git("checkout", "--quiet", "main")
    got = ensure()
    must(got["ok"] and got["commit"] == ahead, f"origin ahead: {got}")
    wrong = ["noise", "X [ERROR] Unexpected end of file", "", "    src/a.ts:3:0:", *["stack"] * 300]
    said = builds.complaint("\n".join(wrong))
    must(said.splitlines()[0].startswith("X [ERROR] Unexpected end of file src/a.ts:3:0:"),
         f"the error comes first: {said[:90]}")
    main = commit({"src/game.ts": "v6, only here"}, "v6")
    got = ensure()
    must(got["ok"] and got["commit"] == main, f"origin aside: {got}")
    made = [p.name for p in (home / "builds").iterdir() if p.is_dir()]
    must(len(made) <= builds.KEEP + 2 and one not in made and two in made, f"old builds go, a pinned one stays: {made}")


# ── the loop ──
def alive(pid: int) -> bool:
    import ctypes
    from ctypes import wintypes

    k32 = ctypes.WinDLL("kernel32", use_last_error=True)
    k32.OpenProcess.restype = wintypes.HANDLE
    k32.OpenProcess.argtypes = [wintypes.DWORD, wintypes.BOOL, wintypes.DWORD]
    k32.GetExitCodeProcess.argtypes = [wintypes.HANDLE, ctypes.c_void_p]
    k32.CloseHandle.argtypes = [wintypes.HANDLE]
    h = k32.OpenProcess(0x1000, False, pid)
    if not h:
        return False
    code = wintypes.DWORD()
    k32.GetExitCodeProcess(h, ctypes.byref(code))
    k32.CloseHandle(h)
    return code.value == 259


def children_of(parent: int) -> list[int]:
    import ctypes
    from ctypes import wintypes

    class ENTRY(ctypes.Structure):
        _fields_ = [("size", wintypes.DWORD), ("usage", wintypes.DWORD), ("pid", wintypes.DWORD),
                    ("heap", ctypes.c_size_t), ("module", wintypes.DWORD), ("threads", wintypes.DWORD),
                    ("parent", wintypes.DWORD), ("priority", ctypes.c_long), ("flags", wintypes.DWORD),
                    ("name", ctypes.c_wchar * 260)]

    k32 = ctypes.WinDLL("kernel32", use_last_error=True)
    k32.CreateToolhelp32Snapshot.restype = wintypes.HANDLE
    k32.CreateToolhelp32Snapshot.argtypes = [wintypes.DWORD, wintypes.DWORD]
    for f in (k32.Process32FirstW, k32.Process32NextW):
        f.argtypes = [wintypes.HANDLE, ctypes.c_void_p]
    k32.CloseHandle.argtypes = [wintypes.HANDLE]
    snap = k32.CreateToolhelp32Snapshot(0x2, 0)
    entry, out = ENTRY(), []
    entry.size = ctypes.sizeof(entry)
    more = k32.Process32FirstW(snap, ctypes.byref(entry))
    while more:
        if entry.parent == parent and entry.name.lower() == "node.exe":
            out.append(entry.pid)
        more = k32.Process32NextW(snap, ctypes.byref(entry))
    k32.CloseHandle(snap)
    return out


def kill_a_worker_for_good(runner: int):
    """One worker, then the one that takes its place, three in all, each before it can finish a game."""
    seen = set(children_of(runner))
    victim = max(seen)
    for death in range(3):
        os.kill(victim, signal.SIGTERM)
        if death == 2:
            return
        victim = wait(lambda: sorted(set(children_of(runner)) - seen), "its replacement", 20)[0]
        seen.add(victim)


def wait(what, why: str, secs: float = 240):
    end = time.monotonic() + secs
    while True:
        got = what()
        if got:
            return got
        must(time.monotonic() < end, f"waited {secs:.0f} s for {why}")
        time.sleep(0.05 if secs <= 20 else 0.5)


def check_loop(d: Path, out: dict):
    home = d / "home"
    home.mkdir()
    locks = [f"Local\\AzCheck{os.getpid()}{c}" for c in "AB"]
    # (no repository and a worktree of its own: nothing here may follow the owner's main or touch training's worktree)
    (home / "config.json").write_text(json.dumps({"locks": locks, "check_test": None, "worktree": str(d / "never"),
                                                  "repo": str(d / "norepo")}))
    az = lambda *args: cli.main(["--home", str(home), *map(str, args)])
    sets = {"workers": 8, "flush_secs": 4, "export_secs": 8, "ingest_secs": 4, "ppo_ingest_secs": 2, "status_secs": 3,
            "milestone_hours": 20 / 3600, "snapshot_hours": 15 / 3600, "archive_every": 4, "archive_mb": 1,
            "learner_options.az.min_window": 1000, "learner_options.az.min_shards": 2,
            "learner_options.az.window": 8000, "learner_options.az.window_base": 8000,
            "learner_options.az.batch": 256, "learner_options.ppo.iteration": 20000,
            "learner_options.ppo.pending": 40000, "learner_options.ppo.batch": 1024, "idle": "false"}
    flags = [x for k, v in sets.items() for x in ("--set", f"{k}={v}")]
    again = ("start", "--source", REPO)
    start = (*again, "--run", "check", "--mode", "trial", "--hours", 80 / 3600, "--block-minutes", 40 / 60, *flags)
    run = home / "runs" / "check"
    state = lambda: builds.read_json(run / "state.json") or {"arms": {}, "block": None}
    page = lambda: (builds.read_json(home / "status.json") or {}).get("headline")
    up = lambda: procs.machine_held(locks[0])
    log = lambda: (run / "logs" / "loop.log").read_text(encoding="utf-8")

    def players() -> list[int]:
        got = []
        for arm in ("az", "ppo"):
            s = builds.read_json(run / arm / "status.json") or {}
            got += [w["pid"] for w in s.get("workerList", []) if w.get("pid") and alive(w["pid"])]
        return got

    try:
        other = procs.machine_lock(locks[1])
        must(az(*start) == 1 and not up() and not (home / "loop.json").exists(), "another run's lock turns a start away")
        other.release()
        must(az("start", "--source", REPO, "--run", "roomy", "--mode", "az", "--set", "min_free_gb=1000000", "--set",
                "idle=false") == 1 and not up(), "too little disk turns a start away")

        began = time.monotonic()
        must(az(*start) == 0, "started")
        out["start_s"] = round(time.monotonic() - began, 1)
        must(up() and az(*again) == 1, "a second start is refused")
        must("source" not in builds.read_json(home / "config.json"), "--source isn't kept")

        # the loop ends without warning, in the middle of training
        wait(lambda: state()["arms"].get("az", {}).get("step", 0) > 0 and players(), "the az arm to train")
        before, running = state()["arms"]["az"], players()
        os.kill(builds.read_json(home / "loop.json")["pid"], signal.SIGTERM)
        killed = time.monotonic()
        wait(lambda: not any(alive(p) for p in running), "the players to end with the loop", 20)
        out["children_gone_s"] = round(time.monotonic() - killed, 1)
        wait(lambda: log().count("the loop starts") == 2 and "learner ready" in log().split("the loop starts")[2],
             "it to go on", 60)
        resumed = int(log().split("the loop starts")[2].split("learner ready: step ")[1].split(",")[0])
        must(resumed >= before["step"], f"nothing trained was lost: {resumed} after {before['step']}")
        out["step_before_kill"], out["step_resumed"] = before["step"], resumed
        pin = builds.frozen(run)
        must(pin and pin["build"] == builds.current(home)["build"], f"the trial is pinned: {pin}")

        # players that lose a worker for good are started again with all of them
        wait(lambda: page() == "Running" and len(players()) == 8, "all eight playing")
        arm = state()["block"]["arm"]
        status = builds.read_json(run / arm / "status.json")
        started_by_loop = children_of(builds.read_json(home / "loop.json")["pid"])
        workers = {w["pid"] for w in status["workerList"]}
        runner = next((p for p in started_by_loop if workers & set(children_of(p))), None)
        must(runner is not None, f"the runner of {arm}: {started_by_loop}, {workers}")
        kill_a_worker_for_good(runner)
        wait(lambda: "workers died three times over" in log(), "the loop to notice", 40)
        wait(lambda: not alive(runner), "the runner to end", 60)
        wait(lambda: len(players()) == 8 and (builds.read_json(run / arm / "status.json") or {}).get("workers", {})
             .get("lost") == 0, "all eight again", 60)

        wait(lambda: not up(), "the trial to finish", 420)
        s = state()
        for arm, a in s["arms"].items():
            must(a["active"] >= 79.5 and a["errors"] == 0 and a["step"] > 0, f"{arm}: {a}")
            kept = sorted(p.name for p in (run / arm / "milestones").iterdir())
            must(kept[0] == "h000" and len(kept) >= 3, f"{arm}'s milestones: {kept}")
            must(len(list((run / arm / "train" / "models").iterdir())) <= 4, f"{arm}: old exports go")
            archive = sum(p.stat().st_size for p in (run / arm / "archive").glob("*"))
            must(archive <= 1_100_000, f"{arm}'s archive: {archive}")
            lines = [json.loads(x) for x in (run / arm / "train" / "metrics.jsonl").read_text().splitlines()]
            if arm == "az":
                must(all(x["ratio_used"] <= 4.001 for x in lines if "ratio_used" in x), "no row trained on too often")
            else:
                numbers = [x["iteration"] for x in lines]
                must(numbers == list(range(1, len(numbers) + 1)), f"each iteration once: {numbers}")
                out["ppo_lagged"] = [x["lagged_share"] for x in lines]
            on_disk = sum(read_columns(p)[0]["rows"] for p in (run / arm / "shards").glob("*.wls2"))
            must(on_disk < 0.8 * a["rows"], f"{arm}: finished shards go ({on_disk} of {a['rows']} rows still there)")
            out[f"{arm}_rows_on_disk"] = on_disk
        must(page() == "Finished" and not players(), f"the page says {page()}")
        out["arms"] = {a: {k: v[k] for k in ("active", "finish", "games", "rows", "step", "iteration")}
                       for a, v in s["arms"].items()}

        must(az("extend", 1) == 0, "extended")
        cfg = json.loads((run / "run.json").read_text())
        must(abs(cfg["hours"] - (1 + 80 / 3600)) < 1e-9, "an hour more")
        must(az("pause") == 0 and az(*again) == 0, "a start while paused")
        wait(lambda: page() == "Paused", "the page to say paused", 30)
        time.sleep(3)
        must(up() and not players(), "paused: up, and nobody playing")
        had = state()["arms"]["az"]["active"] + state()["arms"]["ppo"]["active"]
        az("resume")
        wait(lambda: page() == "Running" and players(), "it to go on")
        wait(lambda: sum(a["active"] for a in state()["arms"].values()) > had + 8, "time to count again")
        began = time.monotonic()
        az("pause")
        wait(lambda: page() == "Paused" and not players(), "it to give the machine back", 90)
        out["pause_s"] = round(time.monotonic() - began, 1)
        az("resume")
        wait(players, "the players again")
        began = time.monotonic()
        must(az("stop", "--wait", 240) == 0 and not up() and not players(), "stopped")
        out["stop_s"] = round(time.monotonic() - began, 1)
        must(page() == "Stopped" and az("status") == 0, f"the page says {page()}")
        text = (home / "STATUS.md").read_text(encoding="utf-8")
        must("Rules: frozen for the whole trial" in text, "the page says the rules are frozen")

        # a logon goes on with training only if nothing says otherwise
        (home / "logon.py").write_text((Path(__file__).with_name("logon.py")).read_text(encoding="utf-8"),
                                       encoding="utf-8")
        logon = [sys.executable, "-B", str(home / "logon.py"), "--home", str(home), "--python", sys.executable]

        def refused(why: str, training: bool = False):
            began = log().count("the loop starts")
            must(subprocess.call(logon, timeout=60) == 0 and up() == training and log().count("the loop starts") == began,
                 f"a logon starts nothing: {why}")
            last = (home / "boot.log").read_text(encoding="utf-8").strip().splitlines()[-1]
            must("not started" in last and why in last, f"{why}: {last}")

        refused("stopped")
        control.write_commands(home, stop=False, paused=True)
        kept = state()
        saves.write_atomic(run / "state.json", json.dumps({**kept, "gave_up": "something broke", "restarts": [
            {"who": "learner", "at": time.time(), "why": "x"}]}))
        refused("something broke")
        must(state()["gave_up"] == "something broke" and len(state()["restarts"]) == 1, "nothing is cleared")
        saves.write_atomic(run / "state.json", json.dumps({**kept, "restarts": state()["restarts"]}))
        (home / boot.GAVE_UP).write_text("x")
        refused("crashed too often")
        (home / boot.GAVE_UP).unlink()
        started = log().count("the loop starts")
        at_logon = subprocess.Popen(logon)
        wait(lambda: up() and log().count("the loop starts") > started and page() == "Paused", "it to go on, paused", 90)
        must(len(state()["restarts"]) == 1 and not players(), "restart counts kept, nothing heavy while paused")
        refused("already up", training=True)
        must(not machine.end_if(os.getpid(), lambda _command: False) and not machine.end_if(0, lambda _command: True),
             "only what is asked for is ended")
        must(az("stop", "--kill") == 0 and not up() and at_logon.wait(60) == 0, "ended at once; the logon's process too")
        control.write_commands(home, paused=False)

        az(*again, "--set", "cap_gb=0.001")
        wait(lambda: page() == "Needs you" and not up(), "the cap to stop it", 90)
        text = (home / "STATUS.md").read_text(encoding="utf-8")
        must("over its cap" in text and not players(), "and say why")
        must(not any((run / a / "archive").exists() for a in ("az", "ppo")), "the archive was the first to go")

        # a part that keeps crashing: started again three times, then the run waits for its owner
        az(*again, "--run", "crashing", "--mode", "az", "--set", "workers=2", "--set", "status_secs=3", "--set",
           "learner_options.az.nothing=1", "--set", "idle=false", "--set", "follow=false")
        wait(lambda: (builds.read_json(home / "status.json") or {}).get("run") == "crashing" and page() == "Needs you"
             and not up(), "a learner that keeps crashing to stop the run", 150)
        text = (home / "STATUS.md").read_text(encoding="utf-8")
        said = (home / "runs" / "crashing" / "logs" / "loop.log").read_text(encoding="utf-8")
        must("crashed more than 3 times" in text and said.count("the learner stopped") == 4 and not players(),
             f"four tries, then it says so: {said[-800:]}")
        must(not (d / "never").exists(), "no worktree was made")
    finally:
        if up():
            control.write_commands(home, stop=True)
            end = time.monotonic() + 150
            while up() and time.monotonic() < end:
                time.sleep(1)
            if up():
                subprocess.run(["taskkill", "/F", "/T", "/PID", str(builds.read_json(home / "loop.json")["pid"])])


def main(d: Path, quick: bool = False) -> int:
    out: dict = {}
    work = d / "work"
    if work.exists():  # (git's files are read-only)
        shutil.rmtree(work, onexc=lambda f, path, _e: (os.chmod(path, stat.S_IWRITE), f(path)))
    work.mkdir(parents=True)
    for name, check in (("plan", check_plan), ("spawn", check_spawn), ("trees", lambda: check_trees(work)),
                        ("control", lambda: check_control(work)), ("brain", check_brain),
                        ("holding", lambda: check_holding(work, out)), ("builder", lambda: check_builder(work)),
                        ("loop", lambda: check_loop(work, out))):
        if quick and name == "loop":
            continue
        began = time.monotonic()
        check()
        out[f"{name}_s"] = round(time.monotonic() - began, 1)
        print(f"checked: {name}", file=sys.stderr, flush=True)
    print(json.dumps(out))
    return 0


if __name__ == "__main__":
    sys.exit(main(Path(sys.argv[1]).resolve(), "--quick" in sys.argv[2:]))
