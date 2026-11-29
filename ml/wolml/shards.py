"""Shards written by src/sim/dc/ml/shard.ts (see its header for the layout), loaded into one set of numpy columns, and
batches of decisions drawn from them for the net (model.Batch)."""
from __future__ import annotations

import json
import queue
import threading
import zlib
from dataclasses import dataclass
from pathlib import Path

import numpy as np
import torch

from .model import Batch

DT = {"f4": "<f4", "u1": "u1", "u2": "<u2", "u4": "<u4"}
PER_DECISION = ["glob", "players", "nTok", "nOpt", "label", "logp", "value", "game", "seat", "turn", "end", "src"]
# columns older shards don't have, and so read as zeros: end (1: the game stalled), src (who chose: 0 the net's own
# sample, 1 a practice forcer, 2 look-ahead), optBias (what was added to the option's score)
LATER = {"end": {"dtype": "u1", "shape": [0]}, "src": {"dtype": "u1", "shape": [0]}, "optBias": {"dtype": "f4", "shape": [0]}}
PER_TOKEN = ["tokZ", "tokC"]
PER_OPTION = ["optKind", "optC1", "optC2", "optNum", "optBias"]


def read_head(path: Path) -> dict:
    """A shard's header alone: its counts and columns."""
    with open(path, "rb") as f:
        pre = f.read(8)
        assert pre[:4] == b"WLS1", f"{path}: not a shard"
        return json.loads(f.read(int.from_bytes(pre[4:8], "little")))


def file_key(path: Path) -> int:
    """A shard's own number, the same whichever other runs it is loaded beside (its run folder and file name)."""
    return zlib.crc32(f"{path.parent.parent.name}/{path.name}".encode()) & 0x7FFFFFFF


def read_shard(path: Path) -> dict:
    raw = path.read_bytes()
    assert raw[:4] == b"WLS1", f"{path}: not a shard"
    hlen = int.from_bytes(raw[4:8], "little")
    head = json.loads(raw[8:8 + hlen])
    body = 8 + hlen
    cols = {}
    for c in head["cols"]:
        n = int(np.prod(c["shape"])) if c["shape"] else 0
        a = np.frombuffer(raw, dtype=DT[c["dtype"]], count=n, offset=body + c["offset"])
        cols[c["name"]] = a.reshape(c["shape"])
    cols["_head"] = head
    return cols


@dataclass
class Data:
    """Every decision of a set of shards. tok0/opt0: where each decision's cards and options start."""
    cols: dict
    tok0: np.ndarray
    opt0: np.ndarray
    n: int
    shard: np.ndarray  # [n] the file_key of each decision's file (with `game`, the game it was in)

    @staticmethod
    def load(paths: list[Path], limit: int | None = None) -> "Data":
        # headers first, so each column is made once at its full size (no second copy of millions of decisions)
        heads = []
        total = 0
        for p in paths:
            h = read_head(p)
            heads.append((p, h))
            total += h["n"]
            if limit and total >= limit:
                break
        size = {key: sum(h[key] for _, h in heads) for key in ("n", "t", "o")}
        groups = (("n", PER_DECISION), ("t", PER_TOKEN), ("o", PER_OPTION))
        like = {**LATER, **{c["name"]: c for c in heads[0][1]["cols"]}}
        cols = {k: np.zeros((size[key], *like[k]["shape"][1:]), dtype=DT[like[k]["dtype"]]) for key, names in groups for k in names}
        shard = np.empty(size["n"], dtype=np.int64)
        at = {"n": 0, "t": 0, "o": 0}
        for p, h in heads:
            s = read_shard(p)
            for key, names in groups:
                for k in names:
                    if k in s or k not in LATER:
                        cols[k][at[key]:at[key] + h[key]] = s[k]
            shard[at["n"]:at["n"] + h["n"]] = file_key(p)
            for key in at:
                at[key] += h[key]
        nt = cols["nTok"].astype(np.int64)
        no = cols["nOpt"].astype(np.int64)
        tok0 = np.concatenate([[0], np.cumsum(nt)])
        opt0 = np.concatenate([[0], np.cumsum(no)])
        return Data(cols, tok0, opt0, len(nt), shard)

    def game_keys(self) -> np.ndarray:
        """One number per decision naming its game (the file and the game in it)."""
        return self.shard * (1 << 32) + self.cols["game"].astype(np.int64)

    def held_out(self, percent: int = 4) -> np.ndarray:
        """True for the decisions of the games kept from training: the same games every time, about `percent` of them."""
        mixed = self.game_keys().astype(np.uint64) * np.uint64(0x9E3779B97F4A7C15)
        return (mixed >> np.uint64(32)) % np.uint64(100) < percent

    def opt_index(self, idx: np.ndarray) -> np.ndarray:
        """The options of the decisions `idx`, in the order a batch of them holds its options."""
        return ragged(self.opt0[idx], self.cols["nOpt"][idx].astype(np.int64))

    def batch(self, idx: np.ndarray, dev="cpu"):
        """The decisions `idx` as a Batch, the label of each as an index into the batch's options, the option count of
        each, and the value targets."""
        c = self.cols
        nt = c["nTok"][idx].astype(np.int64)
        no = c["nOpt"][idx].astype(np.int64)
        tsel = ragged(self.tok0[idx], nt)
        osel = ragged(self.opt0[idx], no)
        b = np.arange(len(idx))
        ostart = np.concatenate([[0], np.cumsum(no)[:-1]])
        L = lambda x: torch.from_numpy(np.ascontiguousarray(x).astype(np.int64))
        F = lambda x: torch.from_numpy(np.ascontiguousarray(x, dtype=np.float32))
        batch = Batch(F(c["glob"][idx]), L(c["players"][idx]), L(np.repeat(b, nt)), L(c["tokZ"][tsel]), L(c["tokC"][tsel]),
                      L(np.repeat(b, no)), L(c["optKind"][osel]), L(c["optC1"][osel]), L(c["optC2"][osel]), F(c["optNum"][osel]),
                      F(c["optBias"][osel]))
        label = L(ostart + c["label"][idx])
        return batch.to(dev), label.to(dev), L(no).to(dev), F(c["value"][idx]).to(dev), F(c["logp"][idx]).to(dev)


def prefetch(data: Data, idxs, dev, depth: int = 4):
    """(idx, batch on `dev`) for each of `idxs`, in order, the batches built on a second thread while the net trains."""
    q: queue.Queue = queue.Queue(depth)

    def work():
        try:
            for idx in idxs:
                q.put((idx, data.batch(idx, "cpu")))
            q.put(None)
        except BaseException as e:  # hand it to the reader, or it waits for ever
            q.put(e)

    threading.Thread(target=work, daemon=True).start()
    while (item := q.get()) is not None:
        if isinstance(item, BaseException):
            raise item
        idx, (b, *rest) = item
        yield idx, (b.to(dev), *(x.to(dev) for x in rest))


def ragged(start: np.ndarray, count: np.ndarray) -> np.ndarray:
    """The indices start[i] .. start[i] + count[i] − 1, for every i, in order."""
    total = int(count.sum())
    if total == 0:
        return np.zeros(0, dtype=np.int64)
    off = np.repeat(start - np.concatenate([[0], np.cumsum(count)[:-1]]), count)
    return off + np.arange(total)


def segment_log_softmax(logits: torch.Tensor, seg: torch.Tensor, n: int) -> torch.Tensor:
    """log softmax over the options of each decision (seg: each option's decision)."""
    m = torch.full((n,), float("-inf"), device=logits.device, dtype=logits.dtype).scatter_reduce(0, seg, logits, "amax")
    z = torch.zeros(n, device=logits.device, dtype=logits.dtype).index_add(0, seg, torch.exp(logits - m[seg]))
    return logits - m[seg] - torch.log(z)[seg]


def segment_argmax(logits: torch.Tensor, seg: torch.Tensor, n: int, first: torch.Tensor) -> torch.Tensor:
    """Each decision's best option as an index into the batch's options (ties to the first, as the TS bot)."""
    m = torch.full((n,), float("-inf"), device=logits.device, dtype=logits.dtype).scatter_reduce(0, seg, logits, "amax")
    at = torch.arange(len(logits), device=logits.device)
    big = torch.full((n,), len(logits), device=logits.device, dtype=torch.long)
    cand = torch.where(logits >= m[seg], at, torch.full_like(at, len(logits)))
    return big.scatter_reduce(0, seg, cand, "amin")
