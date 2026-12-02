"""The trainer's checks (docs/az.md, S7), on toy shards the TypeScript side plays (src/sim/dc/az/train.test.ts writes
them and calls this): python -m wolaz.checks <dir>

<dir> holds az_model/ and az/ (searched shards of that model's games), ppo_model/ and ppo/ (sampled shards of its
games), old/ (sampled shards of another model's games) and edge/ (made-up rows: the longest lists, empty ones). Under
<dir>/work/ it makes run directories of its own. It prints a line of JSON with what it measured, the exported models'
paths among it, and exits 1 at the first thing that is wrong."""
from __future__ import annotations

import hashlib
import json
import shutil
import sys
import time
from pathlib import Path

import numpy as np
import torch

from . import losses
from .model import ABSENT, Meta, collate, side_loss, value_loss
from .replay import Part, Replay, to_torch, window_target
from .shards import Shard, check, read_columns, targets_of
from .train import Config, Trainer, defaults, vp_lead_error

QUIET = lambda _message: None


class Killed(Exception):
    pass


def again(run: Path, **how) -> Trainer:
    """A run taken up from its checkpoint, on the CPU as it was started."""
    return Trainer(run, device="cpu", log=QUIET, **how)


def must(what: bool, why: str):
    if not what:
        raise AssertionError(why)


def shards_in(d: Path) -> list[Path]:
    got = sorted(d.glob("*.wls2"))
    must(bool(got), f"no shards in {d}")
    return got


def fresh_run(work: Path, name: str, paths: list[Path]) -> Path:
    run = work / name
    shutil.rmtree(run, ignore_errors=True)
    (run / "shards").mkdir(parents=True)
    add(run, paths)
    return run


def add(run: Path, paths: list[Path]):
    for p in paths:
        shutil.copy2(p, run / "shards" / p.name)


def rows_of(paths) -> int:
    return sum(read_columns(p)[0]["rows"] for p in paths)


def edit_header(src: Path, dst: Path, change):
    data = src.read_bytes()
    n = int.from_bytes(data[4:8], "little")
    header = json.loads(data[8:8 + n])
    change(header)
    text = json.dumps(header).encode()
    text = text.ljust((8 + len(text) + 15) // 16 * 16 - 8)
    dst.write_bytes(b"WLS2" + len(text).to_bytes(4, "little") + text + data[8 + n:])


def same_bits(a: torch.Tensor, b: torch.Tensor) -> bool:
    if a.shape != b.shape or a.dtype != b.dtype:
        return False
    return torch.equal(a.view(torch.int32), b.view(torch.int32)) if a.dtype == torch.float32 else torch.equal(a, b)


def check_gae():
    v = np.array([0.2, 0.9, 0.3, 0.5, 0.1], dtype=np.float32)
    ret = np.array([1.0, 0.0, 1.0, 1.0, 0.0], dtype=np.float32)
    group = np.array([7, 9, 7, 7, 9])
    at = np.array([0, 1, 4, 6, 8])
    turn = np.array([1, 1, 1, 2, 3])
    got = losses.gae(v, ret, group, at, turn, 0.5, 1.0)
    # group 7, rows 0, 2, 3: 1 - 0.5; then across a turn (λ 0.5); then within one (λ 1). Group 9, rows 1 and 4
    want = [0.1 + (0.2 + 0.5 * 0.5), (0.1 - 0.9) + 0.5 * -0.1, 0.2 + 0.5 * 0.5, 0.5, -0.1]
    must(np.allclose(got, want, atol=1e-6), f"gae gives {got}, not {want}")
    order = np.array([3, 4, 0, 2, 1])  # the rows in any order
    got = losses.gae(v[order], ret[order], group[order], at[order], turn[order], 0.5, 1.0)
    must(np.allclose(got, np.array(want)[order], atol=1e-6), "gae depends on the order the rows come in")
    adv = losses.normalise(np.array([1.0, 3.0, 10.0, 30.0], dtype=np.float32), np.array([2, 2, 5, 5]))
    must(np.allclose(adv, [-1, 1, -1, 1], atol=1e-5), f"normalise by player count gives {adv}")


def check_value_rows():
    """The value head's row subset and label smoothing (docs/az.md, "Value-head fix")."""
    must(defaults("az").value_rows == 1 / 32 and defaults("ppo").value_rows == 1 / 16, "the defaults' shares")
    must(defaults("az").value_smooth == 0.1 and defaults("ppo").value_smooth == 0.1, "the defaults' smoothing")
    must(losses.row_keep(50, 1.0, [1, 2, 2]) is None, "a share of 1 keeps every row, the old way")
    a, b = losses.row_keep(4096, 1 / 32, [1, 7, 2]), losses.row_keep(4096, 1 / 32, [1, 7, 2])
    must(np.array_equal(a, b), "the same seed and step draw other rows")
    must(not np.array_equal(a, losses.row_keep(4096, 1 / 32, [1, 8, 2])), "two steps draw the same rows")
    must(a.dtype == bool and a.shape == (4096,) and abs(a.mean() - 1 / 32) < 0.01, f"the rows kept: {a.mean():.4f} of 1/32")
    must(all(losses.row_keep(3, 1e-9, [1, s, 2]).sum() == 1 for s in range(20)), "a batch is left with no row")
    players = torch.tensor([2, 3, 5, 4])
    target = torch.tensor([[0.7, 0.3, 9.0, 9.0, 9.0], [1.0, 0.0, 0.0, 9.0, 9.0], [0.2, 0.2, 0.2, 0.2, 0.2], [0.0, 1.0, 0.0, 0.0, 9.0]])
    s = losses.smoothed(target, players, 0.1)
    there = torch.arange(5)[None, :] < players[:, None]
    must(s.shape == target.shape and bool((s[~there] == 0).all()), "smoothing left something on an absent seat")
    must(bool(torch.allclose(s.sum(1), torch.ones(4))), f"smoothed shares do not sum to 1: {s.sum(1)}")
    must(abs(float(s[1, 0]) - (0.9 + 0.1 / 3)) < 1e-6 and abs(float(s[1, 1]) - 0.1 / 3) < 1e-6, f"smoothed row: {s[1]}")
    must(bool(torch.equal(losses.smoothed(target, players, 0.0)[~there], torch.zeros(int((~there).sum())))), "no smoothing: absent seats")
    # the heads: absent seats are masked, a subset counts only its rows, the old way is reachable
    g = torch.Generator().manual_seed(0)
    value = torch.randn(4, 5, generator=g).masked_fill(~there, ABSENT).requires_grad_()
    side = torch.randn(4, 11, generator=g)
    tt = {"value": target, "side": torch.randn(4, 11, generator=g)}
    cfg = Config()
    old = Config(value_rows=1.0, value_smooth=0.0)
    full, by = losses.heads(value, side, tt, players, old)
    must(abs(float(by["value"]) - float(value_loss(value, target, players))) < 1e-6, "the old way is not value_loss")
    keep = np.array([True, False, True, False])
    for sub in (1, 0):
        c = Config(side_subset=sub, value_smooth=0.0)
        _, by = losses.heads(value, side, tt, players, c, keep)
        must(abs(float(by["value"]) - float(value_loss(value[[0, 2]], target[[0, 2]], players[[0, 2]]))) < 1e-6, "value over the kept rows")
        want = side_loss(side[[0, 2]] if sub else side, tt["side"][[0, 2]] if sub else tt["side"], players[[0, 2]] if sub else players)
        must(all(abs(float(by[k]) - float(want[k])) < 1e-6 for k in want), f"side losses with side_subset {sub}")
    total, by = losses.heads(value, side, tt, players, cfg, keep)
    total.backward()
    must(bool(torch.isfinite(total)) and value.grad.shape == (4, 5) and bool((value.grad[~there] == 0).all()), "gradient on absent seats")
    must(float(value.grad[1].abs().sum()) == 0 and float(value.grad[0].abs().sum()) > 0, "a row left out still teaches the value head")
    # the VP-lead rule beats a blind guess where the leader wins, and is the blind guess where points say nothing
    r = np.random.default_rng(3)
    vp = r.integers(0, 30, (500, 5)).astype(np.float32)
    won = np.zeros((500, 5), dtype=np.float32)
    won[np.arange(500), vp[:, :3].argmax(1)] = 1.0
    ce = vp_lead_error([(vp, won, np.full(500, 3))])
    must(ce < 0.5 * np.log(3), f"the VP-lead rule on games the leader wins: {ce}")
    ce0 = vp_lead_error([(np.zeros((10, 5), dtype=np.float32), np.tile([1.0, 0, 0, 0, 0], (10, 1)).astype(np.float32), np.full(10, 2))])
    must(abs(ce0 - np.log(2)) < 1e-6, f"the VP-lead rule with no points differs from the blind guess: {ce0}")


def check_window():
    w = lambda n: window_target(n, 250_000, 0.75, 0.4, 3_000_000)
    must(w(100) == 100 and w(250_000) == 250_000, "the window holds every row up to the base")
    must(abs(w(1_000_000) - 250_000 * (1 + 0.4 * (4 ** 0.75 - 1) / 0.75)) <= 1, f"the window at 1M rows is {w(1_000_000)}")
    must(250_000 < w(500_000) < 500_000, "the window grows more slowly than the rows")
    must(w(10 ** 10) == 3_000_000, "the window is capped")
    must(window_target(900, 1000, 0.75, 0.4, 500) == 500, "the cap holds below the base too")


def check_replay(paths: list[Path], model: Path, out: dict, name: str):
    """A gathered batch is bit for bit what model.collate makes of the same rows, however the window is chunked and
    after rows have left it; and its rows come from the shards in proportion to their sizes."""
    meta = Meta.load(model)
    shards = [Shard(p) for p in paths]
    every = [(s, i) for s in shards for i in range(s.rows)]
    drop = min(len(every) // 3, shards[0].rows + 3)
    made = []
    for chunk in (7, 100, 10 ** 9):
        r = Replay(meta, chunk)
        for sid, p in enumerate(paths):
            header, cols = read_columns(p)
            r.add(Part.of_shard(header, cols, sid, meta), p.name, sid)
        r.drop_oldest(drop)
        must(len(r) == len(every) - drop and sum(e["rows"] - e["dead"] for e in r.entries) == len(r), "rows miscounted")
        made.append(r)
    left = every[drop:]
    rng = np.random.default_rng(3)
    idx = np.concatenate([[0, len(left) - 1], rng.integers(0, len(left), 300)])
    want_idx = np.sort(idx)
    rows = [s.row(i) for s, i in (left[j] for j in want_idx)]
    want = collate(rows, meta)
    t_want = targets_of([left[j] for j in want_idx])
    for r in made:
        c = r.gather(idx)
        must(np.array_equal(c["index"], want_idx), "gather's places")
        batch, t = to_torch(c, "cpu", meta)
        for f in ("glob", "seat", "players", "tok_b", "tok_z", "tok_c", "tok_x", "opt_b", "opt_kind", "opt_card", "opt_tok", "opt_num"):
            must(same_bits(getattr(batch, f), getattr(want, f)), f"{name}: a gathered batch's {f} differs from collate's (chunk {r.chunk})")
        for f in ("value", "side"):
            must(same_bits(t[f], torch.from_numpy(t_want[f].astype(np.float32))), f"{name}: the target {f} differs")
        must(np.array_equal(t["chosen"].numpy(), t_want["chosen"]) and np.array_equal(t["n_opt"].numpy(), t_want["nOpt"]), f"{name}: chosen or nOpt differ")
        must(np.array_equal(t["first"].numpy(), np.concatenate([[0], np.cumsum(t_want["nOpt"])[:-1]])), "where each row's options begin")
        key = "logp" if shards[0].sampled else "pi"
        must(same_bits(t[key], torch.from_numpy(t_want[key].astype(np.float32))), f"{name}: the target {key} differs")
        must(np.array_equal(c["shard"], [shards.index(left[j][0]) for j in want_idx]), "a row names another shard")
    r = made[1]
    drawn = r.gather(rng.integers(0, len(r), 20_000))["shard"]
    for e in r.entries:
        share, due = (drawn == e["id"]).mean(), (e["rows"] - e["dead"]) / len(r)
        must(abs(share - due) < 0.015, f"shard {e['id']} makes up {share:.3f} of the draws, {due:.3f} of the rows")
    out[f"{name}_bytes_per_row"] = round(r.nbytes() / sum(s.rows for s in shards))


def az_options(**more) -> dict:
    return {"batch": 64, "lr": 1e-3, "warmup": 5, "min_window": 200, "min_shards": 2, "ckpt_secs": 1e9, **more}


def check_az(d: Path, work: Path, out: dict):
    model, paths = d / "az_model", shards_in(d / "az")
    seen, held = paths[:-2], paths[-2:]
    n = rows_of(seen)
    run = fresh_run(work, "az", seen)
    # (all of a toy batch's 64 rows teach the value head here, the old way: a 1/32 share is 2 rows, too few for 60 steps
    # to show on the window; the resume checks below run with the defaults)
    t = Trainer(run, model=model, mode="az", options=az_options(value_rows=1.0, value_smooth=0.0), device="cpu", log=QUIET)
    try:
        again(run)
    except RuntimeError as e:
        must("another trainer" in str(e), str(e))
    else:
        raise AssertionError("two trainers took one folder")
    got = t.ingest()
    must(got["shards"] == len(seen) and got["rows"] == n, f"ingest took {got}")
    must(t.ingest()["shards"] == 0, "a shard was taken twice")
    must(t.waiting() == 4 * n, f"the budget is {t.waiting()}, 4 times {n} rows")
    before = t.measure()
    row = t.train(max_steps=60)
    after = t.measure()
    must(row["steps"] == 60, f"trained {row['steps']} steps of 60 (the data: {n} rows)")
    for k in ("loss", "policy", "kl"):
        must(row["last"][k] < row["first"][k], f"AZ {k} did not fall: {row['first'][k]} to {row['last'][k]}")
    must(after["value_ce"] < before["value_ce"] and after["kl"] < before["kl"], f"on the window: {before} to {after}")
    must(row["shards_per_batch"] > 0.6 * min(len(seen), 40) and row["largest_shard_share"] < 0.5,
         f"batches are not mixed: {row['shards_per_batch']} shards a batch, one up to {row['largest_shard_share']}")
    # the budget: all of it, then nothing until there is new data
    rest = t.train()
    must(rest["steps"] == 4 * n // 64 - 60 and t.used <= 4 * n and t.used > 4 * n - 64, f"the budget: used {t.used} of {4 * n}")
    idle = t.train()
    must(idle["steps"] == 0 and "budget" in idle["waiting"], f"trained past the budget: {idle}")
    # held out: shards it has not seen, measured before it trains on them
    add(run, held)
    t.ingest()
    fresh = t.train(max_steps=0)["fresh"]
    must(fresh["rows"] == rows_of(held), f"fresh rows {fresh}")
    out["az"] = {"rows": n, "first": row["first"], "last": row["last"], "before": before, "after": after, "held_out": fresh,
                 "shards_per_batch": row["shards_per_batch"], "largest_shard_share": row["largest_shard_share"]}
    exported = t.export()
    must(t.export() == exported, "an export of the same net is another directory")
    must(sorted(p.name for p in exported.iterdir()) == ["cards.bin", "manifest.json", "weights.bin"], "an export's files")
    out["az_export"] = str(exported)
    lines = [json.loads(x) for x in (t.state / "metrics.jsonl").read_text().splitlines()]
    must(len(lines) == 3 and lines[0]["steps"] == 60, f"{len(lines)} lines of metrics")
    t.close()

    # not before the window is big enough, and from enough shards
    for more in ({"min_window": 10 ** 6}, {"min_shards": 1000}):
        t = Trainer(fresh_run(work, "wait", seen), model=model, mode="az", options=az_options(**more), device="cpu", log=QUIET)
        t.ingest()
        got = t.train()
        must(got["steps"] == 0 and "window" in got["waiting"] and t.waiting() == 0, f"trained on too little: {got}")
        t.close()

    # `seconds` are of work: a call held still in the middle (7 s here, against 6) is still given its turn
    t = Trainer(fresh_run(work, "held-still", seen), model=model, mode="az", options=az_options(), device="cpu", log=QUIET)
    t.ingest()
    asked = [0]

    def held_once():
        asked[0] += 1
        if asked[0] == 3:
            time.sleep(7)
        return False

    got = t.train(max_steps=8, seconds=6, should_stop=held_once)
    must(got["steps"] == 8, f"a hold used up the call's time: {got['steps']} steps of 8")
    t.close()

    # a window still growing: trimming on the way through a backlog ends at the size that trimming once would
    t = Trainer(fresh_run(work, "grow", seen), model=model, mode="az", options=az_options(window_base=n // 5, min_window=100), device="cpu", log=QUIET)
    t.ingest()
    want = window_target(n, n // 5, t.cfg.window_alpha, t.cfg.window_beta, t.cfg.window)
    must(len(t.replay) == want < n and t.totals["rows"] == n, f"the growing window holds {len(t.replay)} rows, not {want}")
    t.close()

    # a window smaller than the data: the oldest rows leave, their shards may go once a checkpoint has forgotten them
    size = rows_of(seen[-3:]) + 5
    t = Trainer(fresh_run(work, "small", seen), model=model, mode="az", options=az_options(window=size, window_base=size, min_window=100), device="cpu", log=QUIET)
    t.ingest()
    must(len(t.replay) == size and not t.finished(), f"the window holds {len(t.replay)} rows, not {size}; or a shard is let go before a checkpoint")
    must(t.waiting() <= 4 * size, "more is owed than the window can give")
    t.train(max_steps=2)
    kept = {e["name"] for e in t.replay.entries}
    gone = {p.name for p in t.finished()}
    must(gone and not gone & kept and gone | kept == {p.name for p in seen}, f"finished: {len(gone)} of {len(seen)}")
    for p in t.finished():
        p.unlink()
    must(t.ingest()["shards"] == 0, "a deleted shard changed what is ingested")
    t.close()
    t = again(work / "small")
    must(len(t.replay) == size, "the window came back another size")
    t.close()


def state_of(t: Trainer) -> tuple:
    opt = t.opt.state_dict()
    h = hashlib.sha256(t.net.flat().tobytes())
    for k in sorted(opt["state"]):
        for name in sorted(opt["state"][k]):
            h.update(opt["state"][k][name].detach().cpu().numpy().tobytes())
    return (h.hexdigest(), t.step, t.used, t.credit, t.iteration,
            tuple((e["name"], e["rows"], e["dead"]) for e in t.replay.entries), tuple(w.name for w in t.pending))


def kill_after(k: int):
    count = [0]

    def stop():
        count[0] += 1
        if count[0] > k:
            raise Killed()
        return False

    return stop


def killed(t: Trainer, **how):
    """A call that dies half way: nothing it did after its last checkpoint is kept."""
    try:
        t.train(**how)
    except Killed:
        t.close()
        return
    raise AssertionError("the kill never came")


def check_resume_az(d: Path, work: Path, out: dict):
    model, paths = d / "az_model", shards_in(d / "az")
    half = len(paths) // 2
    one, two = paths[:half], paths[half:]
    size = rows_of(one) + rows_of(two) // 2  # so the second ingest cuts into a shard
    opts = az_options(window=size, window_base=size, min_window=100, ratio=8.0)

    def start(name):
        run = fresh_run(work, name, one)
        t = Trainer(run, model=model, mode="az", options=opts, device="cpu", log=QUIET)
        t.ingest()
        t.train(max_steps=5)
        return run, t

    run, a = start("resume-a")
    add(run, two)
    a.ingest()
    must(any(e["dead"] for e in a.replay.entries), "the test's window cuts no shard in two")
    a.train(max_steps=8)
    want = state_of(a)
    a.close()

    # closed and opened again, then killed in the middle of the next call, after new shards had come
    run, b = start("resume-b")
    b.close()
    b = again(run)
    add(run, two)
    b.ingest()
    killed(b, max_steps=8, should_stop=kill_after(3))
    b = again(run)
    must(b.step == 5, f"resumed at step {b.step}, the last checkpoint stood at 5")
    b.ingest()
    b.train(max_steps=8)
    must(state_of(b) == want, f"a resumed run differs from an uninterrupted one:\n{state_of(b)}\n{want}")
    b.close()

    # killed in the middle of a call that had saved a checkpoint on the way
    run, c = start("resume-c")
    add(run, two)
    c.ingest()
    c.cfg.ckpt_secs = 0.0
    killed(c, max_steps=8, should_stop=kill_after(4))
    c = again(run)
    must(5 < c.step < 13, f"resumed at step {c.step}, a checkpoint was saved on the way")
    # and once more from there, with the dead rows of a cut shard read back
    c.cfg.ckpt_secs = 1e9
    c.train(max_steps=13 - c.step)
    must(state_of(c) == want, f"a run resumed from the middle of a call differs:\n{state_of(c)}\n{want}")
    c.close()

    # a damaged newest checkpoint: the copy before it
    t = again(run, options={"backup_every": 1})
    for _ in range(2):
        t.cfg.backup_every = 1
        t.save()
    t.close()
    (run / "train" / "ckpt" / "latest.pt").write_bytes(b"not a checkpoint")
    t = again(run)
    must(t.step == 13, "the backup checkpoint")
    t.close()
    out["resume_az"] = {"step": want[1], "weights": want[0][:16]}


def ppo_options(**more) -> dict:
    return {"batch": 128, "iteration": 600, "pending": 10 ** 9, "epochs": 3, "kl_stop": 10.0, "ckpt_secs": 1e9, **more}


def check_ppo(d: Path, work: Path, out: dict):
    model, paths = d / "ppo_model", shards_in(d / "ppo")
    n = rows_of(paths)
    run = fresh_run(work, "ppo", paths)
    t = Trainer(run, model=model, mode="ppo", options=ppo_options(iteration=n // 2), device="cpu", log=QUIET)
    t.ingest()
    must(t.waiting() == n, f"{t.waiting()} rows wait of {n}")
    got = t.train(max_iterations=1)["iterations"][0]
    e = got["logp_error"]
    must(got["lagged_share"] == 0 and e["rows"] == got["rows"], f"these weights played every row: {got['lagged_share']}")
    must(e["max"] < 5e-3 and e["mean"] < 1e-4 and abs(e["ratio_mean"] - 1) < 1e-4, f"the actors' log odds: {e}")
    f = got["first_batch"]
    must(abs(f["ratio_mean"] - 1) < 1e-5 and abs(f["ratio_max"] - 1) < 1e-4 and f["clip_frac"] == 0 and abs(f["approx_kl"]) < 1e-6,
         f"the first batch's ratio is not 1: {f}")
    must(got["epochs"] == 3 and got["per_epoch"][-1]["value"] < got["per_epoch"][0]["value"], f"PPO's value loss did not fall: {got['per_epoch']}")
    must(got["rows"] >= n // 2 and t.waiting() == n - got["rows"] and t.finished(), "the iteration's shards")
    out["ppo"] = {"rows": got["rows"], "logp_error": e, "first_batch": f, "per_epoch": got["per_epoch"], "fresh": got["fresh"]}
    # what is left was played by weights now behind
    t.cfg.iteration = t.waiting()
    got = t.train()["iterations"][0]
    must(got["lagged_share"] == 1 and got["logp_error"] is None and 0 <= got["is_clipped"] <= 1, f"older weights' rows: {got['lagged_share']}")
    out["ppo"]["lagged"] = {k: got[k] for k in ("behaviour_kl", "is_clipped", "lagged_share")}
    out["ppo_export"] = str(t.export())
    t.close()

    # a backlog past `pending`: the oldest shards go, whole
    t = Trainer(fresh_run(work, "ppo-backlog", paths), model=model, mode="ppo", options=ppo_options(pending=n // 2), device="cpu", log=QUIET)
    t.ingest()
    must(0 < t.waiting() <= n // 2 and t.totals["dropped"] == n - t.waiting() and len(t.pending) < len(paths),
         f"{t.waiting()} rows wait of {n}, {t.totals['dropped']} dropped")
    t.close()

    # rows of another model's games learn at their importance weight
    t = Trainer(fresh_run(work, "ppo-old", shards_in(d / "old")), model=model, mode="ppo",
                options=ppo_options(iteration=1, epochs=1), device="cpu", log=QUIET)
    t.ingest()
    got = t.train(max_iterations=1)["iterations"][0]
    must(got["lagged_share"] == 1 and got["behaviour_kl"] != 0, f"another model's rows: {got}")
    t.close()

    # rows that claim these weights and don't fit them stop the trainer, the weights untouched
    run = fresh_run(work, "ppo-wrong", [])
    sha = hashlib.sha256((model / "weights.bin").read_bytes()).hexdigest()
    for p in shards_in(d / "old"):
        edit_header(p, run / "shards" / p.name, lambda h: h["info"].update(weights=sha))
    t = Trainer(run, model=model, mode="ppo", options=ppo_options(iteration=1), device="cpu", log=QUIET)
    t.ingest()
    was = state_of(t)
    try:
        t.train()
    except RuntimeError as err:
        must("log odds differ" in str(err), str(err))
    else:
        raise AssertionError("wrong weights went unnoticed")
    must(state_of(t) == was, "a refused iteration changed something")
    t.close()

    # stopped inside an iteration: undone
    run = fresh_run(work, "ppo-stop", paths)
    t = Trainer(run, model=model, mode="ppo", options=ppo_options(iteration=n // 2), device="cpu", log=QUIET)
    t.ingest()
    was = state_of(t)
    got = t.train(should_stop=lambda: t.step >= 2)  # two steps in
    must(not got["iterations"] and "undone" in got["waiting"], f"stopped: {got}")
    must(state_of(t) == was, "an iteration cut off changed something")
    t.close()


def check_resume_ppo(d: Path, work: Path, out: dict):
    model, paths = d / "ppo_model", shards_in(d / "ppo")
    opts = ppo_options(iteration=rows_of(paths) // 3)

    def start(name):
        run = fresh_run(work, name, paths)
        t = Trainer(run, model=model, mode="ppo", options=opts, device="cpu", log=QUIET)
        t.ingest()
        return run, t

    _, a = start("ppo-resume-a")
    a.train(max_iterations=2)
    want = state_of(a)
    must(want[4] == 2, f"{want[4]} iterations of 2")
    a.close()
    run, b = start("ppo-resume-b")
    b.train(max_iterations=1)
    # killed two steps into the second iteration
    at = b.step + 2

    def kill():
        if b.step >= at:
            raise Killed()
        return False

    killed(b, should_stop=kill)
    b = again(run)
    must(b.iteration == 1, f"resumed at iteration {b.iteration}")
    b.ingest()
    b.train(max_iterations=1)
    must(state_of(b) == want, "a resumed PPO run differs from an uninterrupted one")
    b.close()
    out["resume_ppo"] = {"step": want[1], "weights": want[0][:16]}


def check_refusals(d: Path, work: Path, out: dict):
    model, paths = d / "az_model", shards_in(d / "az")
    run = fresh_run(work, "refuse", paths[:3])
    sd = run / "shards"
    edit_header(paths[3], sd / "cards.wls2", lambda h: h["manifest"].update(cardHash="0000"))
    edit_header(paths[3], sd / "rules.wls2", lambda h: h["manifest"].update(rulesHash="0000"))
    # the engine counts as the rules do; another side scale or cap, or a manifest that doesn't say, is refused
    edit_header(paths[3], sd / "engine.wls2", lambda h: h["manifest"].update(engineHash="0000"))
    edit_header(paths[3], sd / "no-engine.wls2", lambda h: h["manifest"].pop("engineHash"))
    wrong = {"sideScale": {"vp": 30, "turns": 20, "beaten": 1}, "turnCap": 100, "moveCap": 100}
    for key, value in wrong.items():
        edit_header(paths[3], sd / f"{key}.wls2", lambda h: h["manifest"].update({key: value}))
    edit_header(paths[3], sd / "unsaid.wls2", lambda h: h["manifest"].pop("sideScale"))
    meta = Meta.load(model)
    header = read_columns(paths[3])[0]
    check(header, meta)
    for key, value in wrong.items():
        for manifest in ({**header["manifest"], key: value}, {k: v for k, v in header["manifest"].items() if k != key}):
            try:
                check({**header, "manifest": manifest}, meta)
            except ValueError as e:
                must(key in str(e), str(e))
            else:
                raise AssertionError(f"rows with another {key} were taken")
    (sd / "short.wls2").write_bytes(paths[3].read_bytes()[:-40])
    shutil.copy2(shards_in(d / "ppo")[0], sd / "sampled.wls2")
    (sd / "half.wls2.tmp").write_bytes(b"WLS2")
    said: list[str] = []
    t = Trainer(run, model=model, mode="az", options=az_options(min_window=100), device="cpu", log=said.append)
    got = t.ingest()
    must((got["shards"], got["refused"], got["other_rules"], got["damaged"]) == (3, 6, 3, 1), f"ingest took {got}")
    must(len(said) == 3, f"{said}")
    t.train(max_steps=3)
    used = t.used
    bad = {"cards", "rules", "engine", "no-engine", *wrong, "unsaid", "short", "sampled"}
    must({p.name for p in t.finished()} == {f"{n}.wls2" for n in bad}, "the refused shards are finished with")
    t.close()
    # new rules: the checkpoint's window goes, and with it what the budget owed
    other = work / "model-rules"
    shutil.rmtree(other, ignore_errors=True)
    shutil.copytree(model, other)
    m = json.loads((other / "manifest.json").read_text())
    m["rulesHash"] = "1111"
    (other / "manifest.json").write_text(json.dumps(m))
    t = again(run, model=other)
    must(len(t.replay) == 0 and t.step == 3 and t.credit == used, f"after a rules change: {len(t.replay)} rows, credit {t.credit} of {used}")
    new = run / "shards" / "new.wls2"
    edit_header(paths[4], new, lambda h: h["manifest"].update(rulesHash="1111"))
    must(t.ingest()["shards"] == 1, "a shard of the new rules")
    t.train(max_steps=0)
    exported = t.export()
    must(json.loads((exported / "manifest.json").read_text())["rulesHash"] == "1111", "the export's rules")
    t.close()
    t = again(run)
    must(len(t.replay) and t.meta.raw["rulesHash"] == "1111", "the new rules are kept")
    t.close()
    # another engine, the same
    m["engineHash"] = "2222"
    (other / "manifest.json").write_text(json.dumps(m))
    t = again(run, model=other)
    must(len(t.replay) == 0 and t.meta.raw["engineHash"] == "2222", f"after an engine change: {len(t.replay)} rows")
    t.close()
    # another cap: the window's rows are refused too
    run = fresh_run(work, "refuse-caps", paths[:3])
    t = Trainer(run, model=model, mode="az", options=az_options(min_window=100), device="cpu", log=QUIET)
    t.ingest()
    t.train(max_steps=1)
    t.close()
    m = json.loads((model / "manifest.json").read_text())
    m["turnCap"] += 1
    (other / "manifest.json").write_text(json.dumps(m))
    t = again(run, model=other)
    must(len(t.replay) == 0 and t.totals["refused"] == 3, f"after a cap change: {len(t.replay)} rows, {t.totals}")
    t.close()
    run = work / "refuse"
    # a start from nothing needs a model; a mode can't change
    for how, say in (({"run": work / "nothing"}, "--model"), ({"run": run, "mode": "ppo"}, "another mode")):
        try:
            Trainer(device="cpu", log=QUIET, **how)
        except (ValueError, RuntimeError) as e:
            must(say in str(e), str(e))
        else:
            raise AssertionError(f"{how} was accepted")


def check_gpu(d: Path, work: Path, out: dict):
    if not torch.cuda.is_available():
        out["gpu"] = None
        return
    run = fresh_run(work, "gpu", shards_in(d / "az"))
    t = Trainer(run, model=d / "az_model", mode="az", options=az_options(), device="cuda", log=QUIET)
    t.ingest()
    row = t.train(max_steps=40)
    must(row["last"]["loss"] < row["first"]["loss"], f"on the GPU: {row['first']} to {row['last']}")
    t.close()
    p = Trainer(fresh_run(work, "gpu-ppo", shards_in(d / "ppo")), model=d / "ppo_model", mode="ppo",
                options=ppo_options(iteration=600), device="cuda", log=QUIET)
    p.ingest()
    got = p.train(max_iterations=1)["iterations"][0]
    e, f = got["logp_error"], got["first_batch"]
    must(e["max"] < 5e-3 and e["mean"] < 1e-4 and abs(f["ratio_mean"] - 1) < 1e-4, f"on the GPU: {e}, {f}")
    p.close()
    out["gpu"] = {"az_first": row["first"]["loss"], "az_last": row["last"]["loss"], "ppo_logp_error": e,
                  "ppo_first_ratio_max": f["ratio_max"], "peak_mb": got["gpu_peak_mb"]}


def main(d: Path) -> int:
    # on the CPU a resumed run is compared bit for bit with an uninterrupted one: without this, sums made on several
    # threads differ in their last bits from one run to the next
    torch.set_num_threads(4)
    torch.use_deterministic_algorithms(True)
    work = d / "work"
    work.mkdir(parents=True, exist_ok=True)
    out: dict = {}
    check_gae()
    check_value_rows()
    check_window()
    check_replay(shards_in(d / "az"), d / "az_model", out, "az")
    check_replay(shards_in(d / "ppo"), d / "ppo_model", out, "ppo")
    check_replay(shards_in(d / "edge"), d / "az_model", out, "edge")
    check_az(d, work, out)
    check_resume_az(d, work, out)
    check_ppo(d, work, out)
    check_resume_ppo(d, work, out)
    check_refusals(d, work, out)
    torch.use_deterministic_algorithms(False)
    check_gpu(d, work, out)
    print(json.dumps(out))
    return 0


if __name__ == "__main__":
    sys.exit(main(Path(sys.argv[1])))
