"""The commands (docs/az.md, S8), run as tools\\az\\az.cmd <command>:

    start [--run <name>] [--mode az|ppo|trial] [--hours h] [--block-minutes m] [--seed n] [--set key=value ...]
          [--source <dir>] [--repo <dir>] [--worktree <dir>] [--new-build]
    stop | pause | resume | status
    now <hours>                  (train even while the computer is in use; 0 ends that)
    extend <hours> [--run <name>]
    autostart on|off|status      (go on with training after a restart: a task that runs when you sign in)

`start` makes a new run (with --run and --mode) or goes on with the current one, brings the build up to date and leaves
the loop running, hidden, after the shell has closed. The loop trains while the computer is free (idle.py). --source
builds from a folder as it lies (code not yet committed) instead of the training worktree; it counts for this start only.
A trial keeps the build it began with; --new-build moves it to the code as it is now. --home (or AZ_HOME) is the run
home, by default A:\\claude-work\\az."""
from __future__ import annotations

import argparse
import json
import os
import re
import secrets
import shutil
import subprocess
import sys
import time
from pathlib import Path

from wolml import procs, saves

from . import boot, builds, control, machine, plan
from .idle import span

HOME = r"A:\claude-work\az"
WORKTREE = r"A:\claude-work\wol-az"
LOCKS = boot.LOCKS
TASK = "WolAz training"
TASK_NAME = re.compile(r"^[A-Za-z0-9][A-Za-z0-9 _.-]{0,60}$")
GB = 1024 ** 3


def say(message: str):
    print(message, flush=True)


def given(path: str) -> Path:
    """A path as typed: az.cmd runs from ml/, and tells us where it was called from."""
    return Path(os.environ.get("AZ_CWD", os.getcwd()), path).resolve()


def config_of(home: Path) -> dict:
    return builds.read_json(home / "config.json") or {}


def locks_of(home: Path) -> list[str]:
    return config_of(home).get("locks") or LOCKS


def running(home: Path) -> bool:
    return procs.machine_held(locks_of(home)[0])


def current_run(home: Path, named: str | None) -> str:
    if named:
        return plan.check_name(named)
    now = builds.read_json(home / "current.json")
    if not now:
        raise ValueError("there is no run yet: az start --run <name> --mode az|ppo|trial")
    return now["run"]


def run_config(home: Path, a) -> dict:
    """The run's run.json, made or changed as the options say."""
    name = current_run(home, a.run)
    path = home / "runs" / name / "run.json"
    sets = {}
    for item in a.set or []:
        key, eq, value = item.partition("=")
        if not eq:
            raise ValueError(f"--set takes key=value (given: {item})")
        sets[key] = plan.parse_value(value)
    if a.block_minutes is not None:
        sets["block_hours"] = a.block_minutes / 60
    if a.seed is not None:
        sets["seed"] = a.seed
    if not path.exists():
        if not a.mode:
            raise ValueError(f"run {name} is new: say how it trains, --mode az|ppo|trial")
        cfg = plan.new_run(name, a.mode, a.hours, sets)
    else:
        cfg = builds.read_json(path)
        if cfg is None:
            raise ValueError(f"{path} can't be read")
        cfg = plan.filled(cfg)
        if a.mode and a.mode != cfg["mode"]:
            raise ValueError(f"run {name} trains by {cfg['mode']}: another mode needs another --run")
        if "seed" in sets and sets["seed"] != cfg["seed"]:
            raise ValueError(f"run {name} keeps its seed {cfg['seed']}")
        if a.hours is not None:
            cfg["hours"] = a.hours
        for k, v in sets.items():
            plan.set_key(cfg, k, v)
        plan.validate(cfg)
    path.parent.mkdir(parents=True, exist_ok=True)
    saves.write_atomic(path, json.dumps(cfg, indent=1))
    return cfg


def exports_of(home: Path, name: str) -> list[tuple[str, str]]:
    run = home / "runs" / name
    state = builds.read_json(run / "state.json") or {"arms": {}}
    out = []
    for arm, a in state["arms"].items():
        if a.get("export") and (run / arm / a["export"] / "weights.bin").exists():
            out.append((arm, str(run / arm / a["export"])))
    return out


def quoted(s: str) -> str:
    return "'" + s.replace("'", "''") + "'"


def launch(home: Path, build: str, token: str):
    """boot.py, hidden and on its own: Start-Process, so it isn't this shell's child to be ended with it."""
    args = " ".join(f'"{x}"' for x in ("-B", "-m", "wolaz.boot", "--home", str(home), "--token", token))
    command = (f"Start-Process -WindowStyle Hidden -FilePath {quoted(sys.executable)} -ArgumentList {quoted(args)} "
               f"-WorkingDirectory {quoted(str(home / 'builds' / build / 'ml'))}")
    subprocess.run(["powershell", "-NoProfile", "-NonInteractive", "-Command", command], check=True,
                   stdin=subprocess.DEVNULL, env=builds.child_env(home / "tmp"), timeout=60)


def start(home: Path, a) -> int:
    home.mkdir(parents=True, exist_ok=True)
    config = config_of(home)
    locks = config.get("locks") or LOCKS
    if procs.machine_held(locks[0]):
        say("Training is already running (az status). To change its settings: az stop, then az start.")
        return 1
    if procs.machine_held(locks[1]):
        say("Not started: another training run holds this machine (the old one: tools\\ml\\pause.cmd pauses it).")
        return 1
    cfg = run_config(home, a)
    free = shutil.disk_usage(home).free
    if free < cfg["min_free_gb"] * GB:
        say(f"Not started: only {free / GB:.1f} GB free on the run's drive; training needs {cfg['min_free_gb']:g} GB.")
        return 1
    repo = given(a.repo) if a.repo else Path(config.get("repo") or Path(__file__).resolve().parents[2])
    config.update({"repo": str(repo), "worktree": str(given(a.worktree) if a.worktree else config.get("worktree") or WORKTREE),
                   "locks": locks})
    config.pop("source", None)  # --source is this start's alone: nothing later builds from that folder
    saves.write_atomic(home / "config.json", json.dumps(config, indent=1))
    saves.write_atomic(home / "current.json", json.dumps({"run": cfg["name"]}))
    build = build_for(home, {**config, "source": str(given(a.source))} if a.source else config, cfg, a)
    if build is None:
        return 1
    # a start is a fresh try: no stop left over, and what stopped the run before is forgotten
    (home / boot.GAVE_UP).unlink(missing_ok=True)
    commands = control.write_commands(home, stop=False)
    state_file = home / "runs" / cfg["name"] / "state.json"
    state = builds.read_json(state_file)
    if state:
        state.update({"gave_up": None, "restarts": []})
        saves.write_atomic(state_file, json.dumps(state, indent=1))
    (home / "loop.json").unlink(missing_ok=True)
    token = secrets.token_hex(8)
    launch(home, build, token)
    deadline = time.monotonic() + 90
    while time.monotonic() < deadline:
        up = builds.read_json(home / "loop.json")
        if up and up.get("token") == token:
            say(f"Training started (build {up['build']}). Status: {home / 'STATUS.md'}")
            if commands["paused"]:
                say("It is paused from before: az resume lets it train.")
            elif cfg["idle"]:
                say(when_free(cfg))
            return 0
        time.sleep(0.5)
    say(f"The loop did not report in within 90 s. See {home / 'boot.log'}.")
    return 1


def build_for(home: Path, config: dict, cfg: dict, a) -> str | None:
    """The build this start runs (said why when there is none): a trial's own, else the code brought up to date."""
    name = cfg["name"]
    run = home / "runs" / name
    trial = cfg["mode"] == "trial"
    pin = builds.frozen(run) if trial else None
    if a.new_build and not trial:
        say("(--new-build is for trials: other runs take up new code by themselves.)")
    if pin and not a.new_build:
        if not builds.intact(home, pin["build"]):
            say(f"Not started: the trial's build {pin['build']} is missing or damaged. az start --new-build goes on with "
                "the code as it is now (the trial's two arms will then not all be under one set of rules).")
            return None
        if a.source:
            say("(--source is left aside: a trial keeps its build. az start --new-build takes up new code.)")
        say(f"Run {name} (trial) runs its own build {pin['build']}, as it has from the start.")
        return pin["build"]
    say(f"Run {name} ({cfg['mode']}). Making sure the build is up to date.")
    got = builds.ensure(home, config, exports_of(home, name), retry=True, log=say)
    if trial and not got["ok"]:
        if pin and builds.intact(home, pin["build"]):
            say(f"WARNING: the new code was not taken up, so the trial keeps build {pin['build']}. {got['why'][:500]}")
            return pin["build"]
        say(f"Not started: a trial begins on a build of the code as it is now, and that failed. {got['why']}")
        return None
    if got["build"] is None:
        say(f"Not started: there is no build to run. {got['why']}")
        return None
    if not got["ok"]:
        say(f"WARNING: the new code was not taken up, so the old build {got['build']} runs. {got['why'][:500]}")
    if trial:
        run.mkdir(parents=True, exist_ok=True)
        builds.freeze(home, run, got["build"])
        say(f"The trial keeps build {got['build']} to its end, whatever main does.")
    return got["build"]


def when_free(cfg: dict) -> str:
    return (f"It trains while the computer is free: after {span(cfg['idle_secs'])} without input, nothing full "
            "screen and little else running. az now <hours> trains anyway.")


def idle_note(home: Path) -> str:
    try:
        cfg = plan.filled(builds.read_json(home / "runs" / current_run(home, None) / "run.json"))
    except (ValueError, TypeError):
        return ""
    return " " + when_free(cfg) if cfg["idle"] else ""


def stop(home: Path, a) -> int:
    control.write_commands(home, stop=True)
    if not running(home):
        say("Training isn't running.")
        return 0
    if a.kill:
        return end_now(home)
    say("Stopping and saving. With someone at the computer it is quick and the games under way are dropped; otherwise "
        "they are played out first (a few minutes at most).")
    deadline = time.monotonic() + a.wait
    while running(home):
        if time.monotonic() > deadline:
            say("Still stopping. az status shows where it is. az stop --kill ends it at once (the games under way and "
                "whatever isn't saved yet are lost).")
            return 1
        time.sleep(1)
    say("Stopped. az start goes on from here.")
    return 0


def end_now(home: Path) -> int:
    """`az stop --kill`: the loop's process is ended, once it is seen to be that, and its job takes the children."""
    up = builds.read_json(home / "loop.json") or {}
    token, pid = up.get("token"), up.get("pid")

    def is_the_loop(command: str) -> bool:
        said = command.casefold()
        return "wolaz.loop" in said and str(home).casefold() in said and f"--token {token}".casefold() in said

    if not (token and isinstance(pid, int) and machine.end_if(pid, is_the_loop)):
        say(f"Nothing was ended: the process {home / 'loop.json'} names isn't this run's loop, or can't be ended.")
        return 1
    deadline = time.monotonic() + 60
    while running(home):
        if time.monotonic() > deadline:
            say("The loop was ended, but something still holds the machine's lock. az status shows where it is.")
            return 1
        time.sleep(0.5)
    say("Ended. az start goes on from the last save.")
    return 0


def pause(home: Path, a) -> int:
    control.write_commands(home, paused=True)
    say("Paused: it saves, ends its processes (at once if you are at the computer) and waits. az resume goes on."
        if running(home)
        else "Paused. Training isn't running; when started it will wait for az resume.")
    return 0


def resume(home: Path, a) -> int:
    control.write_commands(home, paused=False)
    say("Resumed." + idle_note(home) if running(home) else "No longer paused. Training isn't running: az start.")
    return 0


def now(home: Path, a) -> int:
    if not 0 <= a.hours <= 1000:
        raise ValueError("az now takes a number of hours, 0 (to end it) to 1000")
    until = time.time() + a.hours * 3600 if a.hours else None
    commands = control.write_commands(home, now_until=until)
    if until is None:
        say("az now ended: training waits for the computer to be free again.")
        return 0
    say(f"Training goes on until {time.strftime('%Y-%m-%d %H:%M', time.localtime(until))} even while the computer is "
        "in use (it still gets out of the way if memory runs short). az now 0 ends that.")
    if commands["paused"]:
        say("It is paused: az resume lets it train.")
    if not running(home):
        say("Training isn't running: az start.")
    return 0


def powershell(home: Path, script: str) -> str:
    got = subprocess.run(["powershell", "-NoProfile", "-NonInteractive", "-Command",
                          "$ErrorActionPreference = 'Stop'; " + script], stdin=subprocess.DEVNULL, capture_output=True,
                         text=True, errors="replace", env=builds.child_env(home / "tmp"), timeout=120)
    if got.returncode:
        raise OSError(f"PowerShell failed: {(got.stderr or got.stdout).strip()[:600]}")
    return got.stdout.strip()


def autostart(home: Path, a) -> int:
    """A task of this user's that runs logon.py (its copy in the run home) a minute after signing in."""
    if not TASK_NAME.match(a.name):
        raise ValueError("a task's name is letters, digits, spaces, '.', '_' or '-'")
    found = f"$t = Get-ScheduledTask -TaskName {quoted(a.name)} -ErrorAction SilentlyContinue; "
    if a.switch == "on":
        home.mkdir(parents=True, exist_ok=True)
        script = home / "logon.py"
        saves.write_atomic(script, (Path(__file__).with_name("logon.py")).read_text(encoding="utf-8"))
        # the plain Python's, not the environment's: that one opens a terminal window (logon.py)
        pythonw = Path(sys.base_prefix) / "pythonw.exe"
        if not pythonw.is_file():
            raise ValueError(f"there is no {pythonw} to start training with")
        arguments = f'-B "{script}" --home "{home}" --python "{sys.executable}"'
        powershell(home, "$who = \"$env:USERDOMAIN\\$env:USERNAME\"; "
                   f"$action = New-ScheduledTaskAction -Execute {quoted(str(pythonw))} -Argument {quoted(arguments)} "
                   f"-WorkingDirectory {quoted(str(home))}; "
                   "$trigger = New-ScheduledTaskTrigger -AtLogOn -User $who; $trigger.Delay = 'PT1M'; "
                   "$principal = New-ScheduledTaskPrincipal -UserId $who -LogonType Interactive -RunLevel Limited; "
                   "$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries "
                   "-ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew -Priority 4; "
                   f"Register-ScheduledTask -TaskName {quoted(a.name)} -Action $action -Trigger $trigger "
                   "-Principal $principal -Settings $settings -Description "
                   f"{quoted('Goes on with War of Light training after signing in (az autostart off removes this).')} "
                   "-Force | Out-Null")
        say(f"On: task \"{a.name}\" runs a minute after you sign in. It goes on with the current run unless it was "
            "stopped (az stop) or needs you; it trains only while the computer is free. az autostart off removes it.")
    elif a.switch == "off":
        got = powershell(home, found + "if ($t) { $t | Unregister-ScheduledTask -Confirm:$false; 'removed' } "
                         "else { 'none' }")
        say(f"Off: task \"{a.name}\" removed." if got.endswith("removed") else f"It was off: no task \"{a.name}\".")
    else:
        got = powershell(home, found + "if ($t) { $i = $t | Get-ScheduledTaskInfo; "
                         "$last = if ($i.LastTaskResult -eq 267011) { 'not run yet' } else "
                         "{ \"last run $($i.LastRunTime), result $($i.LastTaskResult)\" }; "
                         "\"on ($($t.State); $last)\"; "
                         "\"runs $($t.Actions[0].Execute) $($t.Actions[0].Arguments)\" } else { 'off' }")
        say(f"Autostart (task \"{a.name}\"): {got}")
    return 0


def show(home: Path, a) -> int:
    page = home / "STATUS.md"
    up = running(home)
    say("Training is running." if up else "Training is NOT running (az start).")
    if page.exists():
        say("")
        say(page.read_text(encoding="utf-8").rstrip())
    elif not up:
        say("No status page yet.")
    return 0


def extend(home: Path, a) -> int:
    name = current_run(home, a.run)
    path = home / "runs" / name / "run.json"
    cfg = plan.filled(json.loads(path.read_text(encoding="utf-8")))
    if cfg["hours"] <= 0:
        say(f"Run {name} has no limit of hours: it goes on until stopped.")
        return 0
    cfg["hours"] = cfg["hours"] + a.hours
    plan.validate(cfg)
    saves.write_atomic(path, json.dumps(cfg, indent=1))
    say(f"Run {name}: now {cfg['hours']:g} h an arm." + ("" if running(home) else " az start goes on."))
    return 0


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="az", description="War of Light self-play training (docs/az.md).")
    ap.add_argument("--home", help=f"the run home (default {HOME}, or AZ_HOME)")
    sub = ap.add_subparsers(dest="command", required=True)
    p = sub.add_parser("start", help="start training, or go on with the current run")
    p.add_argument("--run")
    p.add_argument("--mode", choices=plan.MODES)
    p.add_argument("--hours", type=float, help="active hours an arm (0: until stopped)")
    p.add_argument("--block-minutes", type=float)
    p.add_argument("--seed", type=int)
    p.add_argument("--set", action="append", metavar="key=value", help="any run.json setting")
    p.add_argument("--source", help="build from this folder as it lies, not from the training worktree")
    p.add_argument("--repo")
    p.add_argument("--worktree")
    p.add_argument("--new-build", action="store_true", help="a trial: move it to the code as it is now")
    p = sub.add_parser("stop", help="save and end")
    p.add_argument("--wait", type=float, default=600)
    p.add_argument("--kill", action="store_true", help="end it at once, without saving")
    sub.add_parser("pause", help="stop using the computer until resume")
    sub.add_parser("resume", help="go on after pause")
    p = sub.add_parser("now", help="train for some hours even while the computer is in use")
    p.add_argument("hours", type=float)
    p = sub.add_parser("autostart", help="go on with training after a restart")
    p.add_argument("switch", choices=("on", "off", "status"))
    p.add_argument("--name", default=TASK, help="the scheduled task's name")
    sub.add_parser("status", help="what training is doing")
    p = sub.add_parser("extend", help="give each arm more hours")
    p.add_argument("hours", type=float)
    p.add_argument("--run")
    a = ap.parse_args(argv)
    home = given(a.home or os.environ.get("AZ_HOME") or HOME)
    try:
        return {"start": start, "stop": stop, "pause": pause, "resume": resume, "now": now, "status": show,
                "extend": extend, "autostart": autostart}[a.command](home, a)
    except (ValueError, OSError, subprocess.SubprocessError) as e:
        say(f"az: {e}")
        return 1


if __name__ == "__main__":
    sys.exit(main())
