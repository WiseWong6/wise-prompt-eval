"""Independently reconcile completed batch rows with their preserved evidence."""
import argparse
from collections import defaultdict
from datetime import datetime
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import tempfile


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def rows(path):
    with path.open(encoding="utf-8") as stream:
        for line in stream:
            if line.strip():
                yield json.loads(line)


def check(issues, condition, message):
    if not condition:
        issues.append(message)


def unique(values):
    values = set(values)
    return next(iter(values)) if len(values) == 1 else None


def canonical(raw):
    # Claude accepts a CLI context-window suffix and strips it in API requests.
    return re.sub(r"\[1m\]$", "", raw or "", flags=re.I)


def tokens(raw, agent):
    if not isinstance(raw, dict):
        raise ValueError("缺少单条原始用量")
    if agent == "claude":
        fields = ["input_tokens", "output_tokens", "cache_read_input_tokens", "cache_creation_input_tokens"]
    elif agent == "codex":
        fields = ["input_tokens", "output_tokens", "cached_input_tokens"]
    else:
        fields = ["inputTokens", "outputTokens", "totalTokens"]
    if any(type(raw.get(k)) != int or raw[k] < 0 for k in fields):
        raise ValueError("单条原始用量缺少非负整数分项")
    inp, out = (raw[k] for k in fields[:2])
    if agent == "dsh":
        cache = raw.get("cacheReadTokens", 0)
        created = raw.get("cacheWriteTokens", 0)
        if type(cache) != int or type(created) != int or min(cache, created) < 0:
            raise ValueError("DSH 缓存字段无效")
        if inp + out + cache + created != raw["totalTokens"]:
            raise ValueError("DSH 总量无法由新输入、缓存、输出解释")
        inp += cache + created
    elif agent == "claude":
        cache = raw["cache_read_input_tokens"]
        inp += raw["cache_creation_input_tokens"] + cache
    else:
        cache = raw["cached_input_tokens"]
        if "total_tokens" in raw and raw["total_tokens"] != inp + out:
            raise ValueError("Codex 自报总量不等于输入加输出")
    if cache > inp:
        raise ValueError("缓存命中超过总输入")
    return {"input": inp, "output": out, "cache_read": cache, "total": inp + out}


def sums(records):
    records = list(records)
    if not records:
        raise ValueError("未保留可求和的用量明细")
    return {k: sum(r[k] for r in records) for k in ("input", "output", "cache_read", "total")}


def put_once(items, key, value):
    if key is None or (key in items and items[key] != value):
        raise ValueError("响应标识缺失或去重记录内容冲突")
    items[key] = value


def interval(starts, ends, origin, issues):
    duration = None
    if len(starts) == 1 and len(ends) == 1:
        start, end = starts[0], ends[0]
        if isinstance(start, int) and isinstance(end, int):
            duration = end - start
        elif isinstance(start, str) and isinstance(end, str):
            duration = round((datetime.fromisoformat(end) - datetime.fromisoformat(start)).total_seconds() * 1000)
    check(issues, type(duration) is int and duration >= 0, "原生制作时段边界缺失或不唯一")
    return {"durationMs": duration, "source": origin,
            "start": starts[0] if len(starts) == 1 else None, "end": ends[0] if len(ends) == 1 else None}

def claude_usage_key(raw):
    tokens(raw, "claude")  # Check every original counter before comparing them.
    return tuple(raw[k] for k in ("input_tokens", "output_tokens", "cache_read_input_tokens",
                                  "cache_creation_input_tokens"))


def settled_claude_usage(raw):
    return (isinstance(raw.get("output_tokens_details"), dict) and
            isinstance(raw.get("cache_creation"), dict) and bool(raw.get("service_tier")))


def claude_response_usage(native, log, sid, interrupted, issues):
    requests, responses, stream = defaultdict(list), defaultdict(list), defaultdict(list)
    tool_results = {}
    for n, event in enumerate(native):
        kind = event.get("type")
        if kind == "api-request" and sid and event.get("session") == sid:
            requests[event.get("id")].append(n)
        elif kind == "assistant" and event.get("responseModel") != "<synthetic>":
            responses[event.get("id")].append((n, event))
    for n, event in enumerate(log):
        if not sid or event.get("session_id") != sid or event.get("parent_tool_use_id"):
            continue
        msg = event.get("message") or {}
        if event.get("type") == "assistant":
            stream[msg.get("id")].append((n, msg))
        elif event.get("type") == "user" and isinstance(msg.get("content"), list):
            for part in msg["content"]:
                if isinstance(part, dict) and part.get("type") == "tool_result":
                    tool_results[part.get("tool_use_id")] = n
    last_request = max((n for entries in requests.values() for n in entries), default=-1)
    amounts, resolved, rejected, answered = {}, [], [], set()
    for rid, group in responses.items():
        ref = unique(event.get("requestRef") for _, event in group)
        try:
            if (not sid or not rid or not ref or len(requests.get(ref, [])) != 1
                    or requests[ref][0] >= group[0][0]
                    or any(event.get("session") != sid for _, event in group)):
                raise ValueError("响应与请求/会话归属不唯一")
            answered.add(ref)
            raw = [event.get("usage") for _, event in group]
            keys = [claude_usage_key(u) for u in raw]
            snapshots = [i for i,u in enumerate(raw) if not settled_claude_usage(u)]
            receipts = [i for i,u in enumerate(raw) if settled_claude_usage(u)]
            if len(set(keys)) > 1:
                # Only reconcile a stream placeholder followed by ONE consistent
                # enriched receipt, supported by independent command-line events.
                if not receipts or not snapshots or max(snapshots) >= min(receipts):
                    raise ValueError("用量更新顺序不符")
                if len({keys[i] for i in receipts}) != 1 or group[-1][0] >= last_request:
                    raise ValueError("缺少唯一结算记录或后续请求")
                stream_rows = stream.get(rid, [])
                early_keys = {keys[i] for i in snapshots}
                if not stream_rows or {claude_usage_key(m.get("usage")) for _, m in stream_rows} != early_keys:
                    raise ValueError("命令行暂计值无法核对")
                calls = [(n, part.get("id")) for n,m in stream_rows for part in (m.get("content") or [])
                         if isinstance(part, dict) and part.get("type") == "tool_use"]
                if not calls or any(not call or tool_results.get(call,-1) <= n for n,call in calls):
                    raise ValueError("缺少同会话的后续工具结果")
                resolved.append(rid)
            elif interrupted and not receipts:
                raise ValueError("中断会话只有暂计值")
            amounts[rid] = tokens(raw[-1], "claude")
        except (ValueError, TypeError, KeyError) as exc:
            rejected.append({"id": rid, "reason": str(exc)})
    if rejected:
        issues.append(f"跳过 {len(rejected)} 条缺少完整证据或用量有冲突的响应")
    evidence = {"requests": len(requests), "requestsWithoutResponse": len(set(requests) - answered),
                "reconciledStreamResponses": resolved, "rejected": rejected,
                "rule": "同会话、请求及响应编号关联。冲突时核对 stdout 暂计、随后唯一扩展用量、工具返回与下一请求。"}
    return amounts, evidence


def native_claude(ev, log, sid, lane, issues):
    native = list(rows(ev / "claude-request-metadata.jsonl"))
    check(issues, unique({r.get("session") for r in native}) == sid, "Claude 原生会话编号不符")
    requests = {r["id"]: r for r in native if r.get("type") == "api-request"}
    responses = [r for r in native if r.get("type") == "assistant" and r.get("responseModel") != "<synthetic>"]
    reports = [r for r in log if r.get("type") == "result"]
    check(issues, len(reports) == 1 and reports[0].get("subtype") == "success"
          and reports[0].get("is_error") is False, "Claude 缺少唯一的成功结束回执")
    requested = lane["model"]
    init = {r.get("model") for r in log if r.get("subtype") == "init"}
    if init:
        check(issues, unique(init) is not None and canonical(unique(init)) == canonical(requested),
              "Claude 启动回执模型与计划不符")
    model = unique(r.get("responseModel") for r in responses)
    effort = unique(r.get("requestEffort") for r in requests.values())
    confirmed_alias = bool(responses)
    amounts, accounting = claude_response_usage(native, log, sid, False, issues)
    for r in responses:
        req = requests.get(r.get("requestRef"), {})
        confirmed_alias &= canonical(req.get("requestedModel")) == canonical(requested)
    check(issues, bool(model) and (model == lane.get("expected_model", requested) or confirmed_alias),
          "Claude 原生请求与模型回执无法关联计划指定的模型")
    if lane.get("expected_model"):
        check(issues, model == lane["expected_model"], "Claude 回执未达到指定的实际模型")
    if model != requested and confirmed_alias:
        alias = {"cli": requested, "apiRequests": sorted({r["requestedModel"] for r in requests.values()}),
                 "response": model, "joinedBy": "requestRef"}
    else:
        alias = None
    duration = reports[0].get("duration_ms") if reports else None
    check(issues, type(duration) is int and duration >= 0, "Claude 缺少原生运行时长")
    details = {"responses": len(amounts), "responseAccounting": accounting, "providerAliasEvidence": alias,
               "nativeTiming": {"durationMs": duration, "source": "stdout.jsonl · result.duration_ms"}}
    return model, effort, sums(amounts.values()), sums(tokens(r.get("usage"), "claude") for r in reports), details


def native_codex(ev, log, sid, lane, issues):
    native = list(rows(ev / "codex-metering.jsonl"))
    meta = [r["payload"] for r in native if r["type"] == "session_meta"]
    check(issues, unique(x.get("id") for x in meta) == sid, "Codex 原版会话编号不符")
    settings = [r["payload"] for r in native if r["type"] == "turn_context"]
    amounts = {}
    for row in native:
        if row["type"] == "token_usage_record":
            data = row["payload"]
            check(issues, data.get("thread_id") == sid, "Codex 收到其他会话的用量")
            put_once(amounts, data.get("response_id"), tokens(data.get("usage"), "codex"))
    completed = [r for r in log if r.get("type") == "turn.completed"]
    check(issues, len(completed) == 1, "Codex 缺少唯一的回合结束回执")
    events = [r for r in native if r["type"] == "event_msg"]
    time_span = interval([r["timestamp"] for r in events if r["payload"].get("type") == "task_started"],
                         [r["timestamp"] for r in events if r["payload"].get("type") == "task_complete"],
                         "codex-metering.jsonl · task_started / task_complete", issues)
    return (unique(r.get("model") for r in settings), unique(r.get("effort") for r in settings),
            sums(amounts.values()), sums(tokens(r.get("usage"), "codex") for r in completed),
            {"responses": len(amounts), "nativeTiming": time_span})


def native_dsh(ev, log, sid, lane, issues):
    native = list(rows(ev / "dsh-meter.jsonl"))
    check(issues, unique(r.get("sessionId") for r in native if r["type"] == "session") == sid,
          "DSH 原生会话编号不符")
    configs = [r["config"] for r in native if r["type"] == "request/header"]
    responses = [r for r in native if r["type"] == "assistant/message"]
    provider = lane.get("provider", "cchub")
    check(issues, unique(r.get("provider") for r in configs + responses) == provider,
          "DSH 实际提供方与计划不同")
    models = [r.get("model") for r in configs + responses]
    def step(event):
        key = (event.get("turn"), event.get("step"))
        if any(type(part) is not int or part < 1 for part in key):
            raise ValueError("DSH 步骤缺少有效回合或步骤编号")
        return key

    def counters(raw):
        normalized = tokens(raw, "dsh")
        # Compare fresh input and cache creation separately, even when their sum matches.
        return {**normalized, "fresh": raw["inputTokens"], "cache_write": raw.get("cacheWriteTokens", 0)}

    schema2 = any(r.get("type") == "session" and r.get("meterSchema", 0) >= 2 for r in native)
    begun = {step(r) for r in native if r["type"] == "step/start"}
    ended = {step(r) for r in native if r["type"] == "step/end"}
    cli_start = {step(r) for r in log if r.get("phase") == "step_start"}
    cli_end = {step(r) for r in log if r.get("phase") == "step_end"}
    final_receipts, attempts, stdout, missing_attempts = {}, {}, {}, {}
    response_steps, unknown_steps = set(), set()
    for r in native:
        kind = r["type"]
        if kind not in ("assistant/message", "assistant/attempt"):
            continue
        key = step(r)
        raw = r.get("usage")
        value = counters(raw) if raw is not None else None
        if value is None:
            unknown_steps.add(key)
        if kind == "assistant/message":
            rid = r.get("responseId") or r.get("messageId")
            put_once(final_receipts, rid, (key, value))
            response_steps.add(key)
        else:
            put_once(attempts, r.get("seq"), (key, value))
            if value is None:
                missing_attempts[r["seq"]] = {"step": f"{key[0]}/{key[1]}", "seq": r["seq"],
                                              "failureCode": r.get("failureCode")}
    for r in log:
        if r.get("phase") == "step_end" and r.get("usage") is not None:
            put_once(stdout, step(r), counters(r["usage"]))

    native_steps = defaultdict(list)
    for key, value in [*final_receipts.values(), *attempts.values()]:
        if value is not None:
            native_steps[key].append(value)
    native_counts = {key: {k: sum(v[k] for v in vals) for k in vals[0]} for key, vals in native_steps.items()}
    expected = begun | ended | cli_start | cli_end | response_steps | set(native_steps) | unknown_steps
    incomplete = unknown_steps | (expected - response_steps)
    if schema2:
        incomplete |= expected - (begun & ended)
    else:
        # The earlier extract omitted attempts. Only a complete, matching CLI step
        # proves that the final assistant receipt accounted for all billed attempts.
        incomplete |= expected - (cli_start & set(stdout))
    final = [r for r in log if r.get("type") == "final"]
    native_ends = [r for r in native if r["type"] == "turn/end"]
    closed = (len(final) == len(native_ends) == 1 and final[0].get("reason", {}).get("kind") == "completed"
              and native_ends[0].get("reason") == "completed")
    check(issues, closed, "DSH 原生或命令行缺少正常结束回执")

    def names(keys):
        return [f"{turn}/{number}" for turn, number in sorted(keys)]
    matches, conflicts = set(), []
    for key, actual in stdout.items():
        partial = native_counts.get(key)
        if key not in incomplete and actual == partial:
            matches.add(key)
        elif partial is not None and (key not in incomplete or any(actual[k] < partial[k] for k in actual)):
            conflicts.append({"step": names([key])[0], "native": partial, "stdout": actual})
    if conflicts:
        issues.append("DSH 两路非空用量存在数值冲突：" + "、".join(row["step"] for row in conflicts))
    if incomplete:
        issues.append("DSH 原生用量缺少完整步骤或尝试，全程总量未记录：" + "、".join(names(incomplete)))
    check(issues, bool(expected), "DSH 缺少任何制作步骤")
    native_complete = bool(expected) and closed and not incomplete and not conflicts
    stdout_complete = bool(expected) and closed and expected == set(stdout) and not conflicts
    native_subtotal = sums(native_counts.values()) if native_counts else None
    stdout_subtotal = sums(stdout.values()) if stdout else None
    matched_subtotal = sums(stdout[k] for k in matches) if matches else None
    coverage = {"status": "conflict" if conflicts else ("full" if native_complete and stdout_complete else "partial"),
                "nativeComplete": native_complete, "stdoutComplete": stdout_complete,
                "expectedSteps": names(expected), "matchedSteps": names(matches),
                "stdoutMissingSteps": names(expected - set(stdout)), "nativeIncompleteSteps": names(incomplete),
                "nativeSubtotal": native_subtotal, "stdoutSubtotal": stdout_subtotal,
                "matchedSubtotal": matched_subtotal, "unknownAttempts": list(missing_attempts.values()),
                "conflicts": conflicts}
    time_span = interval([r.get("time") for r in native if r["type"] == "turn/start"],
                         [r.get("time") for r in native_ends],
                         "dsh-meter.jsonl · turn/start / turn/end (Unix ms)", issues)
    return (unique(models), unique(r.get("reasoningEffort") for r in configs),
            native_subtotal if native_complete else None, stdout_subtotal if stdout_complete else None,
            {"responses": sum(value is not None for _,value in final_receipts.values()),
             "provider": provider, "nativeTiming": time_span,
             "coverage": coverage})


def audit_attempt(directory, row, plan, prompt, lane, issues):
    ev = directory / "evidence"
    check(issues, lane == row["requested"], "记录中的启动配置与批次计划不符")
    expected = prompt["prompt"] + "\n\n自己从头开始做。"
    if plan.get("conditions"):
        expected += "\n\n通用交付条件\n" + plan["conditions"]
    sent = (ev / "sent.txt").read_bytes()
    check(issues, sent == expected.encode(), "实际发送文本与批次计划不符")
    check(issues, sha256(sent).hexdigest() == row.get("sentSha256"), "发送文本的 SHA-256 不符")
    check(issues, sha256(prompt["prompt"].encode()).hexdigest() == row.get("promptSha256"), "原题 SHA-256 不符")
    archive = prompt.get("archive")
    if archive:
        source = read_json(Path(archive))
        records = source if isinstance(source, list) else source.get("cases", [source])
        matches = [s for s in records if s.get("id") == prompt["id"]]
        check(issues, len(matches) == 1 and matches[0].get("prompt") == prompt["prompt"], "原题与来源存档正文不符")
    work = directory / "work"
    path = work / plan["entry"]
    check(issues, row.get("entry") == plan["entry"] and row["artifact"].get("entry") == plan["entry"],
          "作品入口与计划不符")
    if not path.is_file() or not path.resolve().is_relative_to(work.resolve()) or path.is_symlink():
        raise ValueError("作品入口不是工作目录中的常规文件")
    content = path.read_bytes()
    check(issues, bool(content) and row["artifact"]["sha256"] == sha256(content).hexdigest()
          and row["artifact"]["bytes"] == len(content), "作品字节数或 SHA-256 不符")
    check(issues, row.get("exitCode") == 0, "工具退出码非零")
    controls = ("workReadWrite", "evidenceReadDenied", "repositoryListDenied", "batchListDenied")
    check(issues, all(row.get("isolation", {}).get(k) is True for k in controls), "隔离证据缺项")
    process_duration = round((datetime.fromisoformat(row["endedAt"]) - datetime.fromisoformat(row["startedAt"])).total_seconds() * 1000)
    check(issues, type(row.get("wallMs")) == int and row["wallMs"] > 0 and process_duration >= 0
          and abs(process_duration-row["wallMs"]) <= 100, "UTC 起止时间差与运行计时不符（容差 100 毫秒）")
    log = list(rows(ev / "stdout.jsonl"))
    meter = row.get("measurement") or {}
    agent = lane["agent"]
    sid_field = {"claude": "session_id", "codex": "thread_id", "dsh": "sessionId"}[agent]
    sid = unique(r[sid_field] for r in log if r.get(sid_field))
    check(issues, bool(sid) and sid == meter.get("session"), "标准输出会话编号缺失、不唯一或与记录不符")
    reader = {"claude": native_claude, "codex": native_codex, "dsh": native_dsh}[agent]
    model, effort, native, stdout, details = reader(ev, log, sid, lane, issues)
    if agent != "claude":
        check(issues, model == lane.get("expected_model", lane["model"]), "原生实际模型与计划不符")
    check(issues, bool(model) and model == meter.get("model"), "汇总模型与原生回执不符")
    check(issues, bool(effort) and effort == lane["effort"] and effort == meter.get("effort"),
          "原生推理档位、计划档位和汇总档位不一致")
    if agent != "dsh" or details["coverage"]["status"] == "full":
        check(issues, native == stdout, "原生逐响应汇总与工具结束回执用量不同")
    if native is None:
        check(issues, (meter.get("usage") or {}).get("total") is None, "原生总量缺失，结果文件仍声明全量")
    else:
        check(issues, native == meter.get("usage"), "原生逐响应汇总与结果文件用量不同")
    if agent == "dsh" and meter.get("coverage"):
        for key in ("nativeSubtotal", "stdoutSubtotal", "matchedSubtotal", "matchedSteps",
                    "nativeIncompleteSteps", "stdoutMissingSteps"):
            measured = meter["coverage"].get(key)
            audited = details["coverage"][key]
            if key.endswith("Steps"):
                measured = sorted(measured or [])
                audited = sorted(audited)
            check(issues, measured == audited, "DSH 分步汇总与独立复核不同 · " + key)
    return {"session": sid, "actualModel": model, "actualEffort": effort, "nativeUsage": native,
            "stdoutUsage": stdout, "recordUsage": meter.get("usage"), "wallMs": row["wallMs"],
            "wallFromTimestampsMs": process_duration, **details}


def interrupted_attempt(directory, row, entry):
    # Retain verified complete response records. An interrupted final response
    # can have incurred further usage without producing its own receipt.
    meter = row.get("measurement") or {}
    agent = row["requested"]["agent"]
    result = {"attempt": directory.name, "lane": row["requested"]["id"], "status": row.get("status"),
              "ok": False, "session": meter.get("session"), "actualModel": meter.get("model"),
              "actualEffort": meter.get("effort"), "startedAt": row.get("startedAt"),
              "endedAt": row.get("endedAt"), "wallMs": row.get("wallMs"), "artifact": None,
              "confirmedResponses": None, "usageSubtotal": None, "totalTokens": None, "issues": []}
    if result["startedAt"] and result["endedAt"]:
        span = datetime.fromisoformat(result["endedAt"]) - datetime.fromisoformat(result["startedAt"])
        result["wallFromTimestampsMs"] = round(span.total_seconds() * 1000)
    work = directory / "work"
    target = work / entry
    if target.is_file() and target.resolve().is_relative_to(work.resolve()) and not target.is_symlink():
        body = target.read_bytes()
        artifact = {"entry": entry, "bytes": len(body), "sha256": sha256(body).hexdigest()}
        result["artifact"] = artifact
        if row.get("artifact") and artifact != row["artifact"]:
            result["issues"].append("磁盘残留作品与运行记录指纹不同")
    files = {"claude": "claude-request-metadata.jsonl", "codex": "codex-metering.jsonl",
             "dsh": "dsh-meter.jsonl"}
    evidence = directory / "evidence"
    source = evidence / files[agent]
    if not source.exists() and agent == "dsh":
        source = evidence / "stdout.jsonl"
    if not source.is_file():
        return result
    if agent == "dsh" and source.name == "dsh-meter.jsonl":
        try:
            log = list(rows(evidence / "stdout.jsonl"))
            sid = result["session"] or unique(r["sessionId"] for r in log if r.get("sessionId"))
            _, _, _, _, detail = native_dsh(evidence, log, sid, row["requested"], result["issues"])
            coverage = detail["coverage"]
            result.update(session=sid, confirmedResponses=detail["responses"], coverage=coverage,
                          usageSource=source.name, usageSubtotal=coverage["nativeSubtotal"])
        except (OSError, KeyError, TypeError, ValueError) as exc:
            result["issues"].append("不完整的 DSH 计量证据：" + str(exc))
        return result
    if agent == "claude":
        native = []
        log = []
        for path, target in ((source, native), (evidence / "stdout.jsonl", log)):
            try:
                target.extend(r for r in rows(path) if r.get("type") in ("api-request", "assistant", "user"))
            except (OSError, ValueError) as exc:
                result["issues"].append("记录读取不完整：" + str(exc))
        sid = result["session"] or unique(r.get("session") for r in native)
        amounts, accounting = claude_response_usage(native, log, sid, True, result["issues"])
        result.update(session=sid, confirmedResponses=len(amounts), usageSource=source.name,
                      responseAccounting=accounting, usageSubtotal=sums(amounts.values()) if amounts else None)
        return result
    amounts = {}
    rejected = set()
    sid = result["session"]
    try:
        for event in rows(source):
            kind = event.get("type")
            if agent == "codex" and kind == "token_usage_record":
                response = event["payload"]
                owner = response.get("thread_id")
                key = response.get("response_id")
            elif agent == "dsh" and kind == "assistant/message":
                response, owner = event, sid
                key = event.get("responseId") or event.get("messageId")
            elif agent == "dsh" and event.get("phase") == "step_end":
                response, owner = event, sid
                key = (event["turn"], event["step"])
            elif agent == "dsh" and kind == "session":
                native_sid = event.get("sessionId")
                if sid and sid != native_sid:
                    result["issues"].append("会话编号不同，无法确认部分响应归属")
                    return result
                sid = native_sid
                continue
            else:
                continue
            if not owner or (sid and sid != owner):
                result["issues"].append("跳过缺少本会话归属的用量记录")
                continue
            sid = owner
            try:
                put_once(amounts, key, tokens(response.get("usage"), agent))
            except ValueError:
                rejected.add(key)
    except (KeyError, TypeError, ValueError) as exc:
        # A killed writer may leave a truncated last record.
        result["issues"].append("存在未完整写入的原始记录：" + str(exc))
    for key in rejected:
        amounts.pop(key, None)
    if rejected:
        result["issues"].append("跳过用量缺失或去重冲突的响应")
    result.update(session=sid, confirmedResponses=len(amounts), usageSource=source.name,
                  usageSubtotal=sums(amounts.values()) if amounts else None)
    return result


def audit(batch):
    plan = read_json(batch / "plan.json")
    prompts = {r["id"]: r for r in plan["prompts"]}
    lanes = {r["id"]: r for r in plan["lanes"]}
    passed, skipped, issues = [], [], []
    windows = []
    seen = set()
    sessions = set()
    for path in sorted(batch.glob("*/result.json")):
        row = read_json(path)
        name = path.parent.name
        prompt_id, lane_id = row.get("promptId"), row.get("requested", {}).get("id")
        if row.get("startedAt") and row.get("endedAt"):
            windows.append((datetime.fromisoformat(row["startedAt"]), datetime.fromisoformat(row["endedAt"]), name))
        if row.get("status") != "delivered":
            skipped.append(interrupted_attempt(path.parent, row, plan["entry"]))
            continue
        failures = []
        checked = {"attempt": name, "lane": lane_id, "issues": failures}
        key = (prompt_id, lane_id)
        check(failures, key not in seen, "同题同组存在多个成功作品")
        seen.add(key)
        try:
            checked.update(audit_attempt(path.parent, row, plan, prompts[prompt_id], lanes[lane_id], failures))
            sid = checked["session"]
            check(failures, sid not in sessions, "会话编号在不同评测中重复使用")
            sessions.add(sid)
        except (KeyError, OSError, TypeError, ValueError) as exc:
            failures.append("证据缺失或无法解析：" + str(exc))
        checked["ok"] = not failures
        passed.append(checked)
    missing = sorted({(p, lane) for p in prompts for lane in lanes} - seen)
    if missing:
        issues.append("部分计划组合缺少成功结束的交付回执")
    windows.sort()
    previous = None
    for start, end, name in windows:
        if previous and start < previous[0]:
            issues.append(f"两次运行存在时间重叠：{previous[1]} / {name}")
        if previous is None or end > previous[0]:
            previous = (end, name)
    return {"ok": not issues and all(r["ok"] for r in passed), "issues": issues,
            "missing": missing, "deliveries": passed, "otherAttempts": skipped}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("batch", type=Path)
    batch = parser.parse_args().batch.resolve()
    result = audit(batch)
    with tempfile.NamedTemporaryFile("w", dir=batch, prefix=".audit-", encoding="utf-8", delete=False) as file:
        json.dump(result, file, ensure_ascii=False, indent=2)
        file.write("\n")
    os.replace(file.name, batch / "audit.json")
    print(batch / "audit.json", "通过" if result["ok"] else "有待核对项")
    return int(not result["ok"])


if __name__ == "__main__":
    raise SystemExit(main())
