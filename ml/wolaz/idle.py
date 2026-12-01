"""Idle control (docs/az.md, S9): train only while the computer is free.

    waiting   nothing of training runs (RELEASE). It starts once there has been no key, mouse or controller input,
              nothing full screen and nothing keeping the screen on for idle_secs, other programs left the graphics card
              and the processor mostly alone over load_secs, and enough memory is free.
    running   any of that input, full screen or screen kept on, or memory short for ram_low_secs, and the processes are
              held still at once.
    held      everything stays in memory (SOFT) and goes on when the computer is free again. Still held presence_secs
              later, whatever for, or memory still short ram_release_secs later: the processes are ended (back to
              waiting).

`az pause` and `az stop` come before all of it; with someone at the computer, or the processes held, they end them
quickly, held until ended. `az now <hours>` leaves out everything but the memory.

Brain decides from readings and a clock, and knows nothing of Windows. IdleControl asks the sensors four times a second
on a thread of its own and holds the processes from there, so that a hold never waits on the loop."""
from __future__ import annotations

import json
import threading
import time
import traceback
from collections import deque
from dataclasses import dataclass, replace
from pathlib import Path

from . import machine, winctl
from .control import RELEASE, RUN, SOFT, Controller, ManualControl, Want, read_commands

POLL = 0.25
LOAD_EVERY = 2.0        # the graphics card and the processor are asked this often, while it matters
STALE = 5.0             # no look for this long while training: held until there is one
CALM_SECS = 1800.0      # training this long forgets the times memory ran short
REST_MAX = 3600.0
GB = 1024 ** 3


@dataclass
class Reading:
    idle: float                   # seconds since a key or the mouse
    pad: bool = False             # a controller is being used
    full_screen: bool = False
    display: bool = False         # something keeps the screen on
    gpu: float | None = None      # percent, when asked
    cpu: float | None = None      # percent used by others, when asked
    ram_free_gb: float = 1e9


class Brain:
    def __init__(self, cfg: dict):
        self.cfg = cfg
        self.shortages = 0
        self.not_before = 0.0
        self.reset()

    def reset(self, why: str = "looking whether the computer is free"):
        """Waiting, with nothing seen (what is known about memory running short stays)."""
        self.state, self.why = "waiting", why
        self.since = self.run_since = 0.0
        self.pad_at: float | None = None
        self.low_since: float | None = None
        self.short = False                    # held for memory
        self.loads: deque = deque()

    def wants_load(self, idle: float, override: bool) -> bool:
        return self.state != "running" and not override and idle >= self.cfg["idle_secs"] - self.cfg["load_secs"]

    def person(self, r: Reading, now: float) -> str | None:
        """Why the computer counts as in use by someone, if it does."""
        secs = self.cfg["idle_secs"]
        if r.idle < secs:
            return f"the keyboard or mouse was used in the last {span(secs)}"
        if self.pad_at is not None and now - self.pad_at < secs:
            return f"a game controller was used in the last {span(secs)}"
        if r.full_screen:
            return "something is full screen or presenting"
        if r.display:
            return "something is keeping the screen on (a film or a call)"
        return None


    def load(self, now: float) -> str | None:
        """None: other programs have left the graphics card and the processor mostly alone."""
        window = self.cfg["load_secs"]
        while len(self.loads) > 1 and now - self.loads[1][0] >= window:
            self.loads.popleft()
        if len(self.loads) < 2 or now - self.loads[0][0] < 0.8 * window:
            return "measuring what other programs use"
        for index, name, key in ((1, "graphics card", "gpu_busy_pct"), (2, "processor", "cpu_busy_pct")):
            seen = [x[index] for x in self.loads if x[index] is not None]
            if seen and sum(seen) / len(seen) >= self.cfg[key]:
                return f"other programs are using the {name} ({sum(seen) / len(seen):.0f}%)"
        return None

    def _run(self, now: float):
        self.state, self.why, self.run_since, self.short = "running", "", now, False
        self.loads.clear()

    def _release(self, why: str):
        self.state, self.why, self.short = "waiting", why, False

    def step(self, r: Reading, now: float, override: bool = False) -> str:
        """One look. `override`: `az now` (who is there and what else runs don't matter). The state it leaves."""
        cfg = self.cfg
        if r.pad:
            self.pad_at = now
        if r.gpu is not None or r.cpu is not None:
            if self.loads and now - self.loads[-1][0] > max(10.0, cfg["load_secs"] / 2):
                self.loads.clear()  # a gap: what came before says nothing about now
            self.loads.append((now, r.gpu, r.cpu))
        if self.state == "running" or r.idle < cfg["idle_secs"] - cfg["load_secs"]:
            self.loads.clear()
        person = None if override else self.person(r, now)
        low = r.ram_free_gb < cfg["ram_floor_gb"]
        self.low_since = (now if self.low_since is None else self.low_since) if low else None
        tripped = low and now - self.low_since >= cfg["ram_low_secs"]
        memory = f"only {r.ram_free_gb:.1f} GB of memory is free"

        if self.state == "running":
            if person or tripped:
                self.state, self.why = "held", person or memory
                self.since = now
                self.short = not person
            elif now - self.run_since >= CALM_SECS:
                self.shortages = 0
        elif self.state == "held":
            if tripped:
                self.short = True
            if self.short and r.ram_free_gb >= cfg["ram_resume_gb"]:
                self.short = False
            blocked = person or (memory if self.short else None) or (None if override else self.load(now))
            if not blocked:
                self._run(now)
            else:
                self.why = blocked
                if self.short and not person and now - self.since >= cfg["ram_release_secs"]:
                    self.shortages += 1
                    self.not_before = now + min(REST_MAX, cfg["ram_release_secs"] * 2 ** (self.shortages - 1))
                    self._release(f"memory stayed short; {memory}")
                elif now - self.since >= cfg["presence_secs"]:
                    # whatever blocks it, someone there or other programs: their memory is theirs again
                    self._release(f"held for {span(cfg['presence_secs'])}; {blocked}")
        else:
            enough = r.ram_free_gb >= cfg["ram_start_gb"]
            blocked = person \
                or (None if enough else f"{memory} (training starts with {cfg['ram_start_gb']:g} GB)") \
                or ("resting after memory ran short" if now < self.not_before else None) \
                or (None if override else self.load(now))
            if blocked:
                self.why = blocked
            else:
                self._run(now)
        return self.state

    def want(self) -> Want:
        if self.state == "running":
            return Want(RUN)
        if self.state == "held":
            return Want(SOFT, self.why)
        return Want(RELEASE, self.why, quick=True, waiting=True)


def span(seconds: float) -> str:
    return f"{seconds / 60:g} min" if seconds >= 60 else f"{seconds:g} s"


class Sensors:
    """The computer as it is."""

    def __init__(self, log=print):
        self.pads = winctl.Pads()
        self.cpu = winctl.OthersCpu()
        self.log = log
        self.asked = float("-inf")
        self.no_gpu = False

    def read(self, wants_load, now: float) -> Reading:
        r = Reading(idle=winctl.idle_seconds(), pad=self.pads.active(), full_screen=winctl.full_screen(),
                    display=winctl.display_required(), ram_free_gb=machine.memory()[1] / GB)
        if wants_load(r.idle) and now - self.asked >= LOAD_EVERY:
            self.asked = now
            r.cpu = self.cpu.percent()
            r.gpu = winctl.gpu_percent()
            if r.gpu is None and not self.no_gpu:
                self.no_gpu = True
                self.log("nvidia-smi says nothing: the graphics card's use by others isn't looked at")
        return r


class FakeSensors:
    """For the checks (config.json "fake_sensors": a file). {"input_at": time of the last input, "controller",
    "full_screen", "display", "gpu", "cpu", "ram_free_gb"}; no file or no input_at: someone is there."""

    def __init__(self, path: Path):
        self.path = path
        self.asked = float("-inf")

    def read(self, wants_load, now: float) -> Reading:
        try:
            d = json.loads(self.path.read_text(encoding="utf-8"))
        except FileNotFoundError:
            d = {}
        at = d.get("input_at")
        r = Reading(idle=0.0 if at is None else max(0.0, time.time() - at), pad=bool(d.get("controller")),
                    full_screen=bool(d.get("full_screen")), display=bool(d.get("display")),
                    ram_free_gb=d["ram_free_gb"] if "ram_free_gb" in d else machine.memory()[1] / GB)
        if wants_load(r.idle) and now - self.asked >= 1.0:
            self.asked = now
            r.gpu, r.cpu = float(d.get("gpu", 0.0)), float(d.get("cpu", 0.0))
        return r


class IdleControl(Controller):
    def __init__(self, home: Path, cfg: dict, config: dict, log=print, sensors=None, thread: bool = True):
        super().__init__(home)
        self.log = log
        self.manual = ManualControl(home)
        self.brain = Brain(cfg)
        fake = config.get("fake_sensors")
        self.sensors = sensors or (FakeSensors(Path(fake)) if fake else Sensors(log))
        self.holder = winctl.Holder()
        self.lock = threading.RLock()
        self.pids = None
        self.on_hold = None
        self.until: float | None = None       # `az now`
        self.quick = False                    # paused or stopped with someone there: ended quickly
        self.now_want = self.brain.want()
        self.polled = time.monotonic()
        self.complained = ""
        self.over = threading.Event()
        self.thread = None
        if thread:
            self.thread = threading.Thread(target=self._watch, daemon=True)
            self.thread.start()

    def bind(self, pids, on_hold):
        self.pids, self.on_hold = pids, on_hold

    def configure(self, cfg: dict):
        self.brain.cfg = cfg

    def _complain(self, what: str):
        if what != self.complained:
            self.complained = what
            self.log(what)

    def _watch(self):
        while not self.over.wait(POLL):
            try:
                self.poll()
            except Exception:
                self._complain("idle control: " + traceback.format_exc(limit=4).replace("\n", " | "))

    def _look(self, wants_load, now: float) -> Reading:
        try:
            return self.sensors.read(wants_load, now)
        except Exception as e:  # not knowing is as good as someone being there
            self._complain(f"idle control can't look ({type(e).__name__}: {e}): taken as in use")
            return Reading(idle=0.0)

    def _ending(self, manual: Want, now: float) -> Want:
        """Paused or stopped. With someone at the computer, or the processes held, the end is a quick one and begins
        held, so that nothing wakes to finish its games in front of them. Held that once: the loop then ends the players
        where they stand and lets the learner write its checkpoint."""
        reading = None if self.quick else self._look(lambda _idle: False, now)
        with self.lock:
            first = reading is not None and (self.brain.state == "held" or reading.pad
                                             or self.brain.person(reading, now) is not None)
            self.quick = self.quick or first
            self.now_want, self.polled = replace(manual, quick=self.quick), now
            if first:
                if self.pids:
                    self.holder.hold(self.pids)
                if self.on_hold:
                    self.on_hold()
            self.brain.reset()
            return self.now_want

    def poll(self, now: float | None = None) -> Want:
        """One look at the computer, and the hold if it calls for one."""
        now = time.monotonic() if now is None else now
        manual = self.manual.want()
        if manual.state != RUN:
            return self._ending(manual, now)
        self.quick = False
        try:
            self.until = read_commands(self.home).get("now_until")
        except (OSError, ValueError):
            pass  # being written: as it was
        override = bool(self.until and time.time() < self.until)
        reading = self._look(lambda idle: self.brain.wants_load(idle, override), now)
        with self.lock:
            was = self.brain.state
            state = self.brain.step(reading, now, override)
            if state == "held":
                if self.pids:
                    self.holder.hold(self.pids)
                if was != "held" and self.on_hold:
                    self.on_hold()
            self.now_want, self.polled = self.brain.want(), now
            if state != was:
                self.log(f"idle control: {was} -> {state}" + (f" ({self.brain.why})" if self.brain.why else ""))
            return self.now_want

    def want(self) -> Want:
        w = self.now_want
        if w.state == RUN and self.thread and time.monotonic() - self.polled > STALE:
            return Want(SOFT, "can't tell just now whether the computer is free")
        return w

    def suspend(self, pids: list[int]):
        with self.lock:
            self.holder.hold(self.pids or (lambda: pids))

    def resume(self) -> bool:
        with self.lock:
            if self.brain.state == "held" and self.manual.want().state == RUN:
                return False
            self.holder.release()
            return True

    def holding(self) -> bool:
        return bool(self.holder.held)

    def close(self):
        self.over.set()
        if self.thread:
            self.thread.join(15)
        with self.lock:
            self.holder.release()
