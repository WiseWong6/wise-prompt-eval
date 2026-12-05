"""Run Claude Code with an isolated profile and collect its recorded request metadata."""

import json
import os
import shutil
from urllib.parse import urlsplit


def prepare(ctx, lane):
    cli = shutil.which("claude", path=ctx["env"]["PATH"])
    if not cli:
        raise RuntimeError("找不到 Claude Code 命令 claude")
    source = ctx["real_home"] / ".claude" / "settings.json"
    source_env = json.loads(source.read_text(encoding="utf-8")).get("env", {})
    base = source_env.get("ANTHROPIC_BASE_URL", "")
    url = urlsplit(base)
    expected_host = lane.get("provider_host")
    if (url.scheme != "https" or not url.hostname or url.username or url.password
            or url.query or url.fragment or (expected_host and url.hostname != expected_host)):
        raise ValueError("Claude 当前 API 地址与本轮指定的供应商不符")
    auth = {k: source_env[k] for k in ("ANTHROPIC_AUTH_TOKEN", "ANTHROPIC_API_KEY")
            if isinstance(source_env.get(k), str) and source_env[k].strip()}
    if not auth:
        raise ValueError("Claude 当前供应商设置中缺少认证凭据")
    profile = ctx["home"] / ".claude"
    profile.mkdir(mode=0o700, exist_ok=True)
    settings = profile / "lane-settings.json"
    with os.fdopen(os.open(settings, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "w") as file:
        json.dump({"env": {"ANTHROPIC_BASE_URL": base, **auth}, "disableAllHooks": True}, file)
    scratch = ctx["home"] / "tmp"
    scratch.mkdir(mode=0o700, exist_ok=True)
    ctx["env"].update({
        "CLAUDE_CONFIG_DIR": str(profile),
        "CLAUDE_CODE_TMPDIR": str(scratch),
        "CLAUDE_CODE_DISABLE_CLAUDE_MDS": "1",
        "CLAUDE_CODE_DISABLE_AUTO_MEMORY": "1",
        "CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC": "1",
        "CLAUDE_CODE_DISABLE_BUNDLED_SKILLS": "1",
    })
    file_tools = "Read,Write,Edit,Glob,Grep"
    return [
        cli, "--print", "--output-format", "stream-json", "--verbose",
        "--restricted", "--settings", str(settings), "--setting-sources", "",
        "--strict-mcp-config", "--mcp-config", '{"mcpServers":{}}',
        "--disable-slash-commands", "--no-chrome", "--permission-mode", "acceptEdits",
        "--permission-prompts", "none", "--tools", file_tools, "--allowedTools", file_tools,
        "--model", lane["model"], "--effort", lane["effort"],
    ]


def _events(path):
    if path.is_file():
        with path.open(encoding="utf-8", errors="replace") as file:
            for line in file:
                try:
                    event = json.loads(line)
                except ValueError:
                    continue
                if isinstance(event, dict):
                    yield event


def collect(ctx, lane):
    evidence = ctx["evidence"]
    stdout = evidence / "stdout.jsonl"
    result = {}
    sessions = set()
    models = set()
    efforts = set()
    def add_value(values, value):
        if isinstance(value, str) and value and value != "<synthetic>":
            values.add(value)

    for event in _events(stdout):
        add_value(sessions, event.get("session_id"))
        if event.get("type") == "result":
            result = event
        if event.get("type") == "assistant" and not event.get("parent_tool_use_id"):
            add_value(models, event.get("message", {}).get("model"))

    sources = [str(stdout)] if stdout.is_file() else []
    notes = []
    metadata = evidence / "claude-request-metadata.jsonl"
    projects = ctx["home"] / ".claude" / "projects"
    with metadata.open("w", encoding="utf-8") as out:
        for path in sorted(projects.glob("*/*.jsonl")):
            if sessions and path.stem not in sessions:
                continue
            for event in _events(path):
                if event.get("isSidechain"):
                    continue
                kind = event.get("type")
                if kind == "api-request":
                    params = event.get("params", {})
                    effort = (params.get("output_config") or {}).get("effort")
                    add_value(efforts, effort)
                    record = {"id": event.get("id"), "requestedModel": params.get("model"),
                              "requestEffort": effort, "querySource": event.get("querySource")}
                elif kind == "assistant":
                    msg = event.get("message", {})
                    add_value(models, msg.get("model"))
                    record = {"id": msg.get("id"), "requestRef": event.get("requestRef"),
                              "responseModel": msg.get("model"), "recordedEffort": event.get("effort"),
                              "usage": msg.get("usage")}
                else:
                    continue
                add_value(sessions, event.get("sessionId"))
                record.update({"type": kind, "session": event.get("sessionId")})
                out.write(json.dumps(record, ensure_ascii=False) + "\n")
    if metadata.stat().st_size:
        sources.append(str(metadata))
    else:
        metadata.unlink()
    if len(models) > 1:
        notes.append("同一会话响应报告了多个模型：" + ", ".join(sorted(models)))
    if len(efforts) > 1:
        notes.append("同一会话请求使用了多个推理档位：" + ", ".join(sorted(efforts)))
    if not efforts:
        notes.append("会话日志中缺少 API 请求的 output_config.effort")
    if not result or result.get("is_error") or result.get("subtype") != "success":
        notes.append("Claude Code 未报告正常完成，已记录的用量可能不完整")

    # Claude's usage.input_tokens excludes both cache creation and cache reads.
    raw = result.get("usage") or {}
    creation = raw.get("cache_creation_input_tokens")
    cache = raw.get("cache_read_input_tokens")
    parts = [raw.get("input_tokens"), creation, cache]
    inp = sum(parts) if all(type(n) is int for n in parts) else None
    output = raw.get("output_tokens")
    return {
        "session": next(iter(sessions)) if len(sessions) == 1 else None,
        "model": next(iter(models)) if len(models) == 1 else None,
        "effort": next(iter(efforts)) if len(efforts) == 1 else None,
        "usage": {"input": inp, "output": output, "cache_read": cache,
                  "total": inp + output if inp is not None and type(output) is int else None},
        "sources": sources, "notes": notes,
    }
