"""What the logon task runs (`az autostart on`, docs/az.md, S9): after a restart, training goes on. A copy of this file
lies in the run home, so the task depends on nothing in the repository: it starts boot.py of the build in use, from
that build's own folder, and waits for it. boot.py (--logon) does nothing if training was stopped, needs its owner or is
already up; nothing is built here.

Windows starts it with the plain Python's pythonw.exe, which has no console. The training environment's pythonw.exe
won't do: it hands over to a console program, and a terminal window opens.

    pythonw -B <home>\\logon.py --home <home> --python <the training environment's python.exe>"""
from __future__ import annotations

import argparse
import json
import secrets
import subprocess
import sys
import time
from pathlib import Path


def main(argv=None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--home", type=Path, required=True)
    ap.add_argument("--python", required=True)
    a = ap.parse_args(argv)
    home = a.home
    with open(home / "boot.log", "ab") as log:
        def say(m: str):
            log.write(f"{time.strftime('%Y-%m-%d %H:%M:%S')} logon: {m}\n".encode())
            log.flush()

        try:
            build = json.loads((home / "builds" / "current.json").read_text(encoding="utf-8"))["build"]
            args = [a.python, "-B", "-m", "wolaz.boot", "--home", str(home), "--token",
                    f"logon-{secrets.token_hex(6)}", "--logon"]
            say(f"from build {build}")
            return subprocess.call(args, cwd=home / "builds" / build / "ml", stdin=subprocess.DEVNULL, stdout=log,
                                   stderr=log, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        except (OSError, ValueError, KeyError) as e:
            say(f"nothing started: {type(e).__name__}: {e}")
            return 1


if __name__ == "__main__":
    sys.exit(main())
