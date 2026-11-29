"""PPO (docs/ml.md stage c): one iteration's learning from the self-play shards the actors wrote.

A step is one decision (a turn move, or one pick or STOP of an answer). Each seat of each game is one sequence, in the
order its decisions were made. The only reward is the seat's win share at the end (a stall: 0), undiscounted. The
baseline is the value head's share for the acting seat. Advantages are GAE that runs unbroken through a turn (λ 1: the
values inside a turn are noisy, and how many picks a turn takes depends on card text) and decays by λ_turn from one of
the seat's turns to the next. They are scaled to mean 0, spread 1 within each player count.

The ratio is taken against the odds the learner's weights give in PyTorch before the update (the proximal policy, so it
is exactly 1 at the start); the odds the TypeScript actors recorded only check that the right weights played. A KL term
holds the policy near an anchor net (the cloned one) early on.

Games played ahead, beside the update before (docs/ml.md "Playing ahead"), were played by weights one update behind: the
behaviour net, given as `behaviour`. The recorded odds are then checked against its odds, and each sampled decision's PPO
term is multiplied by how much likelier the proximal policy makes the move than the behaviour one did, at most is_clip
(decoupled PPO, Hilton et al.). The clip, kl_stop and the values stay the learner's own. Without it, nothing differs.

The policy is the net's score plus the option's recorded nudge (optBias: a rival's style). Who chose (src) decides what
a decision teaches: 0, the net's own sample, the PPO term as above. 1, a practice forcer: the same term with its
advantage (either sign) times forced_weight, and no earlier decision of the seat is credited through it. 2, look-ahead:
no PPO term, only search_weight times the cross-entropy towards the move it chose. Entropy, the anchor term and the
value targets cover every decision; the advantages' scale and the KL and clip figures come from the sampled ones."""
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
    forced_weight: float = 0.5
    search_weight: float = 0.1
    is_clip: float = 2.0  # the most a move played by weights behind the learner's can weigh (its importance weight)

    def dict(self):
        return asdict(self)


def gae(v: np.ndarray, ret: np.ndarray, group: np.ndarray, turn: np.ndarray, lam_turn: float, lam_step: float, src: np.ndarray | None = None) -> np.ndarray:
    """Advantages. `group`: which sequence each row belongs to (rows of one sequence are in order, not necessarily
    together); `ret`: each row's sequence's final return; the only reward is that return, at the end. `src`: nothing
    flows back from a forced row (1) to the one before it, which keeps its own one-step difference."""
    order = np.argsort(group, kind="stable")
    g, vv, t, r = group[order].tolist(), v[order].tolist(), turn[order].tolist(), ret[order].tolist()
    forced = (src[order] == 1).tolist() if src is not None else [False] * len(g)
    out = np.zeros(len(order), dtype=np.float32)
    adv = [0.0] * len(g)
    last = 0.0
    for i in range(len(g) - 1, -1, -1):
        if i == len(g) - 1 or g[i + 1] != g[i]:
            last = r[i] - vv[i]
        else:
            lam = 0.0 if forced[i + 1] else lam_step if t[i + 1] == t[i] else lam_turn
            last = (vv[i + 1] - vv[i]) + lam * last
        adv[i] = last
    out[order] = adv
    return out


def normalise(adv: np.ndarray, players: np.ndarray, ref: np.ndarray | None = None) -> np.ndarray:
    """Mean 0 and spread 1 within each player count (a 5-player share varies less than a 2-player one). The mean and
    spread are those of the rows `ref` marks (all of them if it marks fewer than two of a count)."""
    out = adv.copy()
    for n in np.unique(players):
        m = players == n
        r = m if ref is None else m & ref
        if r.sum() < 2:
            r = m
        out[m] = (adv[m] - adv[r].mean()) / (adv[r].std() + 1e-6)
    return out


@torch.no_grad()
def log_odds(net: WolNet, data: Data, dev, chunk: int = 4096):
    """Every option's log odds [options] (its nudge included) and every decision's value for its own seat [n], under
    `net`."""
    lp = np.zeros(len(data.cols["optKind"]), dtype=np.float32)
    v0 = np.zeros(data.n, dtype=np.float32)
    chunks = (np.arange(i, min(i + chunk, data.n)) for i in range(0, data.n, chunk))
    for idx, (b, *_) in prefetch(data, chunks, dev):
        logits, v = net(b)
        lp[data.opt_index(idx)] = segment_log_softmax(logits + b.opt_bias, b.opt_b, len(idx)).cpu().numpy()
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


def importance(data: Data, old_lp: np.ndarray, behav_lp: np.ndarray, clip: float) -> tuple[np.ndarray, dict]:
    """Each decision's weight when `behav_lp`'s weights played it and `old_lp`'s learn from it: for a move the net
    sampled, its odds under the learner's over its odds under the player's, at most `clip`; 1 for a forced or searched
    one, weighted as ever. And what to watch, over the sampled ones: `behaviour_kl`, the mean of the player's log odds
    less the learner's (how far apart the two are), and `is_clipped`, the share the limit held."""
    label = data.opt0[:-1] + data.cols["label"].astype(np.int64)
    sampled = data.cols["src"] == 0
    gap = (old_lp[label].astype(np.float64) - behav_lp[label])[sampled]
    ratio = np.exp(np.minimum(gap, 50.0))  # (far over any limit, and short of overflowing)
    isw = np.ones(data.n, dtype=np.float32)
    isw[sampled] = np.minimum(ratio, clip)
    any_sampled = bool(sampled.any())
    return isw, {"behaviour_kl": float(-gap.mean()) if any_sampled else 0.0, "is_clipped": float((ratio > clip).mean()) if any_sampled else 0.0}


def prepare(net: WolNet, anchor: WolNet, data: Data, cfg: PpoConfig, dev, check: bool = True, behaviour: WolNet | None = None) -> dict:
    """Everything fixed over an iteration's epochs: old log odds, anchor log odds, advantages, the checks' numbers.
    `behaviour`: the weights that played, when they aren't `net`'s: the recorded odds are checked against theirs, and
    each decision gets its importance weight (`isw`)."""
    assert int(data.cols["nOpt"].min()) >= 2, "a decision with only one option was recorded"
    net.eval()
    old_lp, v0 = log_odds(net, data, dev)
    anchor_lp, _ = log_odds(anchor, data, dev)
    behav_lp = old_lp
    if behaviour is not None:
        behaviour.eval()
        behav_lp, _ = log_odds(behaviour, data, dev)
    logp_err = check_logp(data, behav_lp) if check else None
    lagged = {}
    if behaviour is not None:
        isw, watched = importance(data, old_lp, behav_lp, cfg.is_clip)
        lagged = {"isw": isw, **watched}
    ret = data.cols["value"][:, 0].astype(np.float32)
    group = data.game_keys() * 8 + data.cols["seat"].astype(np.int64)
    src = data.cols["src"]
    adv = gae(v0, ret, group, data.cols["turn"].astype(np.int64), cfg.lam_turn, cfg.lam_step, src)
    sampled = src == 0
    adv_std = float(adv[sampled].std()) if sampled.any() else 0.0
    players = data.cols["players"]
    # how good the value head is on games it has never seen (these), per count
    value = {}
    for n in np.unique(players):
        m = players == n
        var = float(ret[m].var())
        value[int(n)] = {"explained": round(1 - float((ret[m] - v0[m]).var()) / var, 4) if var > 0 else 0.0,
                         "mean_v": round(float(v0[m].mean()), 4), "mean_return": round(float(ret[m].mean()), 4)}
    net.train()
    adv = normalise(adv, players, sampled)
    adv[src == 1] *= cfg.forced_weight
    return {"old_lp": old_lp, "anchor_lp": anchor_lp, "adv": adv, "adv_std": adv_std, "value": value, "logp_error": logp_err, **lagged}


def losses(net: WolNet, batch: tuple, old_lp: torch.Tensor, anchor_lp: torch.Tensor, adv: torch.Tensor, cfg: PpoConfig, beta: float, src: torch.Tensor | None = None,
           isw: torch.Tensor | None = None):
    """The PPO loss of one batch (old_lp and anchor_lp per option, adv per decision, forced ones already weighted) and
    what to watch. `src` [decisions]: who chose each; None: the net sampled them all. `isw` [decisions]: each one's
    importance weight, when other weights than old_lp's played (prepare); None: they are all 1."""
    b, label, nopt, value, _ = batch
    n = len(label)
    dev = label.device
    logits, v = net(b)
    logits = logits + b.opt_bias
    lp_all = segment_log_softmax(logits, b.opt_b, n)
    diff = lp_all[label] - old_lp[label]
    if src is not None:
        # a look-ahead move may be one the net found all but impossible: its ratio is never taken (it could overflow)
        searched = src == 2
        diff = torch.where(searched, torch.zeros_like(diff), diff)
    ratio = torch.exp(diff)
    gain = torch.minimum(ratio * adv, torch.clamp(ratio, 1 - cfg.eps, 1 + cfg.eps) * adv)
    if isw is not None:
        gain = isw * gain
    if src is not None:
        gain = torch.where(searched, cfg.search_weight * lp_all[label], gain)
    pg = -gain.mean()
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
        # how far the policy has moved is read off the sampled decisions only (a forced move's odds say nothing of it)
        own = slice(None) if src is None else src == 0
        approx, clipped, rr = (ratio - 1 - diff)[own], ((ratio - 1).abs() > cfg.eps).float()[own], ratio[own]
        if not len(rr):
            approx, clipped, rr = (torch.zeros(1, device=dev),) * 3
        stats = torch.stack([pg, val, ent, kl_anchor, approx.mean(), clipped.mean(), rr.max(), (best == anchor_best).float().mean()])
    return loss, val, stats


STATS = ("pg", "value_loss", "entropy", "kl_anchor", "approx_kl", "clip_frac", "ratio_max", "agree_anchor")


def optimisers(net: WolNet, cfg: PpoConfig):
    """The policy's optimiser (every weight) and the value head's own, for the warm-up that moves nothing else."""
    policy = torch.optim.AdamW(net.parameters(), lr=cfg.lr, weight_decay=cfg.weight_decay)
    value = torch.optim.AdamW([getattr(net, n) for n in VALUE_PARAMS], lr=cfg.value_lr, weight_decay=cfg.weight_decay)
    return policy, value


def train(net: WolNet, anchor: WolNet, opt, value_opt, data: Data, cfg: PpoConfig, beta: float, dev, value_only: bool = False, seed: int = 0, check: bool = True,
          behaviour: WolNet | None = None) -> dict:
    """One iteration. `value_only`: only the value head learns (the warm-up on the first iterations' games). `behaviour`:
    the weights that played these games, when they aren't `net`'s (prepare)."""
    fixed = prepare(net, anchor, data, cfg, dev, check, behaviour)
    lagged = "isw" in fixed
    for g in opt.param_groups:
        g["lr"] = cfg.lr
    for g in value_opt.param_groups:
        g["lr"] = cfg.value_lr
    rng = np.random.default_rng(seed)
    src = data.cols["src"]
    mixed = bool((src != 0).any())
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
            loss, val, stats = losses(net, batch, to(fixed["old_lp"][at]), to(fixed["anchor_lp"][at]), to(fixed["adv"][idx]), cfg, beta, to(src[idx]) if mixed else None,
                                      to(fixed["isw"][idx]) if lagged else None)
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
            "stalled_share": float((data.cols["end"] == 1).mean()),
            "forced_share": float((src == 1).mean()), "search_share": float((src == 2).mean()),
            **({"behaviour_kl": fixed["behaviour_kl"], "is_clipped": fixed["is_clipped"]} if lagged else {})}
