"""The caretaker (docs/ml.md "The caretaker"): looks after the training run left to itself. Every call of --once:

  pause    <root>/sim-out/ml/PAUSE is there: it writes NOW.md and does nothing else
  alive    the current run (sim-out/ml/current.json) has stopped without anyone asking: started again, at most
           max_restarts times in window_h hours. Running but writing nothing for hung_min minutes: killed and started
           again. After an alarm about its speed: restarted once
  main     every check_hours, new code on origin/main. Tools only: the run takes it (--rebundle). Rules changed: a new
           run (the next number and letter) starts from the champion. The net's inputs changed: nothing, "needs you".
           New code that doesn't get going is taken back. Only ever done in a training worktree of its own
  daily    a backup of what a run can't be made again from; the finished games' tapes fetched (tools/ml/fetch-tapes.mjs)
  NOW.md   <root>/sim-out/ml/NOW.md: how it stands, in a few lines

  from <worktree>/ml:
  python -m wolml.caretaker --root <dir> --once | --loop [--dry-run [--fake tools|rules|version]]

It never ships a champion into the app, never touches a checkout that isn't a detached linked worktree with nothing
changed, and never acts on a run somebody stopped (a STOP it didn't write) or paused. Its decisions are plain functions
(test_league.py); Windows and git are asked in Caretaker. Needs neither torch nor a GPU, only Python's own library: left
running it is on the base interpreter's pythonw.exe, which opens no window (the environment's starts a console)."""
from __future__ import annotations

import argparse
import copy
import json
import os
import re
import shutil
import subprocess
import sys
import time
import traceback
from pathlib import Path

from . import tapes
from .procs import Held, file_lock, machine_held
from .saves import read_jsonl, rotate_log, write_atomic
from .source import CODE, NO_WINDOW, SHAPE_KEYS, command, esbuild, read_json, sha, unpack

DEFAULTS = {"follow_main": True, "check_hours": 6, "max_restarts": 3, "window_h": 6, "hung_min": 30,
            "backup_dir": "A:/claude-work/ml-backup", "backup_keep": 3, "fetch_tapes": True}
NPM_CACHE = "A:\\claude-work\\npm-cache"
OURS = "caretaker"  # how a STOP it wrote begins
ENTRY = "src/sim/dc/ml/rulesEntry.ts"
ACTORS = "src/sim/dc/ml/cli.ts"
# what a run takes from the code: a commit that changes none of it (the app, the docs) is no reason to restart
TRAINING_PATHS = ("ml", "tools/ml", "package-lock.json")
# after a commit the run didn't get going with, main is only looked at again once one of these has changed since it
FIX_PATHS = (*TRAINING_PATHS, "src/sim/dc", "src/utils/dc", "src/data/dcWolCards.ts")
HUNG_AGAIN = 8 * 60  # a run found silent is looked at again at least this much later before it is killed
AWAKE = 25 * 60  # two looks further apart than this say nothing about the time between (the PC may have slept)
START_TRIES = 3
SNAPS_KEPT = 5


# ── decisions (no files, no processes) ──
def ours(stop: str | None) -> bool:
    return stop is not None and stop.startswith(OURS)


def recent_restarts(restarts: list[float], now: float, window_h: float) -> list[float]:
    return [t for t in restarts if now - t < window_h * 3600]


def supervise(seen: dict, restarts: list[float], gave_up: bool, cfg: dict, now: float) -> tuple[str, str]:
    """What to do about a run with no change of code under way: (alive | wait | user | needs_you | restart, why).
    `seen`: alive (True, False, None: can't tell), foreign (another league holds the machine), stop (the STOP file's
    text or None), status (status.json's state or None), resumable (it has a state.json)."""
    if seen["alive"] is None:
        return "wait", "can't tell whether the league is running"
    if seen["alive"]:
        return "alive", ""
    if seen["foreign"]:
        return "wait", "a league that pid.txt doesn't name holds this machine: nothing done"
    if seen["stop"] is not None and not ours(seen["stop"]):
        return "user", f"stopped by its STOP file ({seen['stop'].strip()[:80] or 'empty'}): tools\\ml\\resume.cmd carries on"
    if seen["status"] == "done":
        return "user", "finished: its hours or iterations are up"
    if not seen["resumable"]:
        return "needs_you", "the run never got as far as a state.json, so it can't be resumed"
    if gave_up:
        return "needs_you", "restarting didn't help: see league.err, then start it by hand (tools\\ml\\resume.cmd)"
    if len(recent_restarts(restarts, now, cfg["window_h"])) >= cfg["max_restarts"]:
        return "needs_you", f"restarted {cfg['max_restarts']} times in {cfg['window_h']} hours and it is down again: see league.err"
    return "restart", f"not running (last state: {seen['status'] or 'none'})"


def hung_step(noted: dict | None, newest: float, now: float, last_check: float | None, hung_min: float) -> tuple[bool, dict | None]:
    """For a running league whose newest file was written at `newest`: (kill it, what to note for the next look).
    Silent for hung_min isn't enough: it must still be so, with the same newest file, at a second look a while later,
    with the machine awake in between."""
    if now - newest < hung_min * 60:
        return False, None
    awake = last_check is not None and now - last_check <= AWAKE
    if not noted or noted["newest"] != newest or not awake:
        return False, {"at": now, "newest": newest}
    return now - noted["at"] >= HUNG_AGAIN, noted


def slow_now(alarms: list[str], iteration: int, within: int = 3) -> bool:
    """Whether a speed alarm was raised in the last few iterations (league.py speed_check's words)."""
    for text in alarms:
        found = re.match(r"i(\d+): speed:", text)
        if found and 0 <= iteration - int(found[1]) <= within:
            return True
    return False


def still_bad(holds_bad: bool, changed_since: str) -> bool:
    """Whether main is left alone: it still holds the commit that failed, with nothing that could mend it changed."""
    return holds_bad and not changed_since.strip()


def follow_decision(relevant: bool, rules_old: str | None, rules_new: str | None, old_meta: dict, new_meta: dict | None, old_cards: str, new_cards: str | None) -> tuple[str, str]:
    """What new code on main means for the run: (nothing | rebundle | new_run | needs_you, why). `relevant`: it changes
    something training takes; rules_*: the hashes of rulesEntry.ts bundled at the run's commit and at main; *_meta: the
    actors' meta.json; *_cards: the card features' hash."""
    if new_meta is None or rules_old is None or rules_new is None:
        return "needs_you", "the new code (or the run's own) can't be bundled and read, so there's no telling what changed"
    differs = [k for k in SHAPE_KEYS if old_meta.get(k) != new_meta.get(k)]
    if differs:
        return "needs_you", f"the net's inputs or shape changed ({', '.join(differs)}): its weights need wolml.surgery or a fresh start"
    cards = [k for k in ("nCards", "cardIds") if old_meta.get(k) != new_meta.get(k)] + (["card features"] if old_cards != new_cards else [])
    if rules_old != rules_new or cards:
        return "new_run", "the rules changed" + (f" ({', '.join(cards)})" if cards else "")
    if relevant:
        return "rebundle", "the training tools changed, the rules did not"
    return "nothing", "nothing training uses changed"


def next_run(name: str, taken) -> str:
    """The run after `name` (ppo5 -> ppo6), passing over names already there (`taken(name)`)."""
    stem, number = re.match(r"^(.*?)(\d*)$", name).groups()
    n = int(number or 1) + 1
    while taken(f"{stem}{n}"):
        n += 1
    return f"{stem}{n}"


def next_letter(letter: str) -> str:
    """E -> F, Z -> AA; a run without a letter stays without."""
    if not letter:
        return ""
    chars = list(letter.upper())
    for i in range(len(chars) - 1, -1, -1):
        if chars[i] != "Z":
            chars[i] = chr(ord(chars[i]) + 1)
            return "".join(chars)
        chars[i] = "A"
    return "A" + "".join(chars)


def new_config(config: dict, yardstick: dict | None, old_run: str) -> dict:
    """The settings the run after `old_run` starts with: its league.json, with a yardstick field of the new run's own c000
    and everything the old field held (`yardstick`: the old yardstick.json, or None before it was made). The old run's
    c000 is renamed after its run: two of the field can't share a name."""
    out = copy.deepcopy(config)
    old = (yardstick or {}).get("field") or out.get("yardstick", {}).get("field_init", [])
    field = ["c000"]
    for entry in old:
        if entry == "c000":
            entry = f"net:sim-out/ml/{old_run}/champions/c000/weights.bin,as={old_run}-c000"
        else:
            entry = ",".join(f"as={old_run}-c000" if part == "as=c000" else part for part in entry.split(","))
        if entry not in field:
            field.append(entry)
    out["yardstick"] = {**out.get("yardstick", {}), "field_init": field}
    return out


def to_prune(days: list[str], keep: int) -> list[str]:
    """Of a run's backup folders, those to delete: the dated ones (YYYY-MM-DD) but the newest `keep`."""
    dated = sorted(d for d in days if re.fullmatch(r"\d{4}-\d{2}-\d{2}", d))
    return dated[: -max(1, keep)]


def due(last: float | None, now: float, hours: float) -> bool:
    return last is None or now - last >= hours * 3600


# ── the files of a run worth keeping ──
def backup_files(run: Path) -> list[Path]:
    """What a run can't be made again from, as files that are there. Games, logs and old snapshots are left out."""
    out: list[Path] = []
    names = ("best.json", "league.json", "state.json", "ckpt/latest.pt", "init.bin", "anchor.bin", "metrics.jsonl", "progress.md",
             "yardstick.json", "yardstick.jsonl", "yardstick.md", "habits.jsonl", "habits-trend.md")
    out += [run / n for n in names]
    for pattern in ("champions/**/*", "yardstick/*", "meta/*", "discoveries/*.md", "rivals/*/rival.json", "rivals/*/anchor.bin", "rivals/*/style.json",
                    "rivals/*/ckpt/latest.pt", "rivals/*/learner/*.bin"):
        out += sorted(run.glob(pattern))
    # a restored run needs some past selves to sit beside, and its newest weights
    out += sorted(run.glob("snap/i*.bin"))[-SNAPS_KEPT:] + sorted(run.glob("learner/i*.bin"))[-1:]
    return [p for p in out if p.is_file() and not p.name.endswith((".tmp", ".log"))]


def newest_write(run: Path) -> float:
    """When anything of the run was last written (its code and bundle aside, and the STOP file)."""
    newest = 0.0
    for folder, dirs, files in os.walk(run):
        if Path(folder) == run:
            dirs[:] = [d for d in dirs if d not in ("bundle", "code")]
        for name in files:
            if name == "STOP":
                continue
            try:
                newest = max(newest, os.stat(os.path.join(folder, name)).st_mtime)
            except OSError:  # gone since it was listed
                pass
    return newest


def trainer_python() -> str:
    """The Python the league runs on (the environment ml/env.sh names): the caretaker itself may be on a bare one."""
    for line in (CODE / "ml" / "env.sh").read_text(encoding="utf-8").splitlines():
        found = re.match(r"\s*export\s+UV_PROJECT_ENVIRONMENT=(.*)$", line)
        if found:
            python = Path(found[1].strip().strip('"')) / ("Scripts/python.exe" if sys.platform == "win32" else "bin/python")
            if python.is_file():
                return str(python)
    return sys.executable


def quote(path) -> str:
    """For a single-quoted PowerShell string."""
    return str(path).replace("'", "''")


class Caretaker:
    def __init__(self, root: Path, dry: bool = False, fake: str | None = None):
        self.root = root.resolve()
        self.sim = self.root / "sim-out" / "ml"
        self.dry, self.fake = dry, fake
        self.now = time.time()
        self.state: dict = {}
        self.cfg: dict = dict(DEFAULTS)

    # ── its own files ──
    def log(self, line: str):
        stamp = time.strftime("%Y-%m-%d %H:%M")
        print(f"{stamp} {line}", flush=True)
        if self.dry:
            return
        path = self.sim / "caretaker.log"
        rotate_log(path, 5)
        with open(path, "a", encoding="utf-8") as f:
            f.write(f"{stamp} {line}\n")

    def load(self):
        self.sim.mkdir(parents=True, exist_ok=True)
        path = self.sim / "caretaker.json"
        if path.exists():
            self.cfg = {**DEFAULTS, **read_json(path)}
        elif not self.dry:
            write_atomic(path, json.dumps({k: DEFAULTS[k] for k in DEFAULTS}, indent=1))
        try:
            self.state = read_json(self.sim / "caretaker-state.json")
        except (OSError, ValueError):
            self.state = {}
        self.state.setdefault("restarts", [])
        self.state.setdefault("notices", {})

    def save(self):
        if not self.dry:
            write_atomic(self.sim / "caretaker-state.json", json.dumps(self.state, indent=1))

    def notice(self, key: str, text: str):
        """Something for the user, shown in NOW.md until it is cleared; logged when it is new."""
        had = self.state["notices"].get(key)
        if not had or had["text"] != text:
            self.state["notices"][key] = {"text": text, "since": time.strftime("%Y-%m-%d %H:%M")}
            self.log(f"{key}: {text}")
        elif self.dry:
            self.log(f"{key}: {text}")

    def clear(self, key: str):
        self.state["notices"].pop(key, None)

    # ── the run ──
    def current(self) -> dict | None:
        """sim-out/ml/current.json as start-run.ps1 wrote it."""
        try:
            return json.loads((self.sim / "current.json").read_text(encoding="utf-8-sig"))
        except (OSError, ValueError):
            return None

    def paused(self) -> bool:
        return (self.sim / "PAUSE").exists()

    def text(self, path: Path) -> str | None:
        try:
            return path.read_text(encoding="utf-8", errors="replace")
        except FileNotFoundError:
            return None

    def json_of(self, path: Path) -> dict:
        try:
            return read_json(path)
        except (OSError, ValueError):
            return {}

    def powershell(self, script: str) -> subprocess.CompletedProcess:
        return command(["powershell.exe", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", script], CODE, timeout=120)

    def league_pid(self, run: Path) -> tuple[bool | None, int | None]:
        """(is it running, its process id), as run-common.ps1 tells it: pid.txt's process, if it is still this league."""
        try:
            r = self.powershell(f"$ErrorActionPreference='Stop'; . '{quote(CODE / 'tools/ml/run-common.ps1')}'; $id = Get-LeaguePid '{quote(run)}'; if ($id) {{ \"alive $id\" }} else {{ 'dead' }}")
        except (OSError, subprocess.TimeoutExpired) as e:
            self.log(f"asking about the league failed: {type(e).__name__}")
            return None, None
        words = r.stdout.split()
        if r.returncode == 0 and words[:1] == ["dead"]:
            return False, None
        if r.returncode == 0 and len(words) == 2 and words[0] == "alive" and words[1].isdigit():
            return True, int(words[1])
        self.log(f"asking about the league failed: {r.stderr.strip()[-300:]}")
        return None, None

    def held(self) -> bool:
        return machine_held()

    def observe(self, name: str) -> dict:
        run = self.sim / name
        alive, pid = self.league_pid(run)
        status = self.json_of(run / "status.json")
        return {"alive": alive, "pid": pid, "foreign": alive is False and self.held(), "stop": self.text(run / "STOP"), "status": status.get("state"),
                "iteration": status.get("iteration", 0), "updated": status.get("updated"), "resumable": (run / "state.json").exists()}

    def kill(self, pid: int):
        r = command(["taskkill.exe", "/T", "/F", "/PID", str(pid)], CODE, timeout=60)
        if r.returncode:
            self.log(f"taskkill {pid}: {r.stderr.strip()[-200:]}")
        for _ in range(60):  # the system lets go of the machine's lock a moment after the process is gone
            if not self.held():
                break
            time.sleep(0.25)

    def start(self, worktree: Path, name: str, args: list[str]) -> bool:
        """start-run.ps1, the one way a run is launched. True when it launched it."""
        out = self.sim / "caretaker-start.log"
        rotate_log(out, 5)
        line = ["powershell.exe", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", str(worktree / "tools/ml/start-run.ps1"),
                "-Root", str(self.root), "-Run", name, *args]
        # to a file, not a pipe: the league it leaves behind must hold nothing of ours open. A scheduled task's
        # processes can be ended with it, so the league is asked to leave that group where that is allowed
        breakaway = 0x01000000 if sys.platform == "win32" else 0
        with open(out, "ab") as f:
            f.write(f"\n{time.strftime('%Y-%m-%d %H:%M')} {' '.join(line[5:])}\n".encode())
            f.flush()
            for flags in (NO_WINDOW | breakaway, NO_WINDOW):
                try:
                    code = subprocess.run(line, cwd=worktree, stdout=f, stderr=subprocess.STDOUT, timeout=120, creationflags=flags).returncode
                    break
                except PermissionError:
                    if flags == NO_WINDOW:
                        raise
                except (OSError, subprocess.TimeoutExpired) as e:
                    self.log(f"start-run.ps1 failed: {type(e).__name__}")
                    return False
        if code:
            self.log(f"start-run.ps1 {name} ended {code} (see caretaker-start.log)")
        return code == 0

    def unstop(self, name: str):
        """Take away a STOP of its own; anyone else's stays."""
        path = self.sim / name / "STOP"
        if ours(self.text(path)):
            path.unlink(missing_ok=True)

    def stop(self, name: str, why: str):
        path = self.sim / name / "STOP"
        if not path.exists():
            write_atomic(path, f"{OURS}: {why}\n")

    # ── git, in the training worktree ──
    def git(self, *args: str) -> tuple[int, str]:
        r = command(["git", *args], CODE, timeout=180)
        return r.returncode, (r.stdout if r.returncode == 0 else r.stderr).strip()

    def must_git(self, *args: str) -> str:
        code, out = self.git(*args)
        if code:
            raise RuntimeError(f"git {' '.join(args[:3])}: {out[-300:]}")
        return out

    def unfit(self, worktree: str, to: str | None) -> list[str]:
        """Why this checkout mustn't be moved to `to` (None: going back), nothing when it may."""
        why = []
        if os.path.normcase(os.path.abspath(worktree)) != os.path.normcase(str(CODE)):
            why.append(f"the run's code is {worktree}, not this caretaker's {CODE}")
        if self.must_git("rev-parse", "--path-format=absolute", "--git-dir") == self.must_git("rev-parse", "--path-format=absolute", "--git-common-dir"):
            why.append(f"{CODE} is the main checkout, not a worktree for training")
        if self.git("symbolic-ref", "-q", "HEAD")[0] == 0:
            why.append(f"{CODE} is on a branch, not detached")
        if self.must_git("status", "--porcelain", "--untracked-files=no"):
            why.append(f"{CODE} has uncommitted changes")
        if to and self.git("merge-base", "--is-ancestor", "HEAD", to)[0] != 0:
            why.append("its commit is not an ancestor of the new one (history rewritten, or commits of its own)")
        modules = CODE / "node_modules"
        if modules.exists() and os.path.normcase(os.path.realpath(modules)) != os.path.normcase(os.path.join(os.path.realpath(CODE), "node_modules")):
            why.append("node_modules is a link to another folder")
        return why

    def checkout(self, to: str):
        """The training worktree at `to`, with its packages."""
        was = self.must_git("rev-parse", "HEAD")
        if was != to:
            packages = self.git("diff", "--quiet", was, to, "--", "package-lock.json")[0] != 0
            self.must_git("checkout", "--detach", to)
            self.log(f"checked out {to[:8]} (was {was[:8]})")
        else:
            packages = False
        if packages or self.state.get("npm_owed"):
            self.state["npm_owed"] = True
            self.save()
            npm = shutil.which("npm.cmd") or shutil.which("npm") or "npm"
            r = command([npm, "ci", "--no-audit", "--no-fund"], CODE, timeout=900, env={**os.environ, "npm_config_cache": NPM_CACHE})
            if r.returncode:
                raise RuntimeError(f"npm ci: {r.stderr.strip()[-300:]}")
            self.state.pop("npm_owed")
            self.log("npm ci done")

    # ── looking at new code ──
    def bundle_hash(self, code: Path, entry: str) -> str | None:
        """The hash of `entry` bundled and minified from an unpacked commit, or None when it can't be."""
        out = code / "hash.mjs"
        try:
            if not (code / entry).is_file():
                return None
            esbuild(code, entry, out, "--minify", "--legal-comments=none")
            return sha(out)
        except (RuntimeError, OSError, subprocess.TimeoutExpired) as e:
            self.log(str(e)[:400])
            return None

    def rules_hash(self, code: Path) -> str | None:
        """How War of Light plays at an unpacked commit: rulesEntry.ts bundled and run, which prints a fingerprint of
        seeded games. None when it can't be had."""
        out = code / "rules.mjs"
        try:
            if not (code / ENTRY).is_file():
                return None
            esbuild(code, ENTRY, out)
            r = command(["node", str(out), "--fingerprint"], code, timeout=600)
            found = r.stdout.strip()
            if r.returncode == 0 and re.fullmatch(r"[0-9a-f]{16}", found):
                return found
            self.log(f"no rules fingerprint: {r.stderr.strip()[-400:]}")
        except (RuntimeError, OSError, subprocess.TimeoutExpired) as e:
            self.log(str(e)[:400])
        return None

    def new_meta(self, code: Path, run: Path) -> tuple[dict | None, str | None]:
        """meta.json and the card features' hash as the new code's actors write them (an empty plan plays nothing)."""
        out = self.sim / "caretaker-meta"
        shutil.rmtree(out, ignore_errors=True)
        try:
            bundle = code / "ml.mjs"
            esbuild(code, ACTORS, bundle)
            rel = lambda p: Path(os.path.relpath(p, self.root)).as_posix()
            write_atomic(out / "plan.json", json.dumps({"iter": -1, "seed": 0, "weights": rel(run / "init.bin"), "out": rel(out), "tasks": []}))
            r = command(["node", str(bundle), "actors", "--plan", rel(out / "plan.json"), "--workers", "1"], self.root, timeout=300)
            if r.returncode:
                raise RuntimeError(f"the new actors ended {r.returncode}: {r.stderr.strip()[-300:]}")
            return read_json(out / "meta.json"), sha(out / "cards.bin")
        except (RuntimeError, OSError, ValueError, subprocess.TimeoutExpired) as e:
            self.log(str(e)[:400])
            return None, None
        finally:
            shutil.rmtree(out, ignore_errors=True)

    def examine(self, was: str, to: str, run: Path) -> dict:
        """The findings follow_decision needs about the run's commit `was` and main's `to`."""
        work = CODE / "sim-out" / "ml-code" / ("dry" if self.dry else "next")
        old, new = work / "old", work / "new"
        unpack(was, old)
        unpack(to, new, ("src", "ml", "tools"))
        relevant = bool(self.must_git("diff", "--name-only", was, to, "--", *TRAINING_PATHS)) or self.bundle_hash(old, ACTORS) != self.bundle_hash(new, ACTORS)
        meta, cards = self.new_meta(new, run)
        old_meta = self.json_of(run / "meta" / "meta.json")
        return {"relevant": relevant, "rules_old": self.rules_hash(old), "rules_new": self.rules_hash(new), "old_meta": old_meta, "new_meta": meta,
                "old_cards": self.json_of(run / "state.json").get("card_hash"), "new_cards": cards}

    def preflight(self) -> str | None:
        """Whether the new Python code (unpacked by examine) so much as loads; None when it does."""
        ml = CODE / "sim-out" / "ml-code" / "next" / "new" / "ml"
        r = command([trainer_python(), "-c", "import wolml.league, wolml.caretaker"], ml, timeout=300)
        return None if r.returncode == 0 else r.stderr.strip()[-400:]

    def faked(self, run: Path) -> dict:
        """For --dry-run --fake: findings as if main had changed that way."""
        meta = self.json_of(run / "meta" / "meta.json") or {"featureVersion": 4, "nCards": 0}
        new = {**meta, "featureVersion": meta.get("featureVersion", 0) + 1} if self.fake == "version" else meta
        return {"relevant": True, "rules_old": "now", "rules_new": "changed" if self.fake == "rules" else "now", "old_meta": meta, "new_meta": new, "old_cards": "same", "new_cards": "same"}

    def follow(self, cur: dict):
        """New code on main, looked at every check_hours: sets up the change it calls for (advance carries it out)."""
        if not self.fake and not due(self.state.get("last_main_check"), self.now, self.cfg["check_hours"]):
            return
        name = cur["run"]
        run = self.sim / name
        own = self.json_of(run / "state.json")
        was = own.get("commit")
        if self.fake:
            to = "fakemain"  # a made-up commit
            found = self.faked(run)
        else:
            if not self.dry:
                self.state["last_main_check"] = self.now
                code, out = self.git("fetch", "--quiet", "origin", "main")
                if code:
                    self.state["last_main_check"] = self.now - (self.cfg["check_hours"] - 1) * 3600  # again in an hour
                    self.log(f"git fetch failed: {out[-200:]}")
                    return
            to = self.must_git("rev-parse", "origin/main")
            if not was or to == was:
                return
            bad = self.state.get("bad_commit")
            if bad and still_bad(self.git("merge-base", "--is-ancestor", bad, to)[0] == 0, self.git("diff", "--name-only", bad, to, "--", *FIX_PATHS)[1]):
                return
            unfit = self.unfit(cur["worktree"], to)
            if unfit:
                self.notice("main", f"new code on main ({to[:8]}), but nothing changed: {'; '.join(unfit)}")
                return
            found = self.examine(was, to, run)
        what, why = follow_decision(**found)
        self.log(f"main at {to[:8]}, the run at {str(was)[:8]}: {what} ({why})")
        if what == "nothing":
            return self.clear("main")
        if what == "needs_you":
            return self.notice("main", f"needs you: new code on main ({to[:8]}) was not taken: {why}")
        switch = {"kind": what, "why": why, "old_run": name, "run": name, "to": to, "letter": own.get("letter", ""), "step": "stopping", "tries": 0}
        if what == "new_run":
            best = self.json_of(run / "best.json")
            if not best.get("name"):
                return self.notice("main", f"needs you: the rules changed on main ({to[:8]}) and {name} has no champion to start the next run from")
            new = next_run(name, lambda n: (self.sim / n).exists())
            switch.update(run=new, letter=next_letter(own.get("letter", "")), init=str(run / "champions" / best["name"] / "weights.bin"), config=str(self.sim / f"{new}.config.json"))
        if self.dry:
            extra = f": new run {switch['run']} (letter {switch['letter'] or 'none'}) from {switch['init']}" if what == "new_run" else ""
            self.log(f"would stop {name}, check out {to[:8]} and {'take the new code' if what == 'rebundle' else 'start it'}{extra}")
            if what == "new_run":
                self.log(f"would start it with the yardstick field {new_config(self.json_of(run / 'league.json'), self.json_of(run / 'yardstick.json') or None, name)['yardstick']['field_init']}")
            unfit = self.unfit(cur["worktree"], "HEAD")
            if unfit:
                self.log(f"(a real call would not: {'; '.join(unfit)})")
            return
        broken = self.preflight()
        if broken:
            self.state["bad_commit"] = to
            return self.notice("main", f"needs you: the new code on main ({to[:8]}) doesn't load, so it was not taken: {broken}")
        if self.paused():
            return
        switch["from"] = self.must_git("rev-parse", "HEAD")
        if what == "new_run":
            write_atomic(Path(switch["config"]), json.dumps(new_config(self.json_of(run / "league.json"), self.json_of(run / "yardstick.json") or None, name), indent=1))
        self.backup(name, "before-switch")
        self.state["switch"] = switch
        self.stop(name, f"taking new code ({what})")
        self.save()

    # ── a change under way ──
    def begin_restart(self, name: str, why: str):
        """A running league asked to stop between iterations, to be started again."""
        self.log(f"restart {name}: {why}")
        if self.dry:
            return self.log(f"would ask {name} to stop, then start it again")
        self.state["switch"] = {"kind": "restart", "why": why, "old_run": name, "run": name, "step": "stopping", "tries": 0}
        self.stop(name, why)

    def drop(self, why: str):
        sw = self.state.pop("switch")
        self.log(f"the {sw['kind']} of {sw['old_run']} is dropped: {why}")

    def advance(self, cur: dict):
        """The change under way, a step further. One step of it can be: stopping (the old run asked to end), starting,
        watching (the new one until it has done an iteration), back (the old code taken up again)."""
        sw = self.state["switch"]
        if self.dry:
            return self.log(f"a {sw['kind']} is under way ({sw['step']}): a real call would take it further")
        for name in {sw["old_run"], sw["run"]}:
            stop = self.text(self.sim / name / "STOP")
            if stop is not None and not ours(stop):
                return self.drop("somebody stopped the run")
        seen = self.observe(sw["old_run"] if sw["step"] in ("stopping", "starting") else sw["run"])
        if seen["alive"] is None:
            return
        if sw["step"] == "stopping":
            if seen["alive"]:
                if seen["stop"] is None:
                    return self.drop("its STOP was taken away (resume.cmd)")
                self.silent(sw["old_run"], seen)
                return  # it ends after the iteration or test part it is in
            sw["step"] = "starting"
            sw["tries"] = 0
        if sw["step"] == "starting":
            return self.switch_start(sw, seen, cur)
        if sw["step"] == "watching":
            return self.switch_watch(sw, seen)
        if sw["step"] == "back":
            return self.switch_back(sw, cur)

    def switch_start(self, sw: dict, seen: dict, cur: dict):
        if seen["alive"] or (sw["run"] != sw["old_run"] and self.observe(sw["run"])["alive"]):
            return self.drop("the run was started by somebody else")
        if self.held():
            return self.log("another league holds this machine: waiting")
        if sw["tries"] >= START_TRIES:
            return self.give_up(sw, cur)
        sw["tries"] += 1
        self.save()
        new = sw["run"] != sw["old_run"]
        try:
            if sw["kind"] != "restart":
                unfit = self.unfit(str(CODE), sw["to"])
                if unfit:
                    raise RuntimeError("; ".join(unfit))
                self.checkout(sw["to"])
        except (RuntimeError, OSError, subprocess.TimeoutExpired) as e:
            return self.log(f"{sw['kind']}, try {sw['tries']}: {str(e)[:300]}")
        if self.paused():
            return
        self.unstop(sw["old_run"])
        self.unstop(sw["run"])
        if new and not (self.sim / sw["run"] / "state.json").exists():
            args = [*(["-Letter", sw["letter"]] if sw["letter"] else []), "-Init", sw["init"], "-Config", sw["config"]]
            at = 0
        else:
            args = ["-Resume", *(["-Rebundle"] if sw["kind"] == "rebundle" else [])]
            at = self.json_of(self.sim / sw["run"] / "status.json").get("iteration", 0)
        if self.start(Path(cur["worktree"]), sw["run"], args):
            sw.update(step="watching", at=at, started=time.strftime("%Y-%m-%d %H:%M:%S"))
            self.log(f"started {sw['run']} ({sw['kind']}, try {sw['tries']})")

    def switch_watch(self, sw: dict, seen: dict):
        status = self.json_of(self.sim / sw["run"] / "status.json")
        if status.get("iteration", 0) > sw["at"] and status.get("updated", "") >= sw["started"]:
            self.state.pop("switch")
            self.clear("main")
            self.state["last_restart"] = {"time": time.strftime("%Y-%m-%d %H:%M"), "why": f"{sw['kind']}: {sw['why']}"}
            return self.log(f"{sw['run']} is going ({sw['kind']}: iteration {status['iteration']} done)")
        if seen["alive"]:
            self.silent(sw["run"], seen)
            return
        if seen["foreign"]:
            return
        self.log(f"{sw['run']} ended before it got going (state {status.get('state')})")
        sw["step"] = "starting"
        if sw["tries"] >= START_TRIES:
            sw["step"] = "back"
            sw["tries"] = 0

    def give_up(self, sw: dict, cur: dict):
        if sw["kind"] == "restart":
            self.state.pop("switch")
            self.state["gave_up"] = True
            return self.notice("run", f"needs you: {sw['run']} couldn't be started again")
        sw["step"] = "back"
        sw["tries"] = 0
        self.switch_back(sw, cur)

    def switch_back(self, sw: dict, cur: dict):
        """The new code didn't get going: the old commit again, and the old run resumed."""
        if self.held():
            return self.log("a league holds this machine: waiting to go back to the old code")
        self.state["bad_commit"] = sw["to"]
        sw["tries"] += 1
        self.save()
        ok = False
        try:
            if "from" in sw:
                head = self.must_git("rev-parse", "HEAD")
                if head not in (sw["from"], sw["to"]):
                    raise RuntimeError("somebody else moved the worktree's commit: it is left there")
                unfit = self.unfit(str(CODE), None) if head != sw["from"] else []
                if unfit:
                    raise RuntimeError("; ".join(unfit))
                self.checkout(sw["from"])
            if not self.paused():
                self.unstop(sw["old_run"])
                ok = self.start(Path(cur["worktree"]), sw["old_run"], ["-Resume", *(["-Rebundle"] if sw["kind"] == "rebundle" else [])])
        except (RuntimeError, OSError, subprocess.TimeoutExpired) as e:
            self.log(f"going back, try {sw['tries']}: {str(e)[:300]}")
        if ok:
            self.state.pop("switch")
            self.notice("main", f"needs you: the new code on main ({sw['to'][:8]}) didn't get going; {sw['old_run']} carries on with {sw['from'][:8]}"
                        + (f" (what {sw['run']} left is in its folder)" if sw["run"] != sw["old_run"] else ""))
        elif sw["tries"] >= START_TRIES and not self.paused():
            self.state.pop("switch")
            self.state["gave_up"] = True
            self.notice("run", f"needs you: the new code didn't get going and {sw['old_run']} couldn't be started again with {sw['from'][:8]}")

    def silent(self, name: str, seen: dict) -> bool:
        """A running league that has written nothing for too long is killed (hung_step). True when it was."""
        kill, noted = hung_step(self.state.get("hung"), newest_write(self.sim / name), self.now, self.state.get("last_check"), self.cfg["hung_min"])
        if self.dry:
            if noted:
                self.log(f"would {'kill' if kill else 'look again at'} {name}: nothing written for {(self.now - noted['newest']) / 60:.0f} minutes")
            return False
        self.state["hung"] = noted
        if not kill or self.paused():
            return False
        self.log(f"{name} has written nothing for {(self.now - noted['newest']) / 60:.0f} minutes: killing process {seen['pid']}")
        self.kill(seen["pid"])
        self.state.pop("hung")
        return True

    # ── looking after the run ──
    def mind(self, cur: dict) -> str:
        """With no change under way: the run kept going. Returns what supervise found."""
        name = cur["run"]
        seen = self.observe(name)
        if seen["alive"]:
            self.state.pop("gave_up", None)
            if self.silent(name, seen):
                seen = self.observe(name)
            else:
                own = self.json_of(self.sim / name / "state.json")
                if slow_now(own.get("alarms", []), seen["iteration"]):
                    if self.state.get("slow_restarted") != name:
                        if not self.dry:
                            self.state["slow_restarted"] = name
                        self.begin_restart(name, "it has slowed to under half its speed")
                    else:
                        self.notice("speed", f"{name} is slow again, and was already restarted for it once: something else is using the machine, or it needs a reboot")
        elif not self.dry:
            self.state.pop("hung", None)
        if self.state.get("switch"):
            return "alive"
        what, why = supervise(seen, self.state["restarts"], bool(self.state.get("gave_up")), self.cfg, self.now)
        if what == "alive":
            self.clear("run")
        elif what == "user":
            self.notice("run", f"{name} is {why}")
        elif what == "wait":
            self.notice("run", why)
        elif what == "needs_you":
            self.notice("run", f"needs you: {why}")
            if not self.dry:
                self.state["gave_up"] = True
        else:
            self.log(f"restart {name}: {why}")
            if self.dry:
                self.log(f"would start it: start-run.ps1 -Root {self.root} -Run {name} -Resume")
            elif not self.paused():
                self.unstop(name)
                self.state["restarts"] = [*recent_restarts(self.state["restarts"], self.now, self.cfg["window_h"]), self.now]
                self.state["last_restart"] = {"time": time.strftime("%Y-%m-%d %H:%M"), "why": why}
                self.save()  # counted before it is tried
                self.start(Path(cur["worktree"]), name, ["-Resume"])
        return what

    # ── daily ──
    def backup(self, name: str, folder: str | None = None):
        """The run's files worth keeping, copied to <backup_dir>/<run>/<today>: all of them or none."""
        day = folder or time.strftime("%Y-%m-%d")
        run = self.sim / name
        to = Path(self.cfg["backup_dir"]) / name
        if self.dry:
            return self.log(f"would back up {len(backup_files(run))} files of {name} to {to / day}")
        part = to / f"{day}.part"
        shutil.rmtree(part, ignore_errors=True)
        count = 0
        for p in backup_files(run):
            target = part / p.relative_to(run)
            target.parent.mkdir(parents=True, exist_ok=True)
            try:
                shutil.copyfile(p, target)
                count += 1
            except FileNotFoundError:  # cleared away by the league since it was listed
                pass
        if not count:
            return
        if (to / day).exists():
            shutil.rmtree(to / day)
        os.replace(part, to / day)
        self.log(f"backed up {count} files of {name} to {to / day}")
        for old in to_prune([p.name for p in to.iterdir() if p.is_dir()], self.cfg["backup_keep"]):
            shutil.rmtree(to / old, ignore_errors=True)

    def fetch_tapes(self) -> str | None:
        """The tapes brought down (tools/ml/fetch-tapes.mjs, which only reads the database); why not, when it failed."""
        r = command(["node", str(CODE / "tools" / "ml" / "fetch-tapes.mjs"), "--root", str(self.root)], CODE, timeout=300)
        return None if r.returncode == 0 else r.stderr.strip()[-300:]

    def tapes_of(self, name: str) -> dict:
        """The run's league.json "tapes" table over the defaults."""
        return {**tapes.DEFAULTS, **self.json_of(self.sim / name / "league.json").get("tapes", {})}

    def daily(self, name: str):
        today = time.strftime("%Y-%m-%d")
        run = self.sim / name
        # once a day, whether or not it works: a CLI that isn't signed in is not asked every ten minutes
        if self.cfg["fetch_tapes"] and self.tapes_of(name)["enabled"] and self.state.get("last_tapes") != today:
            if self.dry:
                self.log("would fetch the day's tapes (tools/ml/fetch-tapes.mjs)")
            else:
                self.state["last_tapes"] = today
                self.save()
                try:
                    failed = self.fetch_tapes()
                except (OSError, subprocess.SubprocessError) as e:
                    failed = str(e)[:300]
                if failed:
                    self.notice("tapes", f"fetching the tapes failed: {failed}")
                else:
                    self.clear("tapes")
        if self.state.get("last_backup") != f"{name} {today}" and (run / "state.json").exists():
            try:
                self.backup(name)
                if not self.dry:
                    self.state["last_backup"] = f"{name} {today}"
                self.clear("backup")
            except OSError as e:
                self.notice("backup", f"the daily backup failed: {str(e)[:200]}")

    # ── NOW.md ──
    def now_page(self, cur: dict | None) -> str:
        out = ["# War of Light training, now", "", f"Written by the caretaker, {time.strftime('%Y-%m-%d %H:%M')}.", ""]
        out.append("- Paused: " + ("yes (tools\\ml\\resume.cmd carries on)" if self.paused() else "no"))
        if cur:
            name = cur["run"]
            run = self.sim / name
            status, own, best = self.json_of(run / "status.json"), self.json_of(run / "state.json"), self.json_of(run / "best.json")
            letter = own.get("letter") or cur.get("letter") or ""
            label = lambda row: f"{letter}{row['number']} ({row['name']})" if letter and "number" in row else row.get("name", "?")
            out.append(f"- Run: {name}{f' (letter {letter})' if letter else ''}, iteration {status.get('iteration', '?')}, last state {status.get('state', 'unknown')} at {status.get('updated', '?')}")
            if best:
                out.append(f"- Champion: {label(best)}, iteration {best['iteration']}, {best['master']['elo']:+.0f} Elo against Master")
            yard = read_jsonl(run / "yardstick.jsonl")
            if yard:
                row = max(yard, key=lambda r: (r["iteration"], r.get("who") == "champion"))
                who = label(row) if row.get("who") == "champion" else f"learner {row['name']}"
                out.append(f"- Yardstick: {who} {row['elo']:+.0f} Elo [{row['eloLo']:+.0f}, {row['eloHi']:+.0f}] (yardstick.md)")
            habits = read_jsonl(run / "habits.jsonl")
            if habits:
                out.append(f"- Habits ({habits[-1].get('label', habits[-1]['name'])}{', before: ' + habits[-2].get('label', habits[-2]['name']) if len(habits) > 1 else ''}): {habit_line(habits[-2:])} (habits-trend.md)")
            learnt = self.tapes_of(name)
            if learnt["enabled"] and (self.root / learnt["path"]).exists():
                out.append(f"- {tapes.score_line(tapes.load(self.root / learnt['path']))}")
            for d in own.get("discoveries", [])[-3:]:
                out.append(f"- Discovery at iteration {d['iteration']}: {d['slot']} ({d['style']}), {d['elo']:+d} Elo, {d['best_moves']:+d} with best moves ({d['file']})")
            if own.get("shakes"):
                out.append(f"- Shake-ups at iterations {', '.join(map(str, own['shakes'][-5:]))}; learning rates x{own.get('lr_scale', 1):g}")
            for alarm in own.get("alarms", [])[-3:]:
                out.append(f"- Alarm {alarm}")
        else:
            out.append("- No run has been started here (sim-out/ml/current.json is missing)")
        last = self.state.get("last_restart")
        out.append(f"- Last restart: {last['time']}, {last['why']}" if last else "- Last restart: none")
        if self.state.get("switch"):
            sw = self.state["switch"]
            out.append(f"- Under way: {sw['kind']} of {sw['old_run']} ({sw['step']})")
        out += ["", "## Notices", ""]
        out += [f"- {n['text']} (since {n['since']})" for n in self.state["notices"].values()] or ["- none"]
        return "\n".join(out) + "\n"

    # ── one call ──
    def once(self):
        self.load()
        cur = self.current()
        try:
            if self.paused():
                self.log("PAUSE is there: nothing done")
            elif not cur:
                self.log("no run to look after")
            else:
                if self.state.get("run") != cur["run"] and not self.state.get("switch"):
                    self.state.update(run=cur["run"], restarts=[])
                    for key in ("gave_up", "hung"):
                        self.state.pop(key, None)
                    self.state["notices"].pop("run", None)
                if self.state.get("switch"):
                    self.advance(cur)
                    found = "switch"
                else:
                    found = self.mind(cur)
                # not on a run somebody stopped, and not while another change is under way
                if (self.cfg["follow_main"] or self.fake) and not self.state.get("switch") and found not in ("user", "wait"):
                    try:
                        self.follow(cur)
                    except (RuntimeError, OSError, subprocess.SubprocessError) as e:
                        self.notice("main", f"following main failed: {str(e)[:300]}")
                if not self.paused():
                    self.daily(cur["run"])
        finally:
            page = self.now_page(self.current())
            if self.dry:
                print(page)
            else:
                write_atomic(self.sim / "NOW.md", page)
                self.state["last_check"] = self.now
                self.save()


def habit_line(rows: list[dict]) -> str:
    """A few of the checklist's measures, the newest champion's and the one before's."""
    out = []
    for label, num, den in (("Butcher fed", "butcher.fed", "butcher.offered"), ("commander called", "called.seats", "seats"), ("left Power on the last turn", "last.any", "seats")):
        shown = [f"{100 * r['sums'].get(num, 0) / r['sums'][den]:.0f}%" if r.get("sums", {}).get(den) else "-" for r in rows]
        out.append(f"{label} {shown[-1]}{f' ({shown[0]})' if len(shown) > 1 else ''}")
    return ", ".join(out)


def once(root: Path, dry: bool = False, fake: str | None = None) -> bool:
    """One call, alone: False when another caretaker is at work."""
    try:
        lock = file_lock(root / "sim-out" / "ml" / "caretaker.lock", "another caretaker is at work")
    except Held:
        print("another caretaker is at work")
        return False
    keeper = Caretaker(root, dry, fake)
    try:
        keeper.once()
    except Exception:
        keeper.log(f"the caretaker failed: {traceback.format_exc()[-1500:]}")
        raise
    finally:
        lock.release()
    return True


def loop(root: Path):
    """A call every ten minutes (every minute while a change is under way), each in a process of its own so that it is
    the code checked out now; should that one fail, the call is made again with the code this loop started with."""
    try:
        lock = file_lock(root / "sim-out" / "ml" / "caretaker-loop.lock", "a caretaker loop is running here already")
    except Held as e:
        print(e)
        return
    try:
        while True:
            try:
                r = subprocess.run([sys.executable, "-m", "wolml.caretaker", "--root", str(root), "--once"], cwd=CODE / "ml", timeout=1500, creationflags=NO_WINDOW)
                failed = r.returncode != 0
            except (OSError, subprocess.TimeoutExpired):
                failed = True
            if failed:
                try:
                    once(root)
                except Exception:  # logged by once
                    pass
            try:
                busy = bool(read_json(root / "sim-out" / "ml" / "caretaker-state.json").get("switch"))
            except (OSError, ValueError):
                busy = False
            time.sleep(60 if busy else 600)
    finally:
        lock.release()


def main():
    ap = argparse.ArgumentParser(description="looks after the War of Light training run")
    ap.add_argument("--root", required=True, help="where sim-out/ml is (as given to start-run.ps1)")
    how = ap.add_mutually_exclusive_group(required=True)
    how.add_argument("--once", action="store_true")
    how.add_argument("--loop", action="store_true")
    ap.add_argument("--dry-run", action="store_true", help="say what would be done and do none of it")
    ap.add_argument("--fake", choices=("tools", "rules", "version"), help="with --dry-run: as if main had changed so")
    a = ap.parse_args()
    if a.fake and not a.dry_run:
        ap.error("--fake goes with --dry-run")
    if a.dry_run and a.loop:
        ap.error("--dry-run goes with --once")
    if a.loop:
        loop(Path(a.root).resolve())
    else:
        once(Path(a.root).resolve(), a.dry_run, a.fake)


if __name__ == "__main__":
    main()
