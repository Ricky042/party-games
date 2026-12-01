"""What a run is and what the loop does next (docs/az.md, S8): the run's settings, its state, and the choices made
from them. No files, processes or torch here."""
from __future__ import annotations

import copy
import hashlib
import json
import math
import random
import re
import time

MODES = ("az", "ppo", "trial")
TRIAL_ARMS = ("az", "ppo")
TRIAL_HOURS = 12.0

# run.json. docs/az.md "S8 as built" says why each is what it is.
DEFAULTS = {
    "seed": 1,                      # the actors' (both arms: the same game numbers, so the same deals), the blank net's
    "hours": None,                  # active machine-hours an arm (None: 12 in a trial, else 0 = until stopped)
    "block_hours": 1.0,             # a trial's arms take turns this long; also when the code is looked at again
    "milestone_hours": 1.0,         # an export kept for the gates every this many of an arm's hours
    "snapshot_hours": 1.0,          # an older net set aside every this many hours,
    "snapshot_window_hours": 24.0,  # played against while it is no older than this,
    "snapshot_pick": 3,             # this many of them at a time
    "workers": 16,                  # actor processes
    "ppo_train_workers": 0,         # of them, how many go on playing while PPO learns
    "export_secs": 300.0,           # AZ: a new net for the actors this often
    "cycle_secs": 600.0,            # AZ: a training call is cut here (it checkpoints at its end)
    "final_secs": 120.0,            # AZ: and a block's last one here
    "ingest_secs": 30.0,            # AZ: new shards are taken up this often,
    "ppo_ingest_secs": 3.0,         # PPO's this often
    "backlog_rows": 1_000_000,      # AZ: more than this owed and the next call doesn't wait for export_secs
    "p0": 0.1,                      # AZ: the share of decisions searched rises from p0
    "p1": 0.25,                     # to p1
    "p_hours": 2.0,                 # over the arm's first p_hours
    "n": 16,                        # simulations a searched decision
    "depth": 2,
    "turn_cap": 200,
    "move_cap": 6000,
    "shard_rows": 4096,
    "flush_secs": 60.0,
    "follow": True,                 # take up changes to the rules and the training code between blocks (a trial never)
    "idle": True,                   # train only while the computer is free (S9, idle.py):
    "idle_secs": 600.0,             # no input, nothing full screen or keeping the screen on, for this long, and
    "load_secs": 60.0,              # over this long,
    "gpu_busy_pct": 15.0,           # other programs under this share of the graphics card
    "cpu_busy_pct": 25.0,           # and under this share of the processor
    "presence_secs": 1200.0,        # someone still there this long after a pause: the processes are ended
    "hard_learner_secs": 15.0,      # (the learner given this long to checkpoint)
    "ram_floor_gb": 4.0,            # held still when less memory than this is free
    "ram_low_secs": 10.0,           # for this long,
    "ram_resume_gb": 6.0,           # going on once this much is,
    "ram_release_secs": 300.0,      # ended when it stays short this long,
    "ram_start_gb": 12.0,           # and started again only with this much free
    "keep_awake": True,             # the computer doesn't sleep while training runs (the screen may)
    "slow_share": 0.6,              # players under this share of their best speed are looked after (0: never)
    "learner_threads": 4,
    "learner_options": {"az": {}, "ppo": {}},  # Trainer options an arm (train.py Config)
    "archive_every": 50,            # about one finished shard in this many is kept,
    "archive_mb": 500.0,            # up to this much an arm
    "keep_models": 3,               # newest exports kept (besides those in use)
    "cap_gb": 25.0,                 # the run folder's cap
    "min_free_gb": 20.0,            # free on the run's drive, below which nothing runs
    "stop_secs": 120.0,             # a child asked to stop is ended after this long
    "actor_silent_secs": 180.0,     # actors whose status doesn't change for this long are restarted,
    "learner_silent_secs": 900.0,   # and a learner that says nothing
    "restarts_an_hour": 3,          # more crashes than this and the run waits for its owner
    "status_secs": 60.0,
    "lag_alarm": 0.25,              # PPO: more rows than this from older weights is worth saying
}
ABOVE_NOTHING = ("block_hours", "milestone_hours", "snapshot_hours", "snapshot_window_hours", "workers", "export_secs",
                 "cycle_secs", "final_secs", "ingest_secs", "ppo_ingest_secs", "n", "turn_cap", "move_cap", "shard_rows",
                 "flush_secs", "learner_threads", "keep_models", "cap_gb", "stop_secs", "actor_silent_secs",
                 "learner_silent_secs", "status_secs", "restarts_an_hour", "idle_secs", "load_secs", "gpu_busy_pct",
                 "cpu_busy_pct", "presence_secs", "hard_learner_secs", "ram_low_secs", "ram_release_secs")
SWITCHES = ("follow", "idle", "keep_awake")
WHOLE =("seed", "workers", "ppo_train_workers", "snapshot_pick", "n", "depth", "turn_cap", "move_cap", "shard_rows",
         "learner_threads", "backlog_rows", "archive_every", "keep_models", "restarts_an_hour")
NAME = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_.-]{0,60}$")


GAP_MAX = 2.0  # seconds: a longer wait between two looks was a suspension or a stall (as run.ts's active time has it)


class Worked:
    """Seconds spent at work: each gap between two askings counted up to GAP_MAX, so that time held still (suspended, or
    the computer asleep) doesn't use up a call's time. Ask often."""

    def __init__(self, clock=time.monotonic):
        self.clock, self.last, self.total = clock, clock(), 0.0

    def __call__(self) -> float:
        now = self.clock()
        self.total += min(now - self.last, GAP_MAX)
        self.last = now
        return self.total


def check_name(name: str) -> str:
    if not NAME.match(name or ""):
        raise ValueError(f"a run's name is letters, digits, '.', '_' or '-' (given: {name!r})")
    return name


def parse_value(text: str):
    """What `--set key=value` gives: JSON where it is JSON, else the text."""
    try:
        return json.loads(text)
    except ValueError:
        return text


def set_key(cfg: dict, key: str, value):
    """cfg[key] = value; learner_options.<arm>.<option> reaches inside."""
    parts = key.split(".")
    if parts[0] == "learner_options" and len(parts) == 3 and parts[1] in TRIAL_ARMS:
        cfg["learner_options"][parts[1]][parts[2]] = value
        return
    if len(parts) != 1 or key not in DEFAULTS or key == "learner_options":
        raise ValueError(f"no such setting: {key}")
    cfg[key] = value


def validate(cfg: dict) -> dict:
    if cfg.get("mode") not in MODES:
        raise ValueError(f"a run's mode is one of {', '.join(MODES)}")
    check_name(cfg.get("name", ""))
    for key, default in DEFAULTS.items():
        v = cfg.get(key)
        if key in SWITCHES:
            if not isinstance(v, bool):
                raise ValueError(f"{key} is true or false")
        elif key == "learner_options":
            if not isinstance(v, dict) or not all(isinstance(v.get(a, {}), dict) for a in TRIAL_ARMS):
                raise ValueError("learner_options holds an object an arm")
        else:
            if isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(v) or v < 0:
                raise ValueError(f"{key} is a number, 0 or above (given: {v!r})")
            if key in WHOLE and v != int(v):
                raise ValueError(f"{key} is a whole number (given: {v!r})")
            if key in ABOVE_NOTHING and v <= 0:
                raise ValueError(f"{key} is above 0")
    for key in ("p0", "p1"):
        if cfg[key] > 1:
            raise ValueError(f"{key} is a chance, 0 to 1")
    if cfg["ppo_train_workers"] > cfg["workers"]:
        raise ValueError("ppo_train_workers is no more than workers")
    if not cfg["ram_floor_gb"] <= cfg["ram_resume_gb"] <= cfg["ram_start_gb"] and cfg["idle"]:
        raise ValueError("memory: ram_floor_gb is no more than ram_resume_gb, and that no more than ram_start_gb")
    if cfg["slow_share"] >= 1:
        raise ValueError("slow_share is under 1")
    return cfg


def new_run(name: str, mode: str, hours: float | None = None, sets: dict | None = None) -> dict:
    cfg = {"name": name, "mode": mode, **copy.deepcopy(DEFAULTS)}
    cfg["hours"] = hours if hours is not None else (TRIAL_HOURS if mode == "trial" else 0.0)
    for k, v in (sets or {}).items():
        set_key(cfg, k, v)
    return validate(cfg)


def filled(cfg: dict) -> dict:
    """A run.json read back, with settings added since it was written."""
    out = {**copy.deepcopy(DEFAULTS), **cfg}
    if out["hours"] is None:
        out["hours"] = TRIAL_HOURS if out.get("mode") == "trial" else 0.0
    out["learner_options"] = {a: dict(out["learner_options"].get(a, {})) for a in TRIAL_ARMS}
    return validate(out)


def arms_of(cfg: dict) -> tuple[str, ...]:
    return TRIAL_ARMS if cfg["mode"] == "trial" else (cfg["mode"],)


def follows(cfg: dict) -> bool:
    """Whether the run takes up new code as it goes. A trial keeps one build from its first block to its last: a change
    of rules throws away AZ's window of rows but little of PPO's, which would tilt the result."""
    return cfg["follow"] and cfg["mode"] != "trial"


def new_arm() -> dict:
    return {
        "active": 0.0,          # seconds with the actors playing and the learner there
        "finish": 0.0,          # seconds spent ending blocks (not counted in active)
        "games": 0, "rows": 0, "errors": 0,
        "build": None,          # the build whose rules the learner's checkpoint is under
        "pool": [], "pool_made": 0,
        "next_snapshot": 1, "next_milestone": 1, "switches": 0,
        "cycled_at": None,      # active seconds at the last AZ training call
        "export": None, "exported_at": None, "step": 0, "iteration": 0,
        "fresh": None, "losses": None, "lagged": None, "waiting": 0,
    }


def new_state(cfg: dict) -> dict:
    return {"format": 1, "model0_build": None, "arms": {a: new_arm() for a in arms_of(cfg)}, "block": None,
            "blocks_done": 0, "gave_up": None}


def budget_secs(cfg: dict) -> float:
    return cfg["hours"] * 3600 if cfg["hours"] > 0 else math.inf


def has_budget(cfg: dict, arm: dict) -> bool:
    return arm["active"] < budget_secs(cfg) - 0.5


def next_block(cfg: dict, state: dict) -> str | None:
    """The arm to run now: the one whose block isn't over, else the one with the least time that has some left (a tie:
    the first). None: every arm has had its hours."""
    block = state.get("block")
    if block and block["arm"] in state["arms"]:
        arm = state["arms"][block["arm"]]
        # a block that was over when the run stopped is still to be ended
        if has_budget(cfg, arm) or block["active"] > 0:
            return block["arm"]
    left = [a for a in arms_of(cfg) if has_budget(cfg, state["arms"][a])]
    if not left:
        return None
    # by whole blocks had: the arms' times differ by a tick or two, which says nothing about whose turn it is
    return min(left, key=lambda a: (int(state["arms"][a]["active"] / (cfg["block_hours"] * 3600) + 0.5),
                                    arms_of(cfg).index(a)))


def block_over(cfg: dict, state: dict) -> bool:
    block = state["block"]
    # not a moment early: blocks that ended short would leave the arm a last block of seconds
    return block["active"] >= cfg["block_hours"] * 3600 or not has_budget(cfg, state["arms"][block["arm"]])


def search_share(cfg: dict, arm_name: str, active: float) -> float:
    """p: nothing for PPO; AZ rises from p0 to p1 over its first p_hours."""
    if arm_name == "ppo":
        return 0.0
    t = 1.0 if cfg["p_hours"] <= 0 else min(1.0, active / (cfg["p_hours"] * 3600))
    return round(cfg["p0"] + (cfg["p1"] - cfg["p0"]) * t, 4)


def crossed(active: float, every_hours: float, next_index: int) -> int | None:
    """The number of whole `every_hours` behind `active`, when that has reached `next_index`."""
    k = int((active + 0.5) // (every_hours * 3600))
    return k if k >= next_index else None


def drop_old(pool: list[dict], hours: float, window: float) -> tuple[list[dict], list[dict]]:
    """(kept, gone): older nets leave the pool once they are more than `window` of the arm's hours old."""
    kept = [e for e in pool if hours - e["hours"] <= window + 1e-9]
    return kept, [e for e in pool if e not in kept]


def pick_snapshots(pool: list[dict], count: int, seed: int, arm: str, switch: int, current: str) -> list[str]:
    """`count` of the pool's folders, drawn by (seed, arm, switch); one whose weights are the current net's (`current`,
    their hash) is nothing older, and left out."""
    there = [e for e in pool if e["sha"] != current]
    key = hashlib.sha256(f"{seed}/{arm}/{switch}".encode()).digest()
    rng = random.Random(int.from_bytes(key[:8], "little"))
    chosen = rng.sample(range(len(there)), min(count, len(there)))
    return [there[i]["dir"] for i in sorted(chosen)]


def models_to_drop(names: list[str], keep: int, used: set[str]) -> list[str]:
    """Of the exports `names` (step-<n>, so their order is their age), those past the newest `keep` that nothing uses."""
    ordered = sorted(names)
    return [n for n in ordered[:-keep] if n not in used] if keep > 0 else [n for n in ordered if n not in used]


def may_restart(times: list[float], now: float, allowed: int) -> bool:
    """One more start after a crash, given when the earlier ones were (the last hour counts)."""
    return sum(1 for t in times if now - t < 3600) < allowed
