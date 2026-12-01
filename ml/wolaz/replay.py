"""The window of training rows (docs/az.md, S7): the newest rows of a run's shards, held in memory, any of which a batch
may take.

A row is kept packed, much as its shard stores it (the mostly-zero inputs as masks and the numbers they name), because a
row laid out in full is about 14 KB and packed about 1.2 KB. A batch is gathered from the packed arrays by index
(`gather`, numpy only, so a second thread can do it) and laid out on the training device (`to_torch`), bit for bit as
model.collate would have made it from the same rows.

The rows are a queue: shards are added at the newest end, whole, and rows leave from the oldest end one by one. Shards
are joined into chunks of about CHUNK rows as they arrive, so that a batch is gathered from a few dozen arrays and not
thousands; a chunk's memory is freed when its last row has left. A batch's rows come out in the order of their places in
the queue, so the batch does not depend on how the rows happen to be chunked (a window rebuilt from a checkpoint gives the
same batches)."""
from __future__ import annotations

import numpy as np
import torch

from .model import Batch, Meta

CHUNK = 65536
POPCOUNT = np.array([bin(i).count("1") for i in range(256)], dtype=np.int64)

# one number (or a fixed few) a row
ROWS = ("players", "nTok", "nOpt", "nX", "nXv", "nGv", "nSv", "nOv", "chosen", "game", "at", "seat", "turn", "capped",
        "shard", "logp", "value", "side", "gmask", "smask")
# the lists a row has some of, by the row column that counts them
POOLS = {
    "nTok": ("tok",),                      # card * Z + zone
    "nX": ("xtok", "xmask"),               # the tokens with extras: which of the row's, and which extras
    "nXv": ("xval",),
    "nGv": ("gval",),
    "nSv": ("sval",),
    "nOpt": ("okind", "ocard", "otok", "omask", "pi"),  # pi: searched rows only
    "nOv": ("oval",),
}


def ragged(start: np.ndarray, count: np.ndarray) -> np.ndarray:
    """The indices start[i] .. start[i] + count[i] - 1, for every i, in order."""
    total = int(count.sum())
    if total == 0:
        return np.zeros(0, dtype=np.int64)
    first = np.cumsum(count) - count
    return np.repeat(start - first, count) + np.arange(total)


class Part:
    """Some rows, packed: `row` (a number or a few each) and `pool` (each row's lists end to end), with `end[count]`, the
    place each row's list of that count begins (n + 1 of them)."""

    def __init__(self, row: dict, pool: dict):
        self.row, self.pool = row, pool
        self.n = len(row["players"])
        self.end = {k: np.concatenate([[0], np.cumsum(row[k], dtype=np.int64)]) for k in POOLS}
        for count, names in POOLS.items():
            for name in names:
                if name in pool and len(pool[name]) != self.end[count][-1]:
                    raise ValueError(f"{name}: {len(pool[name])} entries, the rows count {int(self.end[count][-1])}")

    @staticmethod
    def of_shard(header: dict, cols: dict, shard: int, meta: Meta) -> "Part":
        """A shard (shards.read_columns) as a part; `shard` is the number its rows carry. Raises ValueError when its
        columns don't fit one another."""
        n = header["rows"]
        w = {"gmask": meta.G, "smask": meta.SEATS * meta.S, "omask": meta.K, "xmask": meta.E}
        wide = {k: (v + 7) // 8 for k, v in w.items()}
        if wide["xmask"] > 2:
            raise ValueError("replay: more than 16 extras a token")
        need = ("players", "nTok", "nOpt", "chosen", "game", "at", "seatAt", "turn", "capped")
        for k in need:
            if len(cols[k]) != n:
                raise ValueError(f"{k}: {len(cols[k])} entries for {n} rows")
        n_tok = cols["nTok"].astype(np.int64)
        n_opt = cols["nOpt"].astype(np.int64)
        tokens, options = int(n_tok.sum()), int(n_opt.sum())
        if len(cols["tokCard"]) != tokens or len(cols["tokZone"]) != tokens or len(cols["optKind"]) != options:
            raise ValueError("the token or option columns disagree with nTok and nOpt")

        def packed(mask: np.ndarray, rows: int, bytes_: int, values: np.ndarray, name: str):
            """The mask as [rows, bytes] and how many numbers each of those rows names."""
            if mask.size != rows * bytes_:
                raise ValueError(f"{name}: a mask of {mask.size} bytes for {rows} rows")
            m = mask.reshape(rows, bytes_)
            count = POPCOUNT[m].sum(axis=1)
            if int(count.sum()) != values.size:
                raise ValueError(f"{name}: the masks name {int(count.sum())} numbers, the column holds {values.size}")
            return m, count

        g_mask, n_gv = packed(cols["globMask"], n, wide["gmask"], cols["globVal"], "glob")
        s_mask, n_sv = packed(cols["seatMask"], n, wide["smask"], cols["seatVal"], "seat")
        o_mask, ov = packed(cols["optNumMask"], options, wide["omask"], cols["optNumVal"], "optNum")
        x_mask, xv = packed(cols["tokXMask"], tokens, wide["xmask"], cols["tokXVal"], "tokX")
        row_of_tok = np.repeat(np.arange(n), n_tok)
        tok_start = np.cumsum(n_tok) - n_tok
        has = np.flatnonzero(xv)  # the tokens with extras
        x_row = row_of_tok[has]
        n_x = np.bincount(x_row, minlength=n)
        n_xv = np.bincount(row_of_tok, weights=xv, minlength=n).astype(np.int64)
        n_ov = np.bincount(np.repeat(np.arange(n), n_opt), weights=ov, minlength=n).astype(np.int64)
        card, zone = cols["tokCard"].astype(np.int64), cols["tokZone"].astype(np.int64)
        if tokens and (card.max() >= meta.cards or zone.max() >= meta.Z):
            raise ValueError("a token names a card or a zone there isn't")
        tok = card * meta.Z + zone
        small = meta.cards * meta.Z <= 65536
        x16 = np.zeros((len(has), 2), dtype=np.uint8)
        x16[:, : wide["xmask"]] = x_mask[has]
        row = {
            "players": cols["players"].copy(), "nTok": n_tok.astype(np.uint16), "nOpt": n_opt.astype(np.uint16),
            "nX": n_x.astype(np.uint16), "nXv": n_xv.astype(np.uint16), "nGv": n_gv.astype(np.uint16),
            "nSv": n_sv.astype(np.uint16), "nOv": n_ov.astype(np.uint16), "chosen": cols["chosen"].copy(),
            "game": cols["game"].copy(), "at": cols["at"].copy(), "seat": cols["seatAt"].copy(),
            "turn": cols["turn"].copy(), "capped": cols["capped"].copy(),
            "shard": np.full(n, shard, dtype=np.uint32),
            "logp": cols["logp"].copy() if "logp" in cols else np.zeros(n, dtype=np.float32),
            "value": cols["value"].reshape(n, meta.SEATS).copy(), "side": cols["side"].reshape(n, meta.sizes["SIDE"]).copy(),
            "gmask": g_mask.copy(), "smask": s_mask.copy(),
        }
        pool = {
            "tok": tok.astype(np.uint16 if small else np.uint32),
            "xtok": (has - tok_start[x_row]).astype(np.uint16), "xmask": x16, "xval": cols["tokXVal"].copy(),
            "gval": cols["globVal"].copy(), "sval": cols["seatVal"].copy(),
            "okind": cols["optKind"].copy(), "ocard": cols["optCard"].reshape(options, 2).copy(),
            "otok": cols["optTok"].reshape(options, 2).copy(), "omask": o_mask.copy(), "oval": cols["optNumVal"].copy(),
        }
        if "logp" not in cols:
            if len(cols["pi"]) != options:
                raise ValueError("pi disagrees with nOpt")
            pool["pi"] = cols["pi"].copy()
        return Part(row, pool)

    @staticmethod
    def join(parts: list["Part"]) -> "Part":
        row = {k: np.concatenate([p.row[k] for p in parts]) for k in parts[0].row}
        pool = {k: np.concatenate([p.pool[k] for p in parts]) for k in parts[0].pool}
        return Part(row, pool)

    def take(self, at: np.ndarray) -> dict:
        """The rows `at`, as one dict of packed arrays (the row columns and the pools)."""
        out = {k: v[at] for k, v in self.row.items()}
        for count, names in POOLS.items():
            which = None
            for name in names:
                if name not in self.pool:
                    continue
                if which is None:
                    which = ragged(self.end[count][at], out[count].astype(np.int64))
                out[name] = self.pool[name][which]
        return out

    def nbytes(self) -> int:
        return sum(a.nbytes for d in (self.row, self.pool, self.end) for a in d.values())


class Replay:
    """The queue of rows. `entries`: the shards that still have rows in it, oldest first, each
    {name, id, rows, dead, weights} (`dead`: rows of it that have left, only ever the oldest entry's)."""

    def __init__(self, meta: Meta, chunk: int = CHUNK):
        self.meta, self.chunk = meta, chunk
        self.parts: list[Part] = []
        self.skip = 0    # rows at the front of parts[0] that have left
        self.sealed = 0  # how many parts at the front are full chunks, joined no further
        self.entries: list[dict] = []
        self.rows = 0

    def __len__(self) -> int:
        return self.rows

    def add(self, part: Part, name: str, shard: int, weights: str = ""):
        if not part.n:
            return
        self.parts.append(part)
        self.rows += part.n
        self.entries.append({"name": name, "id": shard, "rows": part.n, "dead": 0, "weights": weights})
        open_ = self.parts[self.sealed:]
        if sum(p.n for p in open_) >= self.chunk:
            if len(open_) > 1:
                self.parts[self.sealed:] = [Part.join(open_)]
            self.sealed += 1

    def drop_oldest(self, k: int):
        """The `k` oldest rows leave."""
        k = max(0, min(k, self.rows))
        self.rows -= k
        left = k
        while left:
            e = self.entries[0]
            live = e["rows"] - e["dead"]
            if left >= live:
                self.entries.pop(0)
                left -= live
            else:
                e["dead"] += left
                left = 0
        self.skip += k
        while self.parts and self.skip >= self.parts[0].n:
            self.skip -= self.parts.pop(0).n
            self.sealed = max(0, self.sealed - 1)

    def trim(self, keep: int):
        self.drop_oldest(self.rows - keep)

    def column(self, name: str) -> np.ndarray:
        """One of the per-row columns, over every row in place order."""
        return np.concatenate([p.row[name] for p in self.parts])[self.skip:self.skip + self.rows]

    def gather(self, idx: np.ndarray) -> dict:
        """The rows at the places `idx` (0 the oldest; any order, repeats allowed), in the order of their places, packed;
        "index" says which place each row of the result is."""
        idx = np.sort(np.asarray(idx, dtype=np.int64))
        if not len(idx) or idx[0] < 0 or idx[-1] >= self.rows:
            raise IndexError(f"replay: places outside the {self.rows} rows")
        phys = idx + self.skip
        ends = np.cumsum([p.n for p in self.parts])
        cut = np.searchsorted(phys, ends, side="left")
        pieces, start = [], 0
        for p, end, stop in zip(self.parts, ends, cut):
            if stop > start:
                pieces.append(p.take(phys[start:stop] - (end - p.n)))
            start = stop
        out = pieces[0] if len(pieces) == 1 else {k: np.concatenate([x[k] for x in pieces]) for k in pieces[0]}
        out["index"] = idx
        return out

    def nbytes(self) -> int:
        """Every array held (the rows that have left a chunk not yet freed included)."""
        return sum(p.nbytes() for p in self.parts)


def window_target(total: int, base: int, alpha: float, beta: float, cap: int) -> int:
    """How many rows the window holds once `total` rows have been made: all of them up to `base`, then growing ever more
    slowly (KataGo's rule, Wu 2019: base * (1 + beta * ((total / base) ** alpha - 1) / alpha)), at most `cap`."""
    if total <= base:
        return min(total, cap)
    return min(cap, int(base * (1 + beta * ((total / base) ** alpha - 1) / alpha)))


def unpack(mask: torch.Tensor, values: torch.Tensor, w: int) -> torch.Tensor:
    """[n, w] float32 from a mask [n, bytes] (bit i, little-endian: number i is there) and the numbers there in order."""
    shifts = torch.arange(8, device=mask.device, dtype=torch.uint8)
    bits = ((mask.unsqueeze(-1) >> shifts) & 1).reshape(mask.shape[0], mask.shape[1] * 8)[:, :w].bool()
    out = torch.zeros((mask.shape[0], w), dtype=torch.float32, device=mask.device)
    return out.masked_scatter_(bits, values)


def to_torch(c: dict, dev, meta: Meta) -> tuple[Batch, dict]:
    """A gathered batch laid out on `dev`: the model's Batch (as model.collate makes it) and the targets: value [B,
    SEATS], side [B, SIDE], chosen [B] (each row's option made, counted within the row), first [B] (where each row's
    options begin), n_opt [B], and pi [O] (searched rows) or logp [B] (sampled rows)."""
    def put(a: np.ndarray, dtype=None) -> torch.Tensor:
        if dtype is not None:
            a = a.astype(dtype, copy=False)
        return torch.from_numpy(np.ascontiguousarray(a)).to(dev)

    B = len(c["players"])
    n_tok = put(c["nTok"], np.int64)
    n_opt = put(c["nOpt"], np.int64)
    n_x = put(c["nX"], np.int64)
    T, O, X = len(c["tok"]), len(c["okind"]), len(c["xtok"])
    which = torch.arange(B, device=dev)
    tok_b = torch.repeat_interleave(which, n_tok, output_size=T)
    tok = put(c["tok"], np.int32).long()
    tok_start = torch.cumsum(n_tok, 0) - n_tok
    tok_x = torch.zeros((T, meta.E), dtype=torch.float32, device=dev)
    if X:
        at = put(c["xtok"], np.int64) + torch.repeat_interleave(tok_start, n_x, output_size=X)
        tok_x[at] = unpack(put(c["xmask"]), put(c["xval"]), meta.E)
    opt_b = torch.repeat_interleave(which, n_opt, output_size=O)
    opt_tok = put(c["otok"], np.int64)
    opt_tok = torch.where(opt_tok >= 0, opt_tok + tok_start[opt_b][:, None], opt_tok)
    batch = Batch(
        glob=unpack(put(c["gmask"]), put(c["gval"]), meta.G),
        seat=unpack(put(c["smask"]), put(c["sval"]), meta.SEATS * meta.S),
        players=put(c["players"], np.int64),
        tok_b=tok_b, tok_z=tok % meta.Z, tok_c=torch.div(tok, meta.Z, rounding_mode="floor"), tok_x=tok_x,
        opt_b=opt_b, opt_kind=put(c["okind"], np.int64), opt_card=put(c["ocard"], np.int64), opt_tok=opt_tok,
        opt_num=unpack(put(c["omask"]), put(c["oval"]), meta.K),
    )
    targets = {
        "value": put(c["value"]), "side": put(c["side"]), "chosen": put(c["chosen"], np.int64),
        "n_opt": n_opt, "first": torch.cumsum(n_opt, 0) - n_opt,
    }
    if "pi" in c:
        targets["pi"] = put(c["pi"])
    else:
        targets["logp"] = put(c["logp"])
    return batch, targets
