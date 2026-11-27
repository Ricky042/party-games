"""PPO (docs/ml.md stage c): one iteration's learning from the self-play shards the actors wrote.

A step is one decision (a turn move, or one pick or STOP of an answer). Each seat of each game is one sequence, in the
order its decisions were made. The only reward is the seat's win share at the end (a stall: 0), undiscounted. The
baseline is the value head's share for the acting seat. Advantages are GAE that runs unbroken through a turn (λ 1: the
values inside a turn are noisy, and how many picks a turn takes depends on card text) and decays by λ_turn from one of
the seat's turns to the next. They are scaled to mean 0, spread 1 within each player count.

The ratio is taken against the odds the acting weights give in PyTorch (so it is exactly 1 at the start); the odds the
TypeScript actors recorded only check that the right weights played. A KL term holds the policy near an anchor net (the
cloned one) early on."""
from __future__ import annotations

from dataclasses import asdict, dataclass

import numpy as np
import torch

from .model import WolNet
from .shards import Data, prefetch, segment_argmax, segment_log_softmax

VALUE_PARAMS = ("V1", "bv1", "V2", "bv2")


@dataclass
class PpoConfig:
    eps: float = 0.2
    ent: float = 0.002
    value: float = 0.5
    lr: float = 1e-4
    value_lr: float = 3e-4
    weight_decay: float = 1e-5
    clip: float = 0.5
    minibatch: int = 4096
    epochs: int = 3
    kl_stop: float = 0.015
    lam_turn: float = 0.85
    lam_step: float = 1.0

    def dict(self):
        return asdict(self)


def gae(v: np.ndarray, ret: np.ndarray, group: np.ndarray, turn: np.ndarray, lam_turn: float, lam_step: float) -> np.ndarray:
    """Advantages. `group`: which sequence each row belongs to (rows of one sequence are in order, not necessarily
    together); `ret`: each row's sequence's final return; the only reward is that return, at the end."""
    order = np.argsort(group, kind="stable")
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
        out[m] = (adv[m] - adv[m].mean()) / (adv[m].std() + 1e-6)
    return out


@torch.no_grad()
def log_odds(net: WolNet, data: Data, dev, chunk: int = 4096):
    """Every option's log odds [options] and every decision's value for its own seat [n], under `net`."""
    lp = np.zeros(len(data.cols["optKind"]), dtype=np.float32)
    v0 = np.zeros(data.n, dtype=np.float32)
    chunks = (np.arange(i, min(i + chunk, data.n)) for i in range(0, data.n, chunk))
    for idx, (b, *_) in prefetch(data, chunks, dev):
        logits, v = net(b)
        lp[data.opt_index(idx)] = segment_log_softmax(logits, b.opt_b, len(idx)).cpu().numpy()
        v0[idx] = torch.softmax(v, dim=1)[:, 0].cpu().numpy()
    return lp, v0


def check_logp(data: Data, old_lp: np.ndarray) -> dict:
    """The odds the actors recorded against the same weights' odds here: far apart means the wrong weights or features."""
    label = data.opt0[:-1] + data.cols["label"].astype(np.int64)
    err = np.abs(np.maximum(old_lp[label], np.log(1e-12)) - data.cols["logp"])
    out = {"max": float(err.max()), "mean": float(err.mean())}
    if out["max"] > 5e-3 or out["mean"] > 1e-4:
        raise RuntimeError(f"recorded log odds differ from these weights' (max {out['max']:.2e}, mean {out['mean']:.2e}): wrong weights file, or the features changed")
    return out


def prepare(net: WolNet, anchor: WolNet, data: Data, cfg: PpoConfig, dev, check: bool = True) -> dict:
    """Everything fixed over an iteration's epochs: old log odds, anchor log odds, advantages, the checks' numbers."""
    assert int(data.cols["nOpt"].min()) >= 2, "a forced decision was recorded"
    net.eval()
    old_lp, v0 = log_odds(net, data, dev)
    anchor_lp, _ = log_odds(anchor, data, dev)
    logp_err = check_logp(data, old_lp) if check else None
    ret = data.cols["value"][:, 0].astype(np.float32)
    group = data.game_keys() * 8 + data.cols["seat"].astype(np.int64)
    adv = gae(v0, ret, group, data.cols["turn"].astype(np.int64), cfg.lam_turn, cfg.lam_step)
    players = data.cols["players"]
    # how good the value head is on games it has never seen (these), per count
    value = {}
    for n in np.unique(players):
        m = players == n
        var = float(ret[m].var())
        value[int(n)] = {"explained": round(1 - float((ret[m] - v0[m]).var()) / var, 4) if var > 0 else 0.0,
                         "mean_v": round(float(v0[m].mean()), 4), "mean_return": round(float(ret[m].mean()), 4)}
    net.train()
    return {"old_lp": old_lp, "anchor_lp": anchor_lp, "adv": normalise(adv, players), "adv_std": float(adv.std()), "value": value, "logp_error": logp_err}


def losses(net: WolNet, batch: tuple, old_lp: torch.Tensor, anchor_lp: torch.Tensor, adv: torch.Tensor, cfg: PpoConfig, beta: float):
    """The PPO loss of one batch (old_lp and anchor_lp per option, adv per decision) and what to watch."""
    b, label, nopt, value, _ = batch
    n = len(label)
    dev = label.device
    logits, v = net(b)
    lp_all = segment_log_softmax(logits, b.opt_b, n)
    diff = lp_all[label] - old_lp[label]
    ratio = torch.exp(diff)
    pg = -torch.minimum(ratio * adv, torch.clamp(ratio, 1 - cfg.eps, 1 + cfg.eps) * adv).mean()
    per = lambda x: torch.zeros(n, device=dev, dtype=x.dtype).index_add(0, b.opt_b, x)
    ent = -per(torch.exp(lp_all) * lp_all).mean()
    # KL(anchor ‖ policy): the policy may not drop what the anchor would do
    kl_anchor = per(torch.exp(anchor_lp) * (anchor_lp - lp_all)).mean()
    mask = torch.isfinite(v)
    val = -(value * torch.log_softmax(v, dim=1).masked_fill(~mask, 0.0)).sum(1).mean()
    loss = pg - cfg.ent * ent + beta * kl_anchor + cfg.value * val
    with torch.no_grad():
        first = torch.cat([torch.zeros(1, dtype=torch.long, device=dev), torch.cumsum(nopt, 0)[:-1]])
        anchor_best = segment_argmax(anchor_lp, b.opt_b, n, first)
        best = segment_argmax(logits, b.opt_b, n, first)
        stats = torch.stack([pg, val, ent, kl_anchor, (ratio - 1 - diff).mean(), ((ratio - 1).abs() > cfg.eps).float().mean(), ratio.max(), (best == anchor_best).float().mean()])
    return loss, val, stats


STATS = ("pg", "value_loss", "entropy", "kl_anchor", "approx_kl", "clip_frac", "ratio_max", "agree_anchor")


def optimisers(net: WolNet, cfg: PpoConfig):
    """The policy's optimiser (every weight) and the value head's own, for the warm-up that moves nothing else."""
    policy = torch.optim.AdamW(net.parameters(), lr=cfg.lr, weight_decay=cfg.weight_decay)
    value = torch.optim.AdamW([getattr(net, n) for n in VALUE_PARAMS], lr=cfg.value_lr, weight_decay=cfg.weight_decay)
    return policy, value


def train(net: WolNet, anchor: WolNet, opt, value_opt, data: Data, cfg: PpoConfig, beta: float, dev, value_only: bool = False, seed: int = 0, check: bool = True) -> dict:
    """One iteration. `value_only`: only the value head learns (the warm-up on the first iterations' games)."""
    fixed = prepare(net, anchor, data, cfg, dev, check)
    for g in opt.param_groups:
        g["lr"] = cfg.lr
    for g in value_opt.param_groups:
        g["lr"] = cfg.value_lr
    rng = np.random.default_rng(seed)
    order = np.arange(data.n)
    nb = max(1, data.n // cfg.minibatch)
    size = data.n // nb
    epochs = []
    first = None
    for ep in range(cfg.epochs):
        rng.shuffle(order)
        sums = torch.zeros(len(STATS), device=dev)
        batches = (order[k * size:(k + 1) * size] for k in range(nb))
        for k, (idx, batch) in enumerate(prefetch(data, batches, dev)):
            at = data.opt_index(idx)
            to = lambda x: torch.from_numpy(x).to(dev)
            loss, val, stats = losses(net, batch, to(fixed["old_lp"][at]), to(fixed["anchor_lp"][at]), to(fixed["adv"][idx]), cfg, beta)
            if ep == 0 and k == 0:
                first = dict(zip(STATS, stats.tolist()))
            net.zero_grad(set_to_none=True)
            (val if value_only else loss).backward()
            torch.nn.utils.clip_grad_norm_(net.parameters(), cfg.clip)
            (value_opt if value_only else opt).step()
            sums += stats
        mean = dict(zip(STATS, (sums / nb).tolist()))
        epochs.append(mean)
        if not value_only and mean["approx_kl"] > cfg.kl_stop:
            break
    return {"decisions": int(data.n), "batches": nb, "epochs": len(epochs), "value_only": value_only, "beta": beta,
            "first_batch": first, "mean": epochs[-1], "adv_std": fixed["adv_std"], "value": fixed["value"], "logp_error": fixed["logp_error"],
            "stalled_share": float((data.cols["end"] == 1).mean())}
