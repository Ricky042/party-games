"""What training runs from (docs/az.md, S8): numbered builds, made from its own git worktree of the repo as main moves.

    python -m wolaz.builds --home <home> [--export <arm>=<model dir> ...] [--in-use <id>] [--retry] [--result <file>]
                           [--cancel <file>] [--no-fetch] [--look-only <id>]

A build is <home>/builds/<id>/: actors.mjs and model.mjs (the bundles), ml/wolaz and ml/wolml (the Python, as it was),
build.json. <id> is a hash of those files; a build is never changed once it is there. It is made under another name,
checked (a few games, a model made and warmed, a step of training each way, a short test) and only then renamed and
named in builds/current.json: whatever stops half way, the build that was in use still is.

The worktree (config.json "worktree", by default A:/claude-work/wol-az) is detached, has its own node_modules from
`npm ci` (never a link), and is moved to main (origin/main when it is ahead) only when files the build is made from
changed there. With config.json "source" a folder is built as it lies, with no git (for trying code not yet committed).

A build is stopped by making the --cancel file: whatever it runs is ended, except git, which is always let finish. A
build that was cancelled, ran out of time or ran out of the graphics card's memory says nothing about the commit, which
is tried again at the next look; only a check that fails marks it. The fetch runs apart from everything (start_fetch),
so that nothing ever ends it half way through writing the owner's repository.

--look-only <id> builds nothing: it says whether main has changed what build <id> was made from (builds/moved.json).

Prints one line of JSON on stdout: {"ok", "build", "changed", "commit", "why"} ("cancelled", "moved")."""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import shutil
import stat
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

from wolml import procs, saves

from . import machine
from .learner import PREFIX

NPM_CACHE = r"A:\claude-work\npm-cache"
ENTRIES = {"actors": "src/sim/dc/az/run.ts", "model": "src/sim/dc/az/modeltool.ts"}
# besides what the bundles are made of (their inputs, kept in build.json)
ALWAYS = ("ml/wolaz", "ml/wolml", "package-lock.json")
CHECK_TEST = "src/utils/dc/az/encode.test.ts"
NEEDED = ("actors.mjs", "model.mjs", "build.json")
KEEP = 3
MARKER = ".az-worktree"  # in training's own worktree: without it nothing there is checked out over
RETRY_SECS = 6 * 3600  # a commit whose build failed is tried again after this long (or by `az start`)
TEST_LIMIT_MS = 600_000  # a test is given this long: the PC may be busy with the players
TRANSIENT = ("Test timed out", "Hook timed out", "CUDA out of memory")
FETCH_WAIT = 90.0  # the fetch is waited for this long, then left to itself
FROZEN = "frozen.json"  # in a run's folder: the build a trial keeps from its first block to its last
NO_WINDOW = getattr(subprocess, "CREATE_NO_WINDOW", 0)


class BuildError(RuntimeError):
    pass


class NoVerdict(BuildError):
    """Cut off, too slow or short of memory: says nothing about the code, so the commit isn't marked."""


class Cancelled(NoVerdict):
    pass


class TooSlow(NoVerdict):
    pass


def child_env(tmp: Path | None = None) -> dict:
    """The environment of every child of training: its temporary files in the run home, no other Python path, no
    bytecode written into a build, and nothing that asks its owner for a password."""
    env = {k: v for k, v in os.environ.items() if k.upper() not in ("PYTHONPATH", "NODE_OPTIONS")}
    env["PYTHONDONTWRITEBYTECODE"] = "1"
    env["PYTHONUNBUFFERED"] = "1"
    env["GIT_TERMINAL_PROMPT"] = "0"
    env["GCM_INTERACTIVE"] = "never"
    env["npm_config_cache"] = NPM_CACHE
    if tmp is not None:
        tmp.mkdir(parents=True, exist_ok=True)
        env["TEMP"] = env["TMP"] = str(tmp)
    return env


def complaint(said: str) -> str:
    """What a failed command said, shortly: its error's own lines first (the status page shows the first line), then
    the end."""
    lines = said.splitlines()
    at = next((i for i, x in enumerate(lines) if "[ERROR]" in x), None)
    if at is None:
        return said[-800:]
    named = " ".join(x.strip() for x in lines[at:at + 4] if x.strip())
    return "\n".join((named[:300], said[-500:]))


def cancel_asked(cancel: Path | None) -> bool:
    return cancel is not None and Path(cancel).exists()


def run(args: list, cwd: Path | None = None, env: dict | None = None, timeout: float = 900, what: str = "",
        cancel: Path | None = None) -> str:
    """A command's stdout; BuildError with the end of what it said if it fails. It and everything it starts end when it
    is cancelled or too slow, and with us."""
    what = what or " ".join(str(a) for a in args[:3])
    if cancel_asked(cancel):
        raise Cancelled(f"{what}: cancelled")
    p = machine.spawn([str(a) for a in args], tree=True, cwd=str(cwd) if cwd else None, env=env or child_env(),
                      stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True,
                      encoding="utf-8", errors="replace")
    deadline = time.monotonic() + timeout
    try:
        while True:
            try:
                out, err = p.communicate(timeout=0.2)
                break
            except subprocess.TimeoutExpired:
                if cancel_asked(cancel):
                    raise Cancelled(f"{what}: cancelled") from None
                if time.monotonic() > deadline:
                    raise TooSlow(f"{what} took over {timeout:.0f} s") from None
    except BaseException:
        machine.kill_tree(p)
        try:
            p.communicate(timeout=30)
        except (OSError, ValueError, subprocess.TimeoutExpired):
            pass
        raise
    finally:
        machine.close_tree(p)
    if p.returncode:
        said = err.strip() or out.strip()
        kind = NoVerdict if any(t in out or t in err for t in TRANSIENT) else BuildError
        raise kind(f"{what} failed (exit {p.returncode}): {complaint(said)}")
    return out


def run_whole(args: list, what: str) -> str:
    """As run, for git: with no time limit and nothing that cancels it, since a git cut off half way leaves locks and
    half-written files behind."""
    p = machine.spawn([str(a) for a in args], env=child_env(), stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                      stderr=subprocess.PIPE, text=True, encoding="utf-8", errors="replace")
    out, err = p.communicate()
    if p.returncode:
        raise BuildError(f"{what} failed (exit {p.returncode}): {complaint(err.strip() or out.strip())}")
    return out


def start_fetch(repo: Path, log: Path) -> subprocess.Popen:
    """What GitHub has (merges made there), fetched by a git that is outside training's job: ending training, however it
    is done, leaves it to finish. git itself gives up on a line that has gone quiet, and tidies up as it does."""
    log.parent.mkdir(parents=True, exist_ok=True)
    saves.rotate_log(log, 5)
    quiet = ("-c", "gc.auto=0", "-c", "maintenance.auto=false", "-c", "http.lowSpeedLimit=1000", "-c",
             "http.lowSpeedTime=30")
    with open(log, "ab") as said:
        return subprocess.Popen(["git", "-C", str(repo), *quiet, "fetch", "--quiet", "origin", "main"],
                                stdin=subprocess.DEVNULL, stdout=said, stderr=said, env=child_env(),
                                creationflags=NO_WINDOW)


def drive_learner(args: list, cwd: Path, env: dict, command: str, answer: str, timeout: float = 300,
                  cancel: Path | None = None) -> dict:
    """The learner as the loop uses it: wait until it is ready, give one command, take its answer, say exit."""
    if cancel_asked(cancel):
        raise Cancelled(f"the learner ({command}): cancelled")
    with tempfile.TemporaryFile() as said:
        p = machine.spawn([str(a) for a in args], tree=True, cwd=str(cwd), env=env, stdin=subprocess.PIPE,
                          stdout=subprocess.PIPE, stderr=said)
        over, ended = threading.Event(), []

        def watch():
            deadline = time.monotonic() + timeout
            while not over.wait(0.2):
                if cancel_asked(cancel):
                    ended.append(Cancelled(f"the learner ({command}): cancelled"))
                elif time.monotonic() > deadline:
                    ended.append(TooSlow(f"the learner ({command}) took over {timeout:.0f} s"))
                else:
                    continue
                machine.kill_tree(p)
                return

        watcher = threading.Thread(target=watch, daemon=True)
        watcher.start()
        got, wrong = None, ""
        try:
            for raw in p.stdout:
                line = raw.decode("utf-8", errors="replace").strip()
                if not line.startswith(PREFIX):
                    continue
                e = json.loads(line[len(PREFIX):])
                if e["type"] in ("ready", answer):
                    if e["type"] == answer:
                        got = e
                    p.stdin.write((json.dumps({"cmd": command if e["type"] == "ready" else "exit"}) + "\n").encode())
                    p.stdin.flush()
                elif e["type"] == "error":
                    wrong = e.get("error", "")
            p.wait(60)
        except (OSError, ValueError, subprocess.TimeoutExpired) as e:
            wrong = wrong or f"{type(e).__name__}: {e}"
        finally:
            over.set()
            watcher.join(60)
            if p.poll() is None:
                machine.kill_tree(p)
            machine.close_tree(p)
        if ended:
            raise ended[0]
        if got is None or p.returncode:
            said.seek(0)
            text = wrong or said.read().decode("utf-8", errors="replace")[-800:]
            kind = NoVerdict if any(t in text for t in TRANSIENT) else BuildError
            raise kind(f"the learner ({command}) failed (exit {p.returncode}): {text}")
        return got


def read_json(path: Path) -> dict | None:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


def intact(home: Path, build: str) -> bool:
    d = home / "builds" / build
    return bool(build) and all((d / n).is_file() for n in NEEDED) and (d / "ml" / "wolaz").is_dir()


def current(home: Path) -> dict | None:
    """builds/current.json, when the build it names is whole."""
    c = read_json(home / "builds" / "current.json")
    return c if c and intact(home, c.get("build", "")) else None


def frozen(run: Path) -> dict | None:
    """The build a trial's run is pinned to, if it is."""
    pin = read_json(run / FROZEN)
    return pin if pin and pin.get("build") else None


def freeze(home: Path, run: Path, build: str):
    info = read_json(home / "builds" / build / "build.json") or {}
    saves.write_atomic(run / FROZEN, json.dumps(
        {"build": build, "commit": info.get("commit"), "at": time.strftime("%Y-%m-%dT%H:%M:%S")}))


def pinned(home: Path) -> set[str]:
    """The builds some run is frozen to: never pruned, whichever run is being built for."""
    runs = home / "runs"
    pins = (frozen(d) for d in runs.iterdir() if d.is_dir()) if runs.is_dir() else ()
    return {p["build"] for p in pins if p}


def digest(folder: Path) -> str:
    h = hashlib.sha256()
    for p in sorted(folder.rglob("*")):
        if p.is_file():
            data = p.read_bytes()
            h.update(f"{p.relative_to(folder).as_posix()}\0{len(data)}\0".encode())
            h.update(data)
    return h.hexdigest()[:12]


def is_link(path: Path) -> bool:
    """A symlink or a junction."""
    try:
        s = os.lstat(path)
    except OSError:
        return False
    return stat.S_ISLNK(s.st_mode) or bool(getattr(s, "st_file_attributes", 0) & 0x400)  # a reparse point


class Steps:
    """The parts of a build that touch git, npm, node and Python (the checks put their own in)."""

    def __init__(self, log=print, test: str | None = CHECK_TEST, cancel: Path | None = None):
        self.log = log
        self.test = test
        self.cancel = cancel

    def stop_if_cancelled(self):
        if cancel_asked(self.cancel):
            raise Cancelled("cancelled")

    def git(self, repo: Path, *args) -> str:
        return run_whole(["git", "-C", repo, *args], f"git {args[0]}").strip()

    def succeeds(self, repo: Path, *args) -> bool:
        try:
            self.git(repo, *args)
            return True
        except BuildError:
            return False

    def fetch(self, repo: Path, log: Path):
        """No network, no remote: what is here is what there is."""
        p = start_fetch(repo, log)
        try:
            if p.wait(FETCH_WAIT):
                self.log(f"the fetch failed (exit {p.returncode}): see {log}")
        except subprocess.TimeoutExpired:
            self.log("the fetch is taking long: left to finish, building from what is here")

    def target(self, repo: Path) -> str:
        """The commit to train on: origin's main when it holds all of main and more, else main."""
        main = self.git(repo, "rev-parse", "--verify", "refs/heads/main^{commit}")
        if self.succeeds(repo, "rev-parse", "--verify", "--quiet", "refs/remotes/origin/main^{commit}"):
            if self.succeeds(repo, "merge-base", "--is-ancestor", main, "refs/remotes/origin/main"):
                return self.git(repo, "rev-parse", "refs/remotes/origin/main^{commit}")
        return main

    def changed(self, repo: Path, a: str, b: str, paths: list[str]) -> bool:
        try:
            return bool(self.git(repo, "diff", "--name-only", a, b, "--", *paths))
        except BuildError:
            return True  # a commit that is gone: build and compare

    def common(self, folder: Path) -> Path:
        return Path(folder, self.git(folder, "rev-parse", "--git-common-dir")).resolve()

    def worktree(self, repo: Path, tree: Path, commit: str, mark: Path):
        """`tree` at `commit`, detached. Training makes it, notes that it did (`mark`) and leaves its mark inside (MARKER).
        One with both is put right after whatever was cut off half way (a stale lock, files half written, a folder git no
        longer knows), since nobody else works in it. Anything else found there is left alone."""
        ours = (read_json(mark) or {}).get("path") == str(tree)
        if is_link(tree):
            raise BuildError(f"{tree} is a link: training's worktree is a folder of its own")
        if tree.exists():
            dot = tree / ".git"
            if dot.is_dir():
                raise BuildError(f"{tree} is a repository of its own, not training's worktree: move it away")
            readable = dot.is_file() and self.succeeds(tree, "rev-parse", "--verify", "--quiet", "HEAD^{commit}")
            if readable and self.common(tree) != self.common(repo):
                raise BuildError(f"{tree} belongs to another repository")
            if not ours:
                raise BuildError(f"{tree} is there and training didn't make it: move it away")
            # its own mark, or nothing but .git (the making was cut off before it): never forced over anything else
            if readable and not (tree / MARKER).is_file() and [p.name for p in tree.iterdir()] != [".git"]:
                raise BuildError(f"{tree} lacks training's mark ({MARKER}): nothing is forced over it, move it away")
            if not readable:
                n, stamp = 1, time.strftime("%Y%m%d-%H%M%S")
                while (aside := tree.with_name(f"{tree.name}.broken-{stamp}-{n}")).exists():
                    n += 1
                os.rename(tree, aside)
                self.log(f"the training worktree was half made or broken: moved to {aside}, made anew")
            elif self.succeeds(tree, "symbolic-ref", "-q", "HEAD"):
                raise BuildError(f"{tree} is on a branch: it is training's own and stays detached")
        if not tree.exists():
            tree.parent.mkdir(parents=True, exist_ok=True)
            saves.write_atomic(mark, json.dumps({"path": str(tree)}))  # before: a half-made one is known as ours
            # -f -f: a folder that is gone may still be on git's list, locked by the add that was cut off
            self.git(repo, "worktree", "add", "-f", "-f", "--detach", "--no-checkout", str(tree), commit)
        else:
            folder = Path(self.git(tree, "rev-parse", "--absolute-git-dir"))
            for lock in (folder / "index.lock", folder / "HEAD.lock"):
                if lock.exists():
                    lock.unlink()
                    self.log(f"a stale {lock.name} in the training worktree: removed")
        saves.write_atomic(tree / MARKER, "War of Light training's own worktree: files here are overwritten.\n")
        self.git(tree, "checkout", "--force", "--detach", "--quiet", commit)

    def install(self, tree: Path):
        """The worktree's own node_modules, as package-lock.json says."""
        modules = tree / "node_modules"
        if is_link(modules):
            raise BuildError(f"{modules} is a link: training installs its own (remove the link, not what it points to)")
        lock = hashlib.sha256((tree / "package-lock.json").read_bytes()).hexdigest()
        marker = modules / ".az-lock"
        if marker.is_file() and marker.read_text() == lock:
            return
        self.log("npm ci in the training worktree (some minutes)")
        npm = shutil.which("npm.cmd") or shutil.which("npm") or "npm"
        marker.unlink(missing_ok=True)
        run([npm, "ci", "--no-audit", "--no-fund"], cwd=tree, timeout=1800, what="npm ci", cancel=self.cancel)
        saves.write_atomic(marker, lock)

    def bundle(self, tree: Path, out: Path) -> list[str]:
        """The two bundles, and the files of the repo they are made from."""
        missing = [p for p in (*ENTRIES.values(), "ml/wolaz/loop.py") if not (tree / p).is_file()]
        if missing:
            raise BuildError(f"{tree} has no training loop yet ({missing[0]} is not there): commit it to main first")
        esbuild = tree / "node_modules" / "esbuild" / "bin" / "esbuild"
        inputs: set[str] = set()
        for name, entry in ENTRIES.items():
            meta = out.parent / f"{out.name}.meta.json"
            run(["node", esbuild, entry, "--bundle", "--platform=node", "--format=esm", f"--outfile={out / (name + '.mjs')}",
                 "--log-level=warning", f"--metafile={meta}"], cwd=tree, what=f"bundling {entry}", cancel=self.cancel)
            inputs |= {p for p in json.loads(meta.read_text())["inputs"] if not p.startswith("node_modules")}
            meta.unlink()
        return sorted(inputs)

    def python(self, tree: Path, out: Path):
        for package in ("wolaz", "wolml"):
            source = tree / "ml" / package
            files = sorted(source.glob("*.py"))
            if not files:
                raise BuildError(f"{source} holds no Python")
            (out / "ml" / package).mkdir(parents=True, exist_ok=True)
            for p in files:
                shutil.copyfile(p, out / "ml" / package / p.name)

    def check(self, build: Path, tree: Path, exports: list[tuple[str, Path]], tmp: Path) -> dict:
        """A few games, the fingerprint, a model warmed, a step of training each way, and a short test. BuildError if
        any of it fails; the seconds each took."""
        env, took, at = child_env(tmp), {}, [time.monotonic()]

        def done(what: str):
            took[what] = round(time.monotonic() - at[0], 1)
            at[0] = time.monotonic()
            self.log(f"check: {what} ({took[what]} s)")

        def command(args: list, what: str, cwd: Path | None = None) -> str:
            return run(args, cwd=cwd, env=env, what=what, cancel=self.cancel)

        py = [sys.executable, "-B"]
        node = ["node", "--max-old-space-size=768"]
        command([*py, "-c", "import wolaz.boot, wolaz.builds, wolaz.idle, wolaz.learner, wolaz.loop, wolaz.train"],
                "importing the Python", cwd=build / "ml")
        done("python")
        tool = [*node, build / "model.mjs"]
        blank = tmp / "blank"
        made = json.loads(command([*tool, "fresh", "--out", blank, "--seed", "7"], "a blank model").splitlines()[-1])
        for arm, model in exports:
            copy = tmp / f"warm-{arm}"
            shutil.copytree(model, copy)
            command([*tool, "warm", "--model", copy], f"warm starting the {arm} arm's net")
        done("models")

        def games(out: Path, model: Path, count: int, *flags) -> dict:
            command([*node, build / "actors.mjs", "--out", out, "--model", model, "--games", count, "--workers",
                     min(4, count), "--seed", "11", "--flush-secs", "5", *flags], f"{count} games")
            s = json.loads((out / "status.json").read_text())
            if s["state"] != "stopped" or s["errors"] or s["crashes"] or s["config"]["engineHash"] != made["engineHash"]:
                raise BuildError(f"the games: {s['state']}, {s['errors']} errors, {s['crashes']} crashes, engine "
                                 f"{s['config']['engineHash']} (the model's: {made['engineHash']})")
            return s

        for mode, flags, order, answer, options in (
                ("az", ("--p", "0.2"), "cycle", "cycled", {"batch": 64, "min_window": 64, "min_shards": 1}),
                ("ppo", ("--p", "0", "--record", "all"), "iterate", "iterated", {"batch": 64, "iteration": 64})):
            out = tmp / mode
            if not games(out, blank, 8, *flags)["rowsWritten"]:
                raise BuildError(f"the {mode} games left no rows")
            got = drive_learner([*py, "-m", "wolaz.learner", "--run", out, "--mode", mode, "--model", blank,
                                 "--options", json.dumps(options)], build / "ml", env, order, answer,
                                cancel=self.cancel)
            if got["step"] < 1:
                raise BuildError(f"the {mode} trainer made no step")
            games(tmp / f"{mode}-after", Path(got["export"]), 2, "--p", "0")
            done(mode)
        vitest = tree / "node_modules" / "vitest" / "vitest.mjs"
        if self.test and vitest.is_file():
            command(["node", vitest, "run", self.test, f"--testTimeout={TEST_LIMIT_MS}",
                     f"--hookTimeout={TEST_LIMIT_MS}"], f"the test {self.test}", cwd=tree)
            done("test")
        return {"engineHash": made["engineHash"], "seconds": took}


def prune(home: Path, keep: set[str]):
    """The oldest builds go; the newest KEEP, those named and those a run is frozen to stay."""
    keep = keep | pinned(home)
    made = []
    for d in (home / "builds").iterdir():
        info = read_json(d / "build.json") if d.is_dir() else None
        if info:
            made.append((info.get("made", 0), d.name))
    newest = {name for _, name in sorted(made)[-KEEP:]}
    for _, name in made:
        if name not in newest and name not in keep:
            shutil.rmtree(home / "builds" / name, ignore_errors=True)


def look(home: Path, config: dict, build: str, steps: Steps | None = None) -> dict:
    """Has main changed what `build` was made from? Nothing is built or moved. Written to builds/moved.json; "moved" is
    None where it can't be said (a build from a folder, a repository that can't be read)."""
    home, steps = Path(home), steps or Steps()
    info = read_json(home / "builds" / build / "build.json") or {}
    commit = info.get("commit")
    out = {"build": build, "commit": commit, "target": None, "moved": None, "at": time.strftime("%Y-%m-%dT%H:%M:%S")}
    why = ""
    if commit and not config.get("source"):
        try:
            repo = Path(config["repo"])
            out["target"] = target = steps.target(repo)
            out["moved"] = target != commit and steps.changed(repo, commit, target,
                                                              [*ALWAYS, *info.get("inputs", ["src"])])
        except (BuildError, OSError, KeyError) as e:
            why = str(e)[:500]
    saves.write_atomic(home / "builds" / "moved.json", json.dumps(out))
    return {"ok": not why, "build": build, "changed": False, "commit": commit, "why": why, "moved": out["moved"]}


def ensure(home: Path, config: dict, exports=(), in_use: str | None = None, retry: bool = False,
           steps: Steps | None = None, log=print, fetch: bool = True, cancel: Path | None = None) -> dict:
    """Bring builds/current.json up to the code. {"ok", "build" (the one to run: the old one if this failed; None if
    there is none), "changed" (current.json names another build than before), "commit", "why"; "cancelled" if it was}."""
    home = Path(home)
    steps = steps or Steps(log, config.get("check_test", CHECK_TEST), cancel)
    builds = home / "builds"
    builds.mkdir(parents=True, exist_ok=True)
    lock = procs.file_lock(builds / "lock", "another build is being made")
    now = current(home)
    was = now["build"] if now else None
    partial = builds / "_partial"
    check_tmp = home / "tmp" / "check"
    commit = None

    def result(ok: bool, build: str | None, why: str = "") -> dict:
        return {"ok": ok, "build": build, "changed": build != was, "commit": commit, "why": why}

    def name_current(build: str, source: str):
        saves.write_atomic(builds / "current.json", json.dumps({"build": build, "commit": commit, "source": source,
                                                                "at": time.strftime("%Y-%m-%dT%H:%M:%S")}))
        (builds / "failed.json").unlink(missing_ok=True)

    try:
        steps.stop_if_cancelled()
        source = config.get("source")
        if source:
            tree = Path(source)
        else:
            repo, tree = Path(config["repo"]), Path(config["worktree"])
            if fetch:
                steps.fetch(repo, builds / "fetch.log")
            commit = steps.target(repo)
            if now and now.get("source") == "worktree" and now.get("commit"):
                info = read_json(builds / was / "build.json") or {}
                paths = [*ALWAYS, *info.get("inputs", ["src"])]
                if now["commit"] == commit or not steps.changed(repo, now["commit"], commit, paths):
                    name_current(was, "worktree")
                    return result(True, was)
            failed = read_json(builds / "failed.json")
            if failed and failed.get("commit") == commit and not retry \
                    and time.time() - failed.get("time", 0) < RETRY_SECS:
                return result(False, was, failed["why"])
            steps.stop_if_cancelled()
            steps.worktree(repo, tree, commit, builds / "worktree.json")
            steps.stop_if_cancelled()
            steps.install(tree)
        steps.stop_if_cancelled()
        shutil.rmtree(partial, ignore_errors=True)
        shutil.rmtree(check_tmp, ignore_errors=True)
        partial.mkdir(parents=True)
        inputs = steps.bundle(tree, partial)
        steps.python(tree, partial)
        build = digest(partial)
        kind = "source" if source else "worktree"
        if not intact(home, build):
            checked = steps.check(partial, tree, [(a, Path(m)) for a, m in exports], check_tmp)
            saves.write_atomic(partial / "build.json", json.dumps(
                {"build": build, "commit": commit, "tree": str(tree), "inputs": inputs, "made": time.time(),
                 "check": checked}, indent=1))
            final = builds / build
            shutil.rmtree(final, ignore_errors=True)  # what was left of a broken one
            saves.replace(partial, final)
        name_current(build, kind)
        prune(home, {build, was or build, in_use or build})
        return result(True, build)
    except Cancelled as e:
        log("the build was cancelled: nothing is held against the code")
        return {**result(False, was, str(e)), "cancelled": True}
    except (BuildError, OSError, ValueError, KeyError) as e:
        why = str(e)[:1000] if isinstance(e, BuildError) else f"{type(e).__name__}: {str(e)[:800]}"
        log(f"the build failed: {why}")
        # only a check that failed marks the commit; being too slow or a file that couldn't be had says nothing about
        # it, and it is tried again at the next look
        verdict = isinstance(e, BuildError) and not isinstance(e, NoVerdict)
        saves.write_atomic(builds / "failed.json", json.dumps(
            {"commit": commit if verdict else None, "why": why, "time": time.time(),
             "at": time.strftime("%Y-%m-%dT%H:%M:%S")}))
        return result(False, was, why)
    finally:
        shutil.rmtree(partial, ignore_errors=True)
        shutil.rmtree(check_tmp, ignore_errors=True)
        lock.release()


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="wolaz.builds")
    ap.add_argument("--home", type=Path, required=True)
    ap.add_argument("--export", action="append", default=[], help="<arm>=<model dir>: must warm start under the new code")
    ap.add_argument("--in-use")
    ap.add_argument("--retry", action="store_true", help="try a commit that failed before")
    ap.add_argument("--result", type=Path, help="also write the answer there")
    ap.add_argument("--cancel", type=Path, help="stop when this file is there")
    ap.add_argument("--no-fetch", action="store_true", help="the caller has fetched")
    ap.add_argument("--look-only", metavar="BUILD", help="only say whether main has changed what BUILD is made from")
    a = ap.parse_args(argv)
    log = lambda m: print(f"{time.strftime('%Y-%m-%d %H:%M:%S')} {m}", file=sys.stderr, flush=True)
    config = read_json(a.home / "config.json")
    if config is None:
        print(f"{a.home / 'config.json'} can't be read", file=sys.stderr)
        return 1
    config.pop("source", None)  # the loop's builds are from the training worktree, never from a folder someone works in
    if a.look_only:
        got = look(a.home, config, a.look_only)
    else:
        exports = [tuple(e.split("=", 1)) for e in a.export]
        got = ensure(a.home, config, exports, a.in_use, a.retry, log=log, fetch=not a.no_fetch, cancel=a.cancel)
    answer = json.dumps(got)
    if a.result:
        saves.write_atomic(a.result, answer)
    print(answer)
    return 0


if __name__ == "__main__":
    sys.exit(main())
