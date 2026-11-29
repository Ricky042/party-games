"""Change a run's settings (docs/ml.md "Leaving a run"): a json of changes merged into <run>/league.json, table by table,
a list or a value replaced whole, and nothing taken out. The file as it was is kept beside it.

  from ml/ after `. ./env.sh`:
  python -m wolml.patch --run-dir <root>/sim-out/ml/<run> --patch wolml/configs/engines.json [--dry-run]

Every change is printed (dotted key, old -> new); --dry-run writes nothing. The league reads league.json again every
iteration, so pause a run first when the change goes with newer code. Applying a patch twice changes nothing."""
from __future__ import annotations

import argparse
import json
import time
from pathlib import Path

from .league import DEFAULTS, merged
from .rivals import settings
from .saves import copy_atomic, write_atomic
from .source import read_json

ABSENT = "(absent)"


def patched(old: dict, over: dict, full: dict) -> dict:
    """`over` merged into `old`, dict by dict. A table `old` hasn't got starts as the run's effective one (`full`: the
    defaults under it): a mix with only the patch's entries in it would replace the whole default mix."""
    out = dict(old)
    for key, v in over.items():
        if isinstance(v, dict):
            effective = full.get(key) if isinstance(full.get(key), dict) else {}
            was = old[key] if isinstance(old.get(key), dict) else effective
            out[key] = patched(was, v, effective)
        else:
            out[key] = v
    return out


def changes(old: dict, new: dict, at: str = "") -> list[str]:
    """What `new` says differently from `old`, a line a dotted key."""
    out = []
    for key, v in new.items():
        name = f"{at}{key}"
        was = old.get(key, ABSENT)
        if isinstance(v, dict) and isinstance(was, dict):
            out += changes(was, v, f"{name}.")
        elif was != v:
            out.append(f"{name}: {was if was == ABSENT else json.dumps(was)} -> {json.dumps(v)}")
    return out


def apply(run: Path, patch: Path, dry_run: bool = False, say=print) -> list[str]:
    """`patch` applied to `run`'s league.json (unless `dry_run`): the changes. Raises, with nothing written, when the
    league couldn't read the result."""
    path = run / "league.json"
    old = read_json(path)
    new = patched(old, read_json(patch), merged(DEFAULTS, old))
    settings(merged(DEFAULTS, new))  # what the league will make of it
    found = changes(old, new)
    for line in found:
        say(line)
    if not found:
        say("nothing to change")
    status = run / "status.json"
    if status.exists() and read_json(status).get("state") in ("running", "evaluating"):
        say("warning: status.json says the run is going; it reads league.json at its next iteration")
    if found and not dry_run:
        backup = path.with_name(f"{path.name}.before-{patch.stem}-{time.strftime('%Y%m%d-%H%M%S')}")
        copy_atomic(path, backup)
        write_atomic(path, json.dumps(new, indent=1))
        say(f"written; the file as it was: {backup.name}")
    elif found:
        say("dry run: nothing written")
    return found


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--run-dir", required=True)
    ap.add_argument("--patch", required=True)
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()
    apply(Path(a.run_dir), Path(a.patch), a.dry_run)


if __name__ == "__main__":
    main()
