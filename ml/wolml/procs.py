"""Child processes that die with their parent. On Windows each child goes into a job object that kills everything in
it when this process's handle on it closes (so killing the league kills the actors and all their forked workers).
A run also has to keep its speed with nobody at the keyboard: this process and its children are held at normal priority
(a scheduled task starts below normal, which children inherit), and the children opt out of power throttling.
Never os.kill(pid, 0) to ask whether a process lives: on Windows that ends it.
Also the locks that keep two leagues from running at once; the system lets go of them when their process ends."""
from __future__ import annotations

import subprocess
import sys
import tempfile
from pathlib import Path

NORMAL = 0x00000020  # NORMAL_PRIORITY_CLASS
POWER_THROTTLING = 4  # PROCESS_INFORMATION_CLASS: ProcessPowerThrottling
EXECUTION_SPEED = 0x1

# one league a machine, whatever its root: a named mutex all sessions see (start-run.ps1 asks for it by this name)
MACHINE_LOCK = "Global\\WolLeague"
ALREADY_EXISTS = 183
ACCESS_DENIED = 5

_job = None


class Held(RuntimeError):
    """Another league has the lock."""


class Lock:
    def __init__(self, release):
        self._release = release

    def release(self):
        if self._release:
            self._release()
            self._release = None


def _kernel32():
    import ctypes
    from ctypes import wintypes

    k32 = ctypes.WinDLL("kernel32", use_last_error=True)
    k32.GetCurrentProcess.restype = wintypes.HANDLE
    k32.GetCurrentProcess.argtypes = []
    k32.GetPriorityClass.restype = wintypes.DWORD
    k32.GetPriorityClass.argtypes = [wintypes.HANDLE]
    k32.SetPriorityClass.argtypes = [wintypes.HANDLE, wintypes.DWORD]
    k32.SetProcessInformation.argtypes = [wintypes.HANDLE, ctypes.c_int, ctypes.c_void_p, wintypes.DWORD]
    k32.CreateJobObjectW.restype = wintypes.HANDLE
    k32.CreateJobObjectW.argtypes = [ctypes.c_void_p, wintypes.LPCWSTR]
    k32.SetInformationJobObject.argtypes = [wintypes.HANDLE, ctypes.c_int, ctypes.c_void_p, wintypes.DWORD]
    k32.AssignProcessToJobObject.argtypes = [wintypes.HANDLE, wintypes.HANDLE]
    k32.CreateMutexW.restype = wintypes.HANDLE
    k32.CreateMutexW.argtypes = [ctypes.c_void_p, wintypes.BOOL, wintypes.LPCWSTR]
    k32.CloseHandle.argtypes = [wintypes.HANDLE]
    return k32


def _throttling_state():
    import ctypes
    from ctypes import wintypes

    class STATE(ctypes.Structure):
        _fields_ = [("Version", wintypes.DWORD), ("ControlMask", wintypes.DWORD), ("StateMask", wintypes.DWORD)]

    return STATE


def full_speed(handle: int) -> bool:
    """Ask Windows never to slow this process to save power (no "efficiency mode"). Best effort: False if refused."""
    import ctypes

    state = _throttling_state()(1, EXECUTION_SPEED, 0)  # version 1; we decide about execution speed, and it is: no
    return bool(_kernel32().SetProcessInformation(handle, POWER_THROTTLING, ctypes.byref(state), ctypes.sizeof(state)))


def normal_priority():
    """This process at normal priority."""
    if sys.platform != "win32":
        return
    import ctypes

    k32 = _kernel32()
    if not k32.SetPriorityClass(k32.GetCurrentProcess(), NORMAL):
        raise ctypes.WinError(ctypes.get_last_error())


def _job_handle():
    global _job
    if _job is not None:
        return _job
    import ctypes
    from ctypes import wintypes

    class BASIC(ctypes.Structure):
        _fields_ = [("PerProcessUserTimeLimit", ctypes.c_int64), ("PerJobUserTimeLimit", ctypes.c_int64), ("LimitFlags", wintypes.DWORD),
                    ("MinimumWorkingSetSize", ctypes.c_size_t), ("MaximumWorkingSetSize", ctypes.c_size_t), ("ActiveProcessLimit", wintypes.DWORD),
                    ("Affinity", ctypes.c_size_t), ("PriorityClass", wintypes.DWORD), ("SchedulingClass", wintypes.DWORD)]

    class IO(ctypes.Structure):
        _fields_ = [(n, ctypes.c_uint64) for n in ("ReadOps", "WriteOps", "OtherOps", "ReadBytes", "WriteBytes", "OtherBytes")]

    class EXTENDED(ctypes.Structure):
        _fields_ = [("Basic", BASIC), ("Io", IO), ("ProcessMemoryLimit", ctypes.c_size_t), ("JobMemoryLimit", ctypes.c_size_t),
                    ("PeakProcessMemoryUsed", ctypes.c_size_t), ("PeakJobMemoryUsed", ctypes.c_size_t)]

    k32 = _kernel32()
    job = k32.CreateJobObjectW(None, None)
    if not job:
        raise ctypes.WinError(ctypes.get_last_error())
    info = EXTENDED()
    info.Basic.LimitFlags = 0x2000  # JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE
    if not k32.SetInformationJobObject(job, 9, ctypes.byref(info), ctypes.sizeof(info)):  # 9: extended limit information
        raise ctypes.WinError(ctypes.get_last_error())
    _job = (k32, job)
    return _job


def spawn(args: list[str], **kw) -> subprocess.Popen:
    if sys.platform == "win32":
        kw["creationflags"] = kw.get("creationflags", 0) | NORMAL
    p = subprocess.Popen(args, **kw)
    if sys.platform == "win32":
        import ctypes
        k32, job = _job_handle()
        if not k32.AssignProcessToJobObject(job, int(p._handle)):
            err = ctypes.get_last_error()
            p.kill()
            raise ctypes.WinError(err)
        full_speed(int(p._handle))
    return p


def _file_lock(path: Path, why: str) -> Lock:
    """An exclusive lock on one byte of `path` (made if need be)."""
    f = open(path, "a+b")
    try:
        f.seek(0)
        if sys.platform == "win32":
            import msvcrt
            msvcrt.locking(f.fileno(), msvcrt.LK_NBLCK, 1)
        else:
            import fcntl
            fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError:
        f.close()
        raise Held(why) from None

    def release():
        if sys.platform == "win32":
            import msvcrt
            f.seek(0)
            msvcrt.locking(f.fileno(), msvcrt.LK_UNLCK, 1)
        f.close()

    return Lock(release)


def machine_lock(name: str | None = None) -> Lock:
    """The one league of this machine (`name`: another lock, for the checks). Raises Held. On Windows the mutex is never
    waited on: it is taken by being the one who made it, and it is gone when its process is."""
    name = name or MACHINE_LOCK
    why = "another league is running on this machine: pause it first (tools\\ml\\pause.cmd)"
    if sys.platform != "win32":
        return _file_lock(Path(tempfile.gettempdir()) / (name.replace("\\", "-") + ".lock"), why)
    import ctypes

    k32 = _kernel32()
    ctypes.set_last_error(0)
    handle = k32.CreateMutexW(None, False, name)
    err = ctypes.get_last_error()
    if not handle:
        if err == ACCESS_DENIED:  # another user's
            raise Held(why)
        raise ctypes.WinError(err)
    if err == ALREADY_EXISTS:
        k32.CloseHandle(handle)
        raise Held(why)
    return Lock(lambda: k32.CloseHandle(handle))


def folder_lock(folder: Path) -> Lock:
    """The one league of this run's folder, however the folder is reached (<folder>/league.lock). Raises Held."""
    return _file_lock(folder / "league.lock", f"another league is running in {folder}")


def machine_held(name: str | None = None) -> bool:
    """Whether someone holds the machine's lock now, asked without taking it (taking it, even for a moment, could turn
    away a league that is starting)."""
    name = name or MACHINE_LOCK
    if sys.platform != "win32":
        try:
            machine_lock(name).release()
            return False
        except Held:
            return True
    import ctypes
    from ctypes import wintypes

    k32 = _kernel32()
    k32.OpenMutexW.restype = wintypes.HANDLE
    k32.OpenMutexW.argtypes = [wintypes.DWORD, wintypes.BOOL, wintypes.LPCWSTR]
    ctypes.set_last_error(0)
    handle = k32.OpenMutexW(0x00100000, False, name)  # SYNCHRONIZE: the least there is to ask for
    if handle:
        k32.CloseHandle(handle)
        return True
    return ctypes.get_last_error() == ACCESS_DENIED  # there, and another user's


def file_lock(path: Path, why: str) -> Lock:
    """An exclusive lock on a file, let go by the system when its process ends. Raises Held."""
    path.parent.mkdir(parents=True, exist_ok=True)
    return _file_lock(path, why)
