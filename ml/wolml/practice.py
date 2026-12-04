"""Practice games in a league iteration (docs/ml.md "Practice games"): some of the plan's tasks are given a practice
setting, which the actors act on (src/sim/dc/ml/practice.ts). Needs neither torch nor a GPU."""
from __future__ import annotations

import numpy as np

# the kinds the actors can play. Any other kind in the mix, `user` while there is no lesson, and `search` (look-ahead)
# or `engine` under a bundle older than it, are played as commander practice; where there are no commanders (the base
# set) such a task stays a plain game. `hero` (the base set's: a chosen hero, its buys pushed towards what the hero
# rewards) needs a meta.json that says heroPractice
KINDS = ("commander", "passive", "opening", "user", "search", "engine", "hero")
# all a set with no commanders (the base set) can play: the others are War of Light's (src/sim/dc/ml/practice.ts BASE_PRACTICE)
BASE_KINDS = ("search", "hero")


def practice_tasks(rng: np.random.Generator, tasks: list[dict], cfg: dict, k: int, lists: dict, lessons: list = ()) -> list[dict]:
    """`tasks` with about `share` of them made practice, each of those cut into tasks of `games_per_task` games with a
    kind each; look-ahead, which is many times slower, is cut again into tasks of search.games_per_task (the same games
    at the same tables, so the mix of player counts is kept). Commanders, Super-Villains, lessons and engines rotate from
    iteration `k` on. `lists`: the run's meta.json (heroes, commanderHeroes, situations, engines, lookAhead); one written
    before practice games has none, and nothing changes. `lessons`: [{"hero": id, "cards": [card ids to buy]}]."""
    mix = {name: w for name, w in cfg["kinds"].items() if w > 0}
    if cfg["share"] <= 0 or not mix or "heroes" not in lists:
        return list(tasks)
    # rounded up or down by chance, so a small share of few tasks still comes up that often
    count = min(len(tasks), int(cfg["share"] * len(tasks) + rng.random()))
    chosen = set(rng.choice(len(tasks), size=count, replace=False).tolist())
    names = list(mix)
    odds = np.array([mix[n] for n in names], dtype=float)
    odds /= odds.sum()
    commanders, situations = lists["commanderHeroes"], lists["situations"]
    out: list[dict] = []
    t = 0
    for i, task in enumerate(tasks):
        if i not in chosen:
            out.append(task)
            continue
        for at in range(task["from"], task["to"], cfg["games_per_task"]):
            end = min(at + cfg["games_per_task"], task["to"])
            kind = str(rng.choice(names, p=odds))
            if kind not in KINDS or (kind == "user" and not lessons) or (kind == "search" and not lists.get("lookAhead")) \
                    or (kind == "engine" and not lists.get("engines")) or (kind == "hero" and not lists.get("heroPractice"))                     or (not commanders and kind not in BASE_KINDS):
                kind = "commander"
            if kind == "commander" and not commanders:
                out.append({**task, "from": at, "to": end})
                continue
            size = end - at
            if kind == "search":
                s = cfg["search"]
                size = s["games_per_task"]
                practice = {"kind": kind, "p": s["turn_p"], "worlds": s["worlds"], "top": s["top"], "most": s["per_turn"]}
            else:
                practice = {"kind": kind, "p": cfg["p"][kind]}
            if kind == "commander":
                # (7 is coprime with the number of commanders, so each iteration starts somewhere else and all come round)
                practice["hero"] = commanders[(k * 7 + t) % len(commanders)]
            elif kind == "hero":
                # `hero_list` may name a hero more than once, to practise it more
                pool = cfg.get("hero_list") or lists["heroes"]
                practice["hero"] = pool[(k + t) % len(pool)]
            elif kind == "passive":
                practice["sv"] = situations[(k + t) % len(situations)]
            elif kind == "opening":
                practice["turns"] = cfg["opening_turns"]
            elif kind == "user":
                lesson = lessons[(k + t) % len(lessons)]
                practice.update(hero=lesson["hero"], cards=lesson["cards"])
            elif kind == "engine":
                practice.update(engine=lists["engines"][(k + t) % len(lists["engines"])], turns=cfg["engine_turns"])
            out += [{**task, "from": g, "to": min(g + size, end), "practice": practice} for g in range(at, end, size)]
            t += 1
    return out


def practice_row(played: dict) -> dict:
    """An iteration's practice games for metrics.jsonl, from the actors' status: by kind (engine practice as
    engine:<name>), the games, their share of all games and the practice seat's win share, and (from a bundle that counts
    it) `fair`, the same in fair shares (a fair seat takes 1), which pools the player counts."""
    return {kind: {"games": v["games"], "share": round(v["games"] / max(1, played["games"]), 4), "win": round(v["share"] / max(1, v["games"]), 4),
                   **({"fair": round(v["fair"] / max(1, v["games"]), 4)} if "fair" in v else {})}
            for kind, v in played.get("practice", {}).items()}
