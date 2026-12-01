"""What the loop asks Windows (docs/az.md, S8): which processes are its own (the job object wolml.procs makes, so
every child and theirs), ending one of them with everything it started, keeping them at full speed, and how much memory
there is. Elsewhere it answers nothing."""
from __future__ import annotations

import os
import subprocess
import sys

from wolml import procs

PROCESS_SET_INFORMATION = 0x0200
PROCESS_QUERY_LIMITED_INFORMATION = 0x1000
JOB_BASIC_ACCOUNTING = 1
JOB_PROCESS_ID_LIST = 3
JOB_EXTENDED_LIMITS = 9
KILL_ON_JOB_CLOSE = 0x2000
CREATE_SUSPENDED = 0x0004
WINDOWS = sys.platform == "win32"


def spawn(args: list, tree: bool = False, **kw) -> subprocess.Popen:
    """procs.spawn (a child that is in this process's job, and so ends with it), made held still until it is in. Windows
    refuses a process that has already ended, as a quick git can have, and one that ran first could have started a child
    of its own outside the job. With `tree` it also gets a job of its own inside ours, so that it and everything it
    starts can be listed (tree_pids) and ended together (kill_tree, close_tree)."""
    if not WINDOWS:
        return procs.spawn(args, **kw)
    kw["creationflags"] = kw.get("creationflags", 0) | CREATE_SUSPENDED
    p = procs.spawn(args, **kw)
    ctypes, wintypes, k32 = _libs()
    try:
        if tree:
            p.tree = _new_job()
            if not k32.AssignProcessToJobObject(p.tree, int(p._handle)):
                raise ctypes.WinError(ctypes.get_last_error())
        ntdll = ctypes.WinDLL("ntdll")
        ntdll.NtResumeProcess.argtypes = [wintypes.HANDLE]
        status = ntdll.NtResumeProcess(int(p._handle))
        if status != 0:
            raise OSError(f"{args[0]} could not be started (NtResumeProcess {status & 0xffffffff:#x})")
    except BaseException:
        p.kill()
        close_tree(p)
        raise
    return p


def end_if(pid: int, is_it) -> bool:
    """Ends process `pid` if `is_it(its command line)` says so. The process is held open from the question to the end, so
    that its number can't have come to mean another one."""
    if not WINDOWS:
        return False
    ctypes, wintypes, k32 = _libs()

    class TEXT(ctypes.Structure):  # UNICODE_STRING, the text following it
        _fields_ = [("length", wintypes.USHORT), ("room", wintypes.USHORT), ("at", ctypes.c_void_p)]

    nt = ctypes.WinDLL("ntdll")
    nt.NtQueryInformationProcess.argtypes = [wintypes.HANDLE, ctypes.c_int, ctypes.c_void_p, wintypes.ULONG,
                                             ctypes.c_void_p]
    k32.TerminateProcess.argtypes = [wintypes.HANDLE, wintypes.UINT]
    h = k32.OpenProcess(0x0001 | 0x1000, False, pid)  # to end it, and to ask about it
    if not h:
        return False
    try:
        room = ctypes.create_string_buffer(1 << 16)
        if nt.NtQueryInformationProcess(h, 60, room, len(room), None) != 0:  # its command line
            return False
        said = TEXT.from_buffer(room)
        command = ctypes.wstring_at(said.at, said.length // 2) if said.at else ""
        return bool(is_it(command) and k32.TerminateProcess(h, 1))
    finally:
        k32.CloseHandle(h)


def _new_job() -> int:
    """A job that ends what is in it when its handle is closed (as procs makes for the whole of a process)."""
    ctypes, wintypes, k32 = _libs()

    class BASIC(ctypes.Structure):
        _fields_ = [("PerProcessUserTimeLimit", ctypes.c_int64), ("PerJobUserTimeLimit", ctypes.c_int64),
                    ("LimitFlags", wintypes.DWORD), ("MinimumWorkingSetSize", ctypes.c_size_t),
                    ("MaximumWorkingSetSize", ctypes.c_size_t), ("ActiveProcessLimit", wintypes.DWORD),
                    ("Affinity", ctypes.c_size_t), ("PriorityClass", wintypes.DWORD),
                    ("SchedulingClass", wintypes.DWORD)]

    class EXTENDED(ctypes.Structure):
        _fields_ = [("Basic", BASIC), ("Io", ctypes.c_uint64 * 6), ("ProcessMemoryLimit", ctypes.c_size_t),
                    ("JobMemoryLimit", ctypes.c_size_t), ("PeakProcessMemoryUsed", ctypes.c_size_t),
                    ("PeakJobMemoryUsed", ctypes.c_size_t)]

    job = k32.CreateJobObjectW(None, None)
    if not job:
        raise ctypes.WinError(ctypes.get_last_error())
    info = EXTENDED()
    info.Basic.LimitFlags = KILL_ON_JOB_CLOSE
    if not k32.SetInformationJobObject(job, JOB_EXTENDED_LIMITS, ctypes.byref(info), ctypes.sizeof(info)):
        err = ctypes.get_last_error()
        k32.CloseHandle(job)
        raise ctypes.WinError(err)
    return job


def kill_tree(p: subprocess.Popen, wait: float = 30):
    """End a child and, if it was spawned with `tree`, everything it started, whether or not it still lives itself."""
    job = getattr(p, "tree", None)
    if job:
        _libs()[2].TerminateJobObject(job, 1)
    elif p.poll() is None:
        p.kill()
    try:
        p.wait(wait)
    except subprocess.TimeoutExpired:
        pass


def close_tree(p: subprocess.Popen):
    """Let the child's job go: whatever it left behind ends."""
    job = getattr(p, "tree", None)
    if job:
        p.tree = None
        _libs()[2].CloseHandle(job)


def _libs():
    import ctypes
    from ctypes import wintypes

    k32 = ctypes.WinDLL("kernel32", use_last_error=True)
    k32.OpenProcess.restype = wintypes.HANDLE
    k32.OpenProcess.argtypes = [wintypes.DWORD, wintypes.BOOL, wintypes.DWORD]
    k32.CloseHandle.argtypes = [wintypes.HANDLE]
    k32.QueryInformationJobObject.argtypes = [wintypes.HANDLE, ctypes.c_int, ctypes.c_void_p, wintypes.DWORD,
                                              ctypes.c_void_p]
    k32.K32GetProcessMemoryInfo.argtypes = [wintypes.HANDLE, ctypes.c_void_p, wintypes.DWORD]
    k32.CreateJobObjectW.restype = wintypes.HANDLE
    k32.CreateJobObjectW.argtypes = [ctypes.c_void_p, wintypes.LPCWSTR]
    k32.SetInformationJobObject.argtypes = [wintypes.HANDLE, ctypes.c_int, ctypes.c_void_p, wintypes.DWORD]
    k32.AssignProcessToJobObject.argtypes = [wintypes.HANDLE, wintypes.HANDLE]
    k32.TerminateJobObject.argtypes = [wintypes.HANDLE, wintypes.UINT]
    return ctypes, wintypes, k32


def _in_job(job: int, room: int = 1024) -> list[int]:
    ctypes, wintypes, k32 = _libs()

    class LIST(ctypes.Structure):
        _fields_ = [("assigned", wintypes.DWORD), ("listed", wintypes.DWORD), ("ids", ctypes.c_size_t * room)]

    got = LIST()
    if not k32.QueryInformationJobObject(job, JOB_PROCESS_ID_LIST, ctypes.byref(got), ctypes.sizeof(got), None):
        return []
    return [int(got.ids[i]) for i in range(min(got.listed, room))]


def job_pids() -> list[int]:
    """The processes in this one's job: what it spawned and everything those started. This process itself
    is not in it."""
    if not WINDOWS or procs._job is None:
        return []
    return _in_job(procs._job[1])


def tree_pids(p: subprocess.Popen) -> list[int]:
    """A `tree` child and everything it started that is still there."""
    job = getattr(p, "tree", None)
    return _in_job(job) if WINDOWS and job else []


def cpu_seconds() -> float:
    """The processor time this process and its job have had, those that have ended included."""
    if not WINDOWS:
        return 0.0
    ctypes, wintypes, k32 = _libs()

    class ACCOUNTING(ctypes.Structure):
        _fields_ = [("user", ctypes.c_int64), ("kernel", ctypes.c_int64), ("period_user", ctypes.c_int64),
                    ("period_kernel", ctypes.c_int64), ("faults", wintypes.DWORD), ("processes", wintypes.DWORD),
                    ("active", wintypes.DWORD), ("terminated", wintypes.DWORD)]

    total = 0.0
    if procs._job is not None:
        a = ACCOUNTING()
        if k32.QueryInformationJobObject(procs._job[1], JOB_BASIC_ACCOUNTING, ctypes.byref(a), ctypes.sizeof(a), None):
            total += (a.user + a.kernel) / 1e7
    t = os.times()
    return total + t.user + t.system


def full_speed(pids) -> list[int]:
    """Opt each out of Windows power throttling; the ones it was done for."""
    if not WINDOWS:
        return []
    _, _, k32 = _libs()
    done = []
    for pid in pids:
        h = k32.OpenProcess(PROCESS_SET_INFORMATION | PROCESS_QUERY_LIMITED_INFORMATION, False, pid)
        if not h:
            continue  # gone already
        try:
            if procs.full_speed(h):
                done.append(pid)
        finally:
            k32.CloseHandle(h)
    return done


def rss(pids) -> int:
    """The resident memory of those processes together, in bytes."""
    if not WINDOWS:
        return 0
    ctypes, wintypes, k32 = _libs()

    class COUNTERS(ctypes.Structure):
        _fields_ = [("cb", wintypes.DWORD), ("PageFaultCount", wintypes.DWORD)] + [
            (n, ctypes.c_size_t) for n in ("PeakWorkingSetSize", "WorkingSetSize", "QuotaPeakPagedPoolUsage",
                                           "QuotaPagedPoolUsage", "QuotaPeakNonPagedPoolUsage",
                                           "QuotaNonPagedPoolUsage", "PagefileUsage", "PeakPagefileUsage")]

    total = 0
    for pid in pids:
        h = k32.OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, False, pid)
        if not h:
            continue
        try:
            c = COUNTERS()
            c.cb = ctypes.sizeof(c)
            if k32.K32GetProcessMemoryInfo(h, ctypes.byref(c), c.cb):
                total += c.WorkingSetSize
        finally:
            k32.CloseHandle(h)
    return total


def memory() -> tuple[int, int]:
    """(all the RAM, the RAM free), in bytes."""
    if not WINDOWS:
        return 0, 0
    ctypes, wintypes, k32 = _libs()

    class STATUS(ctypes.Structure):
        _fields_ = [("length", wintypes.DWORD), ("load", wintypes.DWORD)] + [
            (n, ctypes.c_uint64) for n in ("total", "free", "total_page", "free_page", "total_virtual",
                                           "free_virtual", "free_extended")]

    s = STATUS()
    s.length = ctypes.sizeof(s)
    if not k32.GlobalMemoryStatusEx(ctypes.byref(s)):
        return 0, 0
    return int(s.total), int(s.free)
