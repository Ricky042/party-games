"""What lets a run be left alone (docs/ml.md "Leaving a run"): writes that are whole or not at all, checkpoints with
older copies to fall back on, thinning of old snapshots and rotation of long logs. Needs neither torch nor a GPU."""
from __future__ import annotations

import io
import json
import os
import pickle
import shutil
import struct
import time
import zipfile
from pathlib import Path

# what torch says, in a RuntimeError, about a file whose contents are wrong
DAMAGE = ("pytorchstreamreader", "inline_container", "hasrecord", "magic number", "corrupt", "unexpected eof", "zip archive", "central directory")


class Paused(Exception):
    """The PAUSE file was found: the run ends cleanly, to be resumed."""


def read_jsonl(path: Path) -> list[dict]:
    """The rows of a .jsonl file, a line cut short left out; none when there's no file."""
    if not path.exists():
        return []
    rows = []
    for line in path.read_text(encoding="utf-8", errors="replace").splitlines():
        try:
            rows.append(json.loads(line))
        except ValueError:
            continue
    return rows


def write_atomic(path: Path, data: bytes | str):
    """The file holds the old contents or the new, never half of either, even if the power goes."""
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(path.name + ".tmp")
    with open(tmp, "wb") as f:
        f.write(data.encode() if isinstance(data, str) else data)
        f.flush()
        os.fsync(f.fileno())  # on the disk before it takes the old file's name
    replace(tmp, path)


def replace(old: Path, new: Path):
    for attempt in range(20):
        try:
            os.replace(old, new)
            return
        except PermissionError:  # someone has it open for a moment (Windows)
            time.sleep(0.25)
    os.replace(old, new)


def copy_atomic(src: Path, dst: Path):
    """A copy that is whole or not there."""
    write_atomic(dst, Path(src).read_bytes())


def save_ckpt(run: Path, k: int, blob: bytes, every: int = 50, keep: int = 4):
    """ckpt/latest.pt, and every `every` iterations a copy ckpt/i{k}.pt as well, the newest `keep` of them kept."""
    d = run / "ckpt"
    write_atomic(d / "latest.pt", blob)
    if every > 0 and k > 0 and k % every == 0:
        write_atomic(d / f"i{k:05d}.pt", blob)
        for old in sorted(d.glob("i*.pt"))[: -max(1, keep)]:
            old.unlink(missing_ok=True)


def damaged(e: BaseException) -> bool:
    """Whether `e`, raised while parsing a checkpoint already read into memory, says the file's contents are wrong (and
    not that the machine couldn't do it just now)."""
    if isinstance(e, (OSError, MemoryError)):
        return False
    if isinstance(e, RuntimeError):
        said = str(e).lower()
        return "memory" not in said and "alloc" not in said and any(s in said for s in DAMAGE)
    return isinstance(e, (pickle.UnpicklingError, zipfile.BadZipFile, struct.error, EOFError, ValueError, KeyError, IndexError))


def read_ckpt(path: Path, load, log, tries: int, wait: float):
    """`load` of the file's bytes, tried a few times: a locked file or short memory usually passes."""
    for attempt in range(1, tries + 1):
        try:
            return load(io.BytesIO(path.read_bytes()))
        except Exception as e:
            if attempt == tries:
                raise
            log(f"checkpoint {path.name}, try {attempt}: {type(e).__name__}: {str(e)[:200]}")
            time.sleep(wait * attempt)


def load_ckpt(run: Path, load, log=print, tries: int = 5, wait: float = 2.0):
    """(what `load(file)` read, that file's path) from ckpt/latest.pt, else from the newest backup that is whole. Only a
    damaged file is passed over (and, once an older one has opened, renamed to <name>.bad-<time>, never written over);
    any other error that stays after `tries` is raised, with nothing changed. None when the run has no checkpoint at
    all; raises when it has some and all are damaged (starting again from nothing would lose the run)."""
    d = run / "ckpt"
    paths = [p for p in [d / "latest.pt", *sorted(d.glob("i*.pt"), reverse=True)] if p.exists()]
    errors, bad = [], []
    for p in paths:
        try:
            got = read_ckpt(p, load, log, tries, wait)
        except Exception as e:
            if not damaged(e):
                log(f"checkpoint {p.name} can't be read ({type(e).__name__}), which doesn't say it is damaged: nothing changed")
                raise
            errors.append(f"{p.name}: {type(e).__name__}: {str(e)[:200]}")
            bad.append(p)
            log(f"checkpoint {errors[-1]}")
            continue
        stamp = time.strftime("%Y%m%d-%H%M%S")
        for b in bad:
            aside = b.with_name(f"{b.name}.bad-{stamp}")
            replace(b, aside)
            log(f"damaged checkpoint kept as {aside.name}")
        if p.name != "latest.pt":
            log(f"falling back to the older checkpoint {p.name}")
        return got, p
    if paths:
        raise RuntimeError(f"no checkpoint of {run.name} opens: {'; '.join(errors)}")
    return None


def rewind_metrics(run: Path, k: int) -> dict:
    """On taking a run up at the checkpoint of iteration `k` (an older one after a fall back, or the latest after a kill):
    the rows of metrics.jsonl for iterations k and later (their training isn't in it) move to metrics.lost.jsonl.
    Returns the run's totals as the rows that stay add up (nothing, with no metrics.jsonl to go by)."""
    path = run / "metrics.jsonl"
    if not path.exists():
        return {}
    totals = {"decisions": 0, "games": 0, "seconds": 0.0}
    kept: dict[int, tuple[str, dict]] = {}
    lost: list[str] = []
    for line in path.read_text(encoding="utf-8", errors="replace").splitlines():
        try:
            row = json.loads(line)
            i = int(row["iteration"])
        except (ValueError, KeyError, TypeError):  # a line cut short
            lost.append(line)
            continue
        if i >= k:
            lost.append(line)
        else:
            kept[i] = (line, row)
    if lost:
        with open(run / "metrics.lost.jsonl", "a", encoding="utf-8") as f:
            f.write("".join(line + "\n" for line in lost))
    write_atomic(path, "".join(line + "\n" for line, _ in kept.values()))
    for _, row in kept.values():
        for key in totals:
            totals[key] += row.get(key, 0)
    return totals


def rewind(run: Path, k: int) -> list[str]:
    """After falling back to the checkpoint of iteration `k`: forget what the run wrote after it (weights, games,
    tests, snapshots and checkpoints of later iterations), which would otherwise be taken for finished work, outlive
    the new files in the clean-up (it keeps the highest numbers), or, a snapshot, be sat down as the learner's recent
    past. Champions stay: each passed its tests, and the newest is still the one to beat."""
    gone: list[Path] = []
    for folder, pattern, number in (("learner", "i*.bin", lambda p: p.stem[1:]), ("ckpt", "i*.pt", lambda p: p.stem[1:]),
                                    ("iter", "*", lambda p: p.name.split(".")[0]), ("eval", "*", lambda p: p.name), ("snap", "i*.bin", lambda p: p.stem[1:])):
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


def rewind_yardstick(run: Path, k: int) -> int:
    """After falling back to the checkpoint of iteration `k`: the learner's yardstick rows of later iterations measured
    weights the run no longer has behind it, and move to yardstick.lost.jsonl. Champions' rows stay with their champions,
    and the learner's row of k itself measured exactly the weights gone back to."""
    path = run / "yardstick.jsonl"
    rows = read_jsonl(path)
    lost = [r for r in rows if r.get("who") == "learner" and r.get("iteration", 0) > k]
    if lost:
        with open(run / "yardstick.lost.jsonl", "a", encoding="utf-8") as f:
            f.write("".join(json.dumps(r) + "\n" for r in lost))
        write_atomic(path, "".join(json.dumps(r) + "\n" for r in rows if r not in lost))
    return len(lost)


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
