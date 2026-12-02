"""The trainer's losses (docs/az.md, S7): AZ's (the search's policy as the target) and PPO's (the comparison arm), both
with the value head's cross-entropy on the win shares and the side heads' squared errors; and PPO's advantages.

A batch's options lie flat (replay.to_torch): `batch.opt_b` says whose each is, `t["first"]` where each decision's
begin."""
from __future__ import annotations

import numpy as np
import torch

from .model import Batch, side_loss, value_loss


def segment_log_softmax(logits: torch.Tensor, seg: torch.Tensor, n: int) -> torch.Tensor:
    """The log softmax of `logits` [O] within each of `n` segments (`seg` [O] says which)."""
    top = logits.new_zeros(n).scatter_reduce(0, seg, logits.detach(), "amax", include_self=False)
    shifted = logits - top[seg]
    total = logits.new_zeros(n).index_add(0, seg, shifted.exp())
    return shifted - total.log()[seg]


def per_decision(x: torch.Tensor, seg: torch.Tensor, n: int) -> torch.Tensor:
    """`x` [O] summed within each decision."""
    return x.new_zeros(n).index_add(0, seg, x)


def best_option(x: torch.Tensor, seg: torch.Tensor, n: int) -> torch.Tensor:
    """Each decision's option with the largest `x` (the first of equals), as an index into the O options."""
    top = x.new_zeros(n).scatter_reduce(0, seg, x, "amax", include_self=False)
    at = torch.arange(len(x), device=x.device)
    where = torch.where(x == top[seg], at, torch.full_like(at, len(x)))
    return seg.new_full((n,), len(x)).scatter_reduce(0, seg, where, "amin", include_self=True)


def row_keep(n: int, share: float, key: list[int]) -> np.ndarray | None:
    """Which of a batch's `n` rows count towards the value and side losses: each with chance `share`, drawn from `key`
    (the seed and where the run is: the same after a resume), and never none. None: all of them."""
    if share >= 1.0:
        return None
    rng = np.random.default_rng(key)
    keep = rng.random(n) < share
    if not keep.any():
        keep[rng.integers(0, n)] = True
    return keep


def smoothed(target: torch.Tensor, players: torch.Tensor, smooth: float) -> torch.Tensor:
    """The value target mixed with an equal share of the seats present: (1 - smooth) * target + smooth / players. A seat
    that is absent stays exactly 0."""
    there = torch.arange(target.shape[1], device=target.device)[None, :] < players[:, None]
    mix = (1 - smooth) * target + smooth / players[:, None].to(target.dtype)
    return torch.where(there, mix, torch.zeros_like(target))


def heads(value: torch.Tensor, side: torch.Tensor, t: dict, players: torch.Tensor, cfg,
          keep: np.ndarray | None = None) -> tuple[torch.Tensor, dict]:
    """The value and side losses, weighted and summed, and each by name (unweighted). `keep` [B] (row_keep): only those
    rows count (a game's rows share one target, and a net that sees them all learns the game: docs/az.md, "Value-head
    fix"); the side heads too if `cfg.side_subset`. The value target is smoothed by `cfg.value_smooth`."""
    target = t["value"]
    ss, pv, ps = t["side"], players, players
    if keep is not None:
        k = torch.from_numpy(keep).to(value.device)
        value, target, pv = value[k], target[k], players[k]
        if cfg.side_subset:
            side, ss, ps = side[k], ss[k], players[k]
    v = value_loss(value, smoothed(target, pv, cfg.value_smooth), pv)
    s = side_loss(side, ss, ps)
    total = cfg.value * v + cfg.vp * s["vp"] + cfg.turns * s["turns"] + cfg.beaten * s["beaten"]
    return total, {"value": v, **s}


AZ_STATS = ("loss", "policy", "value", "vp", "turns", "beaten", "entropy", "target_entropy", "kl", "agree")


def az(net, batch: Batch, t: dict, cfg, keep: np.ndarray | None = None) -> tuple[torch.Tensor, torch.Tensor]:
    """AZ's loss of one batch, and the numbers AZ_STATS names: the policy's cross-entropy against the search's target pi
    (over each decision's options), plus the value and side losses."""
    logits, value, side = net(batch)
    n = len(t["chosen"])
    lp = segment_log_softmax(logits, batch.opt_b, n)
    pi = t["pi"]
    policy = -per_decision(pi * lp, batch.opt_b, n).mean()
    rest, by = heads(value, side, t, batch.players, cfg, keep)
    loss = cfg.policy * policy + rest
    with torch.no_grad():
        entropy = -per_decision(torch.exp(lp) * lp, batch.opt_b, n).mean()
        h = -per_decision(torch.xlogy(pi, pi), batch.opt_b, n).mean()
        agree = (best_option(logits, batch.opt_b, n) == best_option(pi, batch.opt_b, n)).float().mean()
        stats = torch.stack([loss, policy, by["value"], by["vp"], by["turns"], by["beaten"], entropy, h, policy - h, agree])
    return loss, stats


PPO_STATS = ("loss", "pg", "value", "vp", "turns", "beaten", "entropy", "approx_kl", "clip_frac", "ratio_mean", "ratio_max")


def ppo(net, batch: Batch, t: dict, old: torch.Tensor, adv: torch.Tensor, isw: torch.Tensor, cfg,
        keep: np.ndarray | None = None) -> tuple[torch.Tensor, torch.Tensor]:
    """PPO's loss of one batch (as ml/wolml/ppo.py has it, without the anchor, the forced and the search rows), and the
    numbers PPO_STATS names. Per decision: `old` the log odds of the move made under the weights as the iteration began,
    `adv` its advantage, `isw` its importance weight (1 when those weights played it)."""
    logits, value, side = net(batch)
    n = len(t["chosen"])
    lp_all = segment_log_softmax(logits, batch.opt_b, n)
    diff = lp_all[t["first"] + t["chosen"]] - old
    ratio = torch.exp(diff)
    pg = -(isw * torch.minimum(ratio * adv, torch.clamp(ratio, 1 - cfg.eps, 1 + cfg.eps) * adv)).mean()
    entropy = -per_decision(torch.exp(lp_all) * lp_all, batch.opt_b, n).mean()
    rest, by = heads(value, side, t, batch.players, cfg, keep)
    loss = cfg.policy * pg - cfg.ent * entropy + rest
    with torch.no_grad():
        stats = torch.stack([loss, pg, by["value"], by["vp"], by["turns"], by["beaten"], entropy,
                             (ratio - 1 - diff).mean(), ((ratio - 1).abs() > cfg.eps).float().mean(), ratio.mean(), ratio.max()])
    return loss, stats


def gae(v: np.ndarray, ret: np.ndarray, group: np.ndarray, at: np.ndarray, turn: np.ndarray, lam_turn: float,
        lam_step: float) -> np.ndarray:
    """Advantages (ml/wolml/ppo.py's, without forced rows). `group`: which sequence (a seat of a game) each row belongs
    to; `at`: its place in the game; `v` the value head's share for the acting seat there; `ret` the seat's final share,
    the only reward, undiscounted. Decays by lam_step between decisions of one turn and lam_turn from one of the seat's
    turns to the next."""
    order = np.lexsort((at, group))
    g, vv, t, r = group[order].tolist(), v[order].tolist(), turn[order].tolist(), ret[order].tolist()
    out = np.zeros(len(order), dtype=np.float32)
    adv = [0.0] * len(g)
    last = 0.0
    for i in range(len(g) - 1, -1, -1):
        if i == len(g) - 1 or g[i + 1] != g[i]:
            last = r[i] - vv[i]
        else:
            lam = lam_step if t[i + 1] == t[i] else lam_turn
            last = (vv[i + 1] - vv[i]) + lam * last
        adv[i] = last
    out[order] = adv
    return out


def normalise(adv: np.ndarray, players: np.ndarray) -> np.ndarray:
    """Mean 0 and spread 1 within each player count (a 5-player share varies less than a 2-player one)."""
    out = adv.copy()
    for n in np.unique(players):
        m = players == n
        if m.sum() < 2:
            out[m] = 0.0
            continue
        out[m] = (adv[m] - adv[m].mean()) / (adv[m].std() + 1e-6)
    return out
