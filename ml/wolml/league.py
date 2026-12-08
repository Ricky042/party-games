"""The PPO league (docs/ml.md stage c): one long-running command that plays, learns, keeps snapshots, tests the learner
and crowns champions, and carries on where it was after being killed.

  from ml/ after `. ./env.sh`:
  python -m wolml.league --run ppo1 --init ../sim-out/ml/dagger1/net/weights.bin [--anchor <weights.bin>]
         [--root <dir>] [--config <settings.json>] [--letter F] [--hours 10] [--max-iters N]
         [--bundle <ml.mjs>] [--rebundle]
A run meant to be left alone is started with tools/ml/start-run.ps1, and paused with tools/ml/pause.cmd. One league
runs at a time on a machine (procs.py's locks).

One iteration: this process writes a plan (who sits in each game), runs the actors in Node (src/sim/dc/ml/cli.ts,
bundled once from the committed code; --rebundle takes the committed code again), then trains on their shards
(ppo.py) and writes the next weights. While it trains, the next iteration's games are already being played by the
weights that played this one's (league.json "overlap"; docs/ml.md "Playing ahead"); they are waited for before the
iteration ends. Everything is in <root>/sim-out/ml/<run>/ (--root; by default this repo); Node
runs in <root> and the paths it is given are relative to it:
  league.json      the settings, read again every iteration (--config: what a new run's start as, over the defaults)
  ckpt/latest.pt   the truth to resume from (weights, optimisers, iteration); i<k>.pt older copies to fall back on
  learner/ snap/   the last few weights; one snapshot every snapshot_every iterations, thinned as they age
  rivals/          the rival learners (rivals.py), each in a folder of its own; discoveries/ what they turned up
  iter/<k>/        the last iterations' games      eval/<k>/    the tests of iteration k
  champions/cNNN/  weights, report.md, style.json  best.json    the champion now
  metrics.jsonl progress.md status.json            a file named STOP here ends the run between iterations
A file <root>/sim-out/ml/PAUSE pauses the run (it exits 0) between iterations or between the parts of a test.
Nothing is written to src/ or public/: a champion reaches the app only with the user's yes (decision 362)."""
from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import time
from dataclasses import dataclass, replace
from pathlib import Path

import numpy as np
import torch

from . import tapes
from .agent import Agent
from .gates import field_refusal, paired
from .model import Meta, load_cards
from .order import costs_of, longest_first
from .ppo import PpoConfig, train
from .practice import practice_row, practice_tasks
from .procs import Held, folder_lock, machine_lock, normal_priority, spawn
from .reports import Reports
from .rivals import DEFAULTS as RIVALS, Rivals
from .saves import Paused, copy_atomic, rewind, rewind_metrics, rewind_yardstick, rotate_log, thin_snaps, write_atomic
from .shards import Data
from .source import CODE, META_KEYS, meta_changes, read_json, sha, unpack  # noqa: F401 (some are asked for here)

GPU_SHARE = 0.6
# the settings that are tables of their own: a run's league.json fills them in, one level deep
TABLES = ("eval", "ppo", "practice", "rivals", "yardstick", "habits", "saves", "shake", "tapes", "overlap")
AHEAD_POLL = 0.2  # seconds between looks while the games played ahead are waited for
SPEED_FIRST = 20  # the iterations whose median acting speed the later ones are held to
SPEED_FLOOR = 0.5
ALARMS_KEPT = 200

# four of the hand-written league's champions (docs/sim.md): gitignored files, found under the run's root
OLD_VP = "x:m=sim-out/league/lineages/vp/champions/c006.json,as=vp6"
OLD_ATTACK = "x:m=sim-out/league/lineages/attack/champions/c005.json,as=attack5"
OLD_DREDGE = "x:m=sim-out/league/lineages/dredge/champions/c010.json,as=dredge10"
OLD_YELLOW = "x:m=sim-out/league/lineages/yellow/champions/c007.json,as=yellow7"

DEFAULTS = {
    # the set the run's games are of: "wol" (War of Light) or "base" (the base set, configs/base.json). Passed to every
    # Node command that plays games (--set), so Master, the card space and the shards are that set's
    "set": "wol",
    # War of Light's card pool: "wol", or "balanced" (War of Light Balanced, the keyword rework). Passed to the same
    # commands as --pool balanced, recorded in the run's meta.json and checked against it
    "pool": "wol",
    # the number the run's c000 is called: a run that starts from B11 says 11, so its c001 is B12 (decision 583)
    "label_from": 0,
    "decisions": 300_000,
    "workers": 18,
    # every count is played, 4 and 5 players most: the user mostly plays one of them with bots (decision 480)
    "players": {"2": 0.15, "3": 0.20, "4": 0.40, "5": 0.25},
    # who sits beside the learner (the first seat is always the learner)
    # mostly itself and its past selves, about one seat in six a rival (rivals.py), and a little of the old hand-written
    # league. A kind whose model file isn't under the root, and `rival` while there is none, is left out of the mix
    "seats": {"learner": 0.40, "snapshot": 0.34, "rival": 0.18, OLD_VP: 0.02, OLD_ATTACK: 0.02, OLD_DREDGE: 0.02, OLD_YELLOW: 0.02},
    "games_per_task": 10,
    "move_cap": 5000,
    "warmup": 3,
    # the pull towards the anchor: from, to, reaching `to` at this iteration
    "beta_anchor": [0.05, 0.005, 150],
    "snapshot_every": 10,
    "eval_every": 25,
    "keep_iters": 2,
    "keep_weights": 5,
    # the next iteration's games are played while this one's are learned from, by weights one update behind the learner's
    # (ppo.py allows for it). Read every iteration, so a run is switched without being restarted
    "overlap": {"enabled": True},
    "ppo": {},
    # practice games (practice.py): the share of the tasks made practice and played in tasks of games_per_task; each
    # one's kind drawn by `kinds`; `p`: the chance a forced move is taken, each time one could be; opening practice forces
    # in the seat's first opening_turns turns, engine practice (buys for one engine, the engines in turn) in its first
    # engine_turns; `search` (look-ahead): each turn of the practice seat is thought out with chance turn_p (its first
    # per_turn choices), in `worlds` guessed worlds over the net's move and its `top` next plays; a look-ahead game takes
    # many times as long, so it is a task of its own. share 0: none
    "practice": {"share": 0.10, "games_per_task": 5,
                 "kinds": {"commander": 0.3, "passive": 0.3, "opening": 0.2, "user": 0.1, "search": 0.1},
                 "p": {"commander": 0.4, "hero": 0.4, "passive": 0.5, "opening": 0.7, "user": 0.6, "engine": 0.5}, "opening_turns": 2, "engine_turns": 6,
                 "search": {"worlds": 6, "top": 3, "turn_p": 0.3, "per_turn": 8, "games_per_task": 1}},
    # a spare checkpoint every ckpt_every iterations (ckpt_keep of them); every snapshot of the last snap_recent
    # iterations and one per snap_old_every before that; a log over log_mb is renamed to <name>.1
    "saves": {"ckpt_every": 50, "ckpt_keep": 4, "snap_recent": 300, "snap_old_every": 100, "log_mb": 50},
    # h2h (a batch) and hof (old champions): player counts, and games at each
    "eval": {"h2h_elo": 30, "h2h_max": 3000, "h2h": ["2,3,4,5", "30,40,80,50"], "master_players": "2,3,4,5", "master_games": "200,300,500,400", "hof": ["2,3,4,5", "75,125,250,150"],
             # beating the champion is what crowns; Master only catches a collapse (loose slacks)
             "master_slack": 100, "peak_slack": 120, "count_slack": 150, "hof_floor": -20, "max_issues": 0.005,
             # the tests against the champions before (hof): off, the field test covers them
             "hof_enabled": False,
             # candidate and champion on the same deals against the same several opponents (the champion, the one before,
             # c000, the rivals and `others`): the candidate passes when its mean share a game, in fair shares, is not under
             # the champion's by mean_floor, nor the interval's lower end under lo_floor (gates.py)
             "field": {"enabled": True, "players": "2,3,4,5", "games": "120,200,520,360", "mean_floor": -0.005, "lo_floor": -0.12, "others": [OLD_VP, OLD_ATTACK]}},
    # a fixed field and deals for the run's whole life (reports.py): champions, and the learner every `every` iterations
    "yardstick": {"enabled": True, "field_init": ["c000", OLD_VP, OLD_ATTACK], "players": "2,3,4,5", "games": "100,150,300,250", "seed": 777001, "every": 200},
    # each champion's checklist over its own self-play (reports.py)
    "habits": {"enabled": True, "players": "4,5", "games": "200,200", "seed": 4401},
    # the rival learners (rivals.py)
    "rivals": RIVALS,
    # a shake-up, when after_evals tests in a row have refused the learner: every rival is born again and the share of
    # practice games is practice_boost times for boost_iters iterations. With the lr_halve_after-th since a champion (and
    # every lr_halve_after more) the learning rates are halved, lr never under lr_min. A champion ends all of it
    "shake": {"enabled": True, "after_evals": 12, "practice_boost": 2, "boost_iters": 100, "lr_halve_after": 2, "lr_min": 1.25e-5},
    # learning from the user's games against the Champion (tapes.py; the caretaker fetches them)
    "tapes": tapes.DEFAULTS,
}


# the Node commands that play games, and so take the run's --set
PLAYS = ("actors", "eval", "habits")


def with_set(args: list[str], game_set: str, pool: str = "wol") -> list[str]:
    """`args` for the bundle, with --set when the run isn't War of Light's, and --pool when its War of Light is dealt as
    Balanced (War of Light's commands are as they always were)."""
    plays = bool(args) and args[0] in PLAYS
    out = [*args, "--set", game_set] if game_set != "wol" and plays and "--set" not in args else list(args)
    return [*out, "--pool", pool] if pool != "wol" and plays and "--pool" not in args else out


def missing_model(root: Path, spec: str) -> str | None:
    """The model file an `x:m=<file>` bot names that isn't under `root`: such a bot would play without it, unsaid."""
    if not spec.startswith("x:"):
        return None
    model = next((kv[2:] for kv in spec[2:].split(",") if kv.startswith("m=")), None)
    return None if model in (None, "shipped", "none") or (root / model).is_file() else model


def merged(base: dict, over: dict) -> dict:
    """`over` on top of `base`. A table (TABLES) is filled in one level deep; anything nested inside one, and a mix
    (players, seats), is replaced whole."""
    out = dict(base)
    for k, v in over.items():
        out[k] = {**base[k], **v} if k in TABLES and isinstance(v, dict) and isinstance(base.get(k), dict) else v
    return out


def speed_check(state: dict, speed: float) -> str | None:
    """An alarm when acting has slowed to under half the median of the run's first iterations (kept in `state`)."""
    if "speed_ref" not in state:
        first = state.setdefault("speed_first", [])
        first.append(speed)
        if len(first) >= SPEED_FIRST:
            state["speed_ref"] = float(np.median(first))
            del state["speed_first"]
        return None
    if speed < SPEED_FLOOR * state["speed_ref"]:
        return f"speed: acting at {speed:.0f} decisions/s, under half of the run's first {state['speed_ref']:.0f}"
    return None


def refused_streak(evals: Path, after: int, upto: int) -> int:
    """How many tests in a row refused the learner: those of iterations `after` + 1 to `upto`, counted newest first."""
    done = sorted(((int(p.parent.name), p) for p in evals.glob("*/verdict.json") if p.parent.name.isdigit()), reverse=True)
    streak = 0
    for k, path in done:
        if k > upto:
            continue
        if k <= after or read_json(path)["pass"]:
            break
        streak += 1
    return streak


def lr_scale(shakes: int, s: dict, lr: float) -> float:
    """What the learning rates are multiplied by after `shakes` shake-ups without a champion (`s`: the shake settings,
    `lr`: the run's own): halved for every lr_halve_after of them, never taking lr under lr_min."""
    halvings = shakes // s["lr_halve_after"] if s["enabled"] and s["lr_halve_after"] > 0 else 0
    return max(0.5 ** halvings, min(1.0, s["lr_min"] / lr)) if halvings else 1.0


def boosted(practice: dict, s: dict, shakes: list[int], k: int) -> dict:
    """The practice settings of iteration `k`: more practice games for a while after the last of `shakes` (iterations)."""
    if not s["enabled"] or not shakes or k >= shakes[-1] + s["boost_iters"]:
        return practice
    return {**practice, "share": min(1.0, practice["share"] * s["practice_boost"])}


def too_many(status: dict, tasks: int) -> bool:
    """Whether more of the actors' chunks failed than an iteration may go on with."""
    return status["errors"] > max(1, 0.02 * tasks)


class NodeRun:
    """A command of the bundle under way (League.node_start)."""

    def __init__(self, process: subprocess.Popen, what: str, log: Path):
        self.process, self.what, self.log = process, what, log

    def running(self) -> bool:
        return self.process.poll() is None

    def wait(self):
        """Waited for to its end; raises if it failed."""
        code = self.process.wait()
        if code:
            raise RuntimeError(f"node {self.what} ended {code}; see {self.log}")

    def kill(self):
        if self.running():
            self.process.kill()
            self.process.wait()


@dataclass
class Ahead:
    """The games being played ahead: which iteration's, how many tasks its plan has, and the actors."""
    iteration: int
    tasks: int
    node: NodeRun


class League(Agent):
    """The run: the main learner (an Agent whose folder is the run's own) and everything around it."""

    def __init__(self, a):
        self.root = Path(a.root).resolve() if a.root else CODE
        self.run_name = a.run
        self.dir = self.root / "sim-out" / "ml" / a.run
        self.dir.mkdir(parents=True, exist_ok=True)
        # held until this process ends, and taken before anything in the folder is read or written
        machine = machine_lock()
        try:
            self.locks = [machine, folder_lock(self.dir)]
        except Held:
            machine.release()
            raise
        self.dev = "cuda" if torch.cuda.is_available() else "cpu"
        # PyTorch keeps what it has allocated, and batches of ever-changing sizes grow that cache until it fills the card;
        # Windows then pages it to system memory and a step takes minutes. A step needs about 1.2 GB, so the cache is held
        # to a share of the card (and emptied after each iteration)
        if self.dev == "cuda":
            torch.cuda.set_per_process_memory_fraction(GPU_SHARE)
        self.t0 = time.time()
        self.reports = Reports(self)
        self.rivals = Rivals(self)
        self.warned: set[str] = set()  # seat kinds left out, said once
        self.iteration, self.extra = 0, {}
        if not (self.dir / "league.json").exists():
            first = merged(DEFAULTS, read_json(Path(a.config))) if a.config else DEFAULTS
            write_atomic(self.dir / "league.json", json.dumps(first, indent=1))
        elif a.config:
            self.log("--config ignored: the run has its league.json")
        state = self.dir / "state.json"
        resumed = state.exists()
        if resumed:
            self.state = read_json(state)
            if a.rebundle and not a.bundle:
                self.rebundle()
        self.bundle = Path(a.bundle).resolve() if a.bundle else self.build_bundle()
        if not resumed:
            assert a.init, "a new run needs --init <weights.bin>"
            for src, name in ((a.init, "init.bin"), (a.anchor or a.init, "anchor.bin")):
                copy_atomic(Path(src).resolve(), self.dir / name)
            self.state = {"init": str(a.init), "anchor": str(a.anchor or a.init), "commit": self.git("rev-parse", "HEAD"), "ml_dirty": self.git("status", "--porcelain", "ml/"),
                          "card_hash": None, "decisions": 0, "games": 0, "seconds": 0.0, "decisions_per_seat": 200.0, "entropy0": None, "turns0": None, "alarms": []}
        if a.letter:
            self.state["letter"] = a.letter
        # the card features the net reads, as this bundle writes them
        self.meta_dir = self.dir / "meta"
        if not (self.meta_dir / "meta.json").exists():
            self.actors_meta()
        card = sha(self.meta_dir / "cards.bin")
        assert self.state["card_hash"] in (None, card), "the card features changed: start a new run with --init <champion> (a warm start)"
        assert read_json(self.meta_dir / "meta.json").get("set", "wol") == self.config()["set"], "the run's meta is of another set than league.json's"
        assert self.config()["pool"] in ("wol", "balanced") and (self.config()["pool"] == "wol" or self.config()["set"] == "wol"), "pool: wol or balanced, of War of Light"
        assert read_json(self.meta_dir / "meta.json").get("pool", "wol") == self.config()["pool"], "the run's meta is of another pool than league.json's"
        self.state["card_hash"] = card
        self.save_state()
        self.meta = Meta.load(self.meta_dir)
        if self.config()["practice"]["share"] > 0 and "heroes" not in read_json(self.meta_dir / "meta.json"):
            self.log("no practice games: the run's bundle is older than them (--rebundle takes the committed code)")
        self.cards = load_cards(self.meta_dir, self.meta)
        self.start(self.dir / "init.bin", self.dir / "anchor.bin", PpoConfig(**self.config()["ppo"]))
        found = self.resume(self.log)
        if found is None:
            first = self.dir / "snap" / "i00000.bin"
            first.parent.mkdir(parents=True, exist_ok=True)
            copy_atomic(self.dir / "init.bin", first)
        elif found.name != "latest.pt":
            self.fall_back()
        # what a kill left half done: the rows and totals first, which the rivals' histories are read from
        self.tally()
        self.rivals.repair(self.iteration)
        self.reports.refresh()
        if not self.weights_path(self.iteration).exists():
            self.export(self.weights_path(self.iteration))

    def fall_back(self):
        """The checkpoint loaded is an older one: the run goes back to it, so that nothing from the lost iterations counts
        as done. Their files go, their metrics rows move aside and the totals are those of the rows that stay."""
        k = self.iteration
        gone = rewind(self.dir, k)
        self.state.update(rewind_metrics(self.dir, k))
        if rewind_yardstick(self.dir, k):
            self.reports.yardstick_md()
        self.state["stalling"] = 0
        if "shakes" in self.state:
            self.state["shakes"] = [i for i in self.state["shakes"] if i <= k]
        if k <= self.config()["warmup"]:  # these are read from the first iteration after the warm-up
            self.state["entropy0"] = self.state["turns0"] = None
        self.export(self.weights_path(k))
        self.save_state()
        self.log(f"back at iteration {k}; {len(gone)} later files removed")
        best = self.champion()
        if best.get("iteration", 0) > k:
            self.log(f"champion {best['name']} is from iteration {best['iteration']}, after this one: it stays the one to beat")

    def finish(self, row: dict):
        """An iteration's work made to count: its row of metrics.jsonl, then its checkpoint, then the totals. In that
        order a kill leaves nothing `tally` can't put right: a row without its checkpoint is taken away, and totals
        behind the rows are added up again."""
        with open(self.dir / "metrics.jsonl", "a", encoding="utf-8") as f:
            f.write(json.dumps(row) + "\n")
            f.flush()
            os.fsync(f.fileno())  # on the disk before the checkpoint that counts on it
        self.checkpoint()
        for key in ("decisions", "games", "seconds"):
            self.state[key] += row[key]

    def tally(self):
        """On taking a run up: metrics.jsonl made to match the checkpoint, and the totals made what its rows add up to."""
        totals = rewind_metrics(self.dir, self.iteration)
        if totals:
            self.state.update(totals)
            self.save_state()

    # ── files ──
    def config(self) -> dict:
        return merged(DEFAULTS, read_json(self.dir / "league.json"))

    def save_state(self):
        write_atomic(self.dir / "state.json", json.dumps(self.state, indent=1))

    def rel(self, p: Path) -> str:
        """A path as the Node side takes it: from the run's root, forward slashes (bot names can't hold commas)."""
        return Path(os.path.relpath(p, self.root)).as_posix()

    def checkpoint(self):
        super().checkpoint(self.config()["saves"])

    def label(self, name: str, number: int) -> str:
        """A champion as it is called: with the run's letter, F1 (c001)."""
        letter = self.state.get("letter")
        if not letter:
            return name
        try:  # a run from B11 says label_from 11, so its c001 is B12
            number += int(self.config().get("label_from", 0))
        except (OSError, ValueError):  # no league.json yet
            pass
        return f"{letter}{number} ({name})"

    def sha(self, path: Path) -> str:
        return sha(path)

    def alarm(self, text: str, k: int | None = None):
        k = self.iteration if k is None else k
        self.state["alarms"].append(f"i{k}: {text}")
        del self.state["alarms"][:-ALARMS_KEPT]
        self.log(f"ALARM i{k}: {text}")

    def check_pause(self):
        if (self.root / "sim-out" / "ml" / "PAUSE").exists():
            raise Paused

    def log(self, line: str):
        stamp = time.strftime("%Y-%m-%d %H:%M")
        print(f"{stamp} {line}", flush=True)
        with open(self.dir / "progress.md", "a", encoding="utf-8") as f:
            f.write(f"- {stamp} {line}\n")

    def status(self, state: str, **extra):
        found = {"discoveries": self.state["discoveries"][-5:]} if self.state.get("discoveries") else {}
        write_atomic(self.dir / "status.json", json.dumps({"state": state, "iteration": self.iteration, "decisions": self.state["decisions"], "games": self.state["games"],
                                                           "hours": round(self.state["seconds"] / 3600, 2), "champion": self.champion().get("name"), "alarms": self.state["alarms"][-5:], **found,
                                                           "updated": time.strftime("%Y-%m-%d %H:%M:%S"), **extra}, indent=1))

    # ── Node ──
    def git(self, *args: str) -> str:
        return subprocess.run(["git", *args], cwd=CODE, capture_output=True, text=True).stdout.strip()

    def build_bundle(self, out: Path | None = None) -> Path:
        """The actors and the eval, bundled from the committed code (never the working tree), once a run. The code is
        unpacked inside this repo, so esbuild finds this repo's node_modules wherever the run's folder is."""
        out = out or self.dir / "bundle" / "ml.mjs"
        if out.exists():
            return out
        code = CODE / "sim-out" / "ml-code" / self.run_name
        unpack("HEAD", code)
        building = out.with_name("building-" + out.name)  # a half-built bundle must never carry the real name
        subprocess.run(["node", "node_modules/esbuild/bin/esbuild", (code / "src/sim/dc/ml/cli.ts").relative_to(CODE).as_posix(), "--bundle", "--platform=node", "--format=esm",
                        f"--outfile={building.as_posix()}", "--log-level=warning"], cwd=CODE, check=True)
        os.replace(building, out)
        return out

    def rebundle(self):
        """The run takes the code committed now, if the net still reads the same cards the same way; otherwise nothing
        changes and it refuses (a new run with --init <champion> is what it needs)."""
        bundle = self.dir / "bundle" / "ml.mjs"
        new = bundle.with_name("next.mjs")
        meta, fresh = self.dir / "meta", self.dir / "meta-next"
        new.unlink(missing_ok=True)
        shutil.rmtree(fresh, ignore_errors=True)
        self.bundle = self.build_bundle(new)
        self.actors_meta(fresh)
        changed = meta_changes(meta, fresh, self.state["card_hash"])
        if changed:
            new.unlink(missing_ok=True)
            why = f"rebundle refused: the new code's {', '.join(changed)} differ; start a new run with --init <champion>"
            self.log(why)
            raise RuntimeError(why)
        os.replace(new, bundle)
        for name in ("meta.json", "cards.bin"):
            write_atomic(meta / name, (fresh / name).read_bytes())
        shutil.rmtree(fresh, ignore_errors=True)
        for plan in (self.dir / "iter").glob("*.plan.json"):  # games waiting to be trained on were the old code's
            plan.unlink()
        for games in (self.dir / "rivals").glob("*/iter"):
            shutil.rmtree(games, ignore_errors=True)
        was = self.state["commit"]
        self.state["commit"], self.state["ml_dirty"] = self.git("rev-parse", "HEAD"), self.git("status", "--porcelain", "ml/")
        self.save_state()
        self.log(f"rebundled: code {was[:8]} -> {self.state['commit'][:8]}")

    def node_start(self, args: list[str], log: Path) -> NodeRun:
        """The bundle started on `args`, its output added to `log`, and not waited for."""
        log.parent.mkdir(parents=True, exist_ok=True)
        rotate_log(log, self.config()["saves"]["log_mb"])
        args = with_set(args, self.config()["set"], self.config()["pool"])
        with open(log, "ab") as f:  # (the child holds the file by itself once it is started)
            p = spawn(["node", str(self.bundle), *args], cwd=self.root, stdout=f, stderr=subprocess.STDOUT)
        return NodeRun(p, " ".join(args[:3]), log)

    def node(self, args: list[str], log: Path):
        self.node_start(args, log).wait()

    def actors_meta(self, meta_dir: Path | None = None):
        """meta.json and cards.bin from the bundle: an empty plan writes them and plays nothing."""
        meta_dir = meta_dir or self.meta_dir
        w = self.dir / "init.bin"
        plan = meta_dir / "plan.json"
        write_atomic(plan, json.dumps({"iter": -1, "seed": 0, "weights": self.rel(w), "out": self.rel(meta_dir), "tasks": []}))
        self.node(["actors", "--plan", self.rel(plan), "--workers", "1"], meta_dir / "node.log")

    # ── one iteration ──
    def seat_mix(self, cfg: dict, rivals: dict) -> dict:
        """The seat kinds that can sit down now, with their weights."""
        mix = {}
        for kind, w in cfg["seats"].items():
            if w <= 0 or (kind == "rival" and not rivals):
                continue
            gone = missing_model(self.root, kind)
            if gone is None:
                mix[kind] = w
            elif kind not in self.warned:
                self.warned.add(kind)
                self.log(f"no seats for {kind}: no file {gone}")
        return mix

    def plan(self, k: int, cfg: dict, weights: Path | None = None) -> dict:
        """Iteration `k`'s games. `weights`: who plays them (its own, unless it is played ahead)."""
        rng = np.random.default_rng([k, 90210])
        counts = {int(n): w for n, w in cfg["players"].items() if w > 0}
        total = sum(counts.values())
        rivals = self.rivals.seats(cfg)
        mix = self.seat_mix(cfg, rivals)
        kinds = list(mix)
        probs = np.array(list(mix.values())) / sum(mix.values())
        learner_share = mix.get("learner", 0) / sum(mix.values())
        if rivals:
            slots = list(rivals)
            odds = np.array([rivals[s][0] for s in slots]) / sum(rivals[s][0] for s in slots)
        seats = sum(w / total * (1 + (n - 1) * learner_share) for n, w in counts.items())
        games = cfg["decisions"] / (seats * self.state["decisions_per_seat"])
        snaps = sorted((self.dir / "snap").glob("i*.bin"))
        size = cfg["games_per_task"]
        tasks = []
        for n, w in counts.items():
            for t in range(max(1, round(games * w / total / size))):
                lineup = ["learner"]
                for _ in range(n - 1):
                    kind = str(rng.choice(kinds, p=probs))
                    if kind == "snapshot":
                        pool = snaps[-5:] if rng.random() < 0.5 else snaps
                        s = pool[rng.integers(len(pool))]
                        kind = f"net:{self.rel(s)},sample=1,as=s{s.stem[1:]}"
                    elif kind == "rival":
                        kind = rivals[str(rng.choice(slots, p=odds))][1]
                    lineup.append(kind)
                tasks.append({"players": n, "from": t * size, "to": (t + 1) * size, "lineup": lineup})
        practice = boosted(cfg["practice"], cfg["shake"], self.shakes_since(self.champion()), k)
        lists = read_json(self.meta_dir / "meta.json")
        tasks = practice_tasks(rng, tasks, practice, k, lists, tapes.lessons(self.tapes(cfg), lists.get("heroes", [])))
        tasks = longest_first(tasks, costs_of(self.dir / "iter" / f"{k - 1:05d}" / "status.json"))
        return {"iter": k, "seed": 420_000 + k, "weights": self.rel(weights or self.weights_path(k)), "temp": 1, "moveCap": cfg["move_cap"], "out": self.rel(self.dir / "iter" / f"{k:05d}"),
                # which rival each slot is, so its games count for no other (the actors don't read it)
                **({"rivals": {slot: rid for slot, (_, _, rid) in rivals.items()}} if rivals else {}), "tasks": tasks}

    def tapes(self, cfg: dict) -> list[dict]:
        """The games against the Champion this run learns from (tapes.py)."""
        t = cfg["tapes"]
        return tapes.load(self.root / t["path"]) if t["enabled"] else []

    def lesson_cards(self, cfg: dict) -> list[str]:
        """The cards a style rival born now would take from the user's games: against the newest champion's checklist that
        has been counted."""
        if not cfg["tapes"]["user_rival"]:
            return []
        done = sorted(self.dir.glob("champions/c*/habits.json"))
        return tapes.style_cards(self.tapes(cfg), read_json(done[-1])["sums"]) if done else []

    def games(self, k: int) -> tuple[Path, Path]:
        """Iteration `k`'s games: their folder and their plan."""
        return self.dir / "iter" / f"{k:05d}", self.dir / "iter" / f"{k:05d}.plan.json"

    def actor_args(self, plan_path: Path, cfg: dict) -> list[str]:
        return ["actors", "--plan", self.rel(plan_path), "--workers", str(cfg["workers"])]

    def act(self, k: int, cfg: dict) -> tuple[Path, dict]:
        out, plan_path = self.games(k)
        # games played ahead, by the weights before these, count while the overlap is on
        behind = self.weights_path(k - 1) if cfg["overlap"]["enabled"] and k > 0 else None
        return out, self.play(out, plan_path, self.weights_path(k), lambda: self.plan(k, cfg), cfg, behind)

    def reusable(self, plan_path: Path, status: Path, weights: Path, behind: Path | None = None) -> dict | None:
        """The status of games already played in full for the plan that is there, by `weights` (a run killed while
        training uses them again); None when there are none. `behind`: the weights one update older, whose games, played
        ahead, count as well, unless too many of their chunks failed."""
        if not (plan_path.exists() and status.exists()):
            return None
        s = read_json(status)
        if s.get("state") != "done" or s.get("planSha") != sha(plan_path):
            return None
        if s.get("weightsSha") == sha(weights):
            return s
        if behind is None or not behind.is_file():
            return None
        plan = read_json(plan_path)
        ahead = plan.get("weights") == self.rel(behind) and s.get("weightsSha") == sha(behind)
        return s if ahead and not too_many(s, len(plan["tasks"])) else None

    def play(self, out: Path, plan_path: Path, weights: Path, make_plan, cfg: dict, behind: Path | None = None) -> dict:
        """The actors' games for one step of one learner (the main one's, or a rival's), into `out`: their status."""
        status = out / "status.json"
        done = self.reusable(plan_path, status, weights, behind)
        if done:
            return done
        shutil.rmtree(out, ignore_errors=True)
        plan = make_plan()
        write_atomic(plan_path, json.dumps(plan))
        self.node(self.actor_args(plan_path, cfg), self.dir / "node.log")
        s = read_json(status)
        assert s["state"] == "done", f"actors ended {s['state']}"
        if too_many(s, len(plan["tasks"])):
            raise RuntimeError(f"{s['errors']} of {len(plan['tasks'])} chunks failed: {s.get('firstError')}")
        return s

    # ── playing ahead ──
    def ending(self) -> bool:
        """A pause or the run's STOP is asked for: the run ends at the top of its loop."""
        return (self.root / "sim-out" / "ml" / "PAUSE").exists() or (self.dir / "STOP").exists()

    def play_ahead(self, k: int, cfg: dict) -> Ahead | None:
        """Iteration k + 1's games, started now to be played while iteration `k` is learned from, by the weights that
        play now (k's, one update behind the learner by the time it learns from them). Their order goes by what iteration
        k's games took, whose status.json is final, as k has been played. None when none are started: the overlap is off,
        the run is ending, they are there already (a kill after they were played), or they couldn't be started (an alarm;
        their own iteration then plays them)."""
        if not cfg["overlap"]["enabled"] or self.ending():
            return None
        out, plan_path = self.games(k + 1)
        weights = self.weights_path(k)
        try:
            done = self.reusable(plan_path, out / "status.json", weights)
            if done and not too_many(done, len(read_json(plan_path)["tasks"])):
                return None
            shutil.rmtree(out, ignore_errors=True)
            plan = self.plan(k + 1, cfg, weights)
            write_atomic(plan_path, json.dumps(plan))
            return Ahead(k + 1, len(plan["tasks"]), self.node_start(self.actor_args(plan_path, cfg), self.dir / "node.log"))
        except Exception as ex:
            self.alarm(f"the games of iteration {k + 1} couldn't be started ahead ({type(ex).__name__}: {str(ex)[:300]})", k)
            return None

    def wait_ahead(self, ahead: Ahead) -> float:
        """The games played ahead waited for, so that all that follows finds the run as quiet as it always was: the
        seconds waited. A pause or STOP meanwhile is passed on to the actors, who end after the chunks they have, and
        games so cut short are played again later. Games that fail are an alarm, and their iteration plays them again."""
        t = time.time()
        out, _ = self.games(ahead.iteration)
        asked = False
        while ahead.node.running():
            if not asked and self.ending():
                write_atomic(out / "STOP", "the league is ending\n")
                asked = True
            time.sleep(AHEAD_POLL)
        try:
            ahead.node.wait()
            s = read_json(out / "status.json")
            if s["state"] != "done":
                if not (asked and s["state"] == "stopped"):
                    raise RuntimeError(f"actors ended {s['state']}")
            elif too_many(s, ahead.tasks):
                raise RuntimeError(f"{s['errors']} of {ahead.tasks} chunks failed: {s.get('firstError')}")
        except Exception as ex:
            self.alarm(f"the games played ahead for iteration {ahead.iteration} failed ({type(ex).__name__}: {str(ex)[:300]}): they will be played again", ahead.iteration - 1)
            (out / "status.json").unlink(missing_ok=True)  # never taken for games that are done
        return time.time() - t

    def beta(self, k: int, cfg: dict) -> float:
        a, b, at = cfg["beta_anchor"]
        f = min(1.0, max(0.0, (k - cfg["warmup"]) / max(1, at - cfg["warmup"])))
        return a + (b - a) * f

    def iterate(self):
        cfg = self.config()
        k = self.iteration
        t = time.time()
        out, played = self.act(k, cfg)
        acted = time.time() - t
        assert sha(out / "cards.bin") == self.state["card_hash"], "other card features than the run's"
        plan = read_json(self.games(k)[1])
        # games played ahead were played by the weights before the learner's own
        fresh = played["weightsSha"] == sha(self.weights_path(k))
        behind = None if fresh else self.weights_path(k - 1)
        assert fresh or (cfg["overlap"]["enabled"] and plan["weights"] == self.rel(behind) and played["weightsSha"] == sha(behind)), "the actors played other weights"
        planned = plan.get("rivals")
        paths = sorted((out / "traj").glob("*.wls"))
        data = Data.load(paths)
        learner_seats = sum(v["seats"] for v in played["byPlayers"].values())
        self.state["decisions_per_seat"] = max(20.0, data.n / max(1, learner_seats))  # the next plan goes by it
        ahead = self.play_ahead(k, cfg)
        waited = 0.0
        try:
            ppo = PpoConfig(**cfg["ppo"])
            scale = self.state["lr_scale"] = lr_scale(len(self.shakes_since(self.champion())), cfg["shake"], ppo.lr)
            ppo = replace(ppo, lr=ppo.lr * scale, value_lr=ppo.value_lr * scale)
            warm = k < cfg["warmup"]
            m = train(self.net, self.anchor, self.opt, self.value_opt, data, ppo, self.beta(k, cfg), self.dev, value_only=warm, seed=k,
                      behaviour=None if behind is None else self.load_net(behind))
            if self.dev == "cuda":
                torch.cuda.empty_cache()
            mine = played["byBot"].get("learner", {"seats": 0, "share": 0})
            stall = (played["issues"].get("moveCap", 0) + played["issues"].get("noBuy", 0)) / max(1, played["games"])
            broke = sum(v for i, v in played["issues"].items() if i not in ("moveCap", "noBuy")) / max(1, played["games"])
            self.iteration = k + 1
            self.export(self.weights_path(self.iteration))
            snapshot = self.iteration % cfg["snapshot_every"] == 0
            if snapshot:
                copy_atomic(self.weights_path(self.iteration), self.dir / "snap" / f"i{self.iteration:05d}.bin")
            if ahead:
                waited = self.wait_ahead(ahead)
        except BaseException:
            if ahead:  # the run ends with this error, and the games played ahead with it
                ahead.node.kill()
            raise
        if snapshot:  # (only now: a snapshot thinned away may sit in the games that were being played ahead)
            thin_snaps(self.dir / "snap", self.iteration, cfg["saves"]["snap_recent"], cfg["saves"]["snap_old_every"])
        seconds = time.time() - t
        met = self.rivals.elos(planned, out / "games.jsonl") if planned else {}
        # the actors' own seconds: games played ahead took them beside the iteration before
        act_s = played.get("seconds", round(acted)) if cfg["overlap"]["enabled"] else round(acted)
        row = {"iteration": k, "time": time.strftime("%Y-%m-%d %H:%M:%S"), "act_s": act_s, "seconds": round(seconds), "games": played["games"], "turns": played["turnsPerGame"],
               **({"overlap": True, "wait_s": round(waited)} if ahead else {}),
               "stall_rate": round(stall, 4), "error_rate": round(broke, 4), "errors": played["errors"], "fallbacks": played["fallbacks"], "speed": played.get("decisionsPerSec"),
               "learner_share": round(mine["share"] / max(1, mine["seats"]), 4),
               "against": {b: round(v["share"] / max(1, v["seats"]), 4) for b, v in played["byBot"].items() if b != "practice" and not b.startswith("s0")},
               "practice": practice_row(played), **({"utilisation": played["utilisation"]} if "utilisation" in played else {}),
               **({"rivals": met} if met else {}), **({"lr_scale": scale} if scale < 1 else {}), **m}
        self.finish(row)
        mm = m["mean"]
        ev = " ".join(f"{n}p {v['explained']:.2f}" for n, v in m["value"].items())
        spent = (f"acting {act_s} s, learning {seconds - acted - waited:.0f} s beside it, waited {waited:.0f} s" if ahead
                 else f"{act_s} s + {seconds - acted:.0f} s")
        self.log(f"i{k}: {data.n} decisions, {played['games']} games ({spent}){' [value only]' if warm else ''}; entropy {mm['entropy']:.3f}, "
                 f"KL {mm['approx_kl']:.4f}, clip {mm['clip_frac']:.3f}, KL to anchor {mm['kl_anchor']:.3f}; value explains {ev}; stalls {100 * stall:.1f}%")
        self.watch(row, cfg, warm)
        self.save_state()
        self.rivals.note(row)
        self.status("running", last=row)
        self.clean(cfg)

    def watch(self, row: dict, cfg: dict, warm: bool):
        """Alarms are written down; broken games or lasting stalls stop the run."""
        st = self.state
        def alarm(s: str):
            self.alarm(s, row["iteration"])

        if row["error_rate"] > 0.005:
            raise RuntimeError(f"{100 * row['error_rate']:.2f}% of games broke")
        if row["fallbacks"] > 0.001 * row["games"] + 1:
            alarm(f"{row['fallbacks']} games dropped for a refused learner answer")
        st["stalling"] = st.get("stalling", 0) + 1 if row["stall_rate"] > 0.02 else 0
        if st["stalling"] >= 3:
            raise RuntimeError("more than 2% of games stalled three iterations running")
        slow = speed_check(st, row["speed"]) if row.get("speed") else None
        if slow:
            alarm(slow)
        if warm:
            return
        if st["entropy0"] is None:
            st["entropy0"], st["turns0"] = row["mean"]["entropy"], row["turns"]
            return
        if row["mean"]["entropy"] < 0.4 * st["entropy0"]:
            alarm(f"entropy {row['mean']['entropy']:.3f}, started at {st['entropy0']:.3f}")
        if row["turns"] > 1.2 * st["turns0"]:
            alarm(f"{row['turns']} turns a game, started at {st['turns0']}")
        low = [n for n, v in row["value"].items() if v["explained"] < 0.1]
        if low:
            alarm(f"the value head explains under 0.1 at {low} players")

    def clean(self, cfg: dict):
        # the games kept are of iterations done: a later folder holds those played ahead
        iters = sorted(p for p in (self.dir / "iter").iterdir() if p.is_dir() and not (p.name.isdigit() and int(p.name) >= self.iteration))
        for p in iters[: -cfg["keep_iters"]]:
            shutil.rmtree(p, ignore_errors=True)
            p.with_name(p.name + ".plan.json").unlink(missing_ok=True)
        # (games played ahead are learned from beside the weights before the newest, which must stay)
        keep = max(2, cfg["keep_weights"]) if cfg["overlap"]["enabled"] else cfg["keep_weights"]
        for p in sorted((self.dir / "learner").glob("i*.bin"))[: -keep]:
            p.unlink(missing_ok=True)

    # ── the tests and the champion ──
    def champion(self) -> dict:
        p = self.dir / "best.json"
        return read_json(p) if p.exists() else {}

    def run_eval(self, out: Path, cand: str, vs: str | list[str], players: str, games: str, extra: list[str] = [], seed: int | None = None) -> dict:
        """`cand` against `vs`: one opponent, or a list of them, the field each game's other seats are drawn from."""
        if not out.exists():
            self.check_pause()
            cfg = self.config()
            against = ["--field", "|".join(vs)] if isinstance(vs, list) else ["--vs", vs]
            # other deals at every iteration, so candidates aren't picked over and over on the same games
            self.node(["eval", "--cand", cand, *against, "--players", players, "--games", games, "--seed", str(9001 + self.iteration if seed is None else seed),
                       "--workers", str(cfg["workers"]), "--out", self.rel(out), *extra], out.with_suffix(".log"))
        return read_json(out)

    def field_specs(self, folder: Path, champ: Path, best: dict, f: dict) -> list[str]:
        """The field of one test, written once (eval/<k>/field.json) so a test taken up again meets the same one: the
        champion, the one before it and c000 (each weights once), frozen copies of the live rivals, then the others
        whose files are there."""
        path = folder / "field.json"
        if path.exists():
            return read_json(path)["specs"]
        champions = self.dir / "champions"
        specs, seen = [], set()
        for name, weights in (("champ", champ), ("prev", champions / f"c{max(0, best['number'] - 1):03d}" / "weights.bin"), ("c000", champions / "c000" / "weights.bin")):
            if weights.exists() and (sha(weights), "no style") not in seen:
                seen.add((sha(weights), "no style"))
                specs.append(f"net:{self.rel(weights)},as={name}")
        folder.mkdir(parents=True, exist_ok=True)
        for key, spec in self.rivals.frozen(self.config(), folder):  # (a new rival that is still the champion is not twice)
            if key not in seen:
                seen.add(key)
                specs.append(spec)
        for spec in f["others"]:
            gone = missing_model(self.root, spec)
            if gone:
                self.log(f"field test without {spec}: no file {gone}")
            else:
                specs.append(spec)
        write_atomic(path, json.dumps({"specs": specs}, indent=1))
        return specs

    def field_test(self, folder: Path, cand: Path, champ: Path, best: dict, f: dict) -> tuple[dict, dict, dict]:
        """The candidate and the champion, each at one seat on the same deals against the same field: their two eval
        results and how they compare game by game."""
        specs = self.field_specs(folder, champ, best, f)
        runs = [self.run_eval(folder / f"field-{who}.json", f"net:{self.rel(weights)},as=cand", specs, f["players"], f["games"], ["--per"], seed=500_000 + self.iteration)
                for who, weights in (("cand", cand), ("champ", champ))]
        return runs[0], runs[1], paired(runs[0]["per"], runs[1]["per"])

    def clean_field(self, folder: Path):
        """The rivals' frozen copies, once their test has its verdict."""
        for pattern in ("field-*.bin", "field-*.style.json"):
            for p in folder.glob(pattern):
                p.unlink(missing_ok=True)

    def master_eval(self, weights: Path, folder: Path, cfg: dict) -> dict:
        e = cfg["eval"]
        rows = folder / "rows.jsonl"
        return self.run_eval(folder / "master.json", f"net:{self.rel(weights)},as=cand", "master", e["master_players"], e["master_games"], ["--detail", "2", "--rows", self.rel(rows)])

    def crown(self, number: int, weights: Path, folder: Path, master: dict, lines: list[str]):
        """Write champions/cNNN (weights, play style, report) and make it the champion."""
        name = f"c{number:03d}"
        d = self.dir / "champions" / name
        d.mkdir(parents=True, exist_ok=True)
        for old in ("habits.json", "habits.md"):  # of a crowning that never finished: other weights'
            (d / old).unlink(missing_ok=True)
        copy_atomic(weights, d / "weights.bin")
        before = self.champion()
        args = ["style", "--rows", self.rel(folder / "rows.jsonl"), "--cand", "cand", "--vs", "master", "--out", self.rel(d)]
        if before:
            args += ["--prev", self.rel(self.dir / "champions" / before["name"] / "style.json")]
        self.node(args, d / "style.log")
        write_atomic(d / "manifest.json", json.dumps({"name": name, "iteration": self.iteration, "featureVersion": self.meta.feature_version, "cardHash": self.state["card_hash"],
                                                      "commit": self.state["commit"], "master": master["pooled"], "cells": master["cells"], "weightsSha": sha(d / "weights.bin")}, indent=1))
        first = self.dir / "champions" / "c000" / "manifest.json"
        report = [f"# {self.label(name, number)}: iteration {self.iteration}", "",
                  f"Trained on {self.state['decisions']:,} decisions from {self.state['games']:,} games in {self.state['seconds'] / 3600:.1f} hours (from {self.state['init']}).", "",
                  "## Against the live Master", "", master["table"], "",
                  f"All counts together: **{master['pooled']['elo']:+.0f} Elo** [{master['pooled']['eloLo']:+.0f}, {master['pooled']['eloHi']:+.0f}], {master['issues']} games with a problem."]
        if before:
            report.append(f"The champion before ({before['name']}) read {before['master']['elo']:+.0f}.")
        if first.exists() and number > 1:
            report.append(f"The starting net (c000) read {read_json(first)['master']['elo']:+.0f}.")
        report += ["", *lines, "", "## How it plays", "", (d / "style.md").read_text(encoding="utf-8")]
        write_atomic(d / "report.md", "\n".join(report) + "\n")
        peak = max(master["pooled"]["elo"], before.get("peak", master["pooled"]["elo"]))
        letter = {"letter": self.state["letter"]} if self.state.get("letter") else {}
        write_atomic(self.dir / "best.json", json.dumps({"name": name, "number": number, **letter, "iteration": self.iteration, "master": master["pooled"], "cells": master["cells"], "peak": peak}, indent=1))
        self.log(f"champion {self.label(name, number)}: {master['pooled']['elo']:+.0f} Elo against Master (report: {self.rel(d / 'report.md')})")

    def first_champion(self):
        """c000 is the starting net, measured against Master: what every later champion is compared with."""
        if self.champion():
            return
        cfg = self.config()
        folder = self.dir / "eval" / "c000"
        self.status("evaluating", what="c000 against Master")
        self.crown(0, self.dir / "init.bin", folder, self.master_eval(self.dir / "init.bin", folder, cfg), [])
        (folder / "rows.jsonl").unlink(missing_ok=True)

    def evaluate(self):
        """Is the learner at this iteration the new champion? Head to head, then against the field, then against Master
        (and the old champions, with eval.hof_enabled); each part is skipped when its file is already there."""
        cfg = self.config()
        e = cfg["eval"]
        k = self.iteration
        folder = self.dir / "eval" / f"{k:05d}"
        if (folder / "verdict.json").exists():
            return self.clean_field(folder)
        folder.mkdir(parents=True, exist_ok=True)
        cand = folder / "cand.bin"
        if not cand.exists():
            copy_atomic(self.weights_path(k), cand)
        best = self.champion()
        champ = self.dir / "champions" / best["name"] / "weights.bin"
        # killed between the crowning and its verdict: the champion's very weights, not only its iteration's number (after
        # a fall back the run passes that number again with other weights, which have their own tests to pass)
        if best["number"] and best["iteration"] == k and sha(champ) == sha(cand):
            write_atomic(folder / "verdict.json", json.dumps({"iteration": k, "champion": best["name"], "pass": True, "reasons": []}, indent=1))
            return self.clean_field(folder)
        self.status("evaluating", what=f"iteration {k}")
        verdict = {"iteration": k, "champion": best["name"], "pass": False, "reasons": []}
        me = f"net:{self.rel(cand)},as=cand"
        h = self.run_eval(folder / "h2h.json", me, f"net:{self.rel(champ)},as=champ", *e["h2h"], ["--sprt", str(e["h2h_elo"]), "--max-games", str(e["h2h_max"])])
        lines = ["## Head to head", "", f"Against {best['name']}: {h['pooled']['elo']:+.0f} Elo [{h['pooled']['eloLo']:+.0f}, {h['pooled']['eloHi']:+.0f}] over {h['pooled']['games']} games (sequential test: {h['sprt']['verdict']})."]
        # a game with a problem is left out of the shares, so too many of them could hide losses
        def unfair(r: dict, name: str):
            if r["issues"] > e.get("max_issues", 0.005) * (r["issues"] + r["pooled"]["games"]):
                verdict["reasons"].append(f"{r['issues']} games with a problem against {name}: {r.get('firstIssue')}")

        unfair(h, best["name"])
        if h["sprt"]["verdict"] == "reject" or h["pooled"]["eloLo"] <= 0:
            verdict["reasons"].append(f"head to head {h['pooled']['elo']:+.0f} Elo, lower bound {h['pooled']['eloLo']:+.0f}")
        f = {**DEFAULTS["eval"]["field"], **e.get("field", {})}
        if f["enabled"] and not verdict["reasons"]:
            try:
                mine, theirs, compared = self.field_test(folder, cand, champ, best, f)
                verdict["field"] = compared
                unfair(mine, "the field")
                unfair(theirs, "the field (the champion's games)")
                refusal = field_refusal(compared, f["mean_floor"], f["lo_floor"])
                if refusal:
                    verdict["reasons"].append(refusal)
                lines += ["", "## Against the field", "", f"Beside {best['name']} on the same {compared['pairs']} deals: **{compared['mean']:+.3f}** fair shares a game "
                          f"[{compared['lo']:+.3f}, {compared['hi']:+.3f}] (candidate {mine['pooled']['elo']:+.0f} Elo against the field, the champion {theirs['pooled']['elo']:+.0f}).",
                          "", mine["table"]]
            except Paused:
                raise
            except Exception as ex:  # a test that can't be run passes nobody, and the run goes on
                verdict["reasons"].append(f"the field test failed: {type(ex).__name__}: {str(ex)[:200]}")
                self.alarm(verdict["reasons"][-1])
        if not verdict["reasons"]:
            m = self.master_eval(cand, folder, cfg)
            unfair(m, "Master")
            if m["pooled"]["elo"] < best["master"]["elo"] - e["master_slack"]:
                verdict["reasons"].append(f"against Master {m['pooled']['elo']:+.0f}, the champion {best['master']['elo']:+.0f}")
            # and never far under the best any champion has read, or small losses would add up champion by champion
            peak = best.get("peak", best["master"]["elo"])
            if m["pooled"]["elo"] < peak - e.get("peak_slack", 120):
                verdict["reasons"].append(f"against Master {m['pooled']['elo']:+.0f}, the best any champion read {peak:+.0f}")
            was = {c["players"]: c["elo"] for c in best["cells"]}
            for c in m["cells"]:
                if c["players"] in was and c["games"] and c["elo"] < was[c["players"]] - e["count_slack"]:
                    verdict["reasons"].append(f"{c['players']} players against Master {c['elo']:+.0f}, the champion {was[c['players']]:+.0f}")
            older = sorted({"c000", f"c{max(0, best['number'] - 1):03d}"} - {best["name"]}) if e.get("hof_enabled") else []
            for name in older if not verdict["reasons"] else []:
                r = self.run_eval(folder / f"hof-{name}.json", me, f"net:{self.rel(self.dir / 'champions' / name / 'weights.bin')},as={name}", *e["hof"])
                lines.append(f"Against {name}: {r['pooled']['elo']:+.0f} Elo [{r['pooled']['eloLo']:+.0f}, {r['pooled']['eloHi']:+.0f}] over {r['pooled']['games']} games.")
                unfair(r, name)
                if r["pooled"]["eloLo"] <= e["hof_floor"]:
                    verdict["reasons"].append(f"against {name} {r['pooled']['elo']:+.0f} Elo, lower bound {r['pooled']['eloLo']:+.0f}")
            if not verdict["reasons"]:
                verdict["pass"] = True
                self.crown(best["number"] + 1, cand, folder, m, lines)
        if not verdict["pass"]:
            self.log(f"i{k} is not champion: {'; '.join(verdict['reasons'])}")
        write_atomic(folder / "verdict.json", json.dumps(verdict, indent=1))
        # the games' rows are big and the report is written; a refused candidate's weights aren't needed again
        (folder / "rows.jsonl").unlink(missing_ok=True)
        if not verdict["pass"]:
            cand.unlink(missing_ok=True)
        self.clean_field(folder)

    # ── a shake-up ──
    def shakes_since(self, best: dict) -> list[int]:
        """The iterations of the shake-ups since the champion `best` was crowned."""
        return [i for i in self.state.get("shakes", []) if i > best.get("iteration", 0)]

    def shake_up(self, cfg: dict):
        """After a test: too many refusals in a row shake the run up (DEFAULTS "shake"). It is counted before anything
        is done, so one is never made twice."""
        s = cfg["shake"]
        if not s["enabled"] or s["after_evals"] <= 0:
            return
        k = self.iteration
        best = self.champion()
        shakes = self.shakes_since(best)
        streak = refused_streak(self.dir / "eval", max([best.get("iteration", 0), *shakes]), k)
        if streak < s["after_evals"]:
            return
        self.state["shakes"] = [*self.state.get("shakes", []), k]
        scale = self.state["lr_scale"] = lr_scale(len(shakes) + 1, s, PpoConfig(**cfg["ppo"]).lr)
        self.save_state()
        self.log(f"shake-up at i{k}: {streak} tests in a row refused; every rival born again, practice x{s['practice_boost']:g} for {s['boost_iters']} iterations"
                 + (f", learning rates x{scale:g}" if scale < 1 else ""))
        self.rivals.shake(cfg, k)

    # ── the loop ──
    def run(self, hours: float | None, max_iters: int | None):
        done = 0
        t0 = time.time()
        self.log(f"league {'resumed' if self.iteration else 'started'} at iteration {self.iteration} on {self.dev} (code {self.state['commit'][:8]})")
        try:
            self.first_champion()
            while True:
                self.check_pause()
                if (self.dir / "STOP").exists():
                    self.log("STOP found")
                    return self.status("stopped")
                cfg = self.config()
                if self.iteration and self.iteration % cfg["eval_every"] == 0:
                    self.evaluate()
                    self.shake_up(cfg)
                self.reports.run(cfg)
                self.rivals.run(cfg)
                if (hours is not None and time.time() - t0 >= hours * 3600) or (max_iters is not None and done >= max_iters):
                    self.log("time is up" if hours is not None else f"{done} iterations done")
                    return self.status("done")
                self.iterate()
                done += 1
        except Paused:
            self.log(f"PAUSE found: paused at iteration {self.iteration}")
            return self.status("paused")
        except BaseException as e:
            self.log(f"ended: {type(e).__name__}: {e}")
            self.status("failed", error=f"{type(e).__name__}: {e}")
            raise


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--run", required=True)
    ap.add_argument("--init")
    ap.add_argument("--anchor")
    ap.add_argument("--hours", type=float)
    ap.add_argument("--max-iters", type=int)
    ap.add_argument("--bundle")
    ap.add_argument("--root", help="where sim-out/ml/<run> is and Node runs (default: this repo)")
    ap.add_argument("--config", help="a json of settings a new run's league.json starts with, over the defaults")
    ap.add_argument("--letter", help="what the run's champions are called to the user: F gives F0, F1")
    ap.add_argument("--rebundle", action="store_true", help="on resume, bundle the code committed now")
    a = ap.parse_args()
    normal_priority()
    League(a).run(a.hours, a.max_iters)


if __name__ == "__main__":
    main()
