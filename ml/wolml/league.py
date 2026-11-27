"""The PPO league (docs/ml.md stage c): one long-running command that plays, learns, keeps snapshots, tests the learner
and crowns champions, and carries on where it was after being killed.

  from ml/ after `. ./env.sh`:
  python -m wolml.league --run ppo1 --init ../sim-out/ml/dagger1/net/weights.bin [--anchor <weights.bin>]
         [--hours 10] [--max-iters N] [--bundle <ml.mjs>]

One iteration: this process writes a plan (who sits in each game), runs the actors in Node (src/sim/dc/ml/cli.ts,
bundled once from the committed code), then trains on their shards (ppo.py) and writes the next weights. Everything
is in sim-out/ml/<run>/:
  league.json      the settings, read again every iteration
  ckpt/latest.pt   the truth to resume from (weights, optimisers, iteration)
  learner/ snap/   the last few weights; one snapshot every snapshot_every iterations, kept for ever
  iter/<k>/        the last iterations' games      eval/<k>/    the tests of iteration k
  champions/cNNN/  weights, report.md, style.json  best.json    the champion now
  metrics.jsonl progress.md status.json            a file named STOP here ends the run between iterations
Nothing is written to src/ or public/: a champion reaches the app only with the user's yes (decision 362)."""
from __future__ import annotations

import argparse
import hashlib
import io
import json
import os
import shutil
import subprocess
import tarfile
import time
from pathlib import Path

import numpy as np
import torch

from .model import Meta, WolNet, load_cards
from .ppo import PpoConfig, optimisers, train
from .procs import spawn
from .shards import Data

REPO = Path(__file__).resolve().parents[2]
GPU_SHARE = 0.6

DEFAULTS = {
    "decisions": 300_000,
    "workers": 18,
    # every count is played, 4 and 5 players most: the user mostly plays one of them with bots (decision 480)
    "players": {"2": 0.15, "3": 0.20, "4": 0.40, "5": 0.25},
    # who sits beside the learner (the first seat is always the learner)
    # Master is far under the user's level (they reckon on beating it 4 games in 5), so the learner mostly meets itself
    # and its past selves; the hand-written bots are a little variety
    "seats": {"learner": 0.45, "snapshot": 0.45, "master": 0.05, "hard": 0.05},
    "games_per_task": 10,
    "move_cap": 5000,
    "warmup": 3,
    # the pull towards the anchor: from, to, reaching `to` at this iteration
    "beta_anchor": [0.05, 0.005, 150],
    "snapshot_every": 10,
    "eval_every": 25,
    "keep_iters": 2,
    "keep_weights": 5,
    "ppo": {},
    # h2h (a batch) and hof (old champions): player counts, and games at each
    "eval": {"h2h_elo": 30, "h2h_max": 3000, "h2h": ["2,3,4,5", "30,40,80,50"], "master_players": "2,3,4,5", "master_games": "200,300,500,400", "hof": ["2,3,4,5", "75,125,250,150"],
             # beating the champion is what crowns; Master only catches a collapse (loose slacks)
             "master_slack": 100, "peak_slack": 120, "count_slack": 150, "hof_floor": -20, "max_issues": 0.005},
}


def sha(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()[:16]


def write_atomic(path: Path, data: bytes | str):
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_bytes(data.encode() if isinstance(data, str) else data)
    for attempt in range(20):
        try:
            os.replace(tmp, path)
            return
        except PermissionError:  # someone has it open for a moment (Windows)
            time.sleep(0.25)
    os.replace(tmp, path)


def read_json(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def merged(base: dict, over: dict) -> dict:
    out = dict(base)
    for k, v in over.items():
        # a mix (players, seats) is replaced whole; other tables are filled in
        out[k] = merged(base[k], v) if k in ("eval", "ppo") and isinstance(v, dict) else v
    return out


class League:
    def __init__(self, a):
        self.dir = REPO / "sim-out" / "ml" / a.run
        self.dir.mkdir(parents=True, exist_ok=True)
        self.dev = "cuda" if torch.cuda.is_available() else "cpu"
        # PyTorch keeps what it has allocated, and batches of ever-changing sizes grow that cache until it fills the card;
        # Windows then pages it to system memory and a step takes minutes. A step needs about 1.2 GB, so the cache is held
        # to a share of the card (and emptied after each iteration)
        if self.dev == "cuda":
            torch.cuda.set_per_process_memory_fraction(GPU_SHARE)
        self.t0 = time.time()
        if not (self.dir / "league.json").exists():
            write_atomic(self.dir / "league.json", json.dumps(DEFAULTS, indent=1))
        self.bundle = Path(a.bundle).resolve() if a.bundle else self.build_bundle()
        state = self.dir / "state.json"
        if state.exists():
            self.state = read_json(state)
        else:
            assert a.init, "a new run needs --init <weights.bin>"
            for src, name in ((a.init, "init.bin"), (a.anchor or a.init, "anchor.bin")):
                shutil.copyfile(Path(src).resolve(), self.dir / name)
            git = lambda *c: subprocess.run(["git", *c], cwd=REPO, capture_output=True, text=True).stdout.strip()
            self.state = {"init": str(a.init), "anchor": str(a.anchor or a.init), "commit": git("rev-parse", "HEAD"), "ml_dirty": git("status", "--porcelain", "ml/"),
                          "card_hash": None, "decisions": 0, "games": 0, "seconds": 0.0, "decisions_per_seat": 200.0, "entropy0": None, "turns0": None, "alarms": []}
        # the card features the net reads, as this bundle writes them
        self.meta_dir = self.dir / "meta"
        if not (self.meta_dir / "meta.json").exists():
            self.actors_meta()
        card = sha(self.meta_dir / "cards.bin")
        assert self.state["card_hash"] in (None, card), "the card features changed: start a new run with --init <champion> (a warm start)"
        self.state["card_hash"] = card
        self.save_state()
        self.meta = Meta.load(self.meta_dir)
        self.cards = load_cards(self.meta_dir, self.meta)
        self.net = self.load_net(self.dir / "init.bin")
        self.anchor = self.load_net(self.dir / "anchor.bin")
        cfg = self.config()
        self.opt, self.value_opt = optimisers(self.net, PpoConfig(**cfg["ppo"]))
        self.iteration = 0
        ck = self.dir / "ckpt" / "latest.pt"
        if ck.exists():
            c = torch.load(ck, map_location=self.dev, weights_only=True)
            self.net.load_state_dict(c["net"])
            self.opt.load_state_dict(c["opt"])
            self.value_opt.load_state_dict(c["value_opt"])
            self.iteration = c["iteration"]
        else:
            first = self.dir / "snap" / "i00000.bin"
            first.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(self.dir / "init.bin", first)
        if not self.weights_path(self.iteration).exists():
            self.export(self.weights_path(self.iteration))

    # ── files ──
    def config(self) -> dict:
        return merged(DEFAULTS, read_json(self.dir / "league.json"))

    def save_state(self):
        write_atomic(self.dir / "state.json", json.dumps(self.state, indent=1))

    def rel(self, p: Path) -> str:
        """A path as the Node side takes it: from the repo, forward slashes (bot names can't hold commas)."""
        return Path(os.path.relpath(p, REPO)).as_posix()

    def load_net(self, path: Path) -> WolNet:
        net = WolNet(self.meta, self.cards)
        net.load_flat(np.fromfile(path, dtype="<f4"))
        return net.to(self.dev)

    def weights_path(self, k: int) -> Path:
        return self.dir / "learner" / f"i{k:05d}.bin"

    def export(self, path: Path):
        write_atomic(path, self.net.flat().tobytes())

    def checkpoint(self):
        buf = io.BytesIO()
        torch.save({"net": self.net.state_dict(), "opt": self.opt.state_dict(), "value_opt": self.value_opt.state_dict(), "iteration": self.iteration}, buf)
        write_atomic(self.dir / "ckpt" / "latest.pt", buf.getvalue())

    def log(self, line: str):
        stamp = time.strftime("%Y-%m-%d %H:%M")
        print(f"{stamp} {line}", flush=True)
        with open(self.dir / "progress.md", "a", encoding="utf-8") as f:
            f.write(f"- {stamp} {line}\n")

    def status(self, state: str, **extra):
        write_atomic(self.dir / "status.json", json.dumps({"state": state, "iteration": self.iteration, "decisions": self.state["decisions"], "games": self.state["games"],
                                                           "hours": round(self.state["seconds"] / 3600, 2), "champion": self.champion().get("name"), "alarms": self.state["alarms"][-5:],
                                                           "updated": time.strftime("%Y-%m-%d %H:%M:%S"), **extra}, indent=1))

    # ── Node ──
    def build_bundle(self) -> Path:
        """The actors and the eval, bundled from the committed code (never the working tree), once a run."""
        out = self.dir / "bundle" / "ml.mjs"
        if out.exists():
            return out
        code = self.dir / "code"
        tar = subprocess.run(["git", "archive", "--format=tar", "HEAD", "src"], cwd=REPO, capture_output=True, check=True).stdout
        with tarfile.open(fileobj=io.BytesIO(tar)) as t:
            t.extractall(code, filter="data")
        subprocess.run(["node", "node_modules/esbuild/bin/esbuild", self.rel(code / "src/sim/dc/ml/cli.ts"), "--bundle", "--platform=node", "--format=esm",
                        f"--outfile={self.rel(out)}", "--log-level=warning"], cwd=REPO, check=True)
        return out

    def node(self, args: list[str], log: Path):
        log.parent.mkdir(parents=True, exist_ok=True)
        with open(log, "ab") as f:
            p = spawn(["node", str(self.bundle), *args], cwd=REPO, stdout=f, stderr=subprocess.STDOUT)
            code = p.wait()
        if code:
            raise RuntimeError(f"node {' '.join(args[:3])} ended {code}; see {log}")

    def actors_meta(self):
        """meta.json and cards.bin from the bundle: an empty plan writes them and plays nothing."""
        w = self.dir / "init.bin"
        plan = self.meta_dir / "plan.json"
        write_atomic(plan, json.dumps({"iter": -1, "seed": 0, "weights": self.rel(w), "out": self.rel(self.meta_dir), "tasks": []}))
        self.node(["actors", "--plan", self.rel(plan), "--workers", "1"], self.meta_dir / "node.log")

    # ── one iteration ──
    def plan(self, k: int, cfg: dict) -> dict:
        rng = np.random.default_rng([k, 90210])
        counts = {int(n): w for n, w in cfg["players"].items() if w > 0}
        total = sum(counts.values())
        kinds, probs = zip(*[(s, w) for s, w in cfg["seats"].items() if w > 0])
        probs = np.array(probs) / sum(probs)
        learner_share = cfg["seats"].get("learner", 0) / sum(cfg["seats"].values())
        seats = sum(w / total * (1 + (n - 1) * learner_share) for n, w in counts.items())
        games = cfg["decisions"] / (seats * self.state["decisions_per_seat"])
        snaps = sorted((self.dir / "snap").glob("i*.bin"))
        size = cfg["games_per_task"]
        tasks = []
        for n, w in counts.items():
            for t in range(max(1, round(games * w / total / size))):
                lineup = ["learner"]
                for _ in range(n - 1):
                    kind = str(rng.choice(kinds, p=probs))
                    if kind == "snapshot":
                        pool = snaps[-5:] if rng.random() < 0.5 else snaps
                        s = pool[rng.integers(len(pool))]
                        kind = f"net:{self.rel(s)},sample=1,as=s{s.stem[1:]}"
                    lineup.append(kind)
                tasks.append({"players": n, "from": t * size, "to": (t + 1) * size, "lineup": lineup})
        # round the counts, so a run cut short has every count
        tasks.sort(key=lambda t: (t["from"], t["players"]))
        return {"iter": k, "seed": 420_000 + k, "weights": self.rel(self.weights_path(k)), "temp": 1, "moveCap": cfg["move_cap"], "out": self.rel(self.dir / "iter" / f"{k:05d}"), "tasks": tasks}

    def act(self, k: int, cfg: dict) -> tuple[Path, dict]:
        out = self.dir / "iter" / f"{k:05d}"
        plan_path = self.dir / "iter" / f"{k:05d}.plan.json"
        status = out / "status.json"
        # games already played for this very plan (a run killed while training) are used again
        if plan_path.exists() and status.exists():
            s = read_json(status)
            if s.get("state") == "done" and s.get("planSha") == sha(plan_path) and s.get("weightsSha") == sha(self.weights_path(k)):
                return out, s
        shutil.rmtree(out, ignore_errors=True)
        plan = self.plan(k, cfg)
        write_atomic(plan_path, json.dumps(plan))
        self.node(["actors", "--plan", self.rel(plan_path), "--workers", str(cfg["workers"])], self.dir / "node.log")
        s = read_json(status)
        assert s["state"] == "done", f"actors ended {s['state']}"
        if s["errors"] > max(1, 0.02 * len(plan["tasks"])):
            raise RuntimeError(f"{s['errors']} of {len(plan['tasks'])} chunks failed: {s.get('firstError')}")
        return out, s

    def beta(self, k: int, cfg: dict) -> float:
        a, b, at = cfg["beta_anchor"]
        f = min(1.0, max(0.0, (k - cfg["warmup"]) / max(1, at - cfg["warmup"])))
        return a + (b - a) * f

    def iterate(self):
        cfg = self.config()
        k = self.iteration
        t = time.time()
        out, played = self.act(k, cfg)
        acted = time.time() - t
        assert sha(out / "cards.bin") == self.state["card_hash"], "other card features than the run's"
        assert played["weightsSha"] == sha(self.weights_path(k)), "the actors played other weights"
        paths = sorted((out / "traj").glob("*.wls"))
        data = Data.load(paths)
        ppo = PpoConfig(**cfg["ppo"])
        warm = k < cfg["warmup"]
        m = train(self.net, self.anchor, self.opt, self.value_opt, data, ppo, self.beta(k, cfg), self.dev, value_only=warm, seed=k)
        if self.dev == "cuda":
            torch.cuda.empty_cache()
        learner_seats = sum(v["seats"] for v in played["byPlayers"].values())
        mine = played["byBot"].get("learner", {"seats": 0, "share": 0})
        stall = (played["issues"].get("moveCap", 0) + played["issues"].get("noBuy", 0)) / max(1, played["games"])
        broke = sum(v for i, v in played["issues"].items() if i not in ("moveCap", "noBuy")) / max(1, played["games"])
        self.iteration = k + 1
        self.export(self.weights_path(self.iteration))
        if self.iteration % cfg["snapshot_every"] == 0:
            shutil.copyfile(self.weights_path(self.iteration), self.dir / "snap" / f"i{self.iteration:05d}.bin")
        self.checkpoint()
        seconds = time.time() - t
        st = self.state
        st["decisions"] += data.n
        st["games"] += played["games"]
        st["seconds"] += seconds
        st["decisions_per_seat"] = max(20.0, data.n / max(1, learner_seats))
        row = {"iteration": k, "time": time.strftime("%Y-%m-%d %H:%M:%S"), "act_s": round(acted), "seconds": round(seconds), "games": played["games"], "turns": played["turnsPerGame"],
               "stall_rate": round(stall, 4), "error_rate": round(broke, 4), "errors": played["errors"], "fallbacks": played["fallbacks"],
               "learner_share": round(mine["share"] / max(1, mine["seats"]), 4),
               "against": {b: round(v["share"] / max(1, v["seats"]), 4) for b, v in played["byBot"].items() if not b.startswith("s0")}, **m}
        with open(self.dir / "metrics.jsonl", "a", encoding="utf-8") as f:
            f.write(json.dumps(row) + "\n")
        mm = m["mean"]
        ev = " ".join(f"{n}p {v['explained']:.2f}" for n, v in m["value"].items())
        self.log(f"i{k}: {data.n} decisions, {played['games']} games ({acted:.0f} s + {seconds - acted:.0f} s){' [value only]' if warm else ''}; entropy {mm['entropy']:.3f}, "
                 f"KL {mm['approx_kl']:.4f}, clip {mm['clip_frac']:.3f}, KL to anchor {mm['kl_anchor']:.3f}; value explains {ev}; stalls {100 * stall:.1f}%")
        self.watch(row, cfg, warm)
        self.save_state()
        self.status("running", last=row)
        self.clean(cfg)

    def watch(self, row: dict, cfg: dict, warm: bool):
        """Alarms are written down; broken games or lasting stalls stop the run."""
        st = self.state
        alarm = lambda s: (st["alarms"].append(f"i{row['iteration']}: {s}"), self.log(f"ALARM i{row['iteration']}: {s}"))
        if row["error_rate"] > 0.005:
            raise RuntimeError(f"{100 * row['error_rate']:.2f}% of games broke")
        if row["fallbacks"] > 0.001 * row["games"] + 1:
            alarm(f"{row['fallbacks']} games dropped for a refused learner answer")
        st["stalling"] = st.get("stalling", 0) + 1 if row["stall_rate"] > 0.02 else 0
        if st["stalling"] >= 3:
            raise RuntimeError("more than 2% of games stalled three iterations running")
        if warm:
            return
        if st["entropy0"] is None:
            st["entropy0"], st["turns0"] = row["mean"]["entropy"], row["turns"]
            return
        if row["mean"]["entropy"] < 0.4 * st["entropy0"]:
            alarm(f"entropy {row['mean']['entropy']:.3f}, started at {st['entropy0']:.3f}")
        if row["turns"] > 1.2 * st["turns0"]:
            alarm(f"{row['turns']} turns a game, started at {st['turns0']}")
        low = [n for n, v in row["value"].items() if v["explained"] < 0.1]
        if low:
            alarm(f"the value head explains under 0.1 at {low} players")

    def clean(self, cfg: dict):
        iters = sorted(p for p in (self.dir / "iter").iterdir() if p.is_dir())
        for p in iters[: -cfg["keep_iters"]]:
            shutil.rmtree(p, ignore_errors=True)
            p.with_name(p.name + ".plan.json").unlink(missing_ok=True)
        for p in sorted((self.dir / "learner").glob("i*.bin"))[: -cfg["keep_weights"]]:
            p.unlink(missing_ok=True)

    # ── the tests and the champion ──
    def champion(self) -> dict:
        p = self.dir / "best.json"
        return read_json(p) if p.exists() else {}

    def run_eval(self, out: Path, cand: str, vs: str, players: str, games: str, extra: list[str] = []) -> dict:
        if not out.exists():
            cfg = self.config()
            # other deals at every iteration, so candidates aren't picked over and over on the same games
            self.node(["eval", "--cand", cand, "--vs", vs, "--players", players, "--games", games, "--seed", str(9001 + self.iteration),
                       "--workers", str(cfg["workers"]), "--out", self.rel(out), *extra], out.with_suffix(".log"))
        return read_json(out)

    def master_eval(self, weights: Path, folder: Path, cfg: dict) -> dict:
        e = cfg["eval"]
        rows = folder / "rows.jsonl"
        return self.run_eval(folder / "master.json", f"net:{self.rel(weights)},as=cand", "master", e["master_players"], e["master_games"], ["--detail", "2", "--rows", self.rel(rows)])

    def crown(self, number: int, weights: Path, folder: Path, master: dict, lines: list[str]):
        """Write champions/cNNN (weights, play style, report) and make it the champion."""
        name = f"c{number:03d}"
        d = self.dir / "champions" / name
        d.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(weights, d / "weights.bin")
        before = self.champion()
        args = ["style", "--rows", self.rel(folder / "rows.jsonl"), "--cand", "cand", "--vs", "master", "--out", self.rel(d)]
        if before:
            args += ["--prev", self.rel(self.dir / "champions" / before["name"] / "style.json")]
        self.node(args, d / "style.log")
        write_atomic(d / "manifest.json", json.dumps({"name": name, "iteration": self.iteration, "featureVersion": self.meta.feature_version, "cardHash": self.state["card_hash"],
                                                      "commit": self.state["commit"], "master": master["pooled"], "cells": master["cells"], "weightsSha": sha(d / "weights.bin")}, indent=1))
        first = self.dir / "champions" / "c000" / "manifest.json"
        report = [f"# {name}: iteration {self.iteration}", "",
                  f"Trained on {self.state['decisions']:,} decisions from {self.state['games']:,} games in {self.state['seconds'] / 3600:.1f} hours (from {self.state['init']}).", "",
                  "## Against the live Master", "", master["table"], "",
                  f"All counts together: **{master['pooled']['elo']:+.0f} Elo** [{master['pooled']['eloLo']:+.0f}, {master['pooled']['eloHi']:+.0f}], {master['issues']} games with a problem."]
        if before:
            report.append(f"The champion before ({before['name']}) read {before['master']['elo']:+.0f}.")
        if first.exists() and number > 1:
            report.append(f"The starting net (c000) read {read_json(first)['master']['elo']:+.0f}.")
        report += ["", *lines, "", "## How it plays", "", (d / "style.md").read_text(encoding="utf-8")]
        write_atomic(d / "report.md", "\n".join(report) + "\n")
        peak = max(master["pooled"]["elo"], before.get("peak", master["pooled"]["elo"]))
        write_atomic(self.dir / "best.json", json.dumps({"name": name, "number": number, "iteration": self.iteration, "master": master["pooled"], "cells": master["cells"], "peak": peak}, indent=1))
        self.log(f"champion {name}: {master['pooled']['elo']:+.0f} Elo against Master (report: {self.rel(d / 'report.md')})")

    def first_champion(self):
        """c000 is the starting net, measured against Master: what every later champion is compared with."""
        if self.champion():
            return
        cfg = self.config()
        folder = self.dir / "eval" / "c000"
        self.status("evaluating", what="c000 against Master")
        self.crown(0, self.dir / "init.bin", folder, self.master_eval(self.dir / "init.bin", folder, cfg), [])
        (folder / "rows.jsonl").unlink(missing_ok=True)

    def evaluate(self):
        """Is the learner at this iteration the new champion? Head to head, then against Master, then the old champions;
        each part is skipped when its file is already there."""
        cfg = self.config()
        e = cfg["eval"]
        k = self.iteration
        folder = self.dir / "eval" / f"{k:05d}"
        if (folder / "verdict.json").exists():
            return
        folder.mkdir(parents=True, exist_ok=True)
        cand = folder / "cand.bin"
        if not cand.exists():
            shutil.copyfile(self.weights_path(k), cand)
        best = self.champion()
        if best["number"] and best["iteration"] == k:  # killed between the crowning and its verdict
            write_atomic(folder / "verdict.json", json.dumps({"iteration": k, "champion": best["name"], "pass": True, "reasons": []}, indent=1))
            return
        champ = self.dir / "champions" / best["name"] / "weights.bin"
        self.status("evaluating", what=f"iteration {k}")
        verdict = {"iteration": k, "champion": best["name"], "pass": False, "reasons": []}
        me = f"net:{self.rel(cand)},as=cand"
        h = self.run_eval(folder / "h2h.json", me, f"net:{self.rel(champ)},as=champ", *e["h2h"], ["--sprt", str(e["h2h_elo"]), "--max-games", str(e["h2h_max"])])
        lines = ["## Head to head", "", f"Against {best['name']}: {h['pooled']['elo']:+.0f} Elo [{h['pooled']['eloLo']:+.0f}, {h['pooled']['eloHi']:+.0f}] over {h['pooled']['games']} games (sequential test: {h['sprt']['verdict']})."]
        # a game with a problem is left out of the shares, so too many of them could hide losses
        def unfair(r: dict, name: str):
            if r["issues"] > e.get("max_issues", 0.005) * (r["issues"] + r["pooled"]["games"]):
                verdict["reasons"].append(f"{r['issues']} games with a problem against {name}: {r.get('firstIssue')}")

        unfair(h, best["name"])
        if h["sprt"]["verdict"] == "reject" or h["pooled"]["eloLo"] <= 0:
            verdict["reasons"].append(f"head to head {h['pooled']['elo']:+.0f} Elo, lower bound {h['pooled']['eloLo']:+.0f}")
        if not verdict["reasons"]:
            m = self.master_eval(cand, folder, cfg)
            unfair(m, "Master")
            if m["pooled"]["elo"] < best["master"]["elo"] - e["master_slack"]:
                verdict["reasons"].append(f"against Master {m['pooled']['elo']:+.0f}, the champion {best['master']['elo']:+.0f}")
            # and never far under the best any champion has read, or small losses would add up champion by champion
            peak = best.get("peak", best["master"]["elo"])
            if m["pooled"]["elo"] < peak - e.get("peak_slack", 120):
                verdict["reasons"].append(f"against Master {m['pooled']['elo']:+.0f}, the best any champion read {peak:+.0f}")
            was = {c["players"]: c["elo"] for c in best["cells"]}
            for c in m["cells"]:
                if c["players"] in was and c["games"] and c["elo"] < was[c["players"]] - e["count_slack"]:
                    verdict["reasons"].append(f"{c['players']} players against Master {c['elo']:+.0f}, the champion {was[c['players']]:+.0f}")
            older = sorted({"c000", f"c{max(0, best['number'] - 1):03d}"} - {best["name"]})
            for name in older if not verdict["reasons"] else []:
                r = self.run_eval(folder / f"hof-{name}.json", me, f"net:{self.rel(self.dir / 'champions' / name / 'weights.bin')},as={name}", *e["hof"])
                lines.append(f"Against {name}: {r['pooled']['elo']:+.0f} Elo [{r['pooled']['eloLo']:+.0f}, {r['pooled']['eloHi']:+.0f}] over {r['pooled']['games']} games.")
                unfair(r, name)
                if r["pooled"]["eloLo"] <= e["hof_floor"]:
                    verdict["reasons"].append(f"against {name} {r['pooled']['elo']:+.0f} Elo, lower bound {r['pooled']['eloLo']:+.0f}")
            if not verdict["reasons"]:
                verdict["pass"] = True
                self.crown(best["number"] + 1, cand, folder, m, lines)
        if not verdict["pass"]:
            self.log(f"i{k} is not champion: {'; '.join(verdict['reasons'])}")
        write_atomic(folder / "verdict.json", json.dumps(verdict, indent=1))
        # the games' rows are big and the report is written
        (folder / "rows.jsonl").unlink(missing_ok=True)

    # ── the loop ──
    def run(self, hours: float | None, max_iters: int | None):
        done = 0
        t0 = time.time()
        self.log(f"league {'resumed' if self.iteration else 'started'} at iteration {self.iteration} on {self.dev} (code {self.state['commit'][:8]})")
        try:
            self.first_champion()
            while True:
                if (self.dir / "STOP").exists():
                    self.log("STOP found")
                    return self.status("stopped")
                cfg = self.config()
                if self.iteration and self.iteration % cfg["eval_every"] == 0:
                    self.evaluate()
                if (hours is not None and time.time() - t0 >= hours * 3600) or (max_iters is not None and done >= max_iters):
                    self.log("time is up" if hours is not None else f"{done} iterations done")
                    return self.status("done")
                self.iterate()
                done += 1
        except BaseException as e:
            self.log(f"ended: {type(e).__name__}: {e}")
            self.status("failed", error=f"{type(e).__name__}: {e}")
            raise


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--run", required=True)
    ap.add_argument("--init")
    ap.add_argument("--anchor")
    ap.add_argument("--hours", type=float)
    ap.add_argument("--max-iters", type=int)
    ap.add_argument("--bundle")
    a = ap.parse_args()
    League(a).run(a.hours, a.max_iters)


if __name__ == "__main__":
    main()
