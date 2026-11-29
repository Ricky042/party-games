"""What a run measures beside its tests (docs/ml.md "The yardstick", "Habits"), for league.py:

  yardstick  every champion when crowned (c000 at the start), and the learner every yardstick.every iterations, against
             one field on one set of deals for the run's whole life: yardstick.json (the field, made once, its weights
             copied into yardstick/), yardstick.jsonl (a row a measurement), yardstick.md
  habits     every champion's checklist (src/sim/dc/ml/habits.ts): champions/cNNN/habits.{json,md}, habits.jsonl,
             habits-trend.md

Neither can stop the run: one that fails is an alarm, and is tried again after a restart. A pause comes through."""
from __future__ import annotations

import json
import shutil
import time
from pathlib import Path

from .saves import Paused, copy_atomic, read_jsonl, write_atomic

BEST_SHOWN, WORST_SHOWN = 15, 10


def read_json(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def spec_options(parts: list[str]) -> dict:
    return dict(kv.split("=", 1) for kv in parts if "=" in kv)


def add_section(report: Path, title: str, body: str):
    """`## title` and its text at the end of a champion's report, once."""
    if not report.exists():
        return
    old = report.read_text(encoding="utf-8")
    if f"\n## {title}\n" not in old:
        write_atomic(report, f"{old}\n## {title}\n\n{body.rstrip()}\n")


class Reports:
    def __init__(self, league):
        self.league = league
        self.failed: set[str] = set()

    # ── what is due ──
    def champions(self) -> list[tuple[str, int, dict]]:
        """(name, number, manifest) of every champion crowned: those up to best.json's, whose crowning finished."""
        best = self.league.champion()
        out = []
        for number in range(best.get("number", -1) + 1):
            name = f"c{number:03d}"
            manifest = self.league.dir / "champions" / name / "manifest.json"
            if manifest.exists():
                out.append((name, number, read_json(manifest)))
        return out

    def due(self, cfg: dict) -> list:
        run = self.league.dir
        out = []
        yard = {(r.get("who"), r.get("name")) for r in read_jsonl(run / "yardstick.jsonl")}
        checked = {r.get("name") for r in read_jsonl(run / "habits.jsonl")}
        for name, number, manifest in self.champions():
            if cfg["yardstick"]["enabled"] and ("champion", name) not in yard:
                weights = run / "champions" / name / "weights.bin"
                out.append((f"yardstick {name}", lambda n=name, w=weights, m=manifest, c=number: self.measure(cfg, "champion", n, m["iteration"], w, c)))
            if cfg["habits"]["enabled"] and name not in checked:
                out.append((f"habits {name}", lambda n=name, c=number, m=manifest: self.habits(cfg, n, c, m)))
        k, every = self.league.iteration, cfg["yardstick"]["every"]
        if cfg["yardstick"]["enabled"] and every > 0 and k > 0 and k % every == 0 and ("learner", f"i{k:05d}") not in yard:
            out.append((f"yardstick i{k:05d}", lambda: self.measure(cfg, "learner", f"i{k:05d}", k, self.league.weights_path(k))))
        return out

    def run(self, cfg: dict):
        for what, do in self.due(cfg):
            if what in self.failed:
                continue
            self.league.check_pause()
            self.league.status("evaluating", what=what)
            try:
                do()
            except Paused:
                raise
            except Exception as e:
                self.failed.add(what)
                self.league.alarm(f"{what} failed ({type(e).__name__}: {str(e)[:300]}); tried again after a restart")
                self.league.save_state()

    # ── the yardstick ──
    def yardstick_field(self, cfg: dict) -> dict:
        """yardstick.json: made once, from yardstick.field_init, everything it plays copied into yardstick/ so nothing
        outside the run can change it. Any entry that can't be had stops it being made: a different field would be a
        different yardstick."""
        league = self.league
        path = league.dir / "yardstick.json"
        if path.exists():
            return read_json(path)
        y = cfg["yardstick"]
        folder = league.dir / "yardstick"
        field, names = [], []
        for entry in y["field_init"]:
            if entry == "c000":
                entry = f"net:{league.rel(league.dir / 'champions' / 'c000' / 'weights.bin')},as=c000"
            head, rest = entry.split(":", 1) if ":" in entry else (entry, "")
            parts = rest.split(",")
            options = spec_options(parts[1:] if head == "net" else parts)  # a net's first part is its file
            name = options.get("as", entry)
            if head == "net":
                source = league.root / parts[0]
                if not source.is_file():
                    raise FileNotFoundError(f"yardstick: no weights file {source}")
                manifest = source.parent / "manifest.json"
                if manifest.exists() and read_json(manifest).get("featureVersion", league.meta.feature_version) != league.meta.feature_version:
                    raise ValueError(f"yardstick: {source} is feature version {read_json(manifest)['featureVersion']}: patch it first (wolml.surgery)")
                name = options.get("as", source.stem)
                copy = folder / f"{name}.bin"
                copy_atomic(source, copy)
                entry = ",".join([f"net:{league.rel(copy)}", *[o for o in parts[1:] if not o.startswith("as=")], f"as={name}"])
            elif head == "x":
                model = options.get("m")
                if model not in (None, "shipped", "none"):
                    source = league.root / model
                    if not source.is_file():
                        raise FileNotFoundError(f"yardstick: no model file {source}")
                    copy = folder / f"{name if 'as' in options else source.stem}.json"
                    copy_atomic(source, copy)
                    entry = "x:" + ",".join(f"m={league.rel(copy)}" if o.startswith("m=") else o for o in parts)
            if name in names or name == "cand":
                raise ValueError(f"yardstick: two of the field are called {name} (use as=)")
            names.append(name)
            field.append(entry)
        made = {"field": field, "names": names, "seed": y["seed"], "players": y["players"], "games": y["games"], "from": y["field_init"],
                "made": time.strftime("%Y-%m-%d %H:%M"), "iteration": league.iteration}
        write_atomic(path, json.dumps(made, indent=1))
        return made

    def measure(self, cfg: dict, who: str, name: str, iteration: int, weights: Path, number: int | None = None):
        """One row of the yardstick. Weights already measured (a champion that is also the learner of its iteration) are
        not played again."""
        league = self.league
        y = self.yardstick_field(cfg)
        digest = league.sha(weights)
        rows = read_jsonl(league.dir / "yardstick.jsonl")
        same = next((r for r in rows if r.get("weightsSha") == digest), None)
        runs = league.dir / "yardstick" / "runs"
        if same:
            got = {k: same[k] for k in ("games", "elo", "eloLo", "eloHi", "cells", "issues", "cards")}
        else:
            folder = runs / digest
            try:
                copy = folder / "cand.bin"
                if not copy.exists():
                    copy_atomic(weights, copy)
                games = folder / "rows.jsonl"
                result = league.run_eval(folder / "result.json", f"net:{league.rel(copy)},as=cand", y["field"], y["players"], y["games"],
                                         ["--detail", "2", "--rows", league.rel(games)], seed=y["seed"])
                lifts = folder / "lifts.json"
                if not lifts.exists():
                    league.node(["discover", "--rows", league.rel(games), "--cand", "cand", "--out", league.rel(lifts)], folder / "discover.log")
                got = {**{k: result["pooled"][k] for k in ("games", "elo", "eloLo", "eloHi")}, "cells": [{k: c[k] for k in ("players", "games", "elo")} for c in result["cells"]],
                       "issues": result["issues"], "cards": [[c["name"], c["seats"], round(c["lift"], 4)] for c in read_json(lifts)]}
            except Paused:
                raise
            except Exception:
                shutil.rmtree(folder, ignore_errors=True)
                raise
        row = {"who": who, "name": name, **({"number": number} if number is not None else {}), "iteration": iteration, "weightsSha": digest,
               "time": time.strftime("%Y-%m-%d %H:%M:%S"), **got}
        if who == "champion":
            add_section(league.dir / "champions" / name / "report.md", "Yardstick",
                        f"**{row['elo']:+.0f} Elo** [{row['eloLo']:+.0f}, {row['eloHi']:+.0f}] against the run's fixed field ({', '.join(y['names'])}), {row['games']} games on the deals every row of yardstick.md is played on.")
        # the row after the report's section: it marks the measurement as filed
        rows = [r for r in rows if (r.get("who"), r.get("name")) != (who, name)] + [row]
        write_atomic(league.dir / "yardstick.jsonl", "".join(json.dumps(r) + "\n" for r in rows))
        self.yardstick_md()
        # the games are counted: only the row is kept
        shutil.rmtree(runs, ignore_errors=True)
        shown = f"{self.shown(row)}: {row['elo']:+.0f} Elo [{row['eloLo']:+.0f}, {row['eloHi']:+.0f}]"
        league.log(f"yardstick {shown} over {row['games']} games")

    def refresh(self):
        """On taking a run up: yardstick.md as its rows say (a kill can come between a row and the page)."""
        try:
            self.yardstick_md()
        except Exception as e:
            self.league.alarm(f"yardstick.md wasn't written again ({type(e).__name__}: {str(e)[:200]})")

    def shown(self, row: dict) -> str:
        return self.league.label(row["name"], row["number"]) if row["who"] == "champion" else f"learner {row['name']}"

    def yardstick_md(self):
        league = self.league
        path = league.dir / "yardstick.json"
        if not path.exists():
            return
        y = read_json(path)
        rows = sorted(read_jsonl(league.dir / "yardstick.jsonl"), key=lambda r: (r["iteration"], r["who"] != "champion", r.get("number", 0)))
        counts = y["players"].split(",")
        out = ["# Yardstick", "", f"Against {', '.join(y['names'])}, fixed since the run began, on the same deals every time (seed {y['seed']}; "
               f"{y['games']} games at {y['players']} players). 0 Elo: as good as the field's average seat.", "",
               f"| net | iteration | Elo [95%] | {' | '.join(f'{n}p' for n in counts)} | problems |", "|" + " --- |" * (len(counts) + 4)]
        for r in rows:
            cells = {str(c["players"]): c for c in r["cells"]}
            out.append(f"| {self.shown(r)} | {r['iteration']} | {r['elo']:+.0f} [{r['eloLo']:+.0f}, {r['eloHi']:+.0f}] | "
                       + " | ".join(f"{cells[n]['elo']:+.0f}" if n in cells else "-" for n in counts) + f" | {r['issues']} |")
        champs = sorted((r for r in rows if r["who"] == "champion"), key=lambda r: r["number"])
        if champs and champs[-1]["cards"]:
            now, before = champs[-1], champs[-2] if len(champs) > 1 else None
            old = {c[0]: c[2] for c in before["cards"]} if before else {}
            out += ["", f"## Cards ({self.shown(now)})", "", "How the seats of the champion that ended owning a card did beside all its seats, in fair shares of a win (0.10: a tenth of a fair "
                    "seat's chance more). An early warning only: a seat that is winning buys more and better.", ""]
            head = ["| card | lift | seats |" + (" champion before |" if before else ""), "|" + " --- |" * (4 if before else 3)]
            line = lambda c: f"| {c[0]} | {c[2]:+.2f} | {c[1]} |" + (f" {old[c[0]]:+.2f} |" if c[0] in old else " - |" if before else "")
            out += ["**Best:**", "", *head, *map(line, now["cards"][:BEST_SHOWN]), "", "**Worst:**", "", *head,
                    *map(line, list(reversed(now["cards"][BEST_SHOWN:]))[:WORST_SHOWN])]
        write_atomic(league.dir / "yardstick.md", "\n".join(out) + "\n")

    # ── habits ──
    def habits(self, cfg: dict, name: str, number: int, manifest: dict):
        league = self.league
        h = cfg["habits"]
        folder = league.dir / "champions" / name
        done = folder / "habits.json"
        if not done.exists():  # whole or not there (cli.ts), and crown() clears an older crowning's
            args = ["habits", "--cand", f"net:{league.rel(folder / 'weights.bin')},as=cand", "--players", h["players"], "--games", h["games"],
                    "--seed", str(h["seed"]), "--workers", str(cfg["workers"]), "--out", league.rel(folder)]
            for key, other in (("--prev", number - 1), ("--base", 0)):
                path = league.dir / "champions" / f"c{max(0, other):03d}" / "habits.json"
                # the champion before is c000 for the first: one column, not two
                if path.exists() and other < number and not (key == "--base" and number == 1):
                    args += [key, league.rel(path)]
            league.node(args, folder / "habits.log")
        got = read_json(done)
        add_section(folder / "report.md", "Habits", (folder / "habits.md").read_text(encoding="utf-8"))
        row = {"name": name, "label": league.label(name, number), "number": number, "iteration": manifest["iteration"], **got}
        rows = [r for r in read_jsonl(league.dir / "habits.jsonl") if r.get("name") != name] + [row]
        rows.sort(key=lambda r: r["number"])
        # the row last: it marks the champion's checklist as filed
        trend = league.dir / "habits-trend.tmp.jsonl"
        write_atomic(trend, "".join(json.dumps(r) + "\n" for r in rows))
        try:
            league.node(["habits", "--trend", league.rel(trend), "--out", league.rel(league.dir / "habits-trend.md")], folder / "habits.log")
            write_atomic(league.dir / "habits.jsonl", trend.read_text(encoding="utf-8"))
        finally:
            trend.unlink(missing_ok=True)
        league.log(f"habits {league.label(name, number)}: {got['games']} games counted (champions/{name}/habits.md, habits-trend.md)")
