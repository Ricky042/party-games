"""Shards written by src/sim/dc/ml/shard.ts (see its header for the layout), loaded into one set of numpy columns, and
batches of decisions drawn from them for the net (model.Batch)."""
from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path

import numpy as np
import torch

from .model import Batch

DT = {"f4": "<f4", "u1": "u1", "u2": "<u2", "u4": "<u4"}
PER_DECISION = ["glob", "players", "nTok", "nOpt", "label", "logp", "value", "game", "seat", "turn"]
PER_TOKEN = ["tokZ", "tokC"]
PER_OPTION = ["optKind", "optC1", "optC2", "optNum"]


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
    shard: np.ndarray  # [n] which file each decision came from (with `game`, the game it was in)

    @staticmethod
    def load(paths: list[Path], limit: int | None = None) -> "Data":
        parts = []
        total = 0
        for p in paths:
            s = read_shard(p)
            parts.append(s)
            total += s["_head"]["n"]
            if limit and total >= limit:
                break
        cols = {k: np.concatenate([s[k] for s in parts]) for k in PER_DECISION + PER_TOKEN + PER_OPTION}
        shard = np.concatenate([np.full(s["_head"]["n"], i, dtype=np.int32) for i, s in enumerate(parts)])
        nt = cols["nTok"].astype(np.int64)
        no = cols["nOpt"].astype(np.int64)
        tok0 = np.concatenate([[0], np.cumsum(nt)])
        opt0 = np.concatenate([[0], np.cumsum(no)])
        return Data(cols, tok0, opt0, len(nt), shard)

    def game_keys(self) -> np.ndarray:
        """One number per decision naming its game (the file and the game in it)."""
        return self.shard.astype(np.int64) * (1 << 32) + self.cols["game"].astype(np.int64)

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
                      L(np.repeat(b, no)), L(c["optKind"][osel]), L(c["optC1"][osel]), L(c["optC2"][osel]), F(c["optNum"][osel]))
        label = L(ostart + c["label"][idx])
        return batch.to(dev), label.to(dev), L(no).to(dev), F(c["value"][idx]).to(dev), F(c["logp"][idx]).to(dev)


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
