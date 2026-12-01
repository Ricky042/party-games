"""What `az start` leaves running (docs/az.md, S8): it starts the loop from the build in use (builds/current.json; a
trial's own, which it keeps to the end), starts it again from the newer one when the loop asks (exit 75: a change to the
code), and after a crash (up to three times an hour). It holds nothing itself and is kept small: it is the one part that
stays as it was when it was started.

    python -B -m wolaz.boot --home <home> --token <t> [--logon]      (from a build's ml/)

--logon (S9, logon.py): after a restart. It goes on with training only if nothing says otherwise (`az stop`, a run that
needs its owner, training already up), and clears nothing."""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
import time
from pathlib import Path

DONE, NEEDS_OWNER, RESTART = 0, 3, 75
AN_HOUR = 3600
CRASHES = 3
LOCKS = ["Global\\WolAz", "Global\\WolLeague"]
GAVE_UP = "boot-gave-up"  # a file in the home: the loop crashed too often; `az start` removes it


def read(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def refusal(home: Path) -> str | None:
    """Why a logon doesn't go on with training, if it doesn't."""
    from wolml import procs

    try:
        if (home / "control.json").exists() and read(home / "control.json").get("stop"):
            return "training was stopped (az stop)"
        if (home / GAVE_UP).exists():
            return "it needs its owner: the loop crashed too often"
        run = home / "runs" / read(home / "current.json")["run"]
        read(run / "run.json")
        if (run / "state.json").exists():
            gave_up = read(run / "state.json").get("gave_up")
            if gave_up:
                return f"the run needs its owner: {gave_up}"
        locks = read(home / "config.json").get("locks") or LOCKS
    except (OSError, ValueError, KeyError, TypeError) as e:
        return f"there is no run that can be read ({type(e).__name__}: {e})"
    if any(procs.machine_held(name) for name in locks):
        return "training is already up, or another run holds this machine"
    return None


def pick(home: Path) -> str:
    """The build to run: a trial's pinned one while it is there, else the one in use."""
    try:
        run = home / "runs" / read(home / "current.json")["run"]
        if read(run / "run.json").get("mode") == "trial":
            pin = read(run / "frozen.json")["build"]
            if (home / "builds" / pin / "ml" / "wolaz").is_dir():
                return pin
    except (OSError, ValueError, KeyError, TypeError):
        pass  # not a trial, or not pinned yet: the loop sees to it
    return read(home / "builds" / "current.json")["build"]


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="wolaz.boot")
    ap.add_argument("--home", type=Path, required=True)
    ap.add_argument("--token", default="")
    ap.add_argument("--logon", action="store_true")
    a = ap.parse_args(argv)
    crashes: list[float] = []
    with open(a.home / "boot.log", "ab") as log:
        def say(m: str):
            log.write(f"{time.strftime('%Y-%m-%d %H:%M:%S')} {m}\n".encode())
            log.flush()

        if a.logon:
            why = refusal(a.home)
            if why:
                say(f"logon: not started: {why}")
                return DONE
        while True:
            try:
                build = pick(a.home)
                ml = a.home / "builds" / build / "ml"
                p = subprocess.Popen([sys.executable, "-B", "-m", "wolaz.loop", "--home", str(a.home), "--build", build,
                                      "--token", a.token], cwd=ml, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                                     stderr=log, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
                say(f"the loop from build {build} (pid {p.pid})")
                code = p.wait()
            except (OSError, ValueError, KeyError) as e:
                say(f"the loop could not be started: {e}")
                code = 1
            say(f"the loop ended ({code})")
            if code in (DONE, NEEDS_OWNER):
                return code
            if code == RESTART:
                continue
            now = time.time()
            crashes = [t for t in crashes if now - t < AN_HOUR] + [now]
            try:
                stopped = read(a.home / "control.json").get("stop")
            except (OSError, ValueError):
                stopped = False
            if stopped:
                return DONE
            if len(crashes) > CRASHES:
                say("crashed too often: not started again")
                (a.home / GAVE_UP).write_text(time.strftime("%Y-%m-%d %H:%M:%S"), encoding="utf-8")
                (a.home / "STATUS.md").write_text(
                    "# War of Light training\n\n**Needs you.** The training loop crashed more than "
                    f"{CRASHES} times in an hour and was not started again.\n\nSee `{a.home / 'boot.log'}` and the "
                    "run's logs/loop.log; `tools\\az\\az.cmd start` tries again.\n", encoding="utf-8")
                return NEEDS_OWNER
            time.sleep(5)


if __name__ == "__main__":
    sys.exit(main())
