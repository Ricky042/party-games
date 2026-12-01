"""The loop's trainer process (docs/az.md, S8): train.py's Trainer, told what to do over stdin and saying what
happened over stdout. A process of its own so that the loop can end it, restart it, or (S9) hold it still.

    python -m wolaz.learner --run <arm dir> --mode az|ppo [--model <dir>] [--options <json>] ...

One JSON object a line in: {"cmd": "ingest"} | {"cmd": "cycle", "seconds": s} (AZ: take up, train, checkpoint, export)
| {"cmd": "iterate"} (PPO: take up, one iteration if the rows are there, export) | {"cmd": "interrupt"} (end the work
under way and any asked for before this) | {"cmd": "exit"}. The end of stdin is "exit".
Out, each line "@az " and an object: ready, ingested, cycled, iterated, alive (about every 10 s, from between training
steps too), error, bye. Everything else goes to stderr.

After each checkpoint the shards no checkpoint needs are deleted, about one in --archive-every kept in <run>/archive."""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import queue
import sys
import threading
import time
import traceback
from pathlib import Path

PREFIX = "@az "
ALIVE_SECS = 10.0


def archived(name: str, every: int) -> bool:
    """Whether a finished shard is one of those kept (by its name, so the same answer every time)."""
    return every > 0 and int(hashlib.sha256(name.encode()).hexdigest()[:8], 16) % every == 0


def clean(finished: list[Path], archive: Path, every: int, cap_mb: float) -> dict:
    """Delete the finished shards, move the sample into `archive`, and hold that to cap_mb (the oldest go)."""
    deleted = kept = 0
    for path in finished:
        try:
            if archived(path.name, every):
                archive.mkdir(parents=True, exist_ok=True)
                path.replace(archive / path.name)
                kept += 1
            else:
                path.unlink()
                deleted += 1
        except OSError:
            continue  # open for a moment: next time
    if archive.exists():
        files = sorted((p.stat().st_mtime_ns, p.name, p.stat().st_size, p) for p in archive.glob("*.wls2"))
        size = sum(f[2] for f in files)
        for _, _, n, p in files:
            if size <= cap_mb * 1024 * 1024:
                break
            p.unlink(missing_ok=True)
            size -= n
    return {"deleted": deleted, "archived": kept}


def own_stdin():
    """The commands' pipe under a handle of our own, with nothing (NUL) left as the standard input. On Windows a library
    that looks at the standard input while a thread waits to read it (numpy and CUDA do, as they load) waits as well, so
    the learner would stand still until its next command."""
    fd = os.dup(0)
    null = os.open(os.devnull, os.O_RDONLY)
    os.dup2(null, 0)
    os.close(null)
    if sys.platform == "win32":
        import ctypes
        import msvcrt

        k32 = ctypes.WinDLL("kernel32")
        k32.SetStdHandle.argtypes = [ctypes.c_uint32, ctypes.c_void_p]
        k32.SetStdHandle(0xFFFFFFF6, msvcrt.get_osfhandle(0))  # STD_INPUT_HANDLE
    return open(fd, "r", encoding="utf-8", errors="replace")


class Wire:
    """Commands in, events out. A thread reads stdin, so that "interrupt" is heard in the middle of the work."""

    def __init__(self):
        self.pipe = own_stdin()
        self.commands: queue.Queue = queue.Queue()
        self.asked = 0           # commands read
        self.interrupted = 0     # those up to this number are cut short
        self.leaving = False
        self.current = 0
        self.said = time.monotonic()
        threading.Thread(target=self._read, daemon=True).start()

    def _read(self):
        for line in self.pipe:
            try:
                c = json.loads(line)
                cmd = c["cmd"]
            except (ValueError, KeyError, TypeError):
                print(f"learner: not a command: {line[:200]!r}", file=sys.stderr, flush=True)
                continue
            if cmd == "interrupt":
                self.interrupted = self.asked
                continue
            if cmd == "exit":
                break
            self.asked += 1
            self.commands.put((self.asked, c))
        self.leaving = True
        self.commands.put((0, {"cmd": "exit"}))

    def send(self, kind: str, **what):
        self.said = time.monotonic()
        sys.stdout.write(PREFIX + json.dumps({"type": kind, **what}) + "\n")
        sys.stdout.flush()

    def should_stop(self) -> bool:
        if time.monotonic() - self.said >= ALIVE_SECS:
            self.send("alive", busy=True)
        return self.leaving or self.current <= self.interrupted


def brief(row: dict | None) -> dict | None:
    """What the loop shows of a metrics line."""
    if not row:
        return None
    keep = ("kind", "step", "steps", "rows_trained", "seconds", "rows_per_s", "window_rows", "total_rows", "ratio_used",
            "budget_rows", "waiting", "mean", "last", "fresh", "iteration", "rows", "lagged_share", "waiting_rows",
            "gpu_peak_mb", "since", "logp_error")
    return {k: row[k] for k in keep if k in row}


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="wolaz.learner")
    ap.add_argument("--run", type=Path, required=True)
    ap.add_argument("--mode", choices=("az", "ppo"), required=True)
    ap.add_argument("--model", type=Path)
    ap.add_argument("--options", default="{}")
    ap.add_argument("--threads", type=int, default=4)
    ap.add_argument("--device", default="auto")
    ap.add_argument("--archive-every", type=int, default=50)
    ap.add_argument("--archive-mb", type=float, default=500.0)
    a = ap.parse_args(argv)
    sys.stdout.reconfigure(newline="\n")
    wire = Wire()
    say = lambda m: print(f"{time.strftime('%Y-%m-%d %H:%M:%S')} {m}", file=sys.stderr, flush=True)
    trainer = None
    try:
        import torch

        from .train import Trainer

        torch.set_num_threads(a.threads)
        trainer = Trainer(a.run, model=a.model, mode=a.mode, options=json.loads(a.options), device=a.device, log=say)
        if a.model:
            trainer.save()  # a card table and rules taken up are in the checkpoint before anyone relies on them
        tidy = lambda: clean(trainer.finished(), a.run / "archive", a.archive_every, a.archive_mb)

        def now() -> dict:
            return {"step": trainer.step, "iteration": trainer.iteration, "waiting": trainer.waiting(),
                    "rows": trainer.totals["rows"]}

        wire.send("ready", export=str(trainer.export()), iteration_rows=trainer.cfg.iteration, device=str(trainer.device),
                  cleaned=tidy(), **now())
        while True:
            try:
                n, c = wire.commands.get(timeout=ALIVE_SECS)
            except queue.Empty:
                wire.send("alive", busy=False)
                continue
            wire.current = n
            cmd = c["cmd"]
            if cmd == "exit":
                break
            t0 = time.monotonic()
            if cmd == "ingest":
                got = trainer.ingest()
                wire.send("ingested", ingest=got, **now())
            elif cmd == "cycle":
                got = trainer.ingest()
                row = trainer.train(seconds=c.get("seconds"), should_stop=wire.should_stop)
                out = trainer.export()
                wire.send("cycled", ingest=got, line=brief(row), export=str(out), cleaned=tidy(),
                          took=round(time.monotonic() - t0, 2), **now())
            elif cmd == "iterate":
                got = trainer.ingest()
                done = trainer.train(max_iterations=1, should_stop=wire.should_stop)
                lines = done["iterations"]
                out = trainer.export()
                wire.send("iterated", ingest=got, line=brief(lines[-1]) if lines else None, made=len(lines),
                          why=done.get("waiting"), export=str(out), cleaned=tidy(), took=round(time.monotonic() - t0, 2),
                          **now())
            else:
                say(f"no such command: {cmd}")
        wire.send("bye")
        return 0
    except BaseException as e:
        traceback.print_exc()
        wire.send("error", error=f"{type(e).__name__}: {str(e)[:400]}")
        return 1
    finally:
        if trainer is not None:
            trainer.close()


if __name__ == "__main__":
    sys.exit(main())
