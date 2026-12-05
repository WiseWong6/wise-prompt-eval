"""Run an isolated Codex exec and retain token accounting without copying chat content."""

import json
import os
from pathlib import Path
import shutil
import subprocess


def prepare(ctx, lane):
    codex_home = ctx["home"] / ".codex"
    codex_home.mkdir(mode=0o700, exist_ok=False)
    auth = ctx["real_home"] / ".codex" / "auth.json"
    if not auth.is_file():
        raise RuntimeError("Codex CLI 缺少文件登录凭据")
    with auth.open("rb") as src, (codex_home / "auth.json").open("xb") as dest:
        os.fchmod(dest.fileno(), 0o600)
        shutil.copyfileobj(src, dest)
    ctx["env"]["CODEX_HOME"] = str(codex_home)
    vendor = ctx["real_home"] / ".npm-global/lib/node_modules/@openai/codex/node_modules/@openai"
    binaries = sorted(vendor.glob("codex-*/vendor/*/bin/codex"))
    executable = lane.get("executable") or next((str(p) for p in binaries if os.access(p, os.X_OK)), None)
    if not executable:
        raise RuntimeError("请在本组 executable 指定原生 Codex CLI 可执行文件的绝对路径")
    disabled = ("apps", "plugins", "memories", "multi_agent", "multi_agent_v2", "browser_use",
                "browser_use_external", "computer_use", "skill_search", "skill_mcp_dependency_install",
                "remote_plugin", "in_app_browser", "image_generation", "hooks", "shell_snapshot")
    flags = [part for name in disabled for part in ("--disable", name)]
    return [executable, "exec", "--json", "--skip-git-repo-check", "--ignore-user-config",
            "--ignore-rules", "--dangerously-bypass-approvals-and-sandbox",
            "--enable", "skip_host_skill_discovery", *flags, "-c", "web_search=disabled",
            "-c", "project_doc_max_bytes=0", "-c", "allow_login_shell=false",
            "-c", 'cli_auth_credentials_store="file"', "-m", lane["model"],
            "-c", "model_reasoning_effort=" + json.dumps(lane["effort"]), "-C", str(ctx["work"]), "-"]


def _messages(stream):
    for line in stream:
        try:
            row = json.loads(line)
        except (ValueError, UnicodeDecodeError):
            continue
        if isinstance(row, dict):
            yield row


def _rollout(path):
    if path.suffix != ".zst":
        with path.open("rb") as stream:
            yield from _messages(stream)
    else:
        with subprocess.Popen(["zstd", "-qdc", str(path)], stdout=subprocess.PIPE) as proc:
            yield from _messages(proc.stdout)
            if proc.wait():
                raise RuntimeError("Codex 原始记录解压失败")


def _usage(raw):
    keys = {"input": "input_tokens", "output": "output_tokens", "cache_read": "cached_input_tokens"}
    usage = {k: raw.get(v) for k, v in keys.items()}
    usage["total"] = (usage["input"] + usage["output"]
                      if isinstance(usage["input"], int) and isinstance(usage["output"], int) else None)
    return usage


def _sum(rows):
    fields = ("input", "output", "cache_read", "total")
    return {k: sum(u[k] for u in rows) if rows and all(isinstance(u[k], int) for u in rows) else None
            for k in fields}


def collect(ctx, lane):
    evidence = ctx["evidence"]
    stdout = evidence / "stdout.jsonl"
    session = None
    completed = []
    if stdout.exists():
        with stdout.open("rb") as stream:
            for row in _messages(stream):
                if row.get("type") == "thread.started":
                    session = row.get("thread_id")
                if row.get("type") == "turn.completed" and isinstance(row.get("usage"), dict):
                    completed.append(_usage(row["usage"]))
    files = sorted(p for p in (ctx["home"] / ".codex/sessions").rglob("rollout-*")
                   if p.name.endswith((".jsonl", ".jsonl.zst")))
    if session:
        files = [p for p in files if p.name.endswith((session + ".jsonl", session + ".jsonl.zst"))]
    notes, saved, settings, responses = [], [], [], {}
    snapshot = None
    sources = ["stdout.jsonl"] if stdout.exists() else []
    if len(files) == 1:
        for row in _rollout(files[0]):
            typ, p = row.get("type"), row.get("payload", {})
            if not isinstance(p, dict):
                continue
            fields = ()
            if typ == "session_meta":
                session = session or p.get("id")
                fields = ("id", "cli_version", "model_provider", "cwd")
            elif typ == "turn_context":
                settings.append((p.get("model"), p.get("effort")))
                fields = ("turn_id", "model", "effort", "cwd")
            elif typ == "token_usage_record" and p.get("thread_id") == session and p.get("response_id"):
                responses[p["response_id"]] = _usage(p.get("usage") or {})
                fields = ("thread_id", "turn_id", "response_id", "usage")
            elif typ == "event_msg" and p.get("type") == "token_count":
                native = (p.get("info") or {}).get("total_token_usage")
                if native:
                    snapshot = _usage(native)
                    fields = ("type", "info")
            elif typ == "event_msg" and p.get("type") in ("task_started", "task_complete"):
                fields = ("type", "turn_id")
            if fields:
                saved.append({"timestamp": row.get("timestamp"), "type": typ,
                              "payload": {k: p[k] for k in fields if k in p}})
    if saved:
        name = "codex-metering.jsonl"
        (evidence / name).write_text("".join(json.dumps(x, ensure_ascii=False) + "\n" for x in saved))
        sources.append(name)
    measured = _sum(list(responses.values()))
    if responses:
        notes.append(f"按会话归属及 response_id 去重，共 {len(responses)} 条响应；输入已含缓存命中。")
    elif snapshot:
        measured = snapshot
        notes.append("按新建单会话最后一条原生累计快照计量。")
    elif completed:
        measured = _sum(completed)
        notes.append("仅有命令行 turn.completed.usage。")
    else:
        notes.append("缺少可核对的用量。")
    mismatch = any(value["total"] is not None and measured["total"] is not None
                   and any(value[k] != measured[k] for k in measured if value[k] is not None)
                   for value in (snapshot, _sum(completed) if completed else None) if value)
    if mismatch:
        notes.append("原生响应、累计快照或命令行计数不一致，保留证据供复核。")
    models, efforts = ({x[i] for x in settings if x[i]} for i in (0, 1))
    return {"session": session, "model": next(iter(models)) if len(models) == 1 else None,
            "effort": next(iter(efforts)) if len(efforts) == 1 else None, "usage": measured,
            "sources": sources, "notes": notes, "usage_mismatch": mismatch}
