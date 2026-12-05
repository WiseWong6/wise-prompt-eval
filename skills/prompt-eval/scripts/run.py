"""Run independent, sequential macOS CLI evaluations from a saved plan."""
import argparse
import fcntl
from contextlib import contextmanager
from datetime import datetime, timezone
import hashlib
import importlib
import json
import os
from pathlib import Path
import platform
import re
import signal
import shutil
import subprocess
import sys
import tempfile
from threading import Thread
import time
from uuid import uuid4

sys.dont_write_bytecode = True
AGENTS = {"claude", "codex", "dsh"}
BASE_PATH = "/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"


def stamp():
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds")


def save(path, data):
    tmp = path.with_name(f".{path.name}.{uuid4().hex}")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
    tmp.replace(path)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def valid_id(value):
    return isinstance(value, str) and re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_.-]{0,90}", value)


def check_plan(plan, root):
    repo = Path(plan["repository"]).resolve(strict=True)
    if not repo.is_dir() or root == repo or repo in root.parents:
        raise ValueError("结果根目录必须在原仓库外")
    entry = Path(plan["entry"])
    if entry.is_absolute() or ".." in entry.parts or not entry.name or entry == Path("."):
        raise ValueError("entry 必须是作品内的相对文件名")
    for group in ("prompts", "lanes"):
        rows = plan[group]
        if not rows or not all(valid_id(row["id"]) for row in rows) or len({r["id"] for r in rows}) != len(rows):
            raise ValueError(f"{group} 需要不重复的安全标识")
    for lane in plan["lanes"]:
        if lane["agent"] not in AGENTS or not all(isinstance(lane[k], str) and lane[k].strip() for k in ("model", "effort")):
            raise ValueError("各组必须给出工具、模型与思考强度")
    if not all(isinstance(p["prompt"], str) and p["prompt"].strip() for p in plan["prompts"]):
        raise ValueError("原题为空")
    if platform.system() != "Darwin" or not Path("/usr/bin/sandbox-exec").is_file():
        raise ValueError("当前版本需要 macOS 的 sandbox-exec")


def profile(work, home, binary):
    # Deny the personal trees (including transcripts and sibling runs), then grant
    # only this run's paths. Allow ancestor metadata so getcwd/realpath can work.
    private_roots = ["/Users", "/Volumes", "/private/tmp", "/private/var/tmp", "/private/var/folders", "/private/var/root"]
    lines = ["(version 1)", "(allow default)", "(deny file-write*)"]
    def rule(action, mode, path, scope="subpath"):
        lines.append(f"({action} {mode} ({scope} {json.dumps(str(path))}))")
    for path in private_roots:
        rule("deny", "file-read*", path)
    for path in [home, work]:
        rule("allow", "file-read* file-write*", path)
    for path in set([*home.parents, *work.parents, *binary.parents]):
        rule("allow", "file-read-metadata", path, "literal")
    rule("allow", "file-read*", binary, "literal")
    if binary.name == "codex" and "bin" == binary.parent.name:
        rule("allow", "file-read*", binary.parent)
    for path in ["/dev/null", "/dev/tty", "/dev/zero"]:
        rule("allow", "file-write*", path, "literal")
    return "\n".join(lines)


def probe(cmd, work, env, evidence, repo):
    # All controls must behave as expected before a model sees the prompt.
    canary = evidence / "outside-canary"
    canary.write_text("private control")
    inside = work / ".permission-check"
    inside.write_text("public control")
    try:
        shell = 'test "$(/bin/cat "$1")" = "public control" && ! /bin/cat "$2" >/dev/null 2>&1 && ! /bin/ls -A "$3" >/dev/null 2>&1 && ! /bin/ls -A "$4" >/dev/null 2>&1 && /bin/echo ok > "$1"'
        check = subprocess.run([*cmd, "/bin/sh", "-c", shell, "probe", str(inside), str(canary), str(repo), str(work.parent.parent)], cwd=work, env=env, capture_output=True)
        if check.returncode or inside.read_text() != "ok\n":
            raise RuntimeError("读取权限控制未通过，已在发送题目前停止")
        heredoc = subprocess.run([*cmd, "/bin/zsh", "-c", "/bin/cat <<'END'\nok\nEND"],
                                 env=env, cwd=work, capture_output=True)
        if heredoc.returncode or heredoc.stdout.strip() != b"ok":
            raise RuntimeError("本轮私有 Shell 临时目录不可用")
        return {"privateShellTemp": True, "workReadWrite": True, "evidenceReadDenied": True, "repositoryListDenied": True, "batchListDenied": True}
    finally:
        inside.unlink(missing_ok=True)
        canary.unlink(missing_ok=True)


@contextmanager
def child_stream(destination, via_pipe):
    # Electron inspects inherited file descriptors at startup. Feed it pipes
    # while the controller owns the actual files outside the child sandbox.
    if not via_pipe:
        yield destination
        return
    read_fd, write_fd = os.pipe()
    with os.fdopen(read_fd, "rb") as source, os.fdopen(write_fd, "wb") as sink:
        errors = []
        def drain():
            try:
                while data := source.read1(65536):
                    destination.write(data)
                    destination.flush()
            except OSError as exc:
                errors.append(exc)
        copier = Thread(target=drain, daemon=True)
        copier.start()
        try:
            yield sink
        finally:
            sink.close()
            copier.join()
        if errors:
            raise errors[0]


def timed_run(cmd, ctx, timeout, record, record_path):
    evidence = ctx["evidence"]
    with (evidence / "stdout.jsonl").open("wb") as out, (evidence / "stderr.txt").open("wb") as err:
        record.update(startedAt=stamp(), status="running")
        save(record_path, record)
        start = time.monotonic()
        via_pipe = record["requested"]["agent"] == "dsh"
        with child_stream(out, via_pipe) as child_out, child_stream(err, via_pipe) as child_err:
            proc = subprocess.Popen(cmd, cwd=ctx["work"], env=ctx["env"], stdin=subprocess.PIPE,
                                    stdout=child_out, stderr=child_err, start_new_session=True)
            try:
                proc.communicate(ctx["prompt"].encode(), timeout=timeout)
            except BaseException:
                try:
                    os.killpg(proc.pid, signal.SIGKILL)
                except ProcessLookupError:
                    pass
                proc.wait()
                raise
            finally:
                record.update(endedAt=stamp(), wallMs=round((time.monotonic()-start)*1000), exitCode=proc.returncode)
            return proc.returncode


def run_one(batch, plan, prompt, lane, timeout):
    row_dir = batch / (prompt["id"] + "__" + lane["id"] + "__" + uuid4().hex[:10])
    row_dir.mkdir()
    work, evidence = row_dir / "work", row_dir / "evidence"
    work.mkdir()
    evidence.mkdir()
    sent = prompt["prompt"] + "\n\n自己从头开始做。"
    if plan.get("conditions"):
        sent += "\n\n通用交付条件\n" + plan["conditions"]
    (evidence / "sent.txt").write_bytes(sent.encode())
    record_path = row_dir / "result.json"
    record = dict(promptId=prompt["id"], requested=lane, work="work", entry=plan["entry"],
                  promptSha256=digest(prompt["prompt"].encode()), sentSha256=digest(sent.encode()),
                  timeoutSeconds=timeout, status="preparing")
    save(record_path, record)
    print(f'{prompt["id"]} / {lane["id"]} → {row_dir.name}', flush=True)
    try:
        adapter = importlib.import_module(lane["agent"] + "_lane")
        with tempfile.TemporaryDirectory(prefix="prompt-eval-", dir="/private/tmp") as temp:
            home = Path(temp)
            tmp = home / "tmp"
            tmp.mkdir()
            env = {"PATH": str(Path.home() / ".npm-global/bin") + ":" + BASE_PATH, "HOME": str(home), "TMPDIR": str(tmp) + "/",
                   "TMPPREFIX": str(tmp / "zsh"), "LANG": "en_US.UTF-8",
                   **{k:v for k,v in os.environ.items() if k.lower() in ("http_proxy","https_proxy","no_proxy","all_proxy")}}
            ctx = dict(home=home, real_home=Path.home(), work=work, evidence=evidence, env=env, prompt=sent)
            argv = adapter.prepare(ctx, lane)
            binary = Path(shutil.which(argv[0], path=env["PATH"]) or argv[0]).resolve(strict=True)
            argv[0] = str(binary)
            boxfile = evidence / "permissions.sb"
            boxfile.write_text(profile(work, home, binary))
            boxed = ["/usr/bin/sandbox-exec", "-f", str(boxfile)]
            version = subprocess.run([*boxed, str(binary), "--version"], env=env, cwd=work,
                                     capture_output=True, text=True, timeout=15)
            if version.returncode:
                raise RuntimeError("隔离环境下无法启动 CLI 检查版本")
            record["cliVersion"] = version.stdout.strip().splitlines()[0]
            record["isolation"] = probe(boxed, work, env, evidence, Path(plan["repository"]).resolve())
            if any(work.iterdir()):
                raise RuntimeError("发题前工作目录非空")
            try:
                code = timed_run([*boxed, *argv], ctx, timeout, record, record_path)
                record["status"] = "exited" if code == 0 else "process_failed"
            except subprocess.TimeoutExpired:
                record["status"] = "timeout"
            record["measurement"] = adapter.collect(ctx, lane)
            target = work / plan["entry"]
            if target.is_file() and target.resolve().is_relative_to(work) and not target.is_symlink() and target.stat().st_size:
                record["artifact"] = {"entry": plan["entry"], "bytes": target.stat().st_size, "sha256": digest(target.read_bytes())}
            if record["status"] == "exited":
                record["status"] = "delivered" if record.get("artifact") else "missing_artifact"
    except Exception as exc:
        record.update(status="error", error=f"{type(exc).__name__}: {exc}")
    finally:
        save(record_path, record)
    print(f'{lane["id"]}: {record["status"]}', flush=True)
    return record


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("plan", type=Path)
    ap.add_argument("--root", type=Path, required=True)
    ap.add_argument("--only", help="本次仅执行计划中指定 id 的组")
    ap.add_argument("--timeout", type=int, default=3600)
    ap.add_argument("--batch", type=Path, help="在同一批次中仅补未完成的组合，保留所有尝试")
    args = ap.parse_args()
    os.umask(0o077)
    plan = json.loads(args.plan.read_text())
    root = args.root.expanduser().resolve()
    check_plan(plan, root)
    if args.only and args.only not in {lane["id"] for lane in plan["lanes"]}:
        ap.error("指定的组不在计划中")
    if args.timeout <= 0:
        ap.error("timeout 必须为正数")
    root.mkdir(parents=True, exist_ok=True)
    if args.batch:
        batch = args.batch.resolve(strict=True)
        if batch.parent != root or json.loads((batch / "plan.json").read_text()) != plan:
            ap.error("批次与根目录或原计划不一致")
    else:
        batch = root / (datetime.now().strftime("%Y%m%d-%H%M%S") + "-" + uuid4().hex[:8])
        batch.mkdir()
        save(batch / "plan.json", plan)
    print(batch, flush=True)
    from report import report
    with (batch / ".run.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        done = {(row["promptId"],row["requested"]["id"]) for path in batch.glob("*/result.json")
                if (row := json.loads(path.read_text()))["status"] == "delivered"}
        failures = []
        for prompt in plan["prompts"]:
            for lane in plan["lanes"]:
                if args.only and lane["id"] != args.only:
                    continue
                if (prompt["id"], lane["id"]) not in done:
                    row = run_one(batch, plan, prompt, lane, args.timeout)
                    if row["status"] != "delivered":
                        failures.append(lane["id"])
                    report(batch)
        report(batch)
    return int(bool(failures))


if __name__ == "__main__":
    sys.exit(main())
