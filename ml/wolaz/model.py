"""Net v5 in PyTorch: the same network as src/utils/dc/az/net.ts (parameter names, shapes and order are the contract;
see that file's header for the forward pass), batched over many decisions for training.

A model directory holds manifest.json (model.ts azManifest(): the encoder's sizes, the card and rules hashes, the net's
layout, the side targets' scales, the game caps, the engine's fingerprint, and the SHA-256 of cards.bin), weights.bin
(little-endian float32, the layout's order) and cards.bin (the card table, cards x cardDim float32, as the TypeScript
side computes it from the card data). A cards.bin the manifest doesn't name is refused: the TypeScript side's warm start (src/sim/dc/az/model.ts) writes both again from the card data as it is.

A batch is flat: every decision's tokens in one list and every option in another, each with the decision it belongs to
(offsets, no padding); an option's tokens are indices into the batch's token list (-1 none).
"""
from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass, fields
from pathlib import Path

import numpy as np
import torch
from torch import nn

NET_VERSION = 5
ENCODER_VERSION = 6
# the value logit of a seat that isn't in the game: its share is exactly 0, and unlike -inf a plain cross-entropy
# (0 * log share) stays a number, in half precision too
ABSENT = -1e4


@dataclass
class Meta:
    """What manifest.json says (netManifest in net.ts, and what azManifest in model.ts adds, all in `raw`)."""
    G: int
    SEATS: int
    S: int
    K: int
    E: int
    Z: int
    NK: int
    cards: int
    card_dim: int
    sizes: dict
    layout: list
    params: int
    raw: dict

    @staticmethod
    def load(d: Path) -> "Meta":
        return Meta.of(json.loads((Path(d) / "manifest.json").read_text()), d)

    @staticmethod
    def of(m: dict, d: Path | str = "the manifest") -> "Meta":
        """The manifest `m` (from `d`, for the errors' sake), refused if it is another net's or encoder's."""
        if m["net"] != NET_VERSION or m["encoder"] != ENCODER_VERSION:
            raise ValueError(f"{d}: net {m['net']}, encoder {m['encoder']}; this is net {NET_VERSION}, encoder {ENCODER_VERSION}")
        n = sum(int(np.prod(shape)) for _, shape in m["layout"])
        if n != m["params"]:
            raise ValueError(f"{d}: the layout holds {n} numbers, the manifest says {m['params']}")
        return Meta(m["G"], m["SEATS"], m["S"], m["K"], m["E"], m["Z"], m["NK"], m["cards"], m["cardDim"],
                    m["sizes"], m["layout"], m["params"], m)


def load_cards(d: Path, meta: Meta) -> torch.Tensor:
    return cards_of((Path(d) / "cards.bin").read_bytes(), meta, d)


def cards_of(data: bytes, meta: Meta, d: Path | str = "cards.bin") -> torch.Tensor:
    """The card table in `data` [cards, cardDim], refused unless it is the one the manifest names."""
    want = meta.raw.get("cardsSha256")
    if len(data) != meta.cards * meta.card_dim * 4 or hashlib.sha256(data).hexdigest() != want:
        raise ValueError(f"{d}: cards.bin is not the card table the manifest names (cardHash {meta.raw.get('cardHash')}); "
                         "a warm start writes both again")
    f = np.frombuffer(data, dtype="<f4").reshape(meta.cards, meta.card_dim)
    return torch.from_numpy(f.copy())


@dataclass
class Batch:
    """B decisions, flattened: T tokens and O options in all."""
    glob: torch.Tensor      # [B, G] float
    seat: torch.Tensor      # [B, SEATS * S] float
    players: torch.Tensor   # [B] long (2..5)
    tok_b: torch.Tensor     # [T] long: which decision
    tok_z: torch.Tensor     # [T] long: zone
    tok_c: torch.Tensor     # [T] long: card
    tok_x: torch.Tensor     # [T, E] float: extras
    opt_b: torch.Tensor     # [O] long: which decision (a decision's options together, in their order)
    opt_kind: torch.Tensor  # [O] long
    opt_card: torch.Tensor  # [O, 2] long
    opt_tok: torch.Tensor   # [O, 2] long: index into the T tokens, -1 none
    opt_num: torch.Tensor   # [O, K] float

    def to(self, dev=None, dtype=None) -> "Batch":
        """On `dev`; `dtype` changes the floating tensors only."""
        out = []
        for f in fields(self):
            t = getattr(self, f.name)
            out.append(t.to(dev, dtype) if dtype is not None and t.is_floating_point() else t.to(dev))
        return Batch(*out)


def collate(rows: list[dict], meta: Meta) -> Batch:
    """Decisions as the encoder makes them (the fields of encode.ts's Enc, plus "players"), as one batch."""
    n_tok = [len(r["tokCard"]) for r in rows]
    n_opt = [len(r["optKind"]) for r in rows]
    start = np.cumsum([0] + n_tok[:-1])

    def cat(key, dtype, width=None):
        parts = [np.asarray(r[key], dtype=dtype).reshape((-1,) if width is None else (-1, width)) for r in rows]
        return torch.from_numpy(np.concatenate(parts))

    opt_tok = [np.asarray(r["optTok"], dtype=np.int64).reshape(-1, 2) for r in rows]
    opt_tok = [np.where(t >= 0, t + s, -1) for t, s in zip(opt_tok, start)]
    which = np.arange(len(rows), dtype=np.int64)
    return Batch(
        glob=torch.from_numpy(np.asarray([r["glob"] for r in rows], dtype=np.float32).reshape(len(rows), meta.G)),
        seat=torch.from_numpy(np.asarray([r["seat"] for r in rows], dtype=np.float32).reshape(len(rows), meta.SEATS * meta.S)),
        players=torch.tensor([r["players"] for r in rows], dtype=torch.long),
        tok_b=torch.from_numpy(np.repeat(which, n_tok)),
        tok_z=cat("tokZone", np.int64),
        tok_c=cat("tokCard", np.int64),
        tok_x=cat("tokX", np.float32, meta.E),
        opt_b=torch.from_numpy(np.repeat(which, n_opt)),
        opt_kind=cat("optKind", np.int64),
        opt_card=cat("optCard", np.int64, 2),
        opt_tok=torch.from_numpy(np.concatenate(opt_tok)),
        opt_num=cat("optNum", np.float32, meta.K),
    )


def side_mask(players: torch.Tensor, seats: int) -> torch.Tensor:
    """[B, 2 * seats + 1] bool: the side outputs that mean something, for games of `players` seats: each seat's VP,
    the turns left, each seat's Super-Villains beaten."""
    there = torch.arange(seats, device=players.device)[None, :] < players[:, None]
    return torch.cat([there, torch.ones_like(there[:, :1]), there], dim=1)


def value_loss(value: torch.Tensor, target: torch.Tensor, players: torch.Tensor) -> torch.Tensor:
    """The cross-entropy of the win shares, meant over the batch. value [B, SEATS] logits as forward gives them; target
    [B, SEATS] shares, the deciding seat first (what stands on an absent seat is not read)."""
    there = torch.arange(value.shape[1], device=value.device)[None, :] < players[:, None]
    return -(target.masked_fill(~there, 0) * torch.log_softmax(value, dim=1)).sum(dim=1).mean()


def side_loss(side: torch.Tensor, target: torch.Tensor, players: torch.Tensor) -> dict[str, torch.Tensor]:
    """Each side head's squared error, in the targets' units: the mean over the seats in the game, then over the batch
    ("vp", "turns", "beaten"; the trainer weighs them). What stands on an absent seat is not read."""
    seats = (side.shape[1] - 1) // 2
    mask = side_mask(players, seats)
    sq = torch.where(mask, side - target, torch.zeros_like(side)).square()
    n = players.to(sq.dtype)
    return {
        "vp": (sq[:, :seats].sum(dim=1) / n).mean(),
        "turns": sq[:, seats].mean(),
        "beaten": (sq[:, seats + 1:].sum(dim=1) / n).mean(),
    }


class AzNet(nn.Module):
    """forward(batch) -> (logits [O], value logits [B, SEATS], side [B, SIDE]). A seat that isn't in the game has the
    value logit ABSENT and side outputs 0, with no gradient; value_loss and side_loss leave it out."""

    def __init__(self, meta: Meta, cards: torch.Tensor):
        super().__init__()
        self.meta = meta
        self.blocks = meta.sizes["BLOCKS"]
        self.register_buffer("cards", cards)  # [cards, cardDim]
        self.names = [n for n, _ in meta.layout]
        for name, shape in meta.layout:
            self.register_parameter(name, nn.Parameter(torch.zeros(*shape)))

    # ── the weights file ──
    def load_flat(self, flat: np.ndarray):
        if flat.size != self.meta.params:
            raise ValueError(f"{flat.size} weights, the net has {self.meta.params}")
        at = 0
        with torch.no_grad():
            for name in self.names:
                p = getattr(self, name)
                n = p.numel()
                p.copy_(torch.from_numpy(flat[at:at + n].reshape(p.shape).copy()))
                at += n

    def flat(self) -> np.ndarray:
        return np.concatenate([getattr(self, n).detach().cpu().float().numpy().ravel() for n in self.names]).astype("<f4")

    def save_weights(self, path: Path):
        self.flat().tofile(path)

    @staticmethod
    def load(d: Path, weights: str = "weights.bin") -> "AzNet":
        """The model in directory `d` (on the CPU, float32)."""
        meta = Meta.load(d)
        net = AzNet(meta, load_cards(d, meta))
        net.load_flat(np.fromfile(Path(d) / weights, dtype="<f4"))
        return net

    # ── the forward pass ──
    def embed(self) -> torch.Tensor:
        h = torch.relu(self.cards @ self.C1.T + self.c1)
        h = torch.relu(h @ self.C2.T + self.c2)
        e = h @ self.C3.T + self.c3
        keep = torch.ones_like(e[:, :1])
        keep[0] = 0  # "no card"
        return e * keep

    @staticmethod
    def norm(x: torch.Tensor, gain: torch.Tensor, bias: torch.Tensor) -> torch.Tensor:
        return nn.functional.layer_norm(x, (x.shape[-1],), gain, bias, eps=1e-5)

    def trunk(self, b: Batch, e: torch.Tensor) -> torch.Tensor:
        meta = self.meta
        B = b.glob.shape[0]
        EC = e.shape[1]
        # each token through its layer, each decision's zones summed, then every zone's matrix at once
        base = e @ self.U.T + self.bu                                        # [cards, EC]
        u = e[b.tok_c] + torch.relu(base[b.tok_c] + b.tok_x @ self.X.T)      # [T, EC]
        pool = u.new_zeros(B * meta.Z, EC).index_add(0, b.tok_b * meta.Z + b.tok_z, u)
        zones = self.Wz.permute(0, 2, 1).reshape(meta.Z * EC, -1)            # [Z * EC, H]
        pre = pool.reshape(B, meta.Z * EC) @ zones + b.glob @ self.Wg.T + b.seat @ self.Ws.T + self.bg
        a = torch.relu(torch.relu(self.norm(pre, self.lnG0, self.lnB0)) @ self.W3.T + self.b3)
        for r in range(self.blocks):
            n = self.norm(a, getattr(self, f"R{r}g"), getattr(self, f"R{r}n"))
            p = torch.relu(n @ getattr(self, f"R{r}P").T + getattr(self, f"R{r}p"))
            a = a + p @ getattr(self, f"R{r}Q").T + getattr(self, f"R{r}q")
        return torch.relu(self.norm(a, self.lnG, self.lnB))                  # [B, H]

    def policy(self, b: Batch, e: torch.Tensor, ctx: torch.Tensor) -> torch.Tensor:
        B = b.glob.shape[0]
        base = ctx @ self.A.T + self.bo                                      # [B, HO]
        h = (base[b.opt_b] + e[b.opt_card[:, 0]] @ self.B1.T + e[b.opt_card[:, 1]] @ self.B2.T
             + self.Bk[b.opt_kind] + b.opt_num @ self.Bn.T)
        for s, (Zm, T) in enumerate(((self.Z1, self.T1), (self.Z2, self.T2))):
            tok = b.opt_tok[:, s]
            has = (tok >= 0).nonzero(as_tuple=True)[0]
            t = tok[has]
            h = h.index_add(0, has, Zm[b.tok_z[t]] + b.tok_x[t] @ T.T)
        h = torch.relu(h)                                                    # [O, HO]
        count = h.new_zeros(B).index_add(0, b.opt_b, h.new_ones(h.shape[0]))
        mean = h.new_zeros(B, h.shape[1]).index_add(0, b.opt_b, h) / count.clamp(min=1)[:, None]
        g = torch.relu(h @ self.O.T + (mean @ self.Om.T + self.bo2)[b.opt_b])
        return g @ self.wo + self.wob[0]                                     # [O]

    def forward(self, b: Batch):
        e = self.embed()
        ctx = self.trunk(b, e)
        logits = self.policy(b, e, ctx)
        hid = torch.relu(ctx @ self.V1.T + self.bv1)
        value = hid @ self.V2.T + self.bv2                                   # [B, SEATS]
        mask = side_mask(b.players, self.meta.SEATS)
        value = value.masked_fill(~mask[:, : self.meta.SEATS], ABSENT)
        side = (hid @ self.S2.T + self.bs2).masked_fill(~mask, 0)            # [B, SIDE]
        return logits, value, side
