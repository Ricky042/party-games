"""The order a step's tasks are handed to the actors' workers in (docs/ml.md "Speed"). Needs neither torch nor a GPU.

The order changes only when each task is played: games are seeded, each task writes its own shard, and the trainer reads
the shards by name."""
from __future__ import annotations

from pathlib import Path

from .source import read_json


def costs_of(status: Path) -> dict:
    """Milliseconds a game took, by practice kind and player count ("plain/4p"), as the actors that wrote `status`
    (their status.json) counted them; {} when there's none to read."""
    try:
        return dict(read_json(status).get("costs") or {})
    except (OSError, ValueError, TypeError, AttributeError):
        return {}


def longest_first(tasks: list[dict], costs: dict) -> list[dict]:
    """`tasks` with look-ahead games first (far the slowest, and the others fill in behind them), then the rest longest
    first by what their games took last time (a kind not seen then: as a plain game at its table, else as the average
    game), so that no long task is left to run alone at the end. Ties, and everything when there are no costs, go round
    the counts, so that a run cut short has every count."""
    average = sum(costs.values()) / len(costs) if costs else 0

    def key(t: dict):
        kind = t.get("practice", {}).get("kind", "plain")
        ahead = kind == "search"
        a_game = costs.get(f"{kind}/{t['players']}p", costs.get(f"plain/{t['players']}p", average))
        return (not ahead, 0 if ahead else -(t["to"] - t["from"]) * a_game, t["from"], t["players"])

    return sorted(tasks, key=key)
