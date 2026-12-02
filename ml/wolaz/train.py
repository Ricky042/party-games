"""The trainer (docs/az.md, S7): it takes up a run's new shards, trains as far as the data's budget goes, keeps a
checkpoint and writes the net as a model directory the actors load.

    python -m wolaz.train --run <dir> [--model <dir>] [--mode az|ppo] [--steps N] [--iterations N] [--seconds N]
                          [--state <dir>] [--device auto|cpu|cuda] [--threads N] [--no-export] [--<option> <value> ...]

(from ml/). The run directory is the actors' --out: its shards/ are read. The trainer's own files lie in --state
(<run>/train): ckpt/, models/step-<n>/, metrics.jsonl, league.lock. A trainer from nothing needs --model (a model
directory; random weights are made by the TypeScript side: modeltool.ts) and a mode (az); one that has a checkpoint goes
on from it, and --model then only replaces the card table and the rules it trains under (after a warm start of that
model: modeltool.ts warm). Options are Config's fields (--help lists them); one given on a later start replaces the saved
one.

As a class (the S8 loop):

    t = Trainer(run, model=first_model, mode="az")       # or just Trainer(run) when there is a checkpoint
    t.cycle(seconds=600, should_stop=user_is_back)       # ingest, train, checkpoint, export: {"ingest", "train", "model"}
    for path in t.finished(): path.unlink()              # shards no checkpoint needs any more
    t.close()
"""
from __future__ import annotations

import argparse
import contextlib
import copy
import hashlib
import io
import json
import queue
import shutil
import sys
import threading
import time
from dataclasses import asdict, dataclass, fields
from pathlib import Path

import numpy as np
import torch

from wolml import procs, saves  # read only: whole-or-not writes, checkpoints with older copies, the folder's lock

from . import losses
from .model import AzNet, Meta, cards_of
from .plan import Worked
from .replay import Part, Replay, to_torch, window_target
from .shards import check, read_columns

FORMAT = 1
MODES = ("az", "ppo")


@dataclass
class Config:
    """AZ's defaults; PPO_DEFAULTS says where PPO's differ. docs/az.md "S7 as built" gives the reasons."""
    mode: str = "az"
    seed: int = 1               # of the batches drawn
    batch: int = 1024
    lr: float = 6e-4
    warmup: int = 100           # steps over which the learning rate rises from nothing
    weight_decay: float = 1e-4  # on the matrices and the last vector only
    clip: float = 5.0           # the gradient's norm
    # the losses' weights
    policy: float = 1.0
    value: float = 1.0
    vp: float = 0.1
    turns: float = 0.05
    beaten: float = 0.05
    # the value head memorises whole games unless only a few of a batch's rows teach it (docs/az.md, "Value-head fix")
    value_rows: float = 1 / 32  # the share of a batch's rows the value (and side) losses count; 1 = all, the old way
    value_smooth: float = 0.1   # the value target mixed with an equal share of the seats present; 0 = the old way
    side_subset: int = 0        # 1: the side heads (vp, turns, beaten) count the same rows as the value; 0: all of them (held out better)
    # AZ: the window and the budget
    ratio: float = 4.0          # times each new row is trained on, on average
    window: int = 3_000_000     # rows at most
    window_base: int = 250_000  # up to here the window holds every row; past it it grows more slowly (window_target)
    window_alpha: float = 0.75
    window_beta: float = 0.4
    min_window: int = 50_000    # no training before the window holds this many rows
    min_shards: int = 8         # from this many shards
    # PPO
    iteration: int = 900_000    # rows an iteration takes (whole shards, at least this)
    pending: int = 1_200_000    # rows kept waiting at most (about 1.2 KB each); the oldest shards go first
    epochs: int = 1             # passes over them: a second pass memorised the games' results
    eps: float = 0.2
    ent: float = 0.002
    lam_turn: float = 0.85
    lam_step: float = 1.0
    kl_stop: float = 0.015
    is_clip: float = 2.0        # the most a move made by older weights can weigh
    # the machine
    memory: float = 0.6         # the share of the GPU's memory PyTorch may take
    fresh_rows: int = 8192      # new rows measured before they are trained on
    ckpt_secs: float = 600.0    # a checkpoint at least this often while training (and at the end of every call)
    backup_every: int = 6       # every such checkpoint is also kept as a copy,
    keep: int = 4               # the newest this many of them


PPO_DEFAULTS = {"batch": 4096, "lr": 1e-4, "warmup": 0, "weight_decay": 1e-5, "clip": 0.5, "value": 0.5, "value_rows": 1 / 16}


def defaults(mode: str) -> Config:
    if mode not in MODES:
        raise ValueError(f"mode {mode!r}: it is az or ppo")
    return Config(mode=mode, **(PPO_DEFAULTS if mode == "ppo" else {}))


def optimiser(net: AzNet, cfg: Config) -> torch.optim.AdamW:
    """AdamW, with weight decay on the matrices and the policy's last vector; none on gains and biases."""
    decay, plain = [], []
    for name, p in net.named_parameters():
        (decay if p.ndim >= 2 or name == "wo" else plain).append(p)
    return torch.optim.AdamW([{"params": decay, "weight_decay": cfg.weight_decay},
                              {"params": plain, "weight_decay": 0.0}], lr=cfg.lr)


def prefetch(make, count: int, depth: int = 4):
    """make(0), make(1), ... make(count - 1), made on another thread, a few ahead."""
    q: queue.Queue = queue.Queue(depth)
    stop = threading.Event()

    def put(item):
        while not stop.is_set():
            try:
                q.put(item, timeout=0.1)
                return
            except queue.Full:
                pass

    def work():
        try:
            for i in range(count):
                if stop.is_set():
                    return
                put((None, make(i)))
        except BaseException as e:  # handed to the reader
            put((e, None))

    thread = threading.Thread(target=work, daemon=True)
    thread.start()
    try:
        for _ in range(count):
            error, item = q.get()
            if error is not None:
                raise error
            yield item
    finally:
        stop.set()
        thread.join()


VP_AT = 5  # where a seat's victory points stand among its inputs (scaled by 1/20)
LEAD_BETAS = np.concatenate([[0.0], np.geomspace(0.003, 3.0, 40)])


def vp_lead_error(lead) -> float | None:
    """The value cross-entropy of a plain rule on the same rows: each seat's share is softmax(beta * its victory points),
    with the one beta per player count that fits these rows best (one number each, so hardly fitted to them). The bar a
    value head has to clear to be worth more than the score on the table."""
    if not lead:
        return None
    vp, target, players = (np.concatenate(x) for x in zip(*lead))
    total = 0.0
    for p in np.unique(players):
        m = players == p
        x, y = vp[m][:, :p].astype(np.float64), target[m][:, :p].astype(np.float64)
        best = None
        for b in LEAD_BETAS:
            z = b * x
            z = z - z.max(axis=1, keepdims=True)
            ce = -(y * (z - np.log(np.exp(z).sum(axis=1, keepdims=True)))).sum()
            best = ce if best is None else min(best, ce)
        total += best
    return float(total / len(players))


class Measured:
    """How the net does on rows before it has trained on them: the value head against the trivial answer (every seat an
    equal share), and for searched rows the policy's distance from the search's target."""

    def __init__(self):
        self.rows = 0
        self.sums = None
        self.games: set[tuple[int, int]] = set()
        self.lead: list[tuple[np.ndarray, np.ndarray, np.ndarray]] = []  # per batch: VP, target, players (for the VP-lead rule)

    def add(self, c: dict, batch, t: dict, logits: torch.Tensor, value: torch.Tensor):
        n = len(t["chosen"])
        players = batch.players.to(torch.float32)
        there = torch.arange(value.shape[1], device=value.device)[None, :] < batch.players[:, None]
        target = t["value"].masked_fill(~there, 0)
        ce = -(target * torch.log_softmax(value, dim=1)).sum(dim=1)
        own = torch.softmax(value, dim=1)[:, 0]
        row = [ce.sum(), torch.log(players).sum(), (own - target[:, 0]).square().sum(), (1 / players - target[:, 0]).square().sum()]
        if "pi" in t:
            lp = losses.segment_log_softmax(logits, batch.opt_b, n)
            pi = t["pi"]
            row.append((torch.xlogy(pi, pi) - pi * lp).sum())
        s = torch.stack(row).double()
        self.sums = s if self.sums is None else self.sums + s
        self.rows += n
        self.games.update(zip(c["shard"].tolist(), c["game"].tolist()))
        seats = value.shape[1]
        vp = batch.seat.reshape(len(players), seats, -1)[:, :, VP_AT] * 20
        self.lead.append((vp.float().cpu().numpy(), target.float().cpu().numpy(), batch.players.cpu().numpy()))

    def report(self) -> dict | None:
        if not self.rows:
            return None
        s = (self.sums / self.rows).tolist()
        out = {"rows": self.rows, "games": len(self.games), "value_ce": s[0], "value_ce_trivial": s[1],
               "share_mse": s[2], "share_mse_trivial": s[3]}
        if len(s) > 4:
            out["kl"] = s[4]
        out["value_ce_vplead"] = vp_lead_error(self.lead)
        return out


@dataclass
class Waiting:
    """A shard whose rows wait for PPO."""
    name: str
    id: int
    weights: str
    part: Part

    def entry(self) -> dict:
        return {"name": self.name, "id": self.id, "rows": self.part.n, "dead": 0, "weights": self.weights}


def refuse_old(path: Path) -> Path:
    if any(p.lower() == "sim-out" for p in path.resolve().parts):
        raise ValueError(f"{path}: sim-out/ belongs to the old training runs")
    return path


class Trainer:
    """One run's learner. It holds the state folder's lock from the start to close()."""

    def __init__(self, run: Path | str, state: Path | str | None = None, model: Path | str | None = None,
                 mode: str | None = None, options: dict | None = None, device: str = "auto", log=print):
        self.run_dir = refuse_old(Path(run))
        self.state = refuse_old(Path(state) if state else self.run_dir / "train")
        self.shard_dir = self.run_dir / "shards"
        self.log = log
        self.state.mkdir(parents=True, exist_ok=True)
        try:
            self.lock = procs.folder_lock(self.state)
        except procs.Held:
            raise RuntimeError(f"another trainer is running in {self.state}") from None
        try:
            self._open(Path(model) if model else None, mode, options or {}, device)
        except BaseException:
            self.lock.release()
            raise

    def close(self):
        self.lock.release()

    # ── starting and going on ──
    def _open(self, model: Path | None, mode: str | None, options: dict, device: str):
        got = saves.load_ckpt(self.state, lambda f: torch.load(f, map_location="cpu", weights_only=False), self.log)
        ck = got[0] if got else None
        names = {f.name for f in fields(Config)}
        if ck is None:
            if model is None:
                raise ValueError(f"{self.state} has no checkpoint: a start from nothing needs --model, a model directory "
                                 "(node model.mjs fresh --out <dir> makes one with random weights)")
            cfg = defaults(mode or "az")
        else:
            if ck.get("format") != FORMAT:
                raise ValueError(f"{self.state}: a checkpoint of format {ck.get('format')}, this trainer reads {FORMAT}")
            if mode and mode != ck["cfg"]["mode"]:
                raise ValueError(f"{self.state} trains by {ck['cfg']['mode']}; another mode needs another --state")
            cfg = defaults(ck["cfg"]["mode"])
            for k, v in ck["cfg"].items():
                if k in names:
                    setattr(cfg, k, v)
        unknown = set(options) - (names - {"mode"})
        if unknown:
            raise ValueError(f"no such option: {', '.join(sorted(unknown))}")
        for k, v in options.items():
            setattr(cfg, k, v)
        self.cfg = cfg

        # the manifest and the card table: the model's given now, else the ones the checkpoint keeps
        if model is not None:
            manifest = json.loads((model / "manifest.json").read_text())
            cards = (model / "cards.bin").read_bytes()
        else:
            manifest, cards = ck["manifest"], ck["cards"]
        self.meta = Meta.of(manifest, model or self.state)
        self.card_bytes = cards
        if ck is not None and self.meta.layout != ck["manifest"]["layout"]:
            raise ValueError(f"{model}: its net is not the checkpoint's")
        self.device = torch.device(("cuda" if torch.cuda.is_available() else "cpu") if device == "auto" else device)
        if self.device.type == "cuda":
            torch.cuda.set_per_process_memory_fraction(cfg.memory)
        self.net = AzNet(self.meta, cards_of(cards, self.meta, model or self.state))
        if ck is None:
            self.net.load_flat(np.fromfile(model / "weights.bin", dtype="<f4"))
        else:
            self.net.load_flat(ck["weights"].numpy())
        self.net.to(self.device)
        self.opt = optimiser(self.net, cfg)

        self.replay = Replay(self.meta)
        self.pending: list[Waiting] = []
        self.step = 0           # optimiser steps made
        self.saves_made = 0
        self.iteration = 0      # PPO iterations made
        self.calls = 0
        self.next_id = 0        # the number the next shard's rows carry
        self.credit = 0.0       # AZ: rows the data so far allows to be trained on,
        self.used = 0           # and rows trained on
        self.fresh = 0          # AZ: rows at the window's newest end not yet measured
        self.totals = {"shards": 0, "rows": 0, "refused": 0, "other_rules": 0, "damaged": 0, "dropped": 0}
        self.since: dict = {}   # the same, since the last line of metrics
        self.seen: set[str] = set()
        self._done: set[str] = set()
        self._saved_at = time.monotonic()
        # a card table or rules taken up from --model are not in any checkpoint yet
        self._dirty = ck is None or manifest != ck["manifest"] or cards != ck["cards"]
        if ck is None:
            return
        self.opt.load_state_dict(ck["opt"])
        for group, decay in zip(self.opt.param_groups, (cfg.weight_decay, 0.0)):
            group["weight_decay"] = decay
        for k in ("step", "saves_made", "iteration", "calls", "next_id", "credit", "used", "fresh"):
            setattr(self, k, ck[k])
        self.totals.update(ck["totals"])
        self.since = dict(ck["since"])
        self.seen = set(ck["seen"])
        self._restore(ck["shards"])
        self._done = set(ck["seen"]) - {e["name"] for e in ck["shards"]}

    def _restore(self, entries: list[dict]):
        """The window (or PPO's waiting rows) as the checkpoint had it, read again from the shards. A shard that is gone
        or damaged is left out with a word; one made under other rules or cards than now is left out, and what the budget
        still owed is forgotten with it."""
        changed = 0
        for e in entries:
            path = self.shard_dir / e["name"]
            for attempt in range(1, 6):
                got = self._read(path, e["id"])
                if got[0] != "later" or not path.exists():
                    break
                time.sleep(0.2 * attempt)  # someone has it open for a moment (Windows)
            if got[0] != "ok":
                if got[0] in ("refused", "other_rules"):
                    changed += e["rows"] - e["dead"]
                    self._count("other_rules" if got[0] == "other_rules" else "refused", 1)
                else:
                    self.log(f"shard {e['name']} of the window can't be read again ({got[1]}): its rows are left out")
                self._dirty = True
                continue
            part = got[1]
            if self.cfg.mode == "ppo":
                self.pending.append(Waiting(e["name"], e["id"], e["weights"], part))
            else:
                self.replay.add(part, e["name"], e["id"], e["weights"])
                if e["dead"]:
                    self.replay.drop_oldest(e["dead"])
        if changed:
            self.log(f"{changed} rows made under other rules or cards leave the window")
            self.credit = float(self.used)
            self._dirty = True
        self.fresh = min(self.fresh, len(self.replay))

    def _read(self, path: Path, sid: int) -> tuple:
        """("ok", part, weights), or ("refused" | "other_rules" | "damaged" | "later", why)."""
        try:
            header, cols = read_columns(path)
            try:
                check(header, self.meta)
            except ValueError as e:
                return "refused", str(e)
            sampled = "logp" in cols
            if sampled != (self.cfg.mode == "ppo"):
                return "refused", f"{'sampled' if sampled else 'searched'} rows, and this trainer is {self.cfg.mode}"
            # other rules, or an engine that plays a card otherwise (its fingerprint): either way, another game's rows
            for key, what in (("rulesHash", "rules"), ("engineHash", "engine")):
                theirs, ours = header["manifest"].get(key), self.meta.raw.get(key)
                if theirs is None or theirs != ours:
                    return "other_rules", f"{what} {theirs}, the model has {ours}"
            return "ok", Part.of_shard(header, cols, sid, self.meta), header["info"].get("weights", "")
        except OSError as e:
            return "later", f"{type(e).__name__}: {e}"
        except (ValueError, KeyError, TypeError, IndexError) as e:
            return "damaged", f"{type(e).__name__}: {str(e)[:200]}"

    def _count(self, what: str, n: int):
        self.totals[what] += n
        self.since[what] = self.since.get(what, 0) + n

    # ── the data ──
    def ingest(self) -> dict:
        """Take up the shards written since the last time, oldest first."""
        t0 = time.monotonic()
        found, present = [], set()
        for p in self.shard_dir.glob("*.wls2") if self.shard_dir.exists() else []:
            present.add(p.name)
            if p.name not in self.seen:
                try:
                    found.append((p.stat().st_mtime_ns, p.name, p))
                except OSError:
                    continue
        self.seen &= present  # a file that is gone never comes back
        self._done &= present
        out = {"shards": 0, "rows": 0, "refused": 0, "other_rules": 0, "damaged": 0, "later": 0}
        said: set[str] = set()
        for _, name, path in sorted(found):
            got = self._read(path, self.next_id)
            kind = got[0]
            if kind != "ok":
                out[kind] += 1
                if kind != "later":
                    self.seen.add(name)
                    self._count(kind, 1)
                    self._dirty = True
                if kind not in said:  # one example of each: a whole batch of the same says no more
                    said.add(kind)
                    self.log(f"shard {name} {kind.replace('_', ' ')}: {got[1]}")
                continue
            part, weights = got[1], got[2]
            if self.cfg.mode == "ppo":
                self.pending.append(Waiting(name, self.next_id, weights, part))
            else:
                self.replay.add(part, name, self.next_id, weights)
                self.fresh += part.n
                self.credit += self.cfg.ratio * part.n
            self.next_id += 1
            self.seen.add(name)
            self._count("shards", 1)
            self._count("rows", part.n)
            out["shards"] += 1
            out["rows"] += part.n
            self._dirty = True
            self._trim()  # as it goes: a long backlog never lies in memory whole
        c = self.cfg
        self._trim()
        if c.mode == "az":
            # what the window no longer holds can't be owed
            self.credit = min(self.credit, self.used + c.ratio * len(self.replay))
            self.fresh = min(self.fresh, len(self.replay))
        out["seconds"] = round(time.monotonic() - t0, 3)
        return out

    def _trim(self):
        """AZ: the window down to its size for the rows made so far (it grows more slowly than they do, so trimming on the
        way ends where trimming once at the end would). PPO: the oldest waiting shards past `pending` go."""
        c = self.cfg
        if c.mode == "az":
            self.replay.trim(window_target(self.totals["rows"], c.window_base, c.window_alpha, c.window_beta, c.window))
            return
        rows = sum(w.part.n for w in self.pending)
        while len(self.pending) > 1 and rows > c.pending:
            n = self.pending.pop(0).part.n
            rows -= n
            self._count("dropped", n)

    def waiting(self) -> int:
        """Rows that could be trained on now: AZ, what the budget still allows; PPO, the rows waiting."""
        if self.cfg.mode == "ppo":
            return sum(w.part.n for w in self.pending)
        c = self.cfg
        if len(self.replay) < c.min_window or len(self.replay.entries) < c.min_shards:
            return 0
        return max(0, int(self.credit - self.used))

    def finished(self) -> list[Path]:
        """Shard files the newest checkpoint no longer needs (its window has left them behind, or they were refused): the
        caller may delete them. A fall back to an older checkpoint goes on without them."""
        return [p for p in (self.shard_dir / n for n in sorted(self._done)) if p.exists()]

    # ── training ──
    def train(self, max_steps: int | None = None, seconds: float | None = None, should_stop=None,
              max_iterations: int | None = None) -> dict:
        """Train as far as the data allows, within the limits: AZ, steps up to the budget (max_steps); PPO, whole
        iterations while enough rows wait (max_iterations). should_stop() is asked between steps; a PPO iteration cut
        off is undone. A checkpoint is saved at the end. Returns what happened (AZ: the line written to metrics.jsonl;
        PPO: {"iterations": [its lines], ...})."""
        worked = Worked()  # `seconds` are of work: a hold in the middle doesn't use up the call's turn

        def stop() -> bool:
            return bool((seconds is not None and worked() >= seconds) or (should_stop and should_stop()))

        if self.device.type == "cuda":
            torch.cuda.reset_peak_memory_stats()
        self.net.train()
        try:
            out = self._train_az(max_steps, stop) if self.cfg.mode == "az" else self._train_ppo(max_iterations, stop)
        finally:
            self.opt.zero_grad(set_to_none=True)
            if self.device.type == "cuda":
                torch.cuda.empty_cache()
        if self._dirty:
            self.save()
        return out

    def _gpu(self) -> dict:
        if self.device.type != "cuda":
            return {}
        return {"gpu_peak_mb": round(torch.cuda.max_memory_allocated() / 2 ** 20),
                "gpu_reserved_mb": round(torch.cuda.max_memory_reserved() / 2 ** 20)}

    def _line(self, row: dict):
        with open(self.state / "metrics.jsonl", "a", encoding="utf-8") as f:
            f.write(json.dumps(row) + "\n")

    def _step(self, loss: torch.Tensor) -> torch.Tensor:
        """One step down `loss`; the gradient's norm before clipping. Raises, the weights untouched, if it isn't finite."""
        c = self.cfg
        lr = c.lr * (min(1.0, (self.step + 1) / c.warmup) if c.warmup > 0 else 1.0)
        for group in self.opt.param_groups:
            group["lr"] = lr
        self.opt.zero_grad(set_to_none=True)
        loss.backward()
        norm = torch.nn.utils.clip_grad_norm_(self.net.parameters(), c.clip, error_if_nonfinite=True)
        self.opt.step()
        self.step += 1
        self._dirty = True
        return norm

    @torch.no_grad()
    def measure(self, idx: np.ndarray | None = None, replay: Replay | None = None) -> dict | None:
        """The net on the rows `idx` of the window (all of them: None), nothing learnt (Measured)."""
        replay = replay or self.replay
        idx = np.arange(len(replay)) if idx is None else np.sort(idx)
        m = Measured()
        for at in range(0, len(idx), self.cfg.batch):
            c = replay.gather(idx[at:at + self.cfg.batch])
            batch, t = to_torch(c, self.device, self.meta)
            logits, value, _ = self.net(batch)
            m.add(c, batch, t, logits, value)
        return m.report()

    def _train_az(self, max_steps: int | None, stop) -> dict:
        c, replay = self.cfg, self.replay
        t0 = time.monotonic()
        fresh = None
        if self.fresh and c.fresh_rows:
            take = min(self.fresh, c.fresh_rows)
            pick = np.random.default_rng([c.seed, self.step, 1]).choice(self.fresh, take, replace=False)
            fresh = self.measure(len(replay) - self.fresh + pick)
            self.fresh = 0
            self._dirty = True
        why = None
        if len(replay) < c.min_window or len(replay.entries) < c.min_shards:
            n, why = 0, f"the window holds {len(replay)} rows in {len(replay.entries)} shards; training starts at {c.min_window} in {c.min_shards}"
        else:
            n = max(0, int((self.credit - self.used) // c.batch))
            if not n:
                why = "the budget is used up: it waits for new rows"
            if max_steps is not None and max_steps < n:
                n = max_steps
        first_step, size = self.step, len(replay)

        def make(i: int) -> dict:
            rng = np.random.default_rng([c.seed, first_step + i])
            return replay.gather(rng.integers(0, size, c.batch))

        stats, norms, distinct, biggest = [], [], [], []
        wait, started = 0.0, time.monotonic()
        with contextlib.closing(prefetch(make, 0 if stop() else n)) as batches:
            while True:
                asked = time.monotonic()
                got = next(batches, None)
                wait += time.monotonic() - asked
                if got is None:
                    break
                _, counts = np.unique(got["shard"], return_counts=True)
                distinct.append(len(counts))
                biggest.append(counts.max() / c.batch)
                batch, t = to_torch(got, self.device, self.meta)
                keep = losses.row_keep(c.batch, c.value_rows, [c.seed, self.step, 2])
                loss, s = losses.az(self.net, batch, t, c, keep)
                norms.append(self._step(loss).detach())
                stats.append(s)
                self.used += c.batch
                if time.monotonic() - self._saved_at >= c.ckpt_secs:
                    self.save()
                if stop():
                    break
        if self.device.type == "cuda":
            torch.cuda.synchronize()
        spent = time.monotonic() - started
        done = len(stats)
        row = {
            "kind": "az", "at": time.strftime("%Y-%m-%dT%H:%M:%S"), "step": self.step, "steps": done,
            "rows_trained": done * c.batch, "seconds": round(time.monotonic() - t0, 2),
            "rows_per_s": round(done * c.batch / spent) if done and spent > 0 else 0, "data_wait_s": round(wait, 2),
            "window_rows": len(replay), "window_shards": len(replay.entries),
            "window_mb": round(replay.nbytes() / 1e6, 1), "total_rows": self.totals["rows"],
            "ratio_used": round(self.used / max(1, self.totals["rows"]), 3), "budget_rows": max(0, int(self.credit - self.used)),
            "lr": self.opt.param_groups[0]["lr"], "since": self.since, **({"waiting": why} if why else {}),
        }
        if done:
            table = torch.stack(stats).double().cpu()
            norm = torch.stack(norms).double().cpu()
            edge = min(done, 20)
            named = lambda x: {k: round(v, 5) for k, v in zip(losses.AZ_STATS, x.tolist())}
            row.update({
                "mean": named(table.mean(0)), "first": named(table[:edge].mean(0)), "last": named(table[-edge:].mean(0)),
                "grad_norm": round(float(norm.mean()), 4), "grad_norm_max": round(float(norm.max()), 4),
                "grad_norm_last": round(float(norm[-edge:].mean()), 4),
                "clipped_share": round(float((norm > c.clip).double().mean()), 4),
                "shards_per_batch": round(float(np.mean(distinct)), 1), "largest_shard_share": round(float(np.max(biggest)), 4),
            })
        if fresh:
            row["fresh"] = fresh
        row.update(self._gpu())
        if done or fresh or self.since:
            self.calls += 1
            self.since = {}
            self._dirty = True
            self._line(row)
        return row

    def _train_ppo(self, max_iterations: int | None, stop) -> dict:
        c = self.cfg
        lines = []
        why = None
        while max_iterations is None or len(lines) < max_iterations:
            take, rows = [], 0
            for w in self.pending:
                if rows >= c.iteration:
                    break
                take.append(w)
                rows += w.part.n
            if rows < c.iteration:
                why = f"{rows} rows wait; an iteration takes {c.iteration}"
                break
            if stop():
                why = "stopped"
                break
            row = self._iteration(take, stop)
            if row is None:
                why = "stopped inside an iteration, which is undone"
                break
            del self.pending[:len(take)]
            self.iteration += 1
            self.calls += 1
            row.update({"iteration": self.iteration, "since": self.since,
                        "waiting_rows": sum(w.part.n for w in self.pending)})
            self.since = {}
            self.save()
            self._line(row)
            lines.append(row)
        return {"kind": "ppo", "iterations": lines, "step": self.step, "waiting_rows": sum(w.part.n for w in self.pending),
                **({"waiting": why} if why else {})}

    def _iteration(self, take: list[Waiting], stop) -> dict | None:
        """One PPO iteration over the shards `take`; None, nothing changed, if stop() cut it off."""
        c = self.cfg
        t0 = time.monotonic()
        rows = Replay(self.meta)
        for w in take:
            rows.add(w.part, w.name, w.id, w.weights)
        n = len(rows)
        # the pass before any update: each move's log odds and the value head's share for the acting seat
        old, v0 = np.zeros(n, dtype=np.float32), np.zeros(n, dtype=np.float32)
        held = Measured()
        with torch.no_grad():
            for at in range(0, n, c.batch):
                if stop():
                    return None
                got = rows.gather(np.arange(at, min(n, at + c.batch)))
                batch, t = to_torch(got, self.device, self.meta)
                logits, value, _ = self.net(batch)
                lp = losses.segment_log_softmax(logits, batch.opt_b, len(got["index"]))
                old[got["index"]] = lp[t["first"] + t["chosen"]].cpu().numpy()
                v0[got["index"]] = torch.softmax(value, dim=1)[:, 0].cpu().numpy()
                held.add(got, batch, t, logits, value)
        col = {k: rows.column(k) for k in ("shard", "game", "seat", "at", "turn", "players", "logp")}
        ret = rows.column("value")[:, 0].astype(np.float32)
        # rows these very weights played check that actor and trainer agree; older weights' rows are weighed down
        now = hashlib.sha256(self.net.flat().tobytes()).hexdigest()
        current = np.isin(col["shard"], [w.id for w in take if w.weights == now])
        gap = old.astype(np.float64) - col["logp"]
        logp_error = None
        if current.any():
            err = np.abs(gap[current])
            logp_error = {"rows": int(current.sum()), "max": float(err.max()), "mean": float(err.mean()),
                          "ratio_mean": float(np.exp(gap[current]).mean())}
            if err.max() > 5e-3 or err.mean() > 1e-4:
                raise RuntimeError(f"the actors' log odds differ from these weights' (max {err.max():.2e}, mean "
                                   f"{err.mean():.2e}): the card table or the inputs are not what played")
        lagged = ~current
        ratio = np.exp(np.minimum(gap, 50.0))
        isw = np.ones(n, dtype=np.float32)
        isw[lagged] = np.minimum(ratio[lagged], c.is_clip)
        group = (col["shard"].astype(np.int64) << 40) | (col["game"].astype(np.int64) << 3) | col["seat"].astype(np.int64)
        adv = losses.gae(v0, ret, group, col["at"].astype(np.int64), col["turn"].astype(np.int64), c.lam_turn, c.lam_step)
        adv_std = float(adv.std())
        explained = {}
        for p in np.unique(col["players"]):
            m = col["players"] == p
            var = float(ret[m].var())
            explained[int(p)] = {"explained": round(1 - float((ret[m] - v0[m]).var()) / var, 4) if var > 0 else 0.0,
                                 "mean_v": round(float(v0[m].mean()), 4), "mean_return": round(float(ret[m].mean()), 4)}
        adv = losses.normalise(adv, col["players"])

        kept = (copy.deepcopy(self.net.state_dict()), copy.deepcopy(self.opt.state_dict()), self.step, self.used, self._dirty)

        def undo():
            self.net.load_state_dict(kept[0])
            self.opt.load_state_dict(kept[1])
            self.step, self.used, self._dirty = kept[2], kept[3], kept[4]

        nb = max(1, n // c.batch)
        size = n // nb
        epochs, norms, first = [], [], None
        started = time.monotonic()
        wait = 0.0
        try:
            for ep in range(c.epochs):
                order = np.random.default_rng([c.seed, self.iteration, ep]).permutation(n)
                stats = []
                with contextlib.closing(prefetch(lambda k: rows.gather(order[k * size:(k + 1) * size]), nb)) as batches:
                    while True:
                        asked = time.monotonic()
                        got = next(batches, None)
                        wait += time.monotonic() - asked
                        if got is None:
                            break
                        if stop():
                            undo()
                            return None
                        idx = got["index"]
                        batch, t = to_torch(got, self.device, self.meta)
                        to = lambda a: torch.from_numpy(a[idx]).to(self.device)
                        keep = losses.row_keep(len(idx), c.value_rows, [c.seed, self.iteration, ep, len(stats), 2])
                        loss, s = losses.ppo(self.net, batch, t, to(old), to(adv), to(isw), c, keep)
                        norms.append(self._step(loss).detach())
                        self.used += size
                        stats.append(s)
                table = torch.stack(stats).double().cpu()
                if first is None:
                    first = {k: float(v) for k, v in zip(losses.PPO_STATS, table[0].tolist())}
                epochs.append({k: round(v, 6) for k, v in zip(losses.PPO_STATS, table.mean(0).tolist())})
                if epochs[-1]["approx_kl"] > c.kl_stop:
                    break
        except BaseException:
            undo()
            raise
        if self.device.type == "cuda":
            torch.cuda.synchronize()
        spent = time.monotonic() - started
        norm = torch.stack(norms).double().cpu()
        sampled_lag = bool(lagged.any())
        return {
            "kind": "ppo", "at": time.strftime("%Y-%m-%dT%H:%M:%S"), "rows": n, "shards": len(take), "step": self.step,
            "batches": nb, "epochs": len(epochs), "seconds": round(time.monotonic() - t0, 2),
            "rows_per_s": round(len(norms) * size / spent) if spent > 0 else 0, "data_wait_s": round(wait, 2),
            "lr": self.opt.param_groups[0]["lr"], "first_batch": first, "mean": epochs[-1], "per_epoch": epochs,
            "adv_std": adv_std, "value": explained, "fresh": held.report(), "logp_error": logp_error,
            "lagged_share": round(float(lagged.mean()), 4),
            "behaviour_kl": float(-gap[lagged].mean()) if sampled_lag else 0.0,
            "is_clipped": float((ratio[lagged] > c.is_clip).mean()) if sampled_lag else 0.0,
            "grad_norm": round(float(norm.mean()), 4), "clipped_share": round(float((norm > c.clip).double().mean()), 4),
            "waiting_mb": round(sum(w.part.nbytes() for w in self.pending) / 1e6, 1), **self._gpu(),
        }

    # ── keeping ──
    def save(self):
        """The checkpoint: ckpt/latest.pt in the state folder (and now and then a copy), whole or not at all. The batches
        are drawn from (seed, step), PPO's orders from (seed, iteration, epoch), so the counters are the whole of the
        random state."""
        self.saves_made += 1
        shards = [w.entry() for w in self.pending] if self.cfg.mode == "ppo" else [dict(e) for e in self.replay.entries]
        blob = {
            "format": FORMAT, "cfg": asdict(self.cfg), "manifest": self.meta.raw, "cards": self.card_bytes,
            "weights": torch.from_numpy(self.net.flat()), "opt": self.opt.state_dict(), "step": self.step,
            "saves_made": self.saves_made, "iteration": self.iteration, "calls": self.calls, "next_id": self.next_id,
            "credit": self.credit, "used": self.used, "fresh": self.fresh, "totals": dict(self.totals),
            "since": dict(self.since), "seen": sorted(self.seen), "shards": shards,
        }
        buf = io.BytesIO()
        torch.save(blob, buf)
        saves.save_ckpt(self.state, self.saves_made, buf.getvalue(), every=self.cfg.backup_every, keep=self.cfg.keep)
        self._done = self.seen - {e["name"] for e in shards}
        self._saved_at = time.monotonic()
        self._dirty = False

    def export(self, to: Path | str | None = None) -> Path:
        """The net as a model directory (manifest.json, weights.bin, cards.bin: model.ts readModel), by default
        models/step-<steps> in the state folder. It appears whole."""
        out = refuse_old(Path(to) if to else self.state / "models" / f"step-{self.step:08d}")
        weights = self.net.flat().tobytes()
        if out.exists():
            old = out / "weights.bin"
            if not old.exists() and any(out.iterdir()):
                raise ValueError(f"{out} is there and holds no model: not written over")
            if old.exists() and old.read_bytes() == weights and (out / "cards.bin").read_bytes() == self.card_bytes \
                    and json.loads((out / "manifest.json").read_text()) == self.meta.raw:
                return out
        tmp = out.with_name(out.name + ".tmp")
        shutil.rmtree(tmp, ignore_errors=True)
        saves.write_atomic(tmp / "weights.bin", weights)
        saves.write_atomic(tmp / "cards.bin", self.card_bytes)
        saves.write_atomic(tmp / "manifest.json", json.dumps(self.meta.raw))
        if out.exists():
            shutil.rmtree(out)
        saves.replace(tmp, out)
        return out

    def cycle(self, max_steps: int | None = None, seconds: float | None = None, should_stop=None,
              max_iterations: int | None = None, export: bool = True, to: Path | str | None = None) -> dict:
        """ingest, train, and (the checkpoint saved) export."""
        got = self.ingest()
        done = self.train(max_steps, seconds, should_stop, max_iterations)
        return {"ingest": got, "train": done, "model": str(self.export(to)) if export else None, "step": self.step}


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="wolaz.train", description="Train a run's net on its shards (docs/az.md, S7).")
    ap.add_argument("--run", type=Path, required=True, help="the run directory (the actors' --out)")
    ap.add_argument("--state", type=Path, help="the trainer's own folder (default <run>/train)")
    ap.add_argument("--model", type=Path, help="the model to start from, or whose cards and rules to take up")
    ap.add_argument("--mode", choices=MODES)
    ap.add_argument("--steps", type=int, help="AZ: at most this many steps")
    ap.add_argument("--iterations", type=int, help="PPO: at most this many iterations")
    ap.add_argument("--seconds", type=float)
    ap.add_argument("--device", default="auto")
    ap.add_argument("--threads", type=int, help="PyTorch's CPU threads")
    ap.add_argument("--no-export", action="store_true")
    ap.add_argument("--export-to", type=Path)
    for f in fields(Config):
        if f.name != "mode":
            ap.add_argument("--" + f.name.replace("_", "-"), dest="opt_" + f.name, type=type(f.default),
                            help=f"default {f.default}" + (f" (ppo {PPO_DEFAULTS[f.name]})" if f.name in PPO_DEFAULTS else ""))
    a = ap.parse_args(argv)
    if a.threads:
        torch.set_num_threads(a.threads)
    options = {k[4:]: v for k, v in vars(a).items() if k.startswith("opt_") and v is not None}
    say = lambda m: print(m, file=sys.stderr, flush=True)
    t = Trainer(a.run, a.state, a.model, a.mode, options, a.device, say)
    try:
        out = t.cycle(a.steps, a.seconds, None, a.iterations, not a.no_export, a.export_to)
        out["finished"] = len(t.finished())
        print(json.dumps(out))
    finally:
        t.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
