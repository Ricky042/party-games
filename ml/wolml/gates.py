"""The sums behind a champion's tests (docs/ml.md "The league"). Needs neither torch nor a GPU."""
from __future__ import annotations

import math


def paired(a: list, b: list) -> dict:
    """Two eval runs' `per` lists, [[players, game, the candidate seat's win share]], on the same deals against the same
    field: a's share less b's, game by game, in fair shares (a fair seat takes 1, so the player counts add up). The
    mean with its 95% interval over the games both lists have, and each count's mean."""
    other = {(n, g): s for n, g, s in b}
    diffs: list[tuple[int, float]] = [(n, (s - other[(n, g)]) * n) for n, g, s in a if (n, g) in other]
    count = len(diffs)
    mean = sum(d for _, d in diffs) / count if count else 0.0
    sd = math.sqrt(sum((d - mean) ** 2 for _, d in diffs) / (count - 1)) if count > 1 else 0.0
    half = 1.96 * sd / math.sqrt(count) if count else 0.0
    cells = {}
    for n in sorted({n for n, _ in diffs}):
        mine = [d for m, d in diffs if m == n]
        cells[str(n)] = {"pairs": len(mine), "mean": sum(mine) / len(mine)}
    return {"pairs": count, "mean": mean, "lo": mean - half, "hi": mean + half, "sd": sd, "cells": cells}


def field_refusal(r: dict, mean_floor: float, lo_floor: float) -> str | None:
    """Why `paired`'s reading refuses a candidate, or None. The mean is the test: with a few hundred games the interval
    is about ±0.17 fair shares, so the lower bound's floor only stops a test that came out far noisier than that."""
    if r["pairs"] < 2:
        return f"the field test paired only {r['pairs']} games"
    if r["mean"] <= mean_floor or r["lo"] <= lo_floor:
        return f"against the field {r['mean']:+.3f} fair shares a game beside the champion [{r['lo']:+.3f}, {r['hi']:+.3f}]"
    return None
