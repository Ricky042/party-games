"""The committed code as a run takes it (docs/ml.md): unpacked from git, bundled with esbuild, and what the net's meta
says differently from one bundle to another. Needs neither torch nor a GPU: the league and the caretaker both use it."""
from __future__ import annotations

import hashlib
import io
import json
import shutil
import subprocess
import sys
import tarfile
from pathlib import Path

CODE = Path(__file__).resolve().parents[2]  # this repo: git, node_modules and esbuild
# no console window flashing up when the caller has none (pythonw)
NO_WINDOW = 0x08000000 if sys.platform == "win32" else 0
# what the actors' meta.json must still say for a run to take newer code
META_KEYS = ("featureVersion", "G", "K", "NK", "Z", "SEATS", "CARD_DIM", "nCards", "cardIds", "shapes", "params")
# those of them a net's weights are made for: with another, a champion can't carry on at all (wolml.surgery, by hand)
SHAPE_KEYS = ("featureVersion", "G", "K", "NK", "Z", "SEATS", "CARD_DIM", "shapes", "params")


def sha(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()[:16]


def read_json(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def meta_changes(old: Path, new: Path, card_hash: str) -> list[str]:
    """What the meta folder `new` says differently from a run's own (`old`, and the run's card features' hash)."""
    was, now = read_json(old / "meta.json"), read_json(new / "meta.json")
    out = [k for k in META_KEYS if was.get(k) != now.get(k)]
    if sha(new / "cards.bin") != card_hash:
        out.append("cards.bin")
    return out


def command(args: list[str], cwd: Path, timeout: float = 300, **kw) -> subprocess.CompletedProcess:
    """A command run to its end, with no window of its own; output as text."""
    if "stdout" not in kw:
        kw["capture_output"] = True
    return subprocess.run(args, cwd=cwd, text=True, encoding="utf-8", errors="replace", timeout=timeout, creationflags=NO_WINDOW, **kw)


def unpack(rev: str, dest: Path, paths: tuple[str, ...] = ("src",), repo: Path = CODE):
    """`paths` of the commit `rev`, as committed, into `dest` (made afresh)."""
    shutil.rmtree(dest, ignore_errors=True)
    tar = subprocess.run(["git", "archive", "--format=tar", rev, *paths], cwd=repo, capture_output=True, check=True, timeout=120, creationflags=NO_WINDOW).stdout
    with tarfile.open(fileobj=io.BytesIO(tar)) as t:
        t.extractall(dest, filter="data")


def esbuild(code: Path, entry: str, out: Path, *flags: str, repo: Path = CODE):
    """`entry` (a path inside the unpacked `code`) bundled for Node into `out`. Run from `code`, so that two unpacked
    copies of one commit give the same bytes wherever they are; node_modules are the repo's, which `code` must be in."""
    r = command(["node", str(repo / "node_modules/esbuild/bin/esbuild"), entry, "--bundle", "--platform=node", "--format=esm", f"--outfile={out.resolve().as_posix()}",
                 "--log-level=warning", *flags], code, timeout=180)
    if r.returncode:
        raise RuntimeError(f"esbuild {entry}: {r.stderr.strip()[-500:]}")
