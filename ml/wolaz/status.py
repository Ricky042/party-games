"""STATUS.md (docs/az.md, S8): what training is doing, said plainly at the top for its owner, the numbers below. Only
text is made here; the loop gathers what goes in."""
from __future__ import annotations


def duration(seconds: float) -> str:
    if seconds < 59.5:
        return f"{seconds:.0f} s"
    m = int((seconds + 0.5) // 60)
    return f"{m // 60} h {m % 60:02d} min" if m >= 60 else f"{m} min"


def number(x) -> str:
    if x is None:
        return "-"
    if x >= 10_000_000:
        return f"{x / 1e6:.1f} million"
    return f"{x:,.0f}"


def small(x, places: int = 3) -> str:
    return "-" if x is None else f"{x:.{places}f}"


def losses_text(losses: dict | None) -> str:
    if not losses:
        return "-"
    names = ("policy", "value", "vp", "turns", "beaten", "kl", "approx_kl", "entropy", "agree", "clip_fraction")
    return ", ".join(f"{k} {losses[k]:.4g}" for k in names if isinstance(losses.get(k), (int, float)))


def render(info: dict) -> str:
    out = ["# War of Light training", "", f"**{info['headline']}.** {info.get('doing', '')}".rstrip(), ""]
    arms = info.get("arms", [])
    out.append(f"- Updated: {info['at']} (rewritten every minute while training is on; if this time is old, it is off)")
    if info.get("now_until"):
        out.append(f"- `az now`: training even while the computer is in use, until {info['now_until']}")
    frozen = info.get("frozen")
    if frozen:
        at = f"commit {frozen['commit'][:7]}" if frozen.get("commit") else f"build {frozen['build']}"
        moved = {True: f"main has changed the code since (commit {(frozen.get('target') or '')[:7]}), which this trial "
                       "does not take up", False: "main has not changed the code since",
                 None: "whether main has changed is not known"}[frozen.get("moved")]
        looked = f" (looked {frozen['looked'].replace('T', ' ')})" if frozen.get("looked") else ""
        out.append(f"- Rules: frozen for the whole trial at {at}; {moved}{looked}")
    if arms:
        trained = "; ".join(
            f"{a['name']} {duration(a['active'])}"
            + (f" of {duration(a['budget_h'] * 3600)}" if a.get("budget_h") else "")
            for a in arms)
        out.append(f"- Time trained: {trained}")
        out.append(f"- Games played: {number(sum(a['games'] for a in arms))}")
    needs = info.get("needs") or []
    out.append(f"- Needs you: {'nothing' if not needs else ''}".rstrip())
    out += [f"  - {n}" for n in needs]
    alarms = info.get("alarms") or []
    if alarms:
        out.append(f"- Worth knowing: {len(alarms)} thing{'s' if len(alarms) > 1 else ''} under Alarms below")
    out += ["", "Commands, from the project folder: `tools\\az\\az.cmd status`, `pause` (stops using the computer until "
            "`resume`), `resume`, `stop` (saves and ends), `start` (goes on where it stopped), `now <hours>` (train even "
            "while the computer is in use).", "", "## Details", ""]
    out.append(f"- Run: {info.get('run', '-')} ({info.get('mode', '-')})")
    block = info.get("block")
    if block:
        out.append(f"- Now: arm {block['arm']}, block {block['number']}, {duration(block['active'])} of "
                   f"{duration(block['length'])}")
    b = info.get("build") or {}
    out.append(f"- Code: build {b.get('id', '-')}"
               + (f" (commit {b['commit'][:7]})" if b.get("commit") else " (built from a folder, not a commit)" if b.get("id") else ""))
    disk, ram = info.get("disk") or {}, info.get("ram") or {}
    if disk:
        out.append(f"- Disk: {disk['free_gb']:.0f} GB free; this run uses {disk['run_gb']:.2f} GB of its "
                   f"{disk['cap_gb']:g} GB")
    if ram:
        out.append(f"- Memory: {ram['free_gb']:.1f} GB free of {ram['total_gb']:.0f}"
                   + (f"; training holds {ram['training_gb']:.1f} GB in {ram['processes']} processes"
                      if ram["processes"] > 1 else ""))
    actors = info.get("actors")
    if actors:
        out.append(f"- Players: {actors['alive']} running, {actors['rss_min']}-{actors['rss_max']} MB each")
    for a in arms:
        out += ["", f"### Arm {a['name']}", ""]
        out.append(f"- {duration(a['active'])} trained, {duration(a['finish'])} more ending blocks")
        out.append(f"- Games {number(a['games'])} ({number(a.get('games_h'))} an hour), rows {number(a['rows'])}, "
                   f"game errors {a['errors']}")
        out.append(f"- Net: training step {number(a['step'])}"
                   + (f", iteration {a['iteration']}" if a["name"] == "ppo" else "")
                   + (f"; last handed to the players {duration(a['export_age'])} of training ago ({a['export']})"
                      if a.get("export") and a.get("export_age") is not None else "; none handed out yet"))
        fresh = a.get("fresh")
        if fresh:
            out.append(f"- Guessing who wins, on new games before learning from them: error {small(fresh['value_ce'])} "
                       f"(a guess that gives everyone the same chance scores {small(fresh['value_ce_trivial'])}; "
                       f"lower is better"
                       + (f"; going by the points lead alone, {small(fresh['value_ce_vplead'])}" if fresh.get("value_ce_vplead") is not None else "")
                       + f"), {number(fresh['games'])} games")
        out.append(f"- Latest losses: {losses_text(a.get('losses'))}")
        if a.get("lagged") is not None:
            out.append(f"- Rows played by an older net than the one learning: {a['lagged']:.0%}")
        out.append(f"- Rows waiting to be learnt from: {number(a.get('waiting'))}; older nets in the pool: {a.get('pool', 0)}")
    out += ["", "## Alarms", ""]
    out += [f"- {x}" for x in alarms] or ["None."]
    return "\n".join(out) + "\n"
