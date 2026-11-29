"""A net that learns, kept in a folder of its own: its weights, the anchor it is held near, its optimisers and the
iteration it is at (ckpt/, saves.py), and the weights it plays with (learner/). The league's main learner is one, in the
run's own folder; each rival (rivals.py) is another, in rivals/<slot>/. Nothing here is shared between two of them."""
from __future__ import annotations

import io
from pathlib import Path

import numpy as np
import torch

from .model import Meta, WolNet
from .ppo import PpoConfig, optimisers
from .saves import load_ckpt, save_ckpt, write_atomic


class Agent:
    def __init__(self, dir: Path, meta: Meta, cards: torch.Tensor, dev: str):
        self.dir, self.meta, self.cards, self.dev = dir, meta, cards, dev
        self.iteration = 0
        self.extra: dict = {}

    def load_net(self, path: Path) -> WolNet:
        net = WolNet(self.meta, self.cards)
        net.load_flat(np.fromfile(path, dtype="<f4"))
        return net.to(self.dev)

    def start(self, init: Path, anchor: Path, ppo: PpoConfig):
        """The net as `init`, held near `anchor`, with fresh optimisers."""
        self.net = self.load_net(init)
        self.anchor = self.load_net(anchor)
        self.opt, self.value_opt = optimisers(self.net, ppo)

    def resume(self, log=print) -> Path | None:
        """Take up the folder's checkpoint, the newest that opens (saves.load_ckpt): its file, or None when it has none."""
        found = load_ckpt(self.dir, lambda file: torch.load(file, map_location="cpu", weights_only=True), log)
        if not found:
            return None
        c, path = found
        self.net.load_state_dict(c["net"])
        self.opt.load_state_dict(c["opt"])
        self.value_opt.load_state_dict(c["value_opt"])
        self.iteration = c["iteration"]
        self.extra = c.get("extra", {})
        return path

    def weights_path(self, k: int) -> Path:
        return self.dir / "learner" / f"i{k:05d}.bin"

    def export(self, path: Path):
        write_atomic(path, self.net.flat().tobytes())

    def checkpoint(self, saves: dict, extra: dict | None = None):
        """Everything to carry on from, whole or not at all. `extra`: plain values kept beside it."""
        buf = io.BytesIO()
        torch.save({"net": self.net.state_dict(), "opt": self.opt.state_dict(), "value_opt": self.value_opt.state_dict(), "iteration": self.iteration,
                    **({"extra": extra} if extra else {})}, buf)
        save_ckpt(self.dir, self.iteration, buf.getvalue(), saves["ckpt_every"], saves["ckpt_keep"])
