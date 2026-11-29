"""Learning from the user's games (docs/ml.md "Learning from the user's games"): the tapes of games played against the
Champion in the app (src/utils/dc/ml/tape.ts), brought down by tools/ml/fetch-tapes.mjs. A game a human won against the
Champion is a lesson (practice games play its hero and its early buys), and what such winners buy far more often than
the champion does can be a rival's style. Anybody who can open the app can write a tape, so every one is checked and a
bad one is left out. The standard library only: the caretaker reads this too."""
from __future__ import annotations

import json
import re
from pathlib import Path

# league.json "tapes": whether the run learns from them, the fetched file (under the run's root), and whether a style
# rival is born from what winners buy
DEFAULTS = {"enabled": True, "path": "sim-out/ml/tapes/tapes.json", "user_rival": True}
NEWEST = 200          # tapes read, newest first
OPENING_TURNS = 8     # the buys a lesson gives: the winner's own turns up to this one
LESSON_CARDS = 24     # at most this many of them
NOT_CARDS = ("vp", "sv", "?")  # a Kick, a Super-Villain, a card the tape couldn't name
CARD = re.compile(r"[A-Za-z0-9_-]{1,40}")
STYLE_CARDS, STYLE_BOUGHT, STYLE_LIFT = 6, 3, 2.0


def decode(row: dict) -> dict | None:
    """The tape in a fetched row, when it is a whole game of the Champion's net against a human; None otherwise."""
    try:
        tape = json.loads(row["t"])
        if tape["v"] != 1 or tape["partial"] is not False or not tape["champ"]:
            return None
        seats = [{"k": s["k"], "hero": str(s["hero"]), "vp": int(s["vp"]), "x": bool(s.get("x")),
                  "buys": [(int(turn), card) for turn, card in s["buys"] if card in NOT_CARDS or CARD.fullmatch(card)]} for s in tape["seats"]]
    except (KeyError, TypeError, ValueError, AttributeError, OverflowError, RecursionError):
        return None
    if not 2 <= len(seats) <= 5 or not any(s["k"] == "c" for s in seats) or not any(s["k"] == "h" and not s["x"] for s in seats):
        return None
    return {"seats": seats}


def load(path: Path) -> list[dict]:
    """The tapes worth reading in a fetched file, oldest first (a file that isn't there, or can't be read: none)."""
    try:
        rows = json.loads(Path(path).read_text(encoding="utf-8")).values()
        rows = sorted((r for r in rows if isinstance(r, dict) and isinstance(r.get("at"), (int, float))), key=lambda r: r["at"])
    except (OSError, ValueError, AttributeError, RecursionError):
        return []
    found = [tape for tape in map(decode, rows) if tape]
    return found[-NEWEST:]


def winners(tape: dict) -> list[dict]:
    """The human seats that scored more than every Champion seat."""
    best = max(s["vp"] for s in tape["seats"] if s["k"] == "c")
    return [s for s in tape["seats"] if s["k"] == "h" and not s["x"] and s["vp"] > best]


def lessons(tapes: list[dict], heroes: list[str]) -> list[dict]:
    """[{"hero": id, "cards": [card ids]}] from the games a human won: the winner's hero (one the run knows) and what
    they bought in their first turns."""
    out = []
    for tape in tapes:
        for seat in winners(tape):
            cards = [card for turn, card in seat["buys"] if turn <= OPENING_TURNS and card not in NOT_CARDS][:LESSON_CARDS]
            if cards and seat["hero"] in heroes:
                out.append({"hero": seat["hero"], "cards": cards})
    return out


def score_line(tapes: list[dict]) -> str:
    won = sum(bool(winners(t)) for t in tapes)
    return f"You against the bot: {len(tapes)} games, you won {won}"


def style_cards(tapes: list[dict], habits: dict) -> list[str]:
    """The cards the humans who won buy at least twice as often, as a share of their buys, as the champion does (`habits`:
    the sums of its habits.json), most bought first; none unless there are two. A champion whose checklist has no counts
    by card (an older one) gives none."""
    champion = sum(v for k, v in habits.items() if k.startswith("buy."))
    bought: dict[str, int] = {}
    for tape in tapes:
        for seat in winners(tape):
            for _, card in seat["buys"]:
                if card not in NOT_CARDS:
                    bought[card] = bought.get(card, 0) + 1
    total = sum(bought.values())
    if not champion or not total:
        return []
    out = [c for c, n in bought.items() if n >= STYLE_BOUGHT and n / total >= STYLE_LIFT * habits.get(f"buy.{c}", 0) / champion]
    out = sorted(out, key=lambda c: (-bought[c], c))[:STYLE_CARDS]
    return out if len(out) >= 2 else []
