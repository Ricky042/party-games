"""Child processes that die with their parent. On Windows each child goes into a job object that kills everything in
it when this process's handle on it closes (so killing the league kills the actors and all their forked workers).
A run also has to keep its speed with nobody at the keyboard: this process and its children are held at normal priority
(a scheduled task starts below normal, which children inherit), and the children opt out of power throttling.
Never os.kill(pid, 0) to ask whether a process lives: on Windows that ends it."""
from __future__ import annotations

import subprocess
import sys

NORMAL = 0x00000020  # NORMAL_PRIORITY_CLASS
POWER_THROTTLING = 4  # PROCESS_INFORMATION_CLASS: ProcessPowerThrottling
EXECUTION_SPEED = 0x1

_job = None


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
