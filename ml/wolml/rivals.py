"""Rival learners (docs/ml.md "Rivals"): smaller learners that play beside the main one and are trained apart from it.

  rx       the exploiter: born from the champion, plays only the champion, to find what it does badly
  ra, rb   style rivals: born from the main learner, their buys nudged towards a style (mill, a colour, the
           Super-Villain, an engine), so the learner keeps meeting ways of playing it wouldn't try itself. The slots
           are the settings' `slots`: a run can have more of them

Each is an Agent (agent.py) in rivals/<slot>/, with rival.json beside it. After every `every` main iterations one of
them takes a step: its own games (its seat the only one learned from, in its own folder), its own optimisers, its own
anchor. Nothing of a rival's step touches the main learner, which only meets their weights as opponents. One that no
longer does anything is retired (rivals/retired/) and born again; one that does well writes a discovery report
(discoveries/). Nothing here can stop the run: what fails is an alarm. A pause comes through."""
from __future__ import annotations

import gc
import json
import math
import shutil
import time
from pathlib import Path

import numpy as np

from .order import costs_of, longest_first
from .saves import Paused, copy_atomic, read_jsonl, write_atomic

DEFAULTS = {
    "enabled": True, "every": 3, "decisions": 150_000,
    # a new rival's first step trains only its value head
    "warmup": 1,
    # weight: how often a step is this rival's; seat: its share beside the others' of the main plan's `rival` seats
    "slots": {"rx": {"kind": "exploiter", "weight": 0.5, "seat": 0.08},
              "ra": {"kind": "style", "weight": 0.25, "seat": 0.05},
              "rb": {"kind": "style", "weight": 0.25, "seat": 0.05}},
    # style rivals take these in turn (colour: the next of `colours`; engine:<name>: src/utils/dc/ml/styles.ts ENGINES),
    # nudged by beta on a buy that fits
    "styles": ["mill", "colour", "rush"], "colours": ["yellow", "black", "red", "white", "blue", "violet"], "beta": 1.5,
    # on top of the run's own ppo settings
    "ppo": {"lr": 1e-4}, "beta_anchor": 0.02,
    # who sits beside a style rival in its own games: the main learner (sampled), its snapshots, the champion
    "opponents": {"main": 0.6, "snapshot": 0.3, "champ": 0.1},
    "ckpt_every": 10, "ckpt_keep": 2, "keep_weights": 3, "keep_retired": 30, "max_fails": 3,
    # the exploiter against the champion, best moves on both sides, every `every` of its steps (0: never): what it is
    # judged by, as in its own games it samples against best moves and reads far below
    "probe": {"every": 5, "players": "2,3,4,5", "games": "10,20,70,60", "seed": 41017},
    # an exploiter averaging under exploiter_elo over its last exploiter_window tests (of whichever champion: an older
    # one was no stronger), once exploiter_steps old, is born again; a style rival averaging under style_elo against the
    # learner once style_min_age iterations old, or at style_max_age, or at once when `styles` no longer offers its
    # style. Every style_rotate iterations (0: never) the oldest style rival that is style_min_age old gives its slot to
    # the next style. A rival of the user's cards is not in `styles`: it counts as offered and is never rotated out
    "stale": {"exploiter_steps": 40, "exploiter_window": 3, "exploiter_elo": 10,
              "style_window": 50, "style_elo": -200, "style_min_age": 100, "style_max_age": 1500, "style_rotate": 0},
    # a report when a style rival averages over style_elo against the learner for style_window iterations, or the
    # exploiter over exploiter_elo in its last exploiter_window tests of the champion as it is now (champions can come
    # faster than the tests, so one is enough: the report plays its own games); again at every further `again`
    "discover": {"style_elo": 25, "style_window": 50, "exploiter_elo": 50, "exploiter_window": 1, "again": 50,
                 "players": "4,5", "games": "150,150", "seed": 31013},
}
NESTED = ("slots", "ppo", "opponents", "probe", "stale", "discover")
HISTORY = 200
SEED = 900_000


def unseated(cfg: dict) -> bool:
    """Rivals are asked for, but the run's seat mix has no `rival` seat (a league.json from before them)."""
    return bool(cfg.get("rivals", {}).get("enabled", True)) and "seats" in cfg and cfg["seats"].get("rival", 0) <= 0


def settings(cfg: dict) -> dict:
    """The run's rivals table over the defaults, its inner tables filled in too (`slots` is replaced whole). Off while
    the seat mix has no place for them: the learner would never meet them."""
    over = cfg.get("rivals", {})
    out = {**DEFAULTS, **over}
    for key in NESTED:
        if key != "slots":
            out[key] = {**DEFAULTS[key], **over.get(key, {})}
    if unseated(cfg):
        out["enabled"] = False
    return out


def elo_between(lines: list[dict], a: str, b: str) -> tuple[float, int] | None:
    """How `a`'s seats did beside `b`'s in the games both sat in (games.jsonl's lines): 400·log10 of a's win share a
    seat over b's, and the games. Practice games (`p`) are left out: one seat in them doesn't play its own game."""
    share = {a: 0.0, b: 0.0}
    seats = {a: 0, b: 0}
    games = 0
    for g in lines:
        if "p" in g or a not in g["b"] or b not in g["b"]:
            continue
        games += 1
        for name, won in zip(g["b"], g["w"]):
            if name in share:
                share[name] += won
                seats[name] += 1
    if not games:
        return None
    # (half a win at least, so a side that never won reads very low and not minus infinity)
    ratio = (max(share[a], 0.5) / seats[a]) / (max(share[b], 0.5) / seats[b])
    return round(max(-800.0, min(800.0, 400 * math.log10(ratio))), 1), games


def mean(values: list[float]) -> float:
    return sum(values) / len(values)


def recent(rec: dict, k: int, window: int) -> list[float]:
    """The rival's Elo against the learner over the last `window` iterations before `k`."""
    return [e for i, e, _ in rec["elo_hist"] if k - window <= i < k]


def probed(rec: dict, window: int, champ: str | None = None) -> list[float]:
    """The exploiter's Elo in its last `window` tests, or the last `window` against the champion whose weights are
    `champ`; none while it has had fewer than that."""
    mine = [h[3] for h in rec.get("probe_hist", []) if champ is None or h[2] == champ]
    return mine[-window:] if window > 0 and len(mine) >= window else []


def offered(style: dict, styles: list[str]) -> bool:
    """Whether the run still hands this style out (`styles`: its settings' list)."""
    if style["kind"] == "cards":  # a named card list (a base style) while listed; the user's cards always
        return "name" not in style or any(isinstance(x, dict) and x.get("name") == style["name"] for x in styles)
    if style["kind"] == "colour":  # listed once for every colour
        return "colour" in styles
    return style_name(style) in styles


def stale(rec: dict, k: int, s: dict, max_fails: int = 3, styles: list[str] | None = None) -> str | None:
    """Why this rival should be born again at iteration `k`, or None. `styles`: those the run offers now (None: any)."""
    if rec.get("fails", 0) >= max_fails:
        return f"its step failed {rec['fails']} times running"
    if rec["kind"] == "exploiter":
        last = probed(rec, s["exploiter_window"])
        if rec["steps"] >= s["exploiter_steps"] and last and mean(last) < s["exploiter_elo"]:
            return f"{mean(last):+.0f} Elo against the champion after {rec['steps']} steps"
        return None
    if styles is not None and rec.get("style") and not offered(rec["style"], styles):
        return "its style is no longer offered"
    age = k - rec["born_iter"]
    if age >= s["style_max_age"]:
        return f"{age} iterations old"
    last = recent(rec, k, s["style_window"])
    if age >= s["style_min_age"] and len(last) >= s["style_window"] / 2 and mean(last) < s["style_elo"]:
        return f"{mean(last):+.0f} Elo against the learner over the last {len(last)} iterations"
    return None


def discovery(rec: dict, k: int, d: dict, champ: str | None = None) -> tuple[float, float] | None:
    """(its mean Elo, the level that reaches) when this rival has something to report at iteration `k`: over the first
    level, or a further `again` over the level last reported (`found`). An exploiter's level is against one champion
    (`champ`, its weights): a new one starts it afresh."""
    found = rec.get("found")
    if rec["kind"] == "exploiter":
        last = probed(rec, d["exploiter_window"], champ)
        if not last:
            return None
        first = d["exploiter_elo"]
        if rec.get("found_against") != champ:
            found = None
    else:
        last = recent(rec, k, d["style_window"])
        if k - rec["born_iter"] < d["style_window"] or len(last) < d["style_window"] / 2:
            return None
        first = d["style_elo"]
    m = mean(last)
    need = first if found is None else found + d["again"]
    if m <= need:
        return None
    return m, first + d["again"] * math.floor((m - first) / d["again"])


def style_name(style: dict | None) -> str:
    if not style:
        return "no style"
    if style.get("name"):
        return style["name"]
    extra = style.get("colour") or style.get("engine") or ",".join(style.get("cards", []))
    return f"{style['kind']}:{extra}" if extra else style["kind"]


def next_style(count: int, colours_born: int, r: dict, taken: set[str], lesson: list[str] = ()) -> tuple[dict, int, int]:
    """The style of the next style rival born, and the two counts afterwards. `lesson` (cards from the user's games,
    tapes.py) comes first while no rival holds cards, and takes nobody's turn. Otherwise styles come in turn (a colour is
    the next colour, engine:<name> that engine), passing over one another rival holds now."""
    if lesson and not any(name.startswith("cards:") for name in taken):
        return {"kind": "cards", "cards": list(lesson), "beta": r["beta"]}, count, colours_born
    styles = r["styles"]
    for _ in range(len(styles)):
        entry = styles[count % len(styles)]
        if isinstance(entry, dict):  # a named card list, {"name", "kind": "cards", "cards"} (the base set's styles)
            style = {**entry, "beta": entry.get("beta", r["beta"])}
            count += 1
            if style_name(style) not in taken:
                break
            continue
        kind, _, arg = entry.partition(":")
        style = {"kind": kind, **({"engine": arg} if kind == "engine" else {}), "beta": r["beta"]}
        count += 1
        if kind == "colour":
            colour = r["colours"][colours_born % len(r["colours"])]
            if f"colour:{colour}" in taken:
                continue
            return {"kind": kind, "colour": colour, "beta": r["beta"]}, count, colours_born + 1
        if style_name(style) not in taken:
            break
    return style, count, colours_born


class Rivals:
    def __init__(self, league):
        self.league = league
        self.failed: set[str] = set()  # births and reports that failed: left until a restart

    # ── records ──
    def folder(self, slot: str) -> Path:
        return self.league.dir / "rivals" / slot

    def record(self, slot: str) -> dict | None:
        path = self.folder(slot) / "rival.json"
        try:
            return json.loads(path.read_text(encoding="utf-8")) if path.exists() else None
        except ValueError:  # unreadable: as if never born, so it is born again
            return None

    def write(self, rec: dict):
        write_atomic(self.folder(rec["slot"]) / "rival.json", json.dumps(rec, indent=1))

    def weights(self, rec: dict) -> Path:
        return self.folder(rec["slot"]) / "learner" / f"i{rec['steps']:05d}.bin"

    def champion_weights(self) -> Path:
        return self.league.dir / "champions" / self.league.champion()["name"] / "weights.bin"

    def against(self, rec: dict) -> str | None:
        """Which champion an exploiter's tests and reports must be against to count now."""
        return self.league.sha(self.champion_weights()) if rec["kind"] == "exploiter" else None

    def live(self, r: dict) -> dict[str, dict]:
        """The rivals born and able to play, by slot, in the settings' order."""
        out = {}
        for slot, s in r["slots"].items():
            rec = self.record(slot) if r["enabled"] else None
            if rec and rec["kind"] == s["kind"] and self.weights(rec).is_file():
                out[slot] = rec
        return out

    # ── what the league asks ──
    def seats(self, cfg: dict) -> dict[str, tuple[float, str, str]]:
        """slot → (its weight among the plan's rival seats, its bot spec, which rival it is)."""
        try:
            r = settings(cfg)
            out = {}
            for slot, rec in self.live(r).items():
                if r["slots"][slot]["seat"] <= 0:
                    continue
                style = f",style=@{self.league.rel(self.folder(slot) / 'style.json')}" if rec["style"] else ""
                out[slot] = (r["slots"][slot]["seat"], f"net:{self.league.rel(self.weights(rec))},sample=1{style},as={slot}", rec["id"])
            return out
        except Exception as ex:
            self.league.alarm(f"no rivals in this iteration's games ({type(ex).__name__}: {str(ex)[:200]})")
            return {}

    def frozen(self, cfg: dict, folder: Path) -> list[tuple[tuple[str, str], str]]:
        """The live rivals as a field test meets them: their weights and style copied into the test's folder, so they
        stay as they are while it runs. ((weights' hash, style), bot spec) each; one that can't be copied is left out."""
        out = []
        try:
            live = self.live(settings(cfg))
        except Exception as ex:
            self.league.log(f"field test without the rivals ({type(ex).__name__}: {str(ex)[:200]})")
            return out
        for slot, rec in live.items():
            try:
                copy = folder / f"field-{slot}.bin"
                copy_atomic(self.weights(rec), copy)
                style = ""
                if rec["style"]:
                    path = folder / f"field-{slot}.style.json"
                    write_atomic(path, json.dumps(rec["style"]))
                    style = f",style=@{self.league.rel(path)}"
                out.append(((self.league.sha(copy), style_name(rec["style"])), f"net:{self.league.rel(copy)}{style},as={slot}"))
            except Exception as ex:
                self.league.log(f"field test without rival {slot} ({type(ex).__name__}: {str(ex)[:200]})")
        return out

    def elos(self, ids: dict[str, str], games: Path) -> dict:
        """An iteration's rivals against the learner, for its metrics row. `ids`: which rival each slot was in its plan."""
        try:
            lines = read_jsonl(games)
            out = {}
            for slot, rid in ids.items():
                got = elo_between(lines, slot, "learner")
                if got:
                    out[slot] = {"id": rid, "elo": got[0], "games": got[1]}
            return out
        except Exception as ex:
            self.league.alarm(f"the rivals' games weren't counted ({type(ex).__name__}: {str(ex)[:200]})")
            return {}

    def note(self, row: dict):
        """A metrics row's rival readings into the rivals' own histories (once an iteration)."""
        try:
            for slot, got in row.get("rivals", {}).items():
                rec = self.record(slot)
                if rec and rec["id"] == got["id"]:
                    rec["elo_hist"] = [h for h in rec["elo_hist"] if h[0] < row["iteration"]] + [[row["iteration"], got["elo"], got["games"]]]
                    del rec["elo_hist"][:-HISTORY]
                    self.write(rec)
        except Exception as ex:
            self.league.alarm(f"the rivals' records weren't written ({type(ex).__name__}: {str(ex)[:200]})")

    def repair(self, k: int):
        """On taking a run up at iteration `k` (after a kill or a fall back): each rival's history against the learner is
        what metrics.jsonl, whose rows are those of the iterations that count, says; none is born after `k`. Their own
        weights, steps and games against the champion are theirs, and stay."""
        try:
            st = self.league.state
            for key in ("rival_step", "rival_rotated"):
                if st.get(key, 0) > k:
                    del st[key]
            folder = self.league.dir / "rivals"
            recs = [r for r in (self.record(p.name) for p in sorted(folder.iterdir()) if p.name != "retired") if r] if folder.exists() else []
            if not recs:
                return
            rows = read_jsonl(self.league.dir / "metrics.jsonl")
            for rec in recs:
                hist = {row["iteration"]: got for row in rows if row["iteration"] < k for got in [row.get("rivals", {}).get(rec["slot"])] if got and got["id"] == rec["id"]}
                rec["elo_hist"] = [[i, got["elo"], got["games"]] for i, got in sorted(hist.items())][-HISTORY:]
                rec["born_iter"] = min(rec["born_iter"], k)
                self.write(rec)
        except Exception as ex:
            self.league.alarm(f"the rivals' records weren't repaired ({type(ex).__name__}: {str(ex)[:200]})", k)

    # ── between iterations ──
    def run(self, cfg: dict):
        """Births, reports, retirements, and a step when one is due."""
        k = self.league.iteration
        try:
            self.tend(cfg, settings(cfg), k)
        except Paused:
            raise
        except Exception as ex:
            self.league.alarm(f"the rivals were passed over ({type(ex).__name__}: {str(ex)[:300]})")
            self.league.save_state()

    def tend(self, cfg: dict, r: dict, k: int):
        if unseated(cfg):
            if not self.league.state.get("rivals_unseated"):  # said once, until the seats are mended
                self.league.state["rivals_unseated"] = True
                self.league.alarm("rivals are off: league.json's seats have no `rival` kind, so the learner would never meet them")
                self.league.save_state()
            return
        self.league.state.pop("rivals_unseated", None)
        if not r["enabled"] or k < cfg["warmup"]:
            return
        for slot, s in r["slots"].items():
            rec = self.record(slot)
            if not rec or rec["kind"] != s["kind"]:
                self.guard(f"the birth of rival {slot}", lambda: self.birth(slot, s["kind"], r, k))
        for slot, rec in self.live(r).items():
            if self.probe_due(rec, r):
                self.guard(f"the test of rival {slot} ({rec['id']}) against the champion at step {rec['steps']}", lambda: self.probe(rec, r, k))
        for slot, rec in self.live(r).items():
            if discovery(rec, k, r["discover"], self.against(rec)):
                self.guard(f"the discovery report of {slot} ({rec['id']})", lambda: self.report(rec, r, k))
        for slot in r["slots"]:
            rec = self.record(slot)
            why = rec and stale(rec, k, r["stale"], r["max_fails"], r["styles"])
            if why:
                self.guard(f"the retirement of rival {slot} ({rec['id']})", lambda: self.retire(rec, why, r, k))
        self.rotate(r, k)
        if r["every"] > 0 and k > 0 and k % r["every"] == 0 and self.league.state.get("rival_step") != k:
            self.step(cfg, r, k)

    def rotate(self, r: dict, k: int):
        """Every style_rotate iterations the oldest style rival (of those born together, the first slot) is retired, so
        that the next style gets its turn. Only one old enough to have been judged, never one of the user's cards."""
        every = r["stale"]["style_rotate"]
        if every <= 0 or k % every or self.league.state.get("rival_rotated") == k:
            return
        due = [rec for rec in self.live(r).values()
               if rec["kind"] == "style" and not (rec["style"]["kind"] == "cards" and "name" not in rec["style"]) and k - rec["born_iter"] >= r["stale"]["style_min_age"]]
        if not due:
            return
        rec = min(due, key=lambda x: x["born_iter"])
        # marked before it is done (the birth saves the state), so a run taken up at this iteration retires no second one
        self.league.state["rival_rotated"] = k
        why = f"its turn is over after {k - rec['born_iter']} iterations"
        self.guard(f"the rotation of rival {rec['slot']} ({rec['id']})", lambda: self.retire(rec, why, r, k))

    def shake(self, cfg: dict, k: int):
        """Every rival born again at once (the league's shake-up)."""
        try:
            r = settings(cfg)
            if not r["enabled"]:
                return
            for slot in r["slots"]:
                rec = self.record(slot)
                if rec:
                    self.guard(f"the shake-up of rival {slot} ({rec['id']})", lambda: self.retire(rec, "a shake-up: no champion for too long", r, k))
        except Paused:
            raise
        except Exception as ex:
            self.league.alarm(f"the rivals weren't shaken up ({type(ex).__name__}: {str(ex)[:300]})")
            self.league.save_state()

    def guard(self, what: str, do):
        """`do`, once: one that fails is an alarm, and isn't tried again until a restart."""
        if what in self.failed:
            return
        try:
            do()
        except Paused:
            raise
        except Exception as ex:
            self.failed.add(what)
            self.league.alarm(f"{what} failed ({type(ex).__name__}: {str(ex)[:300]})")
            self.league.save_state()

    def birth(self, slot: str, kind: str, r: dict, k: int):
        league = self.league
        if kind == "exploiter":
            best = league.champion()
            source = league.dir / "champions" / best["name"] / "weights.bin"
            born_from, style = league.label(best["name"], best["number"]), None
        else:
            source = league.weights_path(k)
            born_from = f"learner i{k:05d}"
            taken = {style_name(o["style"]) for s, o in self.live(r).items() if s != slot and o["style"]}
            # the user's cards make a rival once: again only when the games say other cards
            cards = league.lesson_cards(league.config())
            if sorted(cards) == league.state.get("user_cards"):
                cards = []
            style, league.state["style_births"], league.state["colour_births"] = next_style(
                league.state.get("style_births", 0), league.state.get("colour_births", 0), r, taken, cards)
            if style["kind"] == "cards":
                league.state["user_cards"] = sorted(style["cards"])
        d = self.folder(slot)
        shutil.rmtree(d, ignore_errors=True)  # what a birth cut short, or a slot's other kind, left
        if (d / "ckpt").exists():  # the new rival would take up the old one's weights
            raise RuntimeError(f"{d} can't be cleared")
        for to in (d / "anchor.bin", d / "learner" / "i00000.bin"):
            copy_atomic(source, to)
        if style:
            write_atomic(d / "style.json", json.dumps(style))
        # last: a rival is born when its record is there
        self.write({"slot": slot, "kind": kind, "id": f"{k:05d}-{league.sha(d / 'anchor.bin')[:8]}", "style": style, "born_iter": k, "born_from": born_from,
                    "steps": 0, "decisions": 0, "fails": 0, "found": None, "elo_hist": [], "champ_hist": [], "probe_hist": []})
        league.save_state()
        league.log(f"rival {slot} born: {kind}{f', {style_name(style)}' if style else ''}, from {born_from}")

    def retire(self, rec: dict, why: str, r: dict, k: int):
        """The rival's weights and record go to rivals/retired/ and a new one is born in its slot."""
        league, slot = self.league, rec["slot"]
        retired = league.dir / "rivals" / "retired"
        name = f"{slot}-{rec['id']}"
        if self.weights(rec).is_file():
            copy_atomic(self.weights(rec), retired / f"{name}.bin")
        write_atomic(retired / f"{name}.json", json.dumps({**rec, "retired_iter": k, "why": why}, indent=1))
        (self.folder(slot) / "rival.json").unlink(missing_ok=True)
        shutil.rmtree(self.folder(slot), ignore_errors=True)
        old = sorted(retired.glob("*.json"), key=lambda p: (p.stat().st_mtime, p.name))
        for p in old[: -max(1, r["keep_retired"])]:
            p.with_suffix(".bin").unlink(missing_ok=True)
            p.unlink(missing_ok=True)
        league.log(f"rival {slot} retired ({style_name(rec['style'])}): {why}")
        self.birth(slot, r["slots"][slot]["kind"], r, k)

    # ── a step ──
    def step(self, cfg: dict, r: dict, k: int):
        live = self.live(r)
        odds = np.array([max(0.0, r["slots"][s]["weight"]) for s in live], dtype=float)
        if not odds.sum():
            return
        # the same rival every time this iteration is asked
        slot = str(np.random.default_rng([k, 31337]).choice(list(live), p=odds / odds.sum()))
        league = self.league
        league.check_pause()
        league.status("running", what=f"rival {slot} step")
        failed = None
        try:
            self.train_one(live[slot], cfg, r, k)
        except Paused:
            raise
        except Exception as ex:
            failed = f"{type(ex).__name__}: {str(ex)[:300]}"
        self.free()  # after the except: the error's traceback held on to what the step had made
        if failed:
            rec = self.record(slot)
            rec["fails"] = rec.get("fails", 0) + 1
            self.write(rec)
            shutil.rmtree(self.folder(slot) / "iter", ignore_errors=True)  # its games may be what failed: played afresh
            league.alarm(f"rival {slot}'s step failed ({failed})")
        league.state["rival_step"] = k
        league.save_state()

    def free(self):
        """Give back what a rival's step took of the GPU."""
        gc.collect()
        if getattr(self.league, "dev", None) == "cuda":
            import torch

            torch.cuda.empty_cache()

    def sync(self, rec: dict, steps: int, extra: dict):
        """The record made to agree with the checkpoint, which is the truth: behind it after a kill between the two, ahead
        of it after falling back to an older one."""
        if steps == rec["steps"]:
            return
        rec["champ_hist"] = [h for h in rec["champ_hist"] if h[0] <= steps]
        rec["probe_hist"] = [h for h in rec.get("probe_hist", []) if h[0] <= steps]
        got = extra.get("champ")
        if got and got[0] == steps and not any(h[0] == steps for h in rec["champ_hist"]):
            rec["champ_hist"].append(got)
        rec["steps"] = steps
        rec["decisions"] = extra.get("decisions", rec["decisions"])
        for p in (self.folder(rec["slot"]) / "learner").glob("i*.bin"):
            if int(p.stem[1:]) > steps:
                p.unlink(missing_ok=True)

    def train_one(self, rec: dict, cfg: dict, r: dict, k: int):
        """One step of one rival: its games, its training, its new weights. Everything it makes is its own."""
        from .agent import Agent
        from .ppo import PpoConfig, train
        from .shards import Data

        league, slot = self.league, rec["slot"]
        d = self.folder(slot)
        ppo = PpoConfig(**{**cfg["ppo"], **r["ppo"]})
        agent = Agent(d, league.meta, league.cards, league.dev)
        agent.start(d / "anchor.bin", d / "anchor.bin", ppo)
        if agent.resume(league.log) is None and rec["steps"]:
            raise RuntimeError(f"rival {slot} has no checkpoint after {rec['steps']} steps")
        self.sync(rec, agent.iteration, agent.extra)
        steps = agent.iteration
        if not agent.weights_path(steps).exists():
            agent.export(agent.weights_path(steps))
        self.write(rec)
        if agent.extra.get("at") == k:
            return  # this iteration's step was taken, and the run was killed before saying so
        out = d / "iter" / f"{steps:05d}"
        plan_path = d / "iter" / f"{steps:05d}.plan.json"
        played = league.play(out, plan_path, agent.weights_path(steps), lambda: self.plan(rec, cfg, r, k, out), cfg)
        league.check_pause()
        assert league.sha(out / "cards.bin") == league.state["card_hash"], "other card features than the run's"
        broke = sum(v for i, v in played["issues"].items() if i not in ("moveCap", "noBuy")) / max(1, played["games"])
        if broke > 0.005:
            raise RuntimeError(f"{100 * broke:.2f}% of its games broke: {played.get('firstIssue')}")
        data = Data.load(sorted((out / "traj").glob("*.wls")))
        warm = steps < r["warmup"]
        m = train(agent.net, agent.anchor, agent.opt, agent.value_opt, data, ppo, r["beta_anchor"], league.dev, value_only=warm, seed=SEED + k)
        lines = read_jsonl(out / "games.jsonl")
        champ = elo_between(lines, "learner", "champ")
        entry = [steps + 1, k, league.champion().get("name"), champ[0], champ[1]] if champ else None
        agent.iteration = steps + 1
        agent.export(agent.weights_path(agent.iteration))
        decisions = rec["decisions"] + data.n
        agent.checkpoint(r, {"at": k, "decisions": decisions, **({"champ": entry} if entry else {})})
        rec["steps"], rec["decisions"], rec["fails"] = agent.iteration, decisions, 0
        if entry:
            rec["champ_hist"] = (rec["champ_hist"] + [entry])[-HISTORY:]
        self.write(rec)
        for p in sorted((d / "learner").glob("i*.bin"))[: -max(1, r["keep_weights"])]:
            p.unlink(missing_ok=True)
        for p in sorted(p for p in (d / "iter").iterdir() if p.is_dir())[:-1]:
            shutil.rmtree(p, ignore_errors=True)
            p.with_name(p.name + ".plan.json").unlink(missing_ok=True)
        main = elo_between(lines, "learner", "main")
        said = ", ".join(f"{got[0]:+.0f} Elo against {who}" for who, got in (("the champion", champ), ("the learner", main)) if got)
        league.log(f"rival {slot} step {agent.iteration} ({style_name(rec['style'])}): {data.n} decisions, {played['games']} games{' [value only]' if warm else ''}; "
                   f"entropy {m['mean']['entropy']:.3f}, KL {m['mean']['approx_kl']:.4f}; {said}")

    def plan(self, rec: dict, cfg: dict, r: dict, k: int, out: Path) -> dict:
        """A step's games: the rival at the first seat (the only one learned from, so it is the `learner` there)."""
        league = self.league
        rng = np.random.default_rng([k, 4242])
        counts = {int(n): w for n, w in cfg["players"].items() if w > 0}
        total = sum(counts.values())
        games = r["decisions"] / league.state["decisions_per_seat"]
        best = league.champion()
        champ = f"net:{league.rel(league.dir / 'champions' / best['name'] / 'weights.bin')},as=champ"
        snaps = sorted((league.dir / "snap").glob("i*.bin"))
        mix = {name: w for name, w in r["opponents"].items() if w > 0 and (name != "snapshot" or snaps)}
        odds = np.array(list(mix.values()), dtype=float) / sum(mix.values())

        def other() -> str:
            if rec["kind"] == "exploiter":
                return champ
            kind = str(rng.choice(list(mix), p=odds))
            if kind == "main":
                return f"net:{league.rel(league.weights_path(k))},sample=1,as=main"
            if kind == "snapshot":
                pool = snaps[-5:] if rng.random() < 0.5 else snaps
                s = pool[rng.integers(len(pool))]
                return f"net:{league.rel(s)},sample=1,as=s{s.stem[1:]}"
            return champ

        size = cfg["games_per_task"]
        tasks = [{"players": n, "from": t * size, "to": (t + 1) * size, "lineup": ["learner", *[other() for _ in range(n - 1)]]}
                 for n, w in counts.items() for t in range(max(1, round(games * w / total / size)))]
        # longest first, by what the games of this rival's last step took
        tasks = longest_first(tasks, costs_of(out.with_name(f"{rec['steps'] - 1:05d}") / "status.json"))
        return {"iter": k, "seed": SEED + k, "weights": league.rel(self.weights(rec)), "temp": 1, "moveCap": cfg["move_cap"], "out": league.rel(out),
                **({"style": rec["style"]} if rec["style"] else {}), "tasks": tasks}

    # ── the exploiter's test ──
    def probe_due(self, rec: dict, r: dict) -> bool:
        every = r["probe"]["every"]
        return rec["kind"] == "exploiter" and every > 0 and rec["steps"] > 0 and rec["steps"] % every == 0 \
            and not any(h[0] == rec["steps"] for h in rec.get("probe_hist", []))

    def probe(self, rec: dict, r: dict, k: int):
        """A few games of the exploiter against the champion, best moves on both sides, into its record's `probe_hist`:
        [its step, the iteration, the champion's weights, Elo, games]."""
        league, slot, p = self.league, rec["slot"], r["probe"]
        league.check_pause()
        league.status("running", what=f"rival {slot} against the champion")
        work = self.folder(slot) / "probe"
        shutil.rmtree(work, ignore_errors=True)  # a result left by a test cut short would be read as this one's
        try:
            best = league.champion()
            copy_atomic(self.weights(rec), work / "rival.bin")
            copy_atomic(self.champion_weights(), work / "champ.bin")
            result = league.run_eval(work / "result.json", f"net:{league.rel(work / 'rival.bin')},as={slot}", f"net:{league.rel(work / 'champ.bin')},as=champ",
                                     p["players"], p["games"], seed=p["seed"] + rec["steps"])
            against = league.sha(work / "champ.bin")
        finally:
            shutil.rmtree(work, ignore_errors=True)
        elo, games = round(result["pooled"]["elo"], 1), result["pooled"]["games"]
        rec = self.record(slot)
        rec["probe_hist"] = (rec.get("probe_hist", []) + [[rec["steps"], k, against, elo, games]])[-HISTORY:]
        self.write(rec)
        league.log(f"rival {slot} at step {rec['steps']}: {elo:+.0f} Elo against the champion {league.label(best['name'], best['number'])} ({games} games, best moves)")

    # ── the discovery report ──
    def report(self, rec: dict, r: dict, k: int):
        """Games of a rival that does well, best moves, and what its seats did that the others didn't:
        discoveries/i<k>-<slot>.md."""
        league, slot = self.league, rec["slot"]
        champ = self.against(rec)
        got = discovery(rec, k, r["discover"], champ)
        if not got:
            return
        reading, level = got
        d = r["discover"]
        exploiter = rec["kind"] == "exploiter"
        folder = league.dir / "discoveries"
        work = folder / "work"
        shutil.rmtree(work, ignore_errors=True)
        try:
            copy_atomic(self.weights(rec), work / "rival.bin")
            if exploiter:
                best = league.champion()
                other, name, called = league.dir / "champions" / best["name"] / "weights.bin", "champ", f"the champion {league.label(best['name'], best['number'])}"
            else:
                other, name, called = league.weights_path(k), "main", f"the learner (iteration {k})"
            copy_atomic(other, work / "other.bin")
            style = f",style=@{league.rel(self.folder(slot) / 'style.json')}" if rec["style"] else ""
            rows = work / "rows.jsonl"
            result = league.run_eval(work / "result.json", f"net:{league.rel(work / 'rival.bin')}{style},as={slot}", f"net:{league.rel(work / 'other.bin')},as={name}",
                                     d["players"], d["games"], ["--detail", "2", "--rows", league.rel(rows)], seed=d["seed"])
            body = work / "body.md"
            league.node(["discover", "--rows", league.rel(rows), "--cand", slot, "--vs", name, "--md", league.rel(body)], folder / "discover.log")
            n = d["exploiter_window"]
            tests = "test against the champion" if n == 1 else f"{n} tests against the champion"
            over = tests if exploiter else f"{d['style_window']} iterations against the learner"
            how = "best moves on both sides" if exploiter else "sampling as it learns"
            what = "the exploiter" if exploiter else f"a style rival ({style_name(rec['style'])})"
            file = folder / f"i{k:05d}-{slot}.md"
            write_atomic(file, "\n".join([
                f"# Discovery: {slot}, {what}, at iteration {k}", "",
                f"Born at iteration {rec['born_iter']} from {rec['born_from']}, {rec['steps']} steps. **{reading:+.0f} Elo** over its last {over}, {how}.", "",
                f"## {result['pooled']['games']} games, best moves, against {called}", "",
                f"**{result['pooled']['elo']:+.0f} Elo** [{result['pooled']['eloLo']:+.0f}, {result['pooled']['eloHi']:+.0f}], {result['issues']} games with a problem.", "",
                result["table"], "", body.read_text(encoding="utf-8").rstrip(), ""]))
        finally:
            shutil.rmtree(work, ignore_errors=True)
        listed = [x for x in league.state.get("discoveries", []) if x["file"] != f"discoveries/{file.name}"]
        listed.append({"iteration": k, "slot": slot, "style": style_name(rec["style"]), "elo": round(reading),
                       "best_moves": round(result["pooled"]["elo"]), "file": f"discoveries/{file.name}", "time": time.strftime("%Y-%m-%d %H:%M")})
        league.state["discoveries"] = listed[-20:]
        league.save_state()
        # the rival's record last: `found` marks the report as filed
        rec = self.record(slot)
        rec["found"] = level
        if champ:
            rec["found_against"] = champ
        self.write(rec)
        league.log(f"DISCOVERY {slot} ({style_name(rec['style'])}): {reading:+.0f} Elo over its last {over}, {result['pooled']['elo']:+.0f} with best moves (discoveries/{file.name})")
