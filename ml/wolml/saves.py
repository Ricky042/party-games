"""What lets a run be left alone (docs/ml.md "Leaving a run"): writes that are whole or not at all, checkpoints with
older copies to fall back on, thinning of old snapshots and rotation of long logs. Needs neither torch nor a GPU."""
from __future__ import annotations

import os
import shutil
import time
from pathlib import Path


def write_atomic(path: Path, data: bytes | str):
    """The file holds the old contents or the new, never half of either, even if the power goes."""
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(path.name + ".tmp")
    with open(tmp, "wb") as f:
        f.write(data.encode() if isinstance(data, str) else data)
        f.flush()
        os.fsync(f.fileno())  # on the disk before it takes the old file's name
    for attempt in range(20):
        try:
            os.replace(tmp, path)
            return
        except PermissionError:  # someone has it open for a moment (Windows)
            time.sleep(0.25)
    os.replace(tmp, path)


def save_ckpt(run: Path, k: int, blob: bytes, every: int = 50, keep: int = 4):
    """ckpt/latest.pt, and every `every` iterations a copy ckpt/i{k}.pt as well, the newest `keep` of them kept."""
    d = run / "ckpt"
    write_atomic(d / "latest.pt", blob)
    if every > 0 and k > 0 and k % every == 0:
        write_atomic(d / f"i{k:05d}.pt", blob)
        for old in sorted(d.glob("i*.pt"))[: -max(1, keep)]:
            old.unlink(missing_ok=True)


def load_ckpt(run: Path, load, log=print):
    """(what `load(path)` read, that path) from ckpt/latest.pt, else from the newest backup that opens. None when the run
    has no checkpoint at all; raises when it has some and none opens (starting again from nothing would lose the run)."""
    d = run / "ckpt"
    paths = [p for p in [d / "latest.pt", *sorted(d.glob("i*.pt"), reverse=True)] if p.exists()]
    errors = []
    for p in paths:
        try:
            got = load(p)
        except Exception as e:
            errors.append(f"{p.name}: {type(e).__name__}: {str(e)[:200]}")
            log(f"checkpoint {errors[-1]}")
            continue
        if p.name != "latest.pt":
            log(f"falling back to the older checkpoint {p.name}")
        return got, p
    if paths:
        raise RuntimeError(f"no checkpoint of {run.name} opens: {'; '.join(errors)}")
    return None


def rewind(run: Path, k: int) -> list[str]:
    """After falling back to the checkpoint of iteration `k`: forget what the run wrote after it (weights, games,
    tests and checkpoints of later iterations), which would otherwise be taken for finished work, or outlive the new
    files in the clean-up (it keeps the highest numbers). Snapshots stay: they are real earlier selves. Champions stay."""
    gone: list[Path] = []
    for folder, pattern, number in (("learner", "i*.bin", lambda p: p.stem[1:]), ("ckpt", "i*.pt", lambda p: p.stem[1:]),
                                    ("iter", "*", lambda p: p.name.split(".")[0]), ("eval", "*", lambda p: p.name)):
        d = run / folder
        for p in sorted(d.glob(pattern)) if d.exists() else []:
            n = number(p)
            if n.isdigit() and int(n) > k:
                gone.append(p)
    for p in gone:
        if p.is_dir():
            shutil.rmtree(p, ignore_errors=True)
        else:
            p.unlink(missing_ok=True)
    return [p.relative_to(run).as_posix() for p in gone]


def thin_snaps(snap_dir: Path, now: int, recent: int = 300, old_every: int = 100) -> list[Path]:
    """Keep every snapshot of the last `recent` iterations, and of the older ones the first of each `old_every`."""
    blocks: set[int] = set()
    gone = []
    for p in sorted(snap_dir.glob("i*.bin")):
        k = int(p.stem[1:])
        if k > now - recent:
            continue
        block = k // max(1, old_every)
        if block in blocks:
            p.unlink(missing_ok=True)
            gone.append(p)
        else:
            blocks.add(block)
    return gone


def rotate_log(path: Path, max_mb: float = 50) -> bool:
    """A log over `max_mb` becomes <name>.1, in place of the one before. Left alone while someone holds it."""
    try:
        if path.stat().st_size <= max_mb * 1024 * 1024:
            return False
        os.replace(path, path.with_name(path.name + ".1"))
        return True
    except OSError:
        return False
