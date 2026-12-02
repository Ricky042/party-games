"""The loop (docs/az.md, S8): one process that keeps a run going. It starts the actors (the Node bundle) and the learner
(learner.py), hands each new net to the actors through their control file, keeps the older nets they also play against,
takes a trial's two arms in turns, follows the code between blocks, keeps the disk in hand, and writes STATUS.md.

    python -B -m wolaz.loop --home <home> --build <id> [--token <t>]     (from the build's ml/; boot.py starts it)

It holds the machine (Global\\WolAz and Global\\WolLeague) while it is up, and every child is in its job object, so they
end when it does. Everything it has to remember is in <run>/state.json (whole or not at all); the learner's counts are
in its checkpoint. Time is counted in ticks of at most 2 s, and none while the processes are held still.

Whether it may train is its controller's word (control.py; idle.py trains only while the computer is free). Held still,
every child is suspended but the builder, which is told to stop instead: it may be in the middle of git.

It never waits on a child: each tick looks, decides and returns. Exit codes: 0 done (stopped, or every arm has had its
hours), 3 it can't go on without its owner, 75 start again from the newer build, anything else a crash."""
from __future__ import annotations

import argparse
import json
import os
import queue
import shutil
import subprocess
import sys
import threading
import time
import traceback
from pathlib import Path

from wolml import procs, saves

from . import builds, control, machine, plan, status, winctl
from .learner import PREFIX

DONE, NEEDS_OWNER, RESTART = 0, 3, 75
TICK = 0.5
DT_MAX = 2.0  # a longer gap was a suspension or a stall: not counted
GB = 1024 ** 3
LOOK_SECS = 3600.0      # a look at the code (a build and its check) taking longer than this is cancelled
CANCEL_SECS = 600.0     # a builder that was told to stop and hasn't (a git stuck) is ended after this long
SPEED_WARM = 120.0      # the players' speed isn't judged in their first seconds of play,
SPEED_WINDOW = 120.0    # and then over stretches this long


def stamp() -> str:
    return time.strftime("%Y-%m-%d %H:%M:%S")


def read_json(path: Path) -> dict | None:
    return builds.read_json(path)


def write_json(path: Path, what):
    saves.write_atomic(path, json.dumps(what, indent=1))


def folder_bytes(folder: Path) -> int:
    total = 0
    for dirpath, _, names in os.walk(folder):
        for n in names:
            try:
                total += os.path.getsize(os.path.join(dirpath, n))
            except OSError:
                pass  # gone while being looked at
    return total


def copy_dir(source: Path, to: Path, also: dict | None = None):
    """A copy of a model directory that appears whole (with `also` as more files)."""
    part = to.with_name(to.name + ".partial")
    shutil.rmtree(part, ignore_errors=True)
    shutil.copytree(source, part)
    for name, text in (also or {}).items():
        (part / name).write_text(text, encoding="utf-8")
    shutil.rmtree(to, ignore_errors=True)
    saves.replace(part, to)


def weights_sha(model: Path) -> str:
    import hashlib

    return hashlib.sha256((model / "weights.bin").read_bytes()).hexdigest()


class Child:
    """A process of the loop's, its output in a log. What it starts ends with it (the players' workers would otherwise
    outlive a runner that was ended, with nothing left to end a game that never ends)."""

    def __init__(self, args: list, cwd: Path | None, env: dict, log: Path, pipe: bool = False):
        log.parent.mkdir(parents=True, exist_ok=True)
        self.log = open(log, "ab")
        try:
            self.p = machine.spawn([str(a) for a in args], tree=True, cwd=str(cwd) if cwd else None, env=env,
                                   stdin=subprocess.PIPE if pipe else subprocess.DEVNULL,
                                   stdout=subprocess.PIPE if pipe else self.log, stderr=self.log)
        except BaseException:
            self.log.close()
            raise
        self.asked_to_stop = False
        self.stopping_for = 0.0

    def poll(self) -> int | None:
        code = self.p.poll()
        if code is not None:
            machine.close_tree(self.p)
            if not self.log.closed:
                self.log.close()
        return code

    def kill(self):
        machine.kill_tree(self.p)
        self.poll()


class Actors(Child):
    def __init__(self, args: list, env: dict, arm: Path):
        self.out = arm
        (arm / "STOP").unlink(missing_ok=True)
        (arm / "status.json").unlink(missing_ok=True)
        super().__init__(args, None, env, arm / "actors.log")
        self.status: dict | None = None
        self.silent = 0.0
        self.counted = {"games": 0, "rows": 0, "errors": 0}
        self.restoring = False  # being ended so that a new one has all its workers

    def workers(self) -> dict:
        return (self.status or {}).get("workers") or {}

    def lost(self) -> int:
        """Workers that died three times over and have not been replaced."""
        return int(self.workers().get("lost", 0))

    def share(self, wanted: int) -> float:
        """The part of a full set of players this one is: its arm is charged that much of the time."""
        if self.restoring:
            return min(1.0, self.workers().get("alive", 0) / wanted)
        return max(0.0, 1.0 - self.lost() / wanted)

    def look(self, dt: float) -> dict:
        """The runner's status.json if it is new: what it has made since the last look."""
        self.silent += dt
        s = read_json(self.out / "status.json")
        if not s or (self.status and s.get("updatedAt") == self.status.get("updatedAt")):
            return {}
        self.status = s
        self.silent = 0.0
        more = {k: s.get(k, 0) - self.counted[k] for k in self.counted}
        self.counted = {k: s.get(k, 0) for k in self.counted}
        return more

    def stop(self):
        if not self.asked_to_stop:
            self.asked_to_stop = True
            (self.out / "STOP").write_text("asked by the loop\n")


class Learner(Child):
    def __init__(self, args: list, cwd: Path, env: dict, arm: Path):
        super().__init__(args, cwd, env, arm / "learner.log", pipe=True)
        self.events: queue.Queue = queue.Queue()
        self.ready = False
        self.busy: str | None = None
        self.silent = 0.0
        self.error = ""
        self.iteration_rows = 0
        self.reader = threading.Thread(target=self._read, daemon=True)
        self.reader.start()

    def _read(self):
        for raw in self.p.stdout:
            line = raw.decode("utf-8", errors="replace").strip()
            if line.startswith(PREFIX):
                try:
                    self.events.put(json.loads(line[len(PREFIX):]))
                except ValueError:
                    pass  # cut short by the process's end

    def send(self, cmd: str, **what):
        try:
            self.p.stdin.write((json.dumps({"cmd": cmd, **what}) + "\n").encode())
            self.p.stdin.flush()
        except (OSError, ValueError):
            return  # it has ended: poll says so
        if cmd not in ("interrupt", "exit"):
            self.busy = cmd
            self.silent = 0.0

    def stop(self):
        if not self.asked_to_stop:
            self.asked_to_stop = True
            self.send("interrupt")
            self.send("exit")


class Loop:
    def __init__(self, home: Path, build: str, controller: control.Controller | None = None):
        self.home = Path(home)
        current = read_json(self.home / "current.json")
        if not current:
            raise RuntimeError(f"{self.home / 'current.json'} names no run")
        self.name = current["run"]
        self.dir = self.home / "runs" / self.name
        cfg = read_json(self.dir / "run.json")
        if cfg is None:
            raise RuntimeError(f"{self.dir / 'run.json'} can't be read")
        self.cfg = plan.filled(cfg)
        self.cfg_seen = (self.dir / "run.json").stat().st_mtime_ns
        self.build = build
        self.build_dir = self.home / "builds" / build
        self.config = read_json(self.home / "config.json") or {}
        state = read_json(self.dir / "state.json")
        if state is None and (self.dir / "state.json").exists():
            raise RuntimeError(f"{self.dir / 'state.json'} can't be read: it isn't written over")
        self.state = state or plan.new_state(self.cfg)
        for name in plan.arms_of(self.cfg):
            self.state["arms"][name] = {**plan.new_arm(), **self.state["arms"].get(name, {})}
        self.restarts: list = self.state.setdefault("restarts", [])
        self.env = builds.child_env(self.home / "tmp")
        self.log_file = self.dir / "logs" / "loop.log"
        self.controller = controller or control.make_controller(self.home, self.cfg, self.config, self.log)

        self.phase = "idle"
        self.want = control.Want(control.RUN)
        self.actors: Actors | None = None
        self.learner: Learner | None = None
        self.tool: Child | None = None
        self.builder: Child | None = None
        self.look: dict | None = None  # a look at the code under way: the fetch, then the builder
        self.fetching: subprocess.Popen | None = None
        self.cancel_file = self.home / "builds" / "cancel"
        self.jobs: list = []          # model tool jobs still to run before a block
        self.tool_secs = 0.0
        # look at the code before the first block: whoever started the loop may have built nothing (the logon)
        self.check_due = True
        self.exit_code: int | None = None
        # a run that gave up stays given up until `az start` forgets it
        self.giving_up: str | None = self.state.get("gave_up")
        self.soft = False
        self.soft_said = 0.0
        self.awake = False
        self.speed: tuple | None = None
        self.slow: str | None = None
        self.ctl: dict = {}
        self.elapsed = 0.0            # ticks counted since the start
        self.due: dict[str, float] = {}
        self.dt = 0.0
        self.fast: set[int] = set()
        self.run_bytes = 0
        self.disk_free = 0
        self.said_status = None
        self.finish: dict = {}
        self.ppo = {"stage": "play", "held": 0.0}
        self.ingested_at = 0.0
        self.controller.bind(self.holdable, self.hold_builder)
        if self.cfg["mode"] == "trial":
            self.keep_the_pin()

    def keep_the_pin(self):
        """A trial runs one build from its first block to its last."""
        pin = builds.frozen(self.dir)
        if pin is None:
            builds.freeze(self.home, self.dir, self.build)
        elif pin["build"] != self.build:
            if builds.intact(self.home, pin["build"]):
                self.log(f"this trial runs build {pin['build']}, not {self.build}: starting again from it")
                self.exit_code = RESTART
            else:
                self.give_up(f"The trial's build {pin['build']} is missing or damaged. `az start --new-build` goes on "
                             "with the code as it is now (the trial's two arms will then not all be under one set of "
                             "rules).")

    # ── small things ──
    def log(self, message: str):
        line = f"{stamp()} {message}"
        try:
            self.log_file.parent.mkdir(parents=True, exist_ok=True)
            with open(self.log_file, "a", encoding="utf-8") as f:
                f.write(line + "\n")
        except OSError:
            pass
        print(line, flush=True)

    def every(self, name: str, secs: float) -> bool:
        if self.elapsed >= self.due.get(name, 0.0):
            self.due[name] = self.elapsed + secs
            return True
        return False

    def save(self):
        write_json(self.dir / "state.json", self.state)

    @property
    def block(self) -> dict | None:
        return self.state["block"]

    @property
    def arm_name(self) -> str | None:
        return self.block["arm"] if self.block else None

    @property
    def arm(self) -> dict:
        return self.state["arms"][self.arm_name]

    @property
    def arm_dir(self) -> Path:
        return self.dir / self.arm_name

    def to_phase(self, phase: str):
        if phase != self.phase:
            self.log(f"{self.phase} -> {phase}" + (f" (arm {self.arm_name})" if self.block else ""))
            self.phase = phase
            self.due["status"] = 0.0

    def give_up(self, why: str):
        if not self.giving_up:
            self.giving_up = why
            self.state["gave_up"] = why
            self.log(f"NEEDS YOU: {why}")
            self.save()

    def crashed(self, who: str, why: str) -> bool:
        """A child ended on its own. True: start it again."""
        now = time.time()
        mine = [r["at"] for r in self.restarts if r["who"] == who]
        self.log(f"the {who} stopped: {why}")
        if not plan.may_restart(mine, now, self.cfg["restarts_an_hour"]):
            self.give_up(f"The {who} crashed more than {self.cfg['restarts_an_hour']} times in an hour. Last: {why[:300]} "
                         f"(logs in {self.arm_dir if self.block else self.dir}). `az start` tries again.")
            return False
        self.restarts.append({"who": who, "at": now, "why": why[:300]})
        del self.restarts[:-50]
        self.save()
        return True

    # ── the tick ──
    def run(self) -> int:
        last = time.monotonic()
        self.disk(first=True)
        while self.exit_code is None:
            now = time.monotonic()
            self.tick(min(now - last, DT_MAX))
            last = now
            if self.exit_code is None:
                time.sleep(TICK)
        self.close()
        return self.exit_code

    def tick(self, dt: float):
        self.want = want = self.controller.want()
        if want.state == control.SOFT and not self.giving_up:
            self.hold(want)
            return
        # (a hold may have begun and ended between two ticks: what is held is let go all the same)
        if (self.soft or self.controller.holding()) and not self.let_go(want):
            return
        self.dt = dt
        self.elapsed += dt
        if self.every("speed", 2.0):
            new = [p for p in machine.job_pids() if p not in self.fast]
            self.fast.update(machine.full_speed(new))
        if self.every("config", 5.0):
            self.reread()
        self.hear()
        self.disk()
        if self.giving_up or want.state in (control.RELEASE, control.EXIT):
            self.release()
        else:
            self.work()
        if self.every("save", 5.0):
            self.save()
        if self.every("status", self.cfg["status_secs"]):
            self.write_status()
        # (told to run, the loop always has the next thing to do, also in the moments with no child between two steps)
        self.keep_awake(want.state == control.RUN and not self.giving_up and self.exit_code is None)

    # ── holding still ──
    def holdable(self) -> list[int]:
        """What a hold suspends: every child and theirs, but for the builder and its own (asked from any thread)."""
        builder = self.builder
        spared = set(machine.tree_pids(builder.p)) if builder else set()
        return [p for p in machine.job_pids() if p not in spared]

    def hold_builder(self):
        """A hold begins: the builder is told to stop (asked from any thread)."""
        if self.builder is not None:
            try:
                self.cancel_file.write_text("held\n")
            except OSError:
                pass

    def hold(self, want: control.Want):
        self.keep_awake(False)
        self.cancel_look()
        self.controller.suspend(self.holdable())
        now = time.monotonic()
        if not self.soft:
            self.soft = True
            self.speed = None
            self.log(f"held still: {want.why}")
            self.soft_said = now
            self.write_status()
        elif now - self.soft_said >= self.cfg["status_secs"]:
            self.soft_said = now
            self.write_status()

    def let_go(self, want: control.Want) -> bool:
        """False: still held."""
        ending = self.giving_up or want.state in (control.RELEASE, control.EXIT)
        if ending and (want.quick or self.giving_up):
            # ended while still held, so that nothing wakes to use the computer on its way out
            for child in (self.actors, self.tool):
                if child:
                    machine.kill_tree(child.p)
            if self.learner:
                self.learner.stopping_for = 0.0  # its short while to checkpoint starts now
        if not self.controller.resume():
            self.soft = True
            return False
        self.soft = False
        self.fast.clear()
        self.fast.update(machine.full_speed(machine.job_pids()))
        self.log("let go, to end" if ending else "going on")
        return True

    def keep_awake(self, on: bool):
        """The computer doesn't sleep while training runs."""
        on = bool(on and self.cfg["keep_awake"])
        if on != self.awake:
            was = winctl.keep_awake(on)
            self.awake = on
            self.log(f"keep-awake {'on' if on else 'off'} (this thread had asked {was:#x})")

    def reread(self):
        """run.json may be changed while the run goes on (`az extend`)."""
        path = self.dir / "run.json"
        try:
            seen = path.stat().st_mtime_ns
            if seen == self.cfg_seen:
                return
            self.cfg = plan.filled(json.loads(path.read_text(encoding="utf-8")))
            self.cfg_seen = seen
            self.controller.configure(self.cfg)
            self.log("run.json read again")
        except (OSError, ValueError) as e:
            self.log(f"run.json: {e}")

    def disk(self, first: bool = False):
        if first or self.every("free", 15.0):
            self.disk_free = shutil.disk_usage(self.dir).free
            if self.disk_free < self.cfg["min_free_gb"] * GB:
                self.give_up(f"Only {self.disk_free / GB:.1f} GB is free on the drive the run is on; training stops under "
                             f"{self.cfg['min_free_gb']:g} GB. Free some space, then `az start`.")
        if first or self.every("size", 300.0):
            self.run_bytes = folder_bytes(self.dir)
            if self.run_bytes <= self.cfg["cap_gb"] * GB:
                return
            for name in self.state["arms"]:
                shutil.rmtree(self.dir / name / "archive", ignore_errors=True)
            self.run_bytes = folder_bytes(self.dir)
            if self.run_bytes > self.cfg["cap_gb"] * GB:
                self.give_up(f"The run folder holds {self.run_bytes / GB:.1f} GB, over its cap of {self.cfg['cap_gb']:g} GB "
                             f"({self.dir}). Clear space or raise cap_gb (`az start --set cap_gb=40`).")

    # ── what the children say ──
    def hear(self):
        if self.actors and self.block:
            more = self.actors.look(self.dt)
            if more:
                a = self.arm
                a["games"] += more["games"]
                a["rows"] += more["rows"]
                a["errors"] += more["errors"]
                self.block["games"] += more["games"]
                self.watch_speed()
        learner = self.learner
        if not learner or not self.block:
            return
        learner.silent += self.dt
        while True:
            try:
                e = learner.events.get_nowait()
            except queue.Empty:
                return
            self.event(learner, e)

    def watch_speed(self):
        """Windows can leave processes crawling (power saving, the small cores only). Players doing far less a second
        than this arm's have done before are opted out again, spread over every processor, and said on the page."""
        actors, s = self.actors, self.actors.status
        steady = self.phase == "running" and not actors.restoring and not s.get("held") \
            and (not self.ctl or self.ctl["workers"] == self.cfg["workers"]) \
            and (self.arm_name != "ppo" or self.ppo["stage"] == "play")
        secs, work = s.get("activeSeconds", 0), s.get("asked", 0) + s.get("sims", 0)
        if not steady or secs < SPEED_WARM or not self.cfg["slow_share"]:
            self.speed = None
            return
        if self.speed is None or self.speed[0] is not actors:
            self.speed = (actors, secs, work)
            return
        _, since, before = self.speed
        if secs - since < SPEED_WINDOW:
            return
        self.speed = (actors, secs, work)
        rate = (work - before) / (secs - since) / max(1, actors.workers().get("alive", 1))
        best = self.arm.get("best_rate") or 0.0
        if rate < self.cfg["slow_share"] * best:
            self.slow = (f"{self.arm_name}: the players are slow ({rate:.0f} decisions and simulations a worker a "
                         f"second; {best:.0f} at best): opted out of power saving again and spread over every processor")
            self.log(self.slow)
            pids = machine.job_pids()
            machine.full_speed(pids)
            winctl.all_processors(pids)
        else:
            self.slow = None
            self.arm["best_rate"] = max(best, rate)

    def event(self, learner: Learner, e: dict):
        learner.silent = 0.0
        kind = e.get("type")
        if kind in ("alive", "bye"):
            return
        if kind == "error":
            learner.error = e.get("error", "")
            return
        a = self.arm
        for k in ("step", "iteration", "waiting"):
            a[k] = e.get(k, a[k])
        if kind == "ready":
            learner.ready = True
            learner.iteration_rows = e.get("iteration_rows", 0)
            a["build"] = self.build
            self.log(f"learner ready: step {e['step']}, {e['waiting']} rows waiting, on {e.get('device')}")
            self.first_milestone()
            self.exported(Path(e["export"]), anew=True)
            self.save()
            return
        learner.busy = None
        if kind == "ingested":
            return
        line = e.get("line")
        if line:
            if line.get("fresh"):
                a["fresh"] = line["fresh"]
                f = line["fresh"]
                # a net that scores worse than the plain rule of the VP lead, on new games: counted in a row
                worse = (f.get("value_ce_vplead") is not None and f["games"] >= 100 and a["step"] >= 200
                         and f["value_ce"] >= f["value_ce_vplead"])
                a["behind_vp"] = a.get("behind_vp", 0) + 1 if worse else 0
            if line.get("last") or line.get("mean"):
                a["losses"] = line.get("last") or line.get("mean")
            if "lagged_share" in line:
                a["lagged"] = line["lagged_share"]
        if kind == "cycled":
            a["cycled_at"] = a["active"]
            if line and line.get("steps"):
                self.log(f"trained {line['steps']} steps to step {e['step']} in {e.get('took')} s")
        if kind == "iterated":
            if e.get("made"):
                self.log(f"iteration {e['iteration']}: {line.get('rows')} rows, lagged {line.get('lagged_share')}, "
                         f"{e.get('took')} s")
                if self.phase == "finishing":
                    self.finish["trained"] = True
            self.ppo = {"stage": "play", "held": 0.0}
        self.exported(Path(e["export"]))
        if kind == "iterated" and self.phase == "running" and self.ctl and self.ctl["workers"] != self.cfg["workers"]:
            self.command(workers=int(self.cfg["workers"]))
        self.save()

    def exported(self, export: Path, anew: bool = False):
        """The learner's newest net. Set an older one aside, keep a milestone, hand it to the players."""
        a = self.arm
        rel = export.relative_to(self.arm_dir).as_posix() if export.is_relative_to(self.arm_dir) else str(export)
        changed = rel != a["export"]
        if changed:
            a["export"] = rel
            a["exported_at"] = a["active"]
        if self.phase == "running":
            if not plan.block_over(self.cfg, self.state):
                self.milestone()  # at a block's end the one after its last training is kept
            if changed:
                self.switch_nets()
        elif anew and self.actors:
            self.switch_nets()
        self.prune_models()

    def prune_models(self):
        folder = self.arm_dir / "train" / "models"
        if not folder.exists():
            return
        used = set()
        said = [self.ctl.get("model")] if self.ctl else []
        if self.actors and self.actors.status:
            said.append(self.actors.status.get("control", {}).get("model"))
        if self.arm["export"]:
            said.append(self.arm["export"])
        used = {Path(p).name for p in said if p}
        names = [d.name for d in folder.iterdir() if d.is_dir() and d.name.startswith("step-") and not d.name.endswith(".tmp")]
        for name in plan.models_to_drop(names, int(self.cfg["keep_models"]), used):
            shutil.rmtree(folder / name, ignore_errors=True)

    # ── older nets and milestones ──
    def first_milestone(self):
        to = self.arm_dir / "milestones" / "h000"
        if not to.exists() and self.arm["step"] == 0:
            copy_dir(self.dir / "model0", to, {"milestone.json": json.dumps({"hours": 0, "step": 0})})

    def milestone(self):
        a, every = self.arm, self.cfg["milestone_hours"]
        k = plan.crossed(a["active"], every, a["next_milestone"])
        if k is None or not a["export"]:
            return
        name = f"h{k:03d}"
        copy_dir(self.arm_dir / a["export"], self.arm_dir / "milestones" / name, {"milestone.json": json.dumps(
            {"index": k, "hours": round(k * every, 4), "active": round(a["active"]), "step": a["step"],
             "iteration": a["iteration"], "games": a["games"], "build": self.build})})
        a["next_milestone"] = k + 1
        self.log(f"milestone {name}: step {a['step']} after {status.duration(a['active'])}")

    def snapshot_dir(self, entry: dict) -> Path:
        return self.arm_dir / "snapshots" / entry["dir"]

    def set_aside(self, source: Path, hours: float):
        a = self.arm
        name = f"s{a['pool_made']:03d}"
        copy_dir(source, self.arm_dir / "snapshots" / name)
        a["pool_made"] += 1
        a["pool"].append({"dir": name, "hours": round(hours, 4), "sha": weights_sha(source)})
        self.log(f"older net {name} set aside at {status.duration(hours * 3600)}")

    def switch_nets(self, workers: int | None = None):
        """The players move to the newest export, with a fresh draw of older nets."""
        a, cfg = self.arm, self.cfg
        export = self.arm_dir / a["export"]
        hours = a["active"] / 3600
        if plan.crossed(a["active"], cfg["snapshot_hours"], a["next_snapshot"]) is not None:
            self.set_aside(export, hours)
            a["next_snapshot"] = int((a["active"] + 0.5) // (cfg["snapshot_hours"] * 3600)) + 1
        kept, gone = plan.drop_old(a["pool"], hours, cfg["snapshot_window_hours"])
        kept = [e for e in kept if (self.snapshot_dir(e) / "weights.bin").exists()]
        a["pool"] = kept
        for e in gone:
            shutil.rmtree(self.snapshot_dir(e), ignore_errors=True)
        a["switches"] += 1
        chosen = plan.pick_snapshots(kept, int(cfg["snapshot_pick"]), int(cfg["seed"]), self.arm_name, a["switches"],
                                     weights_sha(export))
        self.command(model=str(export), snapshots=[str(self.arm_dir / "snapshots" / d) for d in chosen],
                     **({} if workers is None else {"workers": workers}))

    def command(self, **changes):
        """Write the actors' control file."""
        base = self.ctl or {"rev": int(time.time()), "model": "", "snapshots": [], "p": 0.0,
                            "workers": int(self.cfg["workers"])}
        self.ctl = {**base, "p": plan.search_share(self.cfg, self.arm_name, self.arm["active"]), **changes,
                    "rev": base["rev"] + 1}
        saves.write_atomic(self.arm_dir / "control.json", json.dumps(self.ctl))

    # ── starting children ──
    def start_actors(self):
        cfg = self.cfg
        args = ["node", "--max-old-space-size=768", self.build_dir / "actors.mjs", "--out", self.arm_dir,
                "--control", self.arm_dir / "control.json", "--workers", int(cfg["workers"]), "--seed", int(cfg["seed"]),
                "--n", int(cfg["n"]), "--depth", int(cfg["depth"]), "--turn-cap", int(cfg["turn_cap"]),
                "--move-cap", int(cfg["move_cap"]), "--shard-rows", int(cfg["shard_rows"]),
                "--flush-secs", cfg["flush_secs"], "--no-opt-out"]
        if self.arm_name == "ppo":
            args += ["--record", "all"]
        self.actors = Actors(args, self.env, self.arm_dir)
        self.due["speed"] = 0.0

    def has_checkpoint(self) -> bool:
        d = self.arm_dir / "train" / "ckpt"
        return d.is_dir() and any(d.glob("*.pt"))

    def learner_model(self) -> Path | None:
        """What the learner is started with: nothing when its checkpoint is under this build's rules."""
        warm = self.arm_dir / "warm" / self.build
        made_under = self.arm["build"] if self.has_checkpoint() else self.state["model0_build"]
        if made_under != self.build:
            return warm
        return None if self.has_checkpoint() else self.dir / "model0"

    def start_learner(self):
        cfg = self.cfg
        options = {"seed": int(cfg["seed"]), **cfg["learner_options"][self.arm_name]}
        args = [sys.executable, "-B", "-m", "wolaz.learner", "--run", self.arm_dir, "--mode", self.arm_name,
                "--options", json.dumps(options), "--threads", int(cfg["learner_threads"]),
                "--archive-every", int(cfg["archive_every"]), "--archive-mb", cfg["archive_mb"]]
        model = self.learner_model()
        if model is not None:
            args += ["--model", model]
        self.learner = Learner(args, self.build_dir / "ml", self.env, self.arm_dir)
        self.ppo = {"stage": "play", "held": 0.0}
        self.due["speed"] = 0.0

    # ── the work ──
    def work(self):
        getattr(self, "do_" + self.phase)()

    def do_idle(self):
        name = plan.next_block(self.cfg, self.state)
        if name is None:
            self.log("every arm has had its hours")
            self.exit_code = DONE
            return
        # (a trial only looks, to say whether main has moved)
        if self.check_due and (plan.follows(self.cfg) or self.cfg["mode"] == "trial"):
            self.start_look()
            self.to_phase("updating")
            return
        if not self.block or self.block["arm"] != name:
            self.state["block"] = {"arm": name, "active": 0.0, "games": 0, "number": self.state["blocks_done"] + 1}
            self.save()
        self.prepare()
        self.to_phase("preparing")

    def rotate_logs(self):
        """(One a running child holds open is left until it has ended; games.jsonl, the big one, is never held.)"""
        for log in (self.arm_dir / "actors.log", self.arm_dir / "learner.log", self.arm_dir / "games.jsonl",
                    self.log_file):
            saves.rotate_log(log, 50)

    def prepare(self):
        """Before a block's children: tidy up, and list the model jobs (a blank net, warm starts)."""
        arm = self.arm_dir
        arm.mkdir(parents=True, exist_ok=True)
        self.rotate_logs()
        for pattern in ("snapshots/*.partial", "milestones/*.partial", "warm/*.partial", "train/models/*.tmp"):
            for d in arm.glob(pattern):
                shutil.rmtree(d, ignore_errors=True)
        self.ctl = {}
        self.jobs = []
        tool = ["node", self.build_dir / "model.mjs"]
        caps = ["--turn-cap", int(self.cfg["turn_cap"]), "--move-cap", int(self.cfg["move_cap"])]
        model0 = self.dir / "model0"
        if not (model0 / "weights.bin").exists():
            part = self.dir / "model0.partial"

            def made():
                shutil.rmtree(model0, ignore_errors=True)
                saves.replace(part, model0)
                self.state["model0_build"] = self.build
                self.save()

            self.jobs.append((lambda: shutil.rmtree(part, ignore_errors=True),
                              [*tool, "fresh", "--out", part, "--seed", int(self.cfg["seed"]), *caps], made, None))
        self.jobs.append(("then", self.prepare_warm, tool, caps))

    def prepare_warm(self, tool: list, caps: list):
        """(Once model0 is there.) The older-net pool is seeded, and what was made under another build is warm started."""
        a, arm = self.arm, self.arm_dir
        model0 = self.dir / "model0"
        if a["pool_made"] == 0:
            self.set_aside(model0, 0.0)
        model = self.learner_model()
        warm = arm / "warm" / self.build
        if model != warm:
            return
        exports = sorted(d for d in (arm / "train" / "models").glob("step-*") if (d / "weights.bin").exists()) \
            if (arm / "train" / "models").exists() else []
        source = exports[-1] if exports else model0

        def job(source: Path, to: Path, failed):
            part = to.with_name(to.name + ".partial")

            def make():
                shutil.rmtree(part, ignore_errors=True)
                shutil.copytree(source, part)

            def made():
                shutil.rmtree(to, ignore_errors=True)
                saves.replace(part, to)

            return (make, [*tool, "warm", "--model", part, *caps], made, failed)

        self.log(f"warm start: {source.name} taken up under build {self.build}")
        self.jobs.insert(0, job(source, warm, None))
        # older nets were made under the old code too: each is warmed, and one that can't be leaves the pool
        for e in list(a["pool"]):
            def drop(e=e):
                self.log(f"older net {e['dir']} can't be taken up under this build: left out")
                a["pool"] = [x for x in a["pool"] if x["dir"] != e["dir"]]

            d = self.snapshot_dir(e)
            if (d / "weights.bin").exists():
                self.jobs.insert(1, job(d, d, drop))

    def do_preparing(self):
        if self.tool:
            self.tool_secs += self.dt
            code = self.tool.poll()
            if code is None:
                if self.tool_secs > 600:
                    self.tool.kill()
                return
            self.tool = None
            _, args, made, failed = self.jobs.pop(0)
            if code == 0:
                made()
            elif failed:
                failed()
            else:
                self.give_up(f"A model step failed ({' '.join(str(x) for x in args[1:4])}, exit {code}): see "
                             f"{self.dir / 'logs' / 'tools.log'}. `az start` tries again.")
            return
        if self.jobs:
            if self.jobs[0][0] == "then":
                _, then, tool, caps = self.jobs.pop(0)
                then(tool, caps)
                return
            make, args, _, _ = self.jobs[0]
            make()
            self.tool = Child(args, None, self.env, self.dir / "logs" / "tools.log")
            self.tool_secs = 0.0
            return
        self.start_learner()
        self.to_phase("starting")

    def watch_learner(self) -> bool:
        """True: the learner is there. A dead or silent one is replaced (or the run gives up)."""
        learner = self.learner
        if learner is None:
            self.start_learner()
            return False
        code = learner.poll()
        if code is None:
            if (learner.busy or not learner.ready) and learner.silent > self.cfg["learner_silent_secs"]:
                learner.error = f"said nothing for {learner.silent:.0f} s"
                learner.kill()
            return True
        learner.reader.join(5)
        self.hear()  # what it said last
        self.learner = None
        if self.crashed("learner", learner.error or f"exit {code}") and not self.giving_up:
            self.start_learner()
        return False

    def watch_actors(self) -> bool:
        actors = self.actors
        if actors is None:
            self.start_actors()
            return False
        code = actors.poll()
        if code is None:
            lost = actors.lost()
            if lost and not actors.restoring:
                # counted as a crash, so that a worker that can never live ends in "Needs you"
                if self.crashed("players (actors)", f"{lost} of {self.cfg['workers']:g} workers died three times over "
                                f"and weren't replaced ({self.arm_dir / 'errors.jsonl'}); all are started again"):
                    actors.restoring = True
                    actors.stop()
            if actors.restoring:
                actors.stopping_for += self.dt
                if actors.stopping_for > self.cfg["stop_secs"]:
                    actors.kill()
            elif actors.silent > self.cfg["actor_silent_secs"]:
                self.log(f"the players said nothing for {actors.silent:.0f} s: ended")
                actors.kill()
            return True
        self.hear()
        why = f"exit {code}" + (f", state {actors.status['state']}" if actors.status else "")
        self.actors = None
        # (one ended to be restored has been counted)
        if actors.restoring or (self.crashed("players (actors)", why) and not self.giving_up):
            self.start_actors()
        return False

    def do_starting(self):
        if not self.watch_learner() or not self.learner.ready:
            return
        if self.actors is None:
            self.ctl = {}
            self.switch_nets()
            self.start_actors()
            return
        if not self.watch_actors() or not self.actors or not self.actors.status:
            return
        self.ingested_at = self.arm["active"]
        warm = self.arm_dir / "warm"
        for d in warm.iterdir() if warm.exists() else []:
            if d.name != self.build:
                shutil.rmtree(d, ignore_errors=True)
        self.to_phase("running")

    def do_running(self):
        learner_there = self.watch_learner()
        actors_there = self.watch_actors()
        if self.giving_up:
            return
        a, cfg = self.arm, self.cfg
        if learner_there and actors_there and self.learner.ready and self.actors.status:
            worked = self.dt * self.actors.share(int(cfg["workers"]))
            a["active"] += worked
            self.block["active"] += worked
        if plan.block_over(cfg, self.state) and self.end_of_block():
            return
        if self.learner and self.learner.ready and self.actors:
            (self.drive_ppo if self.arm_name == "ppo" else self.drive_az)()

    def drive_az(self):
        a, cfg, learner = self.arm, self.cfg, self.learner
        p = plan.search_share(cfg, self.arm_name, a["active"])
        if self.ctl and abs(p - self.ctl["p"]) >= 0.005:
            self.command()
        if learner.busy:
            return
        due = a["cycled_at"] is None or a["active"] - a["cycled_at"] >= cfg["export_secs"] \
            or a["waiting"] > cfg["backlog_rows"] \
            or (not plan.block_over(cfg, self.state)  # (then the block's end takes it)
                and plan.crossed(a["active"], cfg["milestone_hours"], a["next_milestone"]) is not None)
        if a["waiting"] > 0 and due:
            learner.send("cycle", seconds=cfg["cycle_secs"])
        elif a["active"] - self.ingested_at >= cfg["ingest_secs"]:
            self.ingested_at = a["active"]
            learner.send("ingest")

    def drive_ppo(self):
        """On the newest net: the players are held while the learner makes an iteration (ppo_train_workers of them go on),
        then take up what it made."""
        a, cfg, learner = self.arm, self.cfg, self.learner
        if learner.busy:
            return
        full, held = int(cfg["workers"]), int(cfg["ppo_train_workers"])
        if self.ppo["stage"] == "holding":
            self.ppo["held"] += self.dt
            s = self.actors.status or {}
            ready = s.get("held") and s.get("control", {}).get("rev") == self.ctl["rev"]
            if ready or self.ppo["held"] > cfg["stop_secs"]:
                self.ppo["stage"] = "learning"
                learner.send("iterate")
            return
        if self.ctl and self.ctl["workers"] != full:
            self.command(workers=full)  # left over from an iteration that never ended
        if learner.iteration_rows and a["waiting"] >= learner.iteration_rows:
            if held < full:
                self.command(workers=held)
                self.ppo = {"stage": "holding", "held": 0.0}
            else:
                learner.send("iterate")
        elif a["active"] - self.ingested_at >= cfg["ppo_ingest_secs"]:
            self.ingested_at = a["active"]
            learner.send("ingest")

    # ── a block's end ──
    def end_of_block(self) -> bool:
        """True: the loop has left "running". A run of one arm goes on playing while the code is looked at, and stops
        only if there is a new build."""
        cfg = self.cfg
        if cfg["mode"] != "trial" and plan.has_budget(cfg, self.arm) and plan.follows(cfg):
            if self.look is None:
                self.start_look()
                return False
            got = self.poll_look()
            if got is None or (got.get("cancelled") and not got.get("too_long")):
                return False  # (a cancelled look is made again)
            if got.get("build") in (None, self.build):
                self.next_stretch()
                return False
        elif cfg["mode"] != "trial" and plan.has_budget(cfg, self.arm):
            self.next_stretch()
            return False
        self.finish = {"final": False, "trained": False, "secs": 0.0}
        if self.learner and self.learner.busy == "cycle":
            self.learner.send("interrupt")
        self.to_phase("finishing")
        return True

    def next_stretch(self):
        """A run of one arm: the block is over and the next starts without stopping."""
        self.milestone()
        self.rotate_logs()
        self.state["blocks_done"] += 1
        self.state["block"] = {"arm": self.arm_name, "active": 0.0, "games": 0, "number": self.state["blocks_done"] + 1}
        self.save()

    def do_finishing(self):
        """The players end their games and write their rows; the learner makes its last training of the block; both end."""
        self.finish["secs"] += self.dt
        self.arm["finish"] += self.dt
        cfg = self.cfg
        if self.actors:
            self.actors.stop()
            if self.actors.poll() is None:
                self.actors.stopping_for += self.dt
                if self.actors.stopping_for > cfg["stop_secs"]:
                    self.log("the players didn't end in time: ended (their games under way are lost)")
                    self.actors.kill()
                return
            self.hear()
            self.actors = None
        learner = self.learner
        if not self.finish["final"] or (learner and not learner.asked_to_stop):
            if not self.watch_learner() or not self.learner.ready or self.learner.busy:
                return
            learner = self.learner
            if not self.finish["final"]:
                self.finish["final"] = True
                if self.arm_name == "az":
                    learner.send("cycle", seconds=cfg["final_secs"])
                    return
                if not self.finish["trained"]:
                    learner.send("iterate")
                    return
            learner.stop()
            return
        if learner:
            if learner.poll() is None:
                learner.stopping_for += self.dt
                if learner.stopping_for > cfg["stop_secs"]:
                    learner.kill()
                return
            learner.reader.join(5)
            self.hear()
            self.learner = None
        self.milestone()
        self.prune_models()
        self.log(f"block {self.block['number']} of arm {self.arm_name} done: {status.duration(self.block['active'])}, "
                 f"{self.block['games']} games, {self.finish['secs']:.0f} s to end it")
        self.state["blocks_done"] += 1
        self.state["block"] = None
        self.save()
        self.check_due = True
        self.to_phase("idle")

    # ── following the code ──
    # A look is a fetch (a git of its own that nothing ends: builds.start_fetch), then the builder. The builder is told
    # to stop by a file, not ended from outside, so that it can let a git finish; what it says then holds nothing
    # against the code.
    def start_look(self):
        if self.look is not None:
            return
        self.look = {"waited": 0.0, "secs": 0.0, "since": 0.0, "cancelled": False, "too_long": False}
        self.cancel_file.parent.mkdir(parents=True, exist_ok=True)
        self.cancel_file.unlink(missing_ok=True)
        repo = self.config.get("repo")
        if repo and (self.fetching is None or self.fetching.poll() is not None):
            try:
                self.fetching = builds.start_fetch(Path(repo), self.home / "builds" / "fetch.log")
            except OSError as e:
                self.log(f"the fetch could not be started: {e}")
        self.log("looking for changes to the code")

    def cancel_look(self):
        """Tell the look under way to stop; poll_look says when it has."""
        if self.look is not None:
            self.look["cancelled"] = True
            self.hold_builder()

    def cancelled(self) -> dict:
        return {"ok": False, "build": self.build, "cancelled": True, "too_long": self.look["too_long"]}

    def poll_look(self) -> dict | None:
        """The look's answer once there is one ("cancelled" if it was told to stop and did)."""
        look = self.look
        if self.builder is None:
            if look["cancelled"]:
                got = self.cancelled()
                self.look = None
                return got
            look["waited"] += self.dt
            if self.fetching is not None:
                code = self.fetching.poll()
                if code is None and look["waited"] < builds.FETCH_WAIT:
                    return None
                if code:
                    self.log(f"the fetch failed (exit {code}): see builds/fetch.log")
            self.start_builder()
            return None
        got = self.built()
        if got is not None:
            self.look = None
        return got

    def start_builder(self):
        args = [sys.executable, "-B", "-m", "wolaz.builds", "--home", self.home, "--in-use", self.build,
                "--cancel", self.cancel_file, "--no-fetch"]
        if plan.follows(self.cfg):
            # copies: a one-arm run goes on making exports while the build is made, and the old ones go
            copies = self.home / "tmp" / "build-exports"
            shutil.rmtree(copies, ignore_errors=True)
            copies.mkdir(parents=True, exist_ok=True)
            for name, a in self.state["arms"].items():
                if a["export"] and (self.dir / name / a["export"] / "weights.bin").exists():
                    copy_dir(self.dir / name / a["export"], copies / name)
                    args += ["--export", f"{name}={copies / name}"]
        else:
            args += ["--look-only", self.build]
        out = self.home / "builds" / "result.json"
        out.unlink(missing_ok=True)
        self.builder = Child([*args, "--result", out], self.build_dir / "ml", self.env,
                             self.dir / "logs" / "builds.log")

    def built(self) -> dict | None:
        """The builder's answer, once it has ended."""
        look = self.look
        look["secs"] += self.dt
        code = self.builder.poll()
        if code is None:
            if look["cancelled"]:
                look["since"] += self.dt
                if look["since"] > CANCEL_SECS:
                    self.log("the builder didn't stop when told to: ended")
                    self.builder.kill()
            elif look["secs"] > LOOK_SECS:
                self.log(f"the look at the code has taken {status.duration(look['secs'])}: told to stop")
                look["too_long"] = True
                self.cancel_look()
            return None
        self.builder = None
        got = read_json(self.home / "builds" / "result.json")
        if (got is not None and got.get("cancelled")) or (look["cancelled"] and (code != 0 or got is None)):
            self.log("the look at the code was cancelled")
            return self.cancelled()
        if code != 0 or got is None:
            self.log(f"the builder failed (exit {code}): see logs/builds.log")
            saves.write_atomic(self.home / "builds" / "failed.json", json.dumps(
                {"commit": None, "why": f"the builder itself failed (exit {code})", "at": stamp()}))
            return {"ok": False, "build": self.build}
        if not got["ok"]:
            self.log(f"the new code was not taken up: {got['why'][:300]}")
        elif got["build"] != self.build:
            self.log(f"new build {got['build']} (commit {got.get('commit')})")
        return got

    def end_look(self):
        """The loop is ending: the builder is told to stop and waited for."""
        if self.builder is not None:
            self.hold_builder()
            deadline = time.monotonic() + CANCEL_SECS
            while self.builder.poll() is None and time.monotonic() < deadline:
                time.sleep(0.2)
            if self.builder.poll() is None:
                self.builder.kill()
            self.builder = None
        self.look = None

    def do_updating(self):
        got = self.poll_look()
        if got is None:
            return
        if got.get("cancelled") and not got.get("too_long"):
            self.to_phase("idle")  # (still due)
            return
        self.check_due = False
        if got.get("build") not in (None, self.build) and plan.follows(self.cfg):
            self.exit_code = RESTART
            return
        self.to_phase("idle")

    # ── giving the machine back ──
    def do_releasing(self):
        """Resumed while still ending: the end is made first, then it starts again."""
        self.release()

    def release(self):
        """Pause, stop, the computer in use, or giving up: the children end (checkpointed), then idle or the loop
        ends. Quickly (want.quick): the games under way are thrown away and the learner is given a short while."""
        if self.look is not None:
            self.cancel_look()
            self.poll_look()
            self.check_due = True
        if self.tool:
            self.tool.kill()
            self.tool = None
        quick = self.want.quick or bool(self.giving_up)
        learner_secs = self.cfg["hard_learner_secs"] if quick else self.cfg["stop_secs"]
        if self.actors or self.learner or self.builder:
            if self.phase != "releasing":
                self.to_phase("releasing")
            if self.actors:
                self.actors.stop()
                if quick:
                    self.actors.kill()
                if self.actors.poll() is None:
                    self.actors.stopping_for += self.dt
                    if self.actors.stopping_for > self.cfg["stop_secs"]:
                        self.actors.kill()
                else:
                    self.hear()
                    self.actors = None
            if self.learner:
                self.learner.stop()
                if self.learner.poll() is None:
                    self.learner.stopping_for += self.dt
                    if self.learner.stopping_for > learner_secs:
                        self.log("the learner didn't end in time: ended (it goes on from its last checkpoint)")
                        self.learner.kill()
                else:
                    self.learner.reader.join(5)
                    self.hear()
                    self.learner = None
            if self.actors or self.learner or self.builder:
                return
        if self.phase != "idle":
            self.check_due = True  # the code may have moved on by the time it starts again
            self.jobs = []
            self.to_phase("idle")
            self.save()
        if self.giving_up:
            self.exit_code = NEEDS_OWNER
        elif self.want.state == control.EXIT:
            self.exit_code = DONE

    def kill_children(self):
        """The players, the learner and any tool ended at once, held or not. Before the controller lets go of a hold, so
        that nothing wakes on its way out."""
        for child in (self.actors, self.learner, self.tool):
            if child:
                child.kill()
        self.actors = self.learner = self.tool = None

    def close(self):
        self.kill_children()
        self.controller.close()  # (lets go of anything still held, the builder among it)
        self.end_look()
        self.keep_awake(False)
        self.save()
        if self.exit_code != RESTART:
            self.run_bytes = folder_bytes(self.dir)
            self.write_status(ended=True)

    # ── STATUS.md ──
    def headline(self, ended: bool) -> tuple[str, str]:
        if self.giving_up:
            return "Needs you", "Training has stopped until you start it again."
        if ended:
            if self.want.state == control.EXIT:
                return "Stopped", "Everything is saved; `az start` goes on from here."
            if plan.next_block(self.cfg, self.state) is None:
                return "Finished", "Every arm has had its hours. For more: `az extend <hours>`, then `az start`."
            return "Stopped", "The loop ended."
        if self.soft:
            return "Held for a moment", (f"The processes are held still: {self.want.why}. Training goes on by itself "
                                         "once that is over; if it lasts, they are ended to free the memory.")
        if self.phase == "releasing":
            return "Stopping", f"Saving and ending ({self.want.why})."
        if self.want.state == control.RELEASE:
            if self.want.waiting:
                return "Waiting for the computer to be free", (f"{self.want.why[:1].upper()}{self.want.why[1:]}. It "
                                                               "starts by itself; `az now <hours>` trains anyway.")
            return "Paused", f"Not using the computer ({self.want.why}); `az resume` goes on."
        arm = f"arm {self.arm_name}" if self.block else ""
        return {
            "idle": ("Starting", "Choosing what to do next."),
            "updating": ("Updating", "Checking whether the game's rules or the training code changed."),
            "preparing": ("Starting", f"Getting the nets ready for {arm}."),
            "starting": ("Starting", f"Starting the players and the learner for {arm}."),
            "running": ("Running", f"Playing games and learning from them ({arm})."),
            "finishing": ("Running", f"Ending a block: the last games and training of {arm}."),
        }.get(self.phase, ("Running", ""))

    def alarms(self) -> list[str]:
        out, cfg = [], self.cfg
        failed = read_json(self.home / "builds" / "failed.json")
        if failed:
            first = failed.get("why", "").strip().splitlines()
            out.append(f"New code failed its check ({failed.get('at')}); the old version keeps training. "
                       f"{first[0][:300] if first else ''}")
        error = ((self.actors.status or {}).get("control") or {}).get("error") if self.actors else None
        if error:
            out.append(f"The players: {error[:300]}")
        if self.actors and self.actors.lost():
            out.append(f"{self.actors.lost()} of {cfg['workers']:g} players died and weren't replaced: all are being "
                       "started again")
        if self.slow:
            out.append(self.slow)
        for name, a in self.state["arms"].items():
            if a["errors"]:
                out.append(f"{name}: {a['errors']} games ended in an error ({self.dir / name / 'errors.jsonl'})")
            if name == "ppo" and a["lagged"] is not None and a["lagged"] > cfg["lag_alarm"]:
                out.append(f"ppo: {a['lagged']:.0%} of the last iteration's rows came from an older net (usual: about "
                           f"10%): the players are behind, or the learner is")
            fresh = a["fresh"]
            # (a young net, or a handful of games, says nothing)
            if fresh and a["step"] >= 200 and fresh["games"] >= 100 and fresh["value_ce"] >= fresh["value_ce_trivial"]:
                out.append(f"{name}: on new games the net guesses winners no better than chance "
                           f"({fresh['value_ce']:.2f} against {fresh['value_ce_trivial']:.2f})")
            if a.get("behind_vp", 0) >= 2 and fresh:
                out.append(f"{name}: on new games, twice running, the net guesses winners worse than the plain rule "
                           f"'whoever leads on points' ({fresh['value_ce']:.2f} against {fresh['value_ce_vplead']:.2f})")
            if name == "az" and a["waiting"] > cfg["backlog_rows"]:
                out.append(f"az: the learner is behind the players ({a['waiting']:,} rows owed)")
        recent = [r for r in self.restarts if time.time() - r["at"] < 3600]
        if recent:
            out.append(f"{len(recent)} restarts after a crash in the last hour; last: {recent[-1]['who']}, "
                       f"{recent[-1]['why'][:200]}")
        return out

    def info(self, ended: bool = False) -> dict:
        headline, doing = self.headline(ended)
        arms = []
        for name, a in self.state["arms"].items():
            hours = a["active"] / 3600
            arms.append({"name": name, **a, "budget_h": self.cfg["hours"], "games_h": a["games"] / hours if hours > 0.003 else None,
                         "export_age": None if a["exported_at"] is None else a["active"] - a["exported_at"],
                         "pool": len(a["pool"])})
        build = read_json(self.build_dir / "build.json") or {}
        total, free = machine.memory()
        pids = machine.job_pids()
        actors = None
        if self.actors and self.actors.status:
            sizes = [w["rss"] // 1_000_000 for w in self.actors.status.get("workerList", []) if w["rss"]]
            if sizes:
                actors = {"alive": self.actors.status["workers"]["alive"], "rss_min": min(sizes), "rss_max": max(sizes)}
        return {
            "at": stamp(), "headline": headline, "doing": doing, "run": self.name, "mode": self.cfg["mode"], "arms": arms,
            "block": None if not self.block else {"arm": self.arm_name, "number": self.block["number"],
                                                  "active": self.block["active"], "length": self.cfg["block_hours"] * 3600},
            "needs": [self.giving_up] if self.giving_up else [], "alarms": self.alarms(),
            "disk": {"free_gb": self.disk_free / GB, "run_gb": self.run_bytes / GB, "cap_gb": self.cfg["cap_gb"]},
            "ram": {"free_gb": free / GB, "total_gb": total / GB, "training_gb": machine.rss([*pids, os.getpid()]) / GB,
                    "processes": len(pids) + 1},
            "actors": actors, "build": {"id": self.build, "commit": build.get("commit")},
            "frozen": self.frozen_rules(build.get("commit")),
            "now_until": self.override_until(),
        }

    def frozen_rules(self, commit: str | None) -> dict | None:
        """A trial's: what it is pinned to and whether main has changed that since."""
        if self.cfg["mode"] != "trial":
            return None
        seen = read_json(self.home / "builds" / "moved.json")
        if not seen or seen.get("build") != self.build:
            seen = {}
        return {"build": self.build, "commit": commit, "moved": seen.get("moved"), "target": seen.get("target"),
                "looked": seen.get("at")}

    def override_until(self) -> str | None:
        """Until when `az now` holds, if it does."""
        try:
            until = control.read_commands(self.home).get("now_until")
        except (OSError, ValueError):
            return None
        if not self.cfg["idle"] or not until or until <= time.time():
            return None
        return time.strftime("%Y-%m-%d %H:%M", time.localtime(until))

    def write_status(self, ended: bool = False):
        try:
            info = self.info(ended)
            saves.write_atomic(self.home / "STATUS.md", status.render(info))
            write_json(self.home / "status.json", info)
        except Exception:  # a page that can't be written doesn't stop training
            self.log("STATUS.md: " + traceback.format_exc(limit=3).replace("\n", " | "))


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="wolaz.loop")
    ap.add_argument("--home", type=Path, required=True)
    ap.add_argument("--build", required=True)
    ap.add_argument("--token", default="")
    a = ap.parse_args(argv)
    sys.stdout.reconfigure(line_buffering=True)
    config = read_json(a.home / "config.json") or {}
    names = config.get("locks") or ["Global\\WolAz", "Global\\WolLeague"]
    held = []
    try:
        for name, why in zip(names, ("training is already running", "another training run holds this machine (the old "
                                     "one: tools\\ml\\pause.cmd pauses it)")):
            try:
                held.append(procs.machine_lock(name))
            except procs.Held:
                print(f"{stamp()} not started: {why}", flush=True)
                return NEEDS_OWNER
        procs.normal_priority()
        machine.full_speed([os.getpid()])
        loop = Loop(a.home, a.build)
        write_json(a.home / "loop.json", {"pid": os.getpid(), "token": a.token, "run": loop.name, "build": a.build,
                                          "started": stamp()})
        loop.log(f"the loop starts: run {loop.name} ({loop.cfg['mode']}), build {a.build}, pid {os.getpid()}")
        try:
            code = loop.run()
        except BaseException:
            loop.log("the loop crashed:\n" + traceback.format_exc())
            loop.kill_children()
            loop.controller.close()
            loop.end_look()  # (the builder would be ended with us, in the middle of a git perhaps)
            raise
        loop.log(f"the loop ends ({code})")
        return code
    finally:
        for lock in reversed(held):
            lock.release()


if __name__ == "__main__":
    sys.exit(main())
