"""Whether the machine is training's now (docs/az.md, S8 and S9). The loop asks a Controller on every tick and does
what it says. ManualControl obeys only `az pause | resume | stop`, which write <home>/control.json; idle.IdleControl
(S9) obeys those first and otherwise trains only while the computer is free."""
from __future__ import annotations

import json
import sys
from dataclasses import dataclass
from pathlib import Path

from wolml import saves

RUN = "run"          # train
SOFT = "soft"        # hold the processes still, memory and all, to go on at once (suspend / resume)
RELEASE = "release"  # give the machine back: checkpoint, end the children, wait (quick: don't finish the games)
EXIT = "exit"        # the same, then the loop ends

FILE = "control.json"
BLANK = {"paused": False, "stop": False, "now_until": None, "seq": 0}


@dataclass(frozen=True)
class Want:
    state: str
    why: str = ""
    quick: bool = False    # RELEASE and EXIT: games under way are thrown away, the learner is given little time
    waiting: bool = False  # RELEASE: for the computer to be free (not paused by anyone)


def read_commands(home: Path) -> dict:
    """control.json, blank where there is none. A file that can't be read just now raises: nobody takes that for
    "carry on"."""
    path = Path(home) / FILE
    try:
        text = path.read_text(encoding="utf-8")
    except FileNotFoundError:
        return dict(BLANK)
    return {**BLANK, **json.loads(text)}


def write_commands(home: Path, **changes) -> dict:
    try:
        now = read_commands(home)
    except ValueError:  # damaged: written anew
        now = dict(BLANK)
    now.update(changes)
    now["seq"] = int(now.get("seq") or 0) + 1
    saves.write_atomic(Path(home) / FILE, json.dumps(now))
    return now


class Controller:
    """want() is asked about twice a second and must be quick. A Controller that ever says SOFT also implements suspend,
    resume and holding (the pids are those the loop would have held: every child and theirs, but for the builder's)."""

    def __init__(self, home: Path):
        self.home = Path(home)

    def bind(self, pids, on_hold):
        """`pids()`: what there is to hold, asked at any moment from any thread; `on_hold()`: called as a hold begins."""

    def configure(self, cfg: dict):
        """The run's settings, when run.json is read again."""

    def want(self) -> Want:
        raise NotImplementedError

    def suspend(self, pids: list[int]):
        raise NotImplementedError("this controller never pauses softly")

    def resume(self) -> bool:
        """Let go of what is held. False: it is to stay held after all."""
        raise NotImplementedError("this controller never pauses softly")

    def holding(self) -> bool:
        """Whether any process is held still (as one may be before the loop has seen SOFT)."""
        return False

    def close(self):
        pass


class ManualControl(Controller):
    """Run unless the owner paused or stopped it."""

    def __init__(self, home: Path):
        super().__init__(home)
        self._last = Want(RELEASE, "waiting to read control.json")

    def want(self) -> Want:
        try:
            c = read_commands(self.home)
        except (OSError, ValueError):
            return self._last  # being written at this moment
        if c["stop"]:
            self._last = Want(EXIT, "stopped by you")
        elif c["paused"]:
            self._last = Want(RELEASE, "paused by you")
        else:
            self._last = Want(RUN)
        return self._last


def make_controller(home: Path, cfg: dict, config: dict, log=print) -> Controller:
    if not cfg.get("idle") or sys.platform != "win32":
        return ManualControl(home)
    from .idle import IdleControl

    return IdleControl(home, cfg, config, log)
