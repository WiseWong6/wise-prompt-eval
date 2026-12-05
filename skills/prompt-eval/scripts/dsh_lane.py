"""Run one isolated DeepSeek Harness headless session and reconcile its native log."""
import json
import os
import re
import shutil
import subprocess
from pathlib import Path

DSH = Path("/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh")

# Only native file tools are exposed. In particular, shell tools could inspect the
# service credential in the process environment or use the network independently.
DISABLED = (
    "tool-bash", "tool-pwsh", "tool-jobs", "tool-web", "web-fetch-http",
    "web-search-deepseek", "web-deepseek-api", "mcp-resources", "agent-instructions",
    "tool-skill", "skill-filesystem", "tool-agent-team", "tool-subagent",
    "tool-subagent-fork", "tool-subagent-control", "tool-workflow", "tool-goal",
    "session-title-llm", "session-telemetry-otel",
)


def _read_yaml(path):
    # macOS supplies Ruby/Psych. Keep the credentials parser in the controller,
    # and discard its diagnostics (YAML errors can include sensitive snippets).
    command = ["/usr/bin/ruby", "-rjson", "-ryaml", "-e",
               "print JSON.generate(YAML.safe_load(STDIN.read))"]
    with path.open("rb") as stream:
        proc = subprocess.run(command, stdin=stream, capture_output=True)
    if proc.returncode:
        raise ValueError("无法解析本机 DeepSeek Harness YAML 配置")
    return json.loads(proc.stdout)


def prepare(ctx, lane):
    executable = shutil.which("dsh") or str(DSH)
    if not os.path.isfile(executable):
        raise FileNotFoundError("未安装 DeepSeek Harness CLI")
    provider = lane.get("provider", "cchub")
    model, effort = lane["model"], lane["effort"]
    real_dsh = ctx["real_home"] / ".dsh"
    dsh_home = ctx["home"] / ".dsh"
    dsh_home.mkdir(mode=0o700, exist_ok=True)
    settings = _read_yaml(real_dsh / "profiles/headless/cordis.patch.yml")
    routes = {}
    for plugin in settings or []:
        if plugin.get("id") == "llm-pi-ai":
            routes.update(plugin.get("config", {}).get("providers", {}))
    if provider not in routes:
        raise ValueError("本机 headless 配置缺少计划指定的 llm-pi-ai 提供方")
    route = routes[provider]
    spec = next((m for m in route.get("models", []) if m["id"] == model), None)
    if not spec:
        raise ValueError("本机 DeepSeek Harness 提供方没有登记指定模型")
    spec = {k: spec[k] for k in ("id", "name", "contextWindow", "maxTokens", "input",
                                 "reasoningEfforts") if k in spec}
    efforts = spec.get("reasoningEfforts", {})
    if "false" in efforts:  # Psych's YAML 1.1 interpretation of an unquoted "off".
        efforts["off"] = efforts.pop("false")
    if effort not in efforts:
        raise ValueError("本机 DeepSeek Harness 模型配置没有登记指定推理强度")
    key_name = route["apiKeyEnv"]
    if not re.fullmatch(r"[A-Z][A-Z0-9_]*", key_name):
        raise ValueError("无效的提供方凭据环境变量名")
    key = os.environ.get(key_name)
    if not key:
        key = _read_yaml(real_dsh / ".credentials.yaml").get("refs", {}).get(key_name)
    if not isinstance(key, str) or not key.strip():
        raise ValueError("缺少 DeepSeek Harness 提供方凭据")
    route = {k: route[k] for k in ("displayName", "apiKeyEnv", "api", "baseURL") if k in route}
    route["models"] = [spec]
    patch = [
        {"id": "llm-pi-ai", "config": {"providers": {provider: route}}},
        {"id": "agent-default-model", "config": {"provider": provider, "model": model,
                                                  "reasoningEffort": effort}},
        *({"id": name, "disabled": True} for name in DISABLED),
    ]
    overlay = dsh_home / "eval-patch.yml"
    overlay.write_text(json.dumps(patch), encoding="utf-8")
    ctx["env"].update(DSH_HOME=str(dsh_home), **{key_name: key})
    return [executable, "--profile", "headless", "--patch", str(overlay),
            "--json", "--permission-mode", "workspace-write", "--approval-policy", "never", "-"]


def _native_rows(path):
    # Keep the route and per-response usage, excluding reasoning, prompts and tool payloads.
    cmd = [shutil.which("zstd") or "zstd", "-qdc", str(path)]
    with subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL) as proc:
        for line in proc.stdout:
            event = json.loads(line)
            kind, data = event["type"], event.get("data", {})
            row = {"type": kind, "seq": event.get("seq"), "time": event.get("time")}
            if kind == "request/header":
                config = data["header"]["config"]
                row["config"] = {k: config.get(k) for k in ("provider", "model", "reasoningEffort")}
                row["tools"] = [t["name"] for t in data["header"].get("tools", [])]
            elif kind in ("assistant/message", "assistant/attempt"):
                chunks = [part["chunk"] for part in data.get("stream", [])
                          if part.get("type") == "chunk" and isinstance(part.get("chunk"), dict)]
                stream_usage = next((c.get("usage") for c in reversed(chunks) if c.get("type") == "usage"), None)
                row.update(turn=data["turn"], step=data["step"], usage=data.get("usage") or stream_usage)
                if kind == "assistant/message":
                    message = data["message"]
                    source = message.get("source", {})
                    response = source.get("replayState", {}).get("response", {})
                    row.update(provider=source.get("provider"), model=source.get("model"),
                               responseId=response.get("responseId"), messageId=message.get("id"))
                else:
                    finish = next((c.get("reason") for c in reversed(chunks) if c.get("type") == "finish"), None)
                    if isinstance(finish, dict):
                        row["finishKind"] = finish.get("kind")
                        row["failureCode"] = (finish.get("failure") or {}).get("code")
            elif kind in ("turn/start", "turn/end", "step/start", "step/end"):
                row["turn"] = data.get("turn")
                if "step" in data:
                    row["step"] = data["step"]
                if "reason" in data:
                    row["reason"] = data["reason"].get("kind")
            elif kind == "session":
                row.update(sessionId=event["id"], meterSchema=2)
            else:
                continue
            yield row
        if proc.wait():
            raise ValueError("DeepSeek Harness 原生日志解压失败")


FIELDS = ("input", "output", "cache_read", "total")


def _only(values):
    present = set(values)
    return next(iter(present)) if len(present) == 1 else None


def _project(raw):
    """Use total - output to include both fresh and cached input, without adding caches twice."""
    usage = dict.fromkeys(FIELDS)
    if not isinstance(raw, dict):
        return usage
    def count(key):
        n = raw.get(key)
        if n is not None and (type(n) != int or n < 0):
            raise ValueError(f"无效用量 {key}")
        return n
    fresh, out, total = (count(k) for k in ("inputTokens", "outputTokens", "totalTokens"))
    cache, write = count("cacheReadTokens"), count("cacheWriteTokens")
    inp = total - out if total is not None and out is not None else None
    if inp is not None:
        if inp < (fresh or 0) + (cache or 0) + (write or 0):
            raise ValueError("原始总量小于用量分项之和")
        if cache is None and fresh is not None and inp == fresh + (write or 0):
            cache = 0
    return dict(input=inp, output=out, cache_read=cache, total=total)


def _counted(value):
    return value["total"] is not None and value["input"] is not None and value["output"] is not None


def _sum(values):
    rows = list(values)
    return {k: sum(r[k] for r in rows) if rows and all(r[k] is not None for r in rows) else None for k in FIELDS}


def _step(key):
    return f"{key[0]}/{key[1]}"


def _stdout(evidence):
    records = []
    path = evidence / "stdout.jsonl"
    if path.exists():
        with path.open() as f:
            for line in f:
                try:
                    event = json.loads(line)
                except (ValueError, UnicodeDecodeError):
                    continue
                if event.get("type") in ("session", "final"):
                    records.append({k: event[k] for k in ("type", "sessionId", "reason") if k in event})
                elif event.get("phase") in ("step_start", "step_end"):
                    records.append(event)
    return records


def _summarize(out, native, provider):
    native_path = "dsh-meter.jsonl"
    notes, conflicts = [], []
    sources = (["stdout.jsonl"] if out else []) + ([native_path] if native else [])
    sessions = {r["sessionId"] for r in [*native, *out] if r.get("sessionId")}
    session = _only(sessions)
    if len(sessions) > 1:
        conflicts.append({"step": None, "reason": "原生和标准输出的会话标识不同"})
    modern = any(r.get("meterSchema") == 2 for r in native if r["type"] == "session")
    native_done = [r.get("reason") for r in native if r["type"] == "turn/end"]
    cli_done = [(r.get("reason") or {}).get("kind") for r in out if r["type"] == "final"]
    messages = [r for r in native if r["type"] == "assistant/message"]
    models = {r["model"] for r in messages if r.get("model")}
    providers = {r["provider"] for r in messages if r.get("provider")}
    efforts = {r["config"]["reasoningEffort"] for r in native if r["type"] == "request/header"
               and r["config"].get("model") in models and r["config"].get("reasoningEffort")}
    if providers and providers != {provider}:
        notes.append("原生响应的提供方与计划不一致。")
    def index(records, field, match):
        return {(r["turn"], r["step"]) for r in records if r.get(field) == match}
    native_starts = index(native, "type", "step/start")
    native_ends = index(native, "type", "step/end")
    cli_starts = index(out, "phase", "step_start")
    cli_ends = index(out, "phase", "step_end")
    cli_steps = {}
    raw_records, counted, commitments, missing = {}, {}, set(), set()
    unknown_attempts = []

    def project(key, raw):
        try:
            return _project(raw)
        except ValueError as exc:
            conflicts.append({"step": _step(key), "reason": str(exc)})
            return dict.fromkeys(FIELDS)

    for r in out:
        if r.get("phase") != "step_end":
            continue
        key = (r["turn"], r["step"])
        amount = project(key, r.get("usage"))
        if key in cli_steps and cli_steps[key] != amount:
            conflicts.append({"step": _step(key), "reason": "重复的结束回执用量不同"})
        cli_steps[key] = amount
    for r in native:
        if r["type"] not in ("assistant/message", "assistant/attempt"):
            continue
        key = (r["turn"], r["step"])
        is_attempt = r["type"] == "assistant/attempt"
        identifier = r.get("seq") if is_attempt else r.get("responseId") or r.get("messageId")
        identity = (r["type"], identifier)
        raw = r.get("usage")
        if identifier is None or (identity in raw_records and raw_records[identity] != (key, raw)):
            conflicts.append({"step": _step(key), "reason": "相同响应标识内容冲突或没有响应标识"})
            continue
        if identity in raw_records:
            continue
        raw_records[identity] = (key, raw)
        if not is_attempt:
            commitments.add(key)
        amount = project(key, raw)
        if _counted(amount):
            counted.setdefault(key, []).append(amount)
        else:
            missing.add(key)
            if is_attempt:
                unknown_attempts.append({"step": _step(key), "seq": r.get("seq"), "failureCode": r.get("failureCode")})
    native_steps = {key: _sum(entries) for key, entries in counted.items()}
    expected = native_starts | native_ends | cli_starts | cli_ends | commitments | set(native_steps) | missing
    native_incomplete = (expected - commitments) | missing
    stdout_missing = {key for key in expected if not _counted(cli_steps.get(key, dict.fromkeys(FIELDS)))}
    if modern:
        native_incomplete |= (expected - native_starts) | (expected - native_ends)
    else:
        # Legacy extracts omitted all retried attempts. The CLI itself withholds a step's
        # usage if any attempt lacks a sample, so a missing CLI step can't certify the extract.
        native_incomplete |= stdout_missing
    matched = []
    for key in sorted(expected & native_steps.keys() & cli_steps.keys()):
        left, right = native_steps[key], cli_steps[key]
        # With missing attempts the native subtotal is a lower bound. It can prove
        # a contradiction only when it exceeds the other source's corresponding total.
        lower_bound = key in native_incomplete
        different = [k for k in FIELDS if left[k] is not None and right[k] is not None
                     and (left[k] > right[k] if lower_bound else left[k] != right[k])]
        if different:
            conflicts.append({"step": _step(key), "fields": different, "native": left, "stdout": right})
        elif not lower_bound and key not in stdout_missing:
            matched.append(key)
    native_complete = bool(expected and session and not native_incomplete and native_done == ["completed"]
                           and (not cli_done or cli_done == ["completed"]))
    stdout_complete = bool(expected and session and not stdout_missing and cli_starts == cli_ends == expected
                           and cli_done == ["completed"])
    native_sum = _sum(native_steps.values())
    stdout_sum = _sum(v for v in cli_steps.values() if _counted(v))
    matched_sum = _sum(native_steps[key] for key in matched)
    usage = dict.fromkeys(FIELDS)
    if conflicts:
        notes.append("计量证据存在冲突，分别保留各来源的小计。")
    elif native_complete:
        usage = native_sum.copy()
    elif stdout_complete and not native:
        usage = stdout_sum.copy()
        notes.append("只有命令行的完整逐步回执。")
    if native_incomplete:
        notes.append("原生证据缺少部分步骤或重试用量，已知小计不含这些缺项。")
    if stdout_missing:
        notes.append("命令行缺少完整用量的步骤：" + "、".join(_step(k) for k in sorted(stdout_missing)) + "。")
    if not cli_done or cli_done != ["completed"]:
        notes.append("未见正常的命令行结束回执。")
    coverage = dict(nativeComplete=native_complete, stdoutComplete=stdout_complete, nativeSubtotal=native_sum,
                    stdoutSubtotal=stdout_sum, matchedSubtotal=matched_sum, matchedSteps=[_step(k) for k in matched],
                    stdoutMissingSteps=[_step(k) for k in sorted(stdout_missing)],
                    nativeIncompleteSteps=[_step(k) for k in sorted(native_incomplete)],
                    unknownAttempts=unknown_attempts, conflicts=conflicts)
    return dict(session=session, model=_only(models), effort=_only(efforts), usage=usage, coverage=coverage,
                sources=sources, notes=notes)


def collect_saved(evidence, lane, native_path=None):
    """Read preserved evidence; if supplied, project a native archive to sanitized JSONL first."""
    evidence = Path(evidence)
    out = _stdout(evidence)
    saved = evidence / "dsh-meter.jsonl"
    if native_path is not None:
        from tempfile import NamedTemporaryFile
        native = list(_native_rows(native_path))
        native_sid = _only({r.get("sessionId") for r in native if r["type"] == "session"})
        if not native_sid or any(r.get("sessionId") != native_sid for r in out if r.get("sessionId")):
            raise ValueError("原生会话与本组输出的会话标识不符")
        with NamedTemporaryFile(mode="w", dir=evidence, encoding="utf-8", delete=False) as f:
            for r in native:
                f.write(json.dumps(r, ensure_ascii=False) + "\n")
        os.replace(f.name, saved)
    elif saved.exists():
        with saved.open() as f:
            native = [json.loads(line) for line in f if line.strip()]
    else:
        native = []
    return _summarize(out, native, lane.get("provider", "cchub"))


def collect(ctx, lane):
    evidence = ctx["evidence"]
    out = _stdout(evidence)
    sid = _only({r.get("sessionId") for r in out if r.get("sessionId")})
    archive = None
    if sid and re.fullmatch(r"session-[a-f0-9-]+", sid):
        archive = _only((ctx["home"] / ".dsh/sessions").glob(f"*/{sid}/session.v4.jsonl.zstd"))
    return collect_saved(evidence, lane, archive)


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description="重算 DSH 计量并输出 JSON。可从原生日志重新生成脱敏的计量摘录。")
    parser.add_argument("evidence", type=Path)
    parser.add_argument("--native", type=Path, help="源 session.v4.jsonl.zstd")
    parser.add_argument("--provider", default="cchub")
    args = parser.parse_args()
    print(json.dumps(collect_saved(args.evidence, {"provider": args.provider}, args.native),
                     ensure_ascii=False, indent=2))
