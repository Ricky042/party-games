"""The War of Light net in PyTorch: the same network as src/utils/dc/ml/net.ts (names, shapes and order are the
contract; see that file's header). Batched over many decisions at once for training."""
from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path

import numpy as np
import torch
from torch import nn


@dataclass
class Meta:
    G: int
    K: int
    NK: int
    Z: int
    SEATS: int
    CARD_DIM: int
    n_cards: int
    shapes: list
    feature_version: int

    @staticmethod
    def load(d: Path) -> "Meta":
        m = json.loads((d / "meta.json").read_text())
        return Meta(m["G"], m["K"], m["NK"], m["Z"], m["SEATS"], m["CARD_DIM"], m["nCards"], m["shapes"], m["featureVersion"])


def load_cards(d: Path, meta: Meta) -> torch.Tensor:
    f = np.fromfile(d / "cards.bin", dtype="<f4").reshape(meta.n_cards, meta.CARD_DIM)
    return torch.from_numpy(f.copy())


@dataclass
class Batch:
    """B decisions, flattened. tok_*: one row per card in a context; opt_*: one row per option."""
    glob: torch.Tensor      # [B, G] float
    players: torch.Tensor   # [B] long (2..5)
    tok_b: torch.Tensor     # [T] long: which decision
    tok_z: torch.Tensor     # [T] long: zone
    tok_c: torch.Tensor     # [T] long: card index
    opt_b: torch.Tensor     # [O] long
    opt_kind: torch.Tensor  # [O] long
    opt_c1: torch.Tensor    # [O] long
    opt_c2: torch.Tensor    # [O] long
    opt_num: torch.Tensor   # [O, K] float
    opt_bias: torch.Tensor  # [O] float: added to the option's score by the trainer (a style's nudge), never by the net

    def to(self, dev) -> "Batch":
        return Batch(*(getattr(self, f).to(dev) for f in self.__dataclass_fields__))


class WolNet(nn.Module):
    def __init__(self, meta: Meta, cards: torch.Tensor):
        super().__init__()
        self.meta = meta
        self.register_buffer("cards", cards)  # [Nc, CARD_DIM]
        self.names = [n for n, _ in meta.shapes]
        for name, shape in meta.shapes:
            self.register_parameter(name, nn.Parameter(torch.zeros(*shape)))

    # ── weights in and out (the TS file's flat order) ──
    def load_flat(self, flat: np.ndarray):
        at = 0
        with torch.no_grad():
            for name in self.names:
                p = getattr(self, name)
                n = p.numel()
                p.copy_(torch.from_numpy(flat[at:at + n].reshape(p.shape).copy()))
                at += n
        assert at == flat.size, f"{flat.size} weights, the net has {at}"

    def flat(self) -> np.ndarray:
        return np.concatenate([getattr(self, n).detach().cpu().float().numpy().ravel() for n in self.names]).astype("<f4")

    def init_fresh(self, seed: int = 0):
        g = torch.Generator().manual_seed(seed)
        with torch.no_grad():
            for name in self.names:
                p = getattr(self, name)
                if name == "lnG":
                    p.fill_(1.0)
                elif p.dim() == 1:
                    p.zero_()
                else:
                    p.copy_(torch.randn(p.shape, generator=g) * (2.0 / p.shape[-1]) ** 0.5 * 0.5)

    # ── the forward pass ──
    def embed(self) -> torch.Tensor:
        h = torch.relu(self.cards @ self.W1.T + self.b1)
        e = h @ self.W2.T + self.b2
        e = e.clone()
        e[0] = 0  # "no card"
        return e

    def forward(self, b: Batch):
        """Returns (option logits [O], win-share logits [B, SEATS] with absent seats at -inf)."""
        e = self.embed()                                       # [Nc, E]
        B = b.glob.shape[0]
        table = torch.einsum("zhe,ce->zch", self.Wz, e)        # [Z, Nc, H]: every zone × card, once
        tok = table[b.tok_z, b.tok_c]                          # [T, H]
        pre = b.glob @ self.Wg.T + self.bg
        pre = pre.index_add(0, b.tok_b, tok)
        h = torch.relu(nn.functional.layer_norm(pre, (pre.shape[-1],), self.lnG, self.lnB, eps=1e-5))
        ctx = torch.relu(h @ self.W3.T + self.b3)              # [B, H]

        base = ctx @ self.A.T + self.bo                        # [B, HO]
        oh = base[b.opt_b] + e[b.opt_c1] @ self.B1.T + e[b.opt_c2] @ self.B2.T + self.Bk[b.opt_kind] + b.opt_num @ self.Bn.T
        logits = torch.relu(oh) @ self.wo + self.wob[0]        # [O]

        v = torch.relu(ctx @ self.V1.T + self.bv1) @ self.V2.T + self.bv2  # [B, SEATS]
        seat = torch.arange(self.meta.SEATS, device=v.device)[None, :]
        v = v.masked_fill(seat >= b.players[:, None], float("-inf"))
        return logits, v


def batch_from_json(rows: list[dict], K: int) -> Batch:
    """Decisions as dump.ts writes them (the parity check)."""
    glob, players, tb, tz, tc, ob, ok, o1, o2, on = [], [], [], [], [], [], [], [], [], []
    for i, r in enumerate(rows):
        glob.append(r["glob"])
        players.append(r["players"])
        tb += [i] * len(r["cards"]); tz += r["zones"]; tc += r["cards"]
        for o in r["options"]:
            ob.append(i); ok.append(o["kind"]); o1.append(o["c1"]); o2.append(o["c2"]); on.append(o["num"])
    L = lambda x: torch.tensor(x, dtype=torch.long)
    return Batch(torch.tensor(glob, dtype=torch.float32), L(players), L(tb), L(tz), L(tc), L(ob), L(ok), L(o1), L(o2),
                 torch.tensor(on, dtype=torch.float32).reshape(-1, K), torch.zeros(len(ok), dtype=torch.float32))
