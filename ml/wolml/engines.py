"""How a run's engines are doing (docs/ml.md "Engines, more rivals and engine practice"), from what it has written; it
changes nothing and plays nothing.

  from ml/ after `. ./env.sh`:
  python -m wolml.engines --run-dir <root>/sim-out/ml/<run>

Per engine: the turns it has had as a style rival (rivals/*/rival.json and rivals/retired/*.json, which keeps only the
last keep_retired), their steps, each turn's mean Elo against the learner (metrics.jsonl), the last Elo against the
champion, the discovery reports filed; and its practice games with the practice seat's mean win in fair shares
(a fair seat takes 1), beside commander and opening practice. Needs neither torch nor a GPU."""
from __future__ import annotations

import argparse
from pathlib import Path

from .saves import read_jsonl
from .source import read_json

# practice kinds the engines are compared with
BESIDE = ("commander", "opening")


def records(run: Path) -> list[dict]:
    """Every style rival still on file that leans towards an engine, oldest first."""
    folder = run / "rivals"
    out = []
    for path in [*folder.glob("*/rival.json"), *folder.glob("retired/*.json")]:
        try:
            rec = read_json(path)
        except (ValueError, OSError):  # being written, or gone since it was listed
            continue
        if (rec.get("style") or {}).get("kind") == "engine":
            out.append(rec)
    return sorted({r["id"] + r["slot"]: r for r in out}.values(), key=lambda r: (r["born_iter"], r["slot"]))


def practised(rows: list[dict], key: str) -> tuple[int, float | None]:
    """A practice kind's games over the rows, and the practice seat's mean win in fair shares (None: not counted)."""
    got = [v for row in rows for k, v in row.get("practice", {}).items() if k == key]
    counted = [v for v in got if "fair" in v]
    games = sum(v["games"] for v in counted)
    return sum(v["games"] for v in got), (sum(v["fair"] * v["games"] for v in counted) / games if games else None)


def summary(run: Path) -> str:
    rows = read_jsonl(run / "metrics.jsonl")
    recs = records(run)
    meta = run / "meta" / "meta.json"
    names = list(read_json(meta).get("engines", [])) if meta.exists() else []
    seen = [r["style"]["engine"] for r in recs] + [k.partition(":")[2] for row in rows for k in row.get("practice", {}) if k.startswith("engine:")]
    names += sorted(set(seen) - set(names))
    reports = [p.read_text(encoding="utf-8", errors="replace") for p in sorted((run / "discoveries").glob("*.md"))]
    fair = lambda x: "-" if x is None else f"{x:.2f}"
    lines = [f"Engines of {run.name}, after {len(rows)} iterations", "",
             "| engine | turns | steps | Elo against the learner, turn by turn | last Elo against the champion | reports | practice games | practice win (fair) |",
             "| --- | --- | --- | --- | --- | --- | --- | --- |"]
    for name in names:
        mine = [r for r in recs if r["style"]["engine"] == name]
        turns = []
        for r in mine:
            elos = [got["elo"] for row in rows for slot, got in row.get("rivals", {}).items() if slot == r["slot"] and got["id"] == r["id"]]
            turns.append(f"{sum(elos) / len(elos):+.0f}" if elos else "-")
        champ = max((h for r in mine for h in r.get("champ_hist", [])), key=lambda h: h[1], default=None)  # [step, iteration, champion, Elo, games]
        filed = sum(f"a style rival (engine:{name})" in text for text in reports)
        games, win = practised(rows, f"engine:{name}")
        lines.append(f"| {name} | {len(mine)} | {sum(r['steps'] for r in mine)} | {', '.join(turns) or '-'} | {f'{champ[3]:+.0f}' if champ else '-'} | {filed} | {games} | {fair(win)} |")
    if not names:
        lines.append("| none yet | | | | | | | |")
    lines += ["", "Beside them, the practice seat in other practice games:"]
    lines += [f"- {kind}: {games} games, win (fair) {fair(win)}" for kind in BESIDE for games, win in [practised(rows, kind)]]
    return "\n".join(lines)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--run-dir", required=True)
    run = Path(ap.parse_args().run_dir).resolve()
    assert run.is_dir(), f"no run at {run}"
    print(summary(run))


if __name__ == "__main__":
    main()
