"""WLS2, the shards of training rows the self-play actors write (src/sim/dc/az/shard.ts says the format).

    shard = Shard(path)                  # one shard, its sparse inputs filled out again
    rows = [shard.row(i) for i in ...]   # what model.collate takes
    for rows, targets in batches(paths, 1024, meta, rng): ...

A shard holds searched rows (AZ: the per-option targets pi, prior, q and visits) or sampled ones (PPO: none of those, and
logp, the log odds of the move made); `sampled` says which.

A shard is only ever read whole (a .tmp is never one). Its manifest says what the rows were made under; check() refuses
rows a model can't take: another encoder or net, other sizes, another card table (a card's number is its row in it), side
targets in other scales, or games stopped at other caps (a capped game's targets depend on them). Other rules or another
engine (rulesHash, engineHash) leave the rows readable; the caller may drop them (the trainer does).

    python -m wolaz.shards <shard ...> [--model <dir>] [--batch 64]

prints a line of JSON for each shard: its header and, per row, hashes of its inputs and targets; with --model, it also
runs the rows through the model and says what the losses are (shard.test.ts calls it).
"""
from __future__ import annotations

import argparse
import hashlib
import json
import sys
import zlib
from pathlib import Path

import numpy as np

MAGIC = b"WLS2"
DTYPES = {"u8": "<u1", "u16": "<u2", "i16": "<i2", "u32": "<u4", "f32": "<f4"}
SIZES = ("G", "SEATS", "S", "K", "E", "Z", "NK")
# columns with one number a row, as they are
PER_ROW = ("game", "at", "move", "turn", "players", "seatAt", "ask", "capped", "chosen", "sims", "nTok", "nOpt",
           "cutTok", "cutOpt", "rootValue")
# the inputs a row is made of, in the order encode.ts's encBytes takes them
INPUTS = ("glob", "seat", "tokCard", "tokZone", "tokX", "optKind", "optCard", "optTok", "optNum")
PER_OPTION = ("pi", "prior", "q", "visits")
# an absent per-option target (a sampled shard's), as the type it would have
EMPTY = {"pi": "<f4", "prior": "<f4", "q": "<f4", "visits": "<u2"}


def unpack(mask: np.ndarray, values: np.ndarray, n: int, w: int) -> np.ndarray:
    """[n, w] float32 from a mask of ceil(w / 8) bytes a row (bit i: number i is there) and the numbers there, bit for
    bit."""
    mb = (w + 7) // 8
    if mask.size != n * mb:
        raise ValueError(f"WLS2: a mask of {mask.size} bytes for {n} rows of {w}")
    bits = np.unpackbits(mask.reshape(n, mb), axis=1, bitorder="little")[:, :w].astype(bool)
    if int(bits.sum()) != values.size:
        raise ValueError(f"WLS2: the masks name {int(bits.sum())} numbers, the column holds {values.size}")
    out = np.zeros((n, w), dtype=np.uint32)
    out[bits] = values.view(np.uint32)
    return out.view(np.float32)


def read_columns(path: Path | str) -> tuple[dict, dict[str, np.ndarray]]:
    """A shard's header and its columns as the file stores them (the sparse inputs still packed). Raises ValueError on
    anything but a whole shard."""
    data = Path(path).read_bytes()
    if len(data) < 8 or data[:4] != MAGIC:
        raise ValueError(f"{path}: not a WLS2 shard")
    length = int.from_bytes(data[4:8], "little")
    if len(data) < 8 + length:
        raise ValueError(f"{path}: cut short in the header")
    header = json.loads(data[8:8 + length].decode("utf-8"))
    body = 8 + length
    if len(data) != body + header["bytes"]:
        raise ValueError(f"{path}: {len(data)} bytes, not {body + header['bytes']}")
    try:
        raw = zlib.decompress(data[body:])
    except zlib.error as e:
        raise ValueError(f"{path}: the body is damaged ({e})") from e
    if len(raw) != header["raw"]:
        raise ValueError(f"{path}: a body of {len(raw)} bytes, not {header['raw']}")
    cols = {c["name"]: np.frombuffer(raw, dtype=DTYPES[c["type"]], count=c["length"], offset=c["offset"])
            for c in header["columns"]}
    return header, cols


class Shard:
    """One shard: `header`, `rows` (how many), the per-row columns in `col`, and every row's inputs and targets."""

    def __init__(self, path: Path | str):
        self.header, cols = read_columns(path)
        m = self.header["manifest"]
        n = self.rows = self.header["rows"]
        self.col = {k: cols[k] for k in PER_ROW}
        self.value = cols["value"].reshape(n, m["SEATS"])
        self.side = cols["side"].reshape(n, m["sizes"]["SIDE"])
        self.tok_at = np.concatenate([[0], np.cumsum(self.col["nTok"], dtype=np.int64)])
        self.opt_at = np.concatenate([[0], np.cumsum(self.col["nOpt"], dtype=np.int64)])
        tokens, options = int(self.tok_at[-1]), int(self.opt_at[-1])
        self.glob = unpack(cols["globMask"], cols["globVal"], n, m["G"])
        self.seat = unpack(cols["seatMask"], cols["seatVal"], n, m["SEATS"] * m["S"])
        self.tok_x = unpack(cols["tokXMask"], cols["tokXVal"], tokens, m["E"])
        self.opt_num = unpack(cols["optNumMask"], cols["optNumVal"], options, m["K"])
        self.tok_card, self.tok_zone = cols["tokCard"], cols["tokZone"]
        self.opt_kind = cols["optKind"]
        self.opt_card = cols["optCard"].reshape(options, 2)
        self.opt_tok = cols["optTok"].reshape(options, 2)
        self.sampled = "logp" in cols
        self.logp = cols["logp"] if self.sampled else None
        self.per_option = {} if self.sampled else {k: cols[k] for k in PER_OPTION}
        if (self.tok_card.size != tokens or self.opt_kind.size != options or any(v.size != options for v in self.per_option.values())
                or (self.sampled and self.logp.size != n)):
            raise ValueError(f"{path}: the columns disagree with nTok and nOpt")

    def row(self, i: int) -> dict:
        """Row `i`'s inputs, as model.collate takes a decision."""
        t, u = self.tok_at[i], self.tok_at[i + 1]
        o, p = self.opt_at[i], self.opt_at[i + 1]
        return {
            "players": int(self.col["players"][i]), "glob": self.glob[i], "seat": self.seat[i],
            "tokCard": self.tok_card[t:u], "tokZone": self.tok_zone[t:u], "tokX": self.tok_x[t:u],
            "optKind": self.opt_kind[o:p], "optCard": self.opt_card[o:p], "optTok": self.opt_tok[o:p],
            "optNum": self.opt_num[o:p],
        }

    def options(self, name: str, i: int) -> np.ndarray:
        """Row `i`'s numbers of a per-option target (pi, prior, q, visits); empty in a sampled shard."""
        if self.sampled:
            return np.zeros(0, dtype=EMPTY[name])
        return self.per_option[name][self.opt_at[i]:self.opt_at[i + 1]]


def check(header: dict, meta) -> None:
    """Refuse a shard whose rows the model of `meta` (model.Meta) can't take. A manifest on either side that doesn't say
    (made before it was written down) is refused too."""
    m, want = header["manifest"], meta.raw
    for k in ("net", "encoder", *SIZES, "cards", "cardHash", "sideScale", "turnCap", "moveCap"):
        if m.get(k) is None or m.get(k) != want.get(k):
            raise ValueError(f"a shard with {k} {m.get(k)}, the model has {want.get(k)}")


def targets_of(picked: list[tuple[Shard, int]]) -> dict[str, np.ndarray]:
    """A batch's targets: per decision value [B, SEATS], side [B, SIDE], players, nOpt, chosen, rootValue, capped, turn
    (and logp for sampled rows); and, flat over the batch's options in order (nOpt says whose), pi, prior, q and visits
    (empty for sampled rows)."""
    out = {
        "value": np.stack([s.value[i] for s, i in picked]),
        "side": np.stack([s.side[i] for s, i in picked]),
    }
    for k in ("players", "nOpt", "chosen", "rootValue", "capped", "turn"):
        out[k] = np.array([s.col[k][i] for s, i in picked])
    for k in PER_OPTION:
        out[k] = np.concatenate([s.options(k, i) for s, i in picked])
    if all(s.sampled for s, _ in picked):
        out["logp"] = np.array([s.logp[i] for s, i in picked], dtype=np.float32)
    return out


def batches(paths, size: int, meta=None, rng: np.random.Generator | None = None, keep_last: bool = True):
    """(rows for model.collate, targets) in batches of `size`, over the shards in `paths`. With `rng` the shards are
    taken in a random order and each shard's rows shuffled (a batch may span two shards)."""
    paths = list(paths)
    if rng is not None:
        rng.shuffle(paths)
    picked: list[tuple[Shard, int]] = []
    for path in paths:
        shard = Shard(path)
        if meta is not None:
            check(shard.header, meta)
        order = np.arange(shard.rows) if rng is None else rng.permutation(shard.rows)
        for i in order:
            picked.append((shard, int(i)))
            if len(picked) == size:
                yield [s.row(j) for s, j in picked], targets_of(picked)
                picked = []
    if picked and keep_last:
        yield [s.row(j) for s, j in picked], targets_of(picked)


def _hash(parts) -> str:
    h = hashlib.sha256()
    for p in parts:
        h.update(p if isinstance(p, bytes) else np.ascontiguousarray(p).tobytes())
    return h.hexdigest()


def report(path: Path) -> dict:
    """The header and every row's hashes, the types as encode.ts has them."""
    s = Shard(path)
    rows = []
    for i in range(s.rows):
        r = s.row(i)
        kinds = (r["glob"], r["seat"], r["tokCard"], r["tokZone"], r["tokX"], r["optKind"], r["optCard"], r["optTok"], r["optNum"])
        rows.append({
            "inputs": _hash([f"{len(r['tokCard'])}/{len(r['optKind'])}".encode(), *kinds]),
            "targets": _hash([s.value[i], s.side[i], *[s.options(k, i) for k in PER_OPTION]]),
            **{k: s.col[k][i].item() for k in PER_ROW},
            **({"logp": s.logp[i].item()} if s.sampled else {}),
        })
    return {"file": str(path), "rows": s.rows, "info": s.header["info"], "per": rows}


def main(argv=None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("shards", nargs="+", type=Path)
    ap.add_argument("--model", type=Path)
    ap.add_argument("--batch", type=int, default=64)
    a = ap.parse_args(argv)
    for path in a.shards:
        print(json.dumps(report(path)))
    if a.model:
        import torch

        from .model import AzNet, collate, side_loss, value_loss

        net = AzNet.load(a.model)
        n, options, totals = 0, 0, {}
        for rows, t in batches(a.shards, a.batch, net.meta, np.random.default_rng(1)):
            b = collate(rows, net.meta)
            with torch.no_grad():
                logits, value, side = net(b)
            sampled = "logp" in t
            if (logits.numel() != int(t["nOpt"].sum()) or (not sampled and logits.numel() != t["pi"].size)
                    or not np.array_equal(t["nOpt"], [len(r["optKind"]) for r in rows])):
                raise AssertionError("the targets are not lined up with the options")
            # decision by decision: the cross-entropy against pi, or for sampled rows against the move made
            ends = np.cumsum(t["nOpt"])
            pi = None if sampled else torch.from_numpy(t["pi"].astype(np.float32))
            policy = 0.0
            for i, end in enumerate(ends):
                at = slice(int(end - t["nOpt"][i]), int(end))
                lp = torch.log_softmax(logits[at], dim=0)
                policy -= float(lp[int(t["chosen"][i])]) if sampled else float((pi[at] * lp).sum())
            players = b.players
            losses = {"policy": policy / len(rows),
                      "value": float(value_loss(value, torch.from_numpy(t["value"].copy()), players)),
                      **{k: float(v) for k, v in side_loss(side, torch.from_numpy(t["side"].copy()), players).items()}}
            for k, v in losses.items():
                totals[k] = totals.get(k, 0.0) + v * len(rows)
            n += len(rows)
            options += logits.numel()
        mean = {k: v / max(1, n) for k, v in totals.items()}
        if not all(np.isfinite(list(mean.values()))):
            raise AssertionError(f"a loss that isn't finite: {mean}")
        print(json.dumps({"collated": n, "options": options, "losses": mean}))
    return 0


if __name__ == "__main__":
    sys.exit(main())
