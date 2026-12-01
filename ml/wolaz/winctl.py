"""What idle control asks of Windows (docs/az.md, S9), through ctypes and nvidia-smi: when anyone last touched the
computer, whether something fills the screen or keeps it on, what other programs use of the graphics card and the
processor, holding processes still, and keeping the computer awake. Windows only; nothing here moves a mouse or presses
a key."""
from __future__ import annotations

import os
import subprocess
import sys
import time

from . import machine

WINDOWS = sys.platform == "win32"
NO_WINDOW = getattr(subprocess, "CREATE_NO_WINDOW", 0)
SUSPEND_RESUME = 0x0800
SET_INFORMATION = 0x0200
QUERY_LIMITED = 0x1000
ES_CONTINUOUS = 0x80000000
ES_SYSTEM_REQUIRED = 0x1
ES_DISPLAY_REQUIRED = 0x2
SYSTEM_EXECUTION_STATE = 16
# SHQueryUserNotificationState: 2 something full screen, 3 a full-screen Direct3D program, 4 presenting
BUSY_STATES = (2, 3, 4)
TRIGGER = 30     # of 255
STICK = 9000     # of 32767: past the dead zone a resting stick drifts in


def _dll(name: str):
    import ctypes

    return ctypes.WinDLL(name, use_last_error=True)


def idle_seconds() -> float:
    """Since the last key or mouse input, in this session."""
    import ctypes
    from ctypes import wintypes

    class LAST(ctypes.Structure):
        _fields_ = [("size", wintypes.UINT), ("time", wintypes.DWORD)]

    k32 = _dll("kernel32")
    k32.GetTickCount.restype = wintypes.DWORD
    last = LAST(ctypes.sizeof(LAST), 0)
    if not _dll("user32").GetLastInputInfo(ctypes.byref(last)):
        raise ctypes.WinError(ctypes.get_last_error())
    return ((k32.GetTickCount() - last.time) & 0xFFFFFFFF) / 1000


def full_screen() -> bool:
    """Something fills the screen, or the computer is set to presenting."""
    import ctypes

    state = ctypes.c_int()
    if _dll("shell32").SHQueryUserNotificationState(ctypes.byref(state)) != 0:
        return False  # (nobody is signed in at the screen)
    return state.value in BUSY_STATES


def display_required() -> bool:
    """Some program asks for the screen to stay on: a film or video playing, a call."""
    import ctypes
    from ctypes import wintypes

    state = wintypes.ULONG()
    if _dll("powrprof").CallNtPowerInformation(SYSTEM_EXECUTION_STATE, None, 0, ctypes.byref(state),
                                               ctypes.sizeof(state)) != 0:
        return False
    return bool(state.value & ES_DISPLAY_REQUIRED)


class Pads:
    """Game controllers that speak XInput (an Xbox pad, or any that Windows or Steam shows as one)."""

    def __init__(self):
        self.dll = None
        for name in ("xinput1_4", "xinput9_1_0"):
            try:
                self.dll = _dll(name)
                break
            except OSError:
                continue

    def active(self) -> bool:
        """A button down, a trigger pulled or a stick pushed, now."""
        if self.dll is None:
            return False
        import ctypes
        from ctypes import wintypes

        class PAD(ctypes.Structure):
            _fields_ = [("buttons", wintypes.WORD), ("left", ctypes.c_ubyte), ("right", ctypes.c_ubyte),
                        ("lx", ctypes.c_short), ("ly", ctypes.c_short), ("rx", ctypes.c_short), ("ry", ctypes.c_short)]

        class STATE(ctypes.Structure):
            _fields_ = [("packet", wintypes.DWORD), ("pad", PAD)]

        for slot in range(4):
            state = STATE()
            if self.dll.XInputGetState(slot, ctypes.byref(state)) != 0:
                continue
            p = state.pad
            if p.buttons or p.left > TRIGGER or p.right > TRIGGER \
                    or max(abs(int(x)) for x in (p.lx, p.ly, p.rx, p.ry)) > STICK:
                return True
        return False


def gpu_percent() -> float | None:
    """How busy the graphics card is, everyone's work together; None if nvidia-smi can't say."""
    try:
        got = subprocess.run(["nvidia-smi", "--query-gpu=utilization.gpu", "--format=csv,noheader,nounits"],
                             capture_output=True, text=True, timeout=10, stdin=subprocess.DEVNULL,
                             creationflags=NO_WINDOW)
        values = [float(x) for x in got.stdout.split()]
    except (OSError, ValueError, subprocess.SubprocessError):
        return None
    return max(values) if values and got.returncode == 0 else None


def system_cpu_seconds() -> float:
    """The processor time all processors have spent working since Windows started."""
    import ctypes
    from ctypes import wintypes

    idle, kernel, user = (wintypes.FILETIME() for _ in range(3))
    k32 = _dll("kernel32")
    if not k32.GetSystemTimes(ctypes.byref(idle), ctypes.byref(kernel), ctypes.byref(user)):
        raise ctypes.WinError(ctypes.get_last_error())
    secs = lambda t: ((t.dwHighDateTime << 32) | t.dwLowDateTime) / 1e7
    return secs(kernel) + secs(user) - secs(idle)  # (kernel time holds the idle time)


class OthersCpu:
    """The share of the processor, in percent, that programs other than training used since the last look."""

    def __init__(self):
        self.last = None

    def percent(self) -> float | None:
        now = (time.monotonic(), system_cpu_seconds(), machine.cpu_seconds())
        was, self.last = self.last, now
        if was is None or not 0.5 <= now[0] - was[0] <= 30:
            return None
        others = (now[1] - was[1]) - (now[2] - was[2])
        return max(0.0, min(100.0, 100 * others / ((now[0] - was[0]) * (os.cpu_count() or 1))))


class Holder:
    """Processes held still (NtSuspendProcess). A handle on each is kept while it is, so that its number can't come to
    mean another process, and each is suspended once and resumed once."""

    def __init__(self):
        self.held: dict[int, int] = {}

    def _libs(self):
        import ctypes
        from ctypes import wintypes

        k32, nt = _dll("kernel32"), _dll("ntdll")
        k32.OpenProcess.restype = wintypes.HANDLE
        k32.OpenProcess.argtypes = [wintypes.DWORD, wintypes.BOOL, wintypes.DWORD]
        k32.CloseHandle.argtypes = [wintypes.HANDLE]
        for f in (nt.NtSuspendProcess, nt.NtResumeProcess):
            f.argtypes = [wintypes.HANDLE]
            f.restype = ctypes.c_long
        return k32, nt

    def _let_go(self, pid: int):
        k32, nt = self._libs()
        h = self.held.pop(pid)
        nt.NtResumeProcess(h)  # (refused for one that has ended)
        k32.CloseHandle(h)

    def hold(self, pids, tries: int = 5) -> list[int]:
        """Hold what `pids()` lists, asking again until nothing new has appeared (a child started in the same instant);
        what is held and no longer listed is let go. The ones newly held."""
        k32, nt = self._libs()
        new: list[int] = []
        for _ in range(tries):
            listed = set(pids())
            for pid in [p for p in self.held if p not in listed]:
                self._let_go(pid)
            fresh = [p for p in listed if p not in self.held]
            if not fresh:
                break
            got = 0
            for pid in fresh:
                h = k32.OpenProcess(SUSPEND_RESUME | QUERY_LIMITED, False, pid)
                if not h:
                    continue  # gone already
                if nt.NtSuspendProcess(h) != 0:
                    k32.CloseHandle(h)
                    continue
                self.held[pid] = h
                new.append(pid)
                got += 1
            if not got:
                break
        return new

    def release(self):
        for pid in list(self.held):
            self._let_go(pid)


def keep_awake(on: bool) -> int:
    """Ask Windows not to go to sleep (the screen may), or take that back. For the calling thread, until it asks again or
    ends. What this thread had asked before (0 if refused)."""
    if not WINDOWS:
        return 0
    from ctypes import wintypes

    k32 = _dll("kernel32")
    k32.SetThreadExecutionState.argtypes = [wintypes.DWORD]
    k32.SetThreadExecutionState.restype = wintypes.DWORD
    return int(k32.SetThreadExecutionState(ES_CONTINUOUS | (ES_SYSTEM_REQUIRED if on else 0)))


def all_processors(pids) -> list[int]:
    """Let each run on every processor there is; the ones it was done for."""
    if not WINDOWS:
        return []
    import ctypes
    from ctypes import wintypes

    k32 = _dll("kernel32")
    k32.OpenProcess.restype = wintypes.HANDLE
    k32.OpenProcess.argtypes = [wintypes.DWORD, wintypes.BOOL, wintypes.DWORD]
    k32.CloseHandle.argtypes = [wintypes.HANDLE]
    k32.GetCurrentProcess.restype = wintypes.HANDLE
    k32.GetProcessAffinityMask.argtypes = [wintypes.HANDLE, ctypes.c_void_p, ctypes.c_void_p]
    k32.SetProcessAffinityMask.argtypes = [wintypes.HANDLE, ctypes.c_size_t]
    mine, system = ctypes.c_size_t(), ctypes.c_size_t()
    if not k32.GetProcessAffinityMask(k32.GetCurrentProcess(), ctypes.byref(mine), ctypes.byref(system)):
        return []
    done = []
    for pid in pids:
        h = k32.OpenProcess(SET_INFORMATION | QUERY_LIMITED, False, pid)
        if not h:
            continue
        try:
            if k32.SetProcessAffinityMask(h, system.value):
                done.append(pid)
        finally:
            k32.CloseHandle(h)
    return done
