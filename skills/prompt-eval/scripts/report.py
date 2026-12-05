"""Build a local report from recorded attempts. Safe to regenerate after visual checks."""
import argparse
import html
import json
from pathlib import Path
import tempfile
from urllib.parse import quote


AGENTS = {"claude": "Claude Code", "codex": "Codex CLI", "dsh": "DeepSeek Harness"}
STATES = {"delivered": "已交付作品", "missing_artifact": "缺少作品", "timeout": "运行超时",
          "process_failed": "进程失败", "error": "运行错误", "running": "运行中",
          "preparing": "准备中", "exited": "进程已退出"}
SOURCE_NAMES = {"stdout.jsonl": "命令行事件", "stderr.txt": "诊断日志",
                "claude-request-metadata.jsonl": "请求与用量", "codex-metering.jsonl": "原生计量",
                "dsh-meter.jsonl": "原生计量"}
CSS = """
:root{color-scheme:light;--ink:#172822;--dim:#4d655a;--line:#cbd5ce;--paper:#fbfcf8;--wash:#eef3ed;--accent:#245443}
*{box-sizing:border-box}body{margin:0;background:#f2f5ee;color:var(--ink);font:15px/1.6 system-ui,-apple-system,"PingFang SC",sans-serif}main{max-width:1480px;margin:auto;padding:38px clamp(14px,4vw,68px) 80px}
h1,h2,h3,p{margin:0}h1{font-size:clamp(28px,4vw,48px);letter-spacing:-.035em}header{border-bottom:2px solid var(--accent);padding-bottom:18px;display:flex;align-items:baseline;gap:1em;flex-wrap:wrap}
header nav{margin-left:auto}.muted,dt,small{color:var(--dim)}section{margin-top:34px}h2{font-size:24px}details{margin:8px 0;color:var(--dim)}summary{cursor:pointer}pre{background:var(--paper);padding:15px;white-space:pre-wrap;overflow-wrap:anywhere;border:1px solid var(--line)}
.grid{margin-top:14px;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:14px;align-items:start}.lane{min-width:0}
article{background:var(--paper);border:1px solid var(--line);border-radius:12px;overflow:hidden;margin-bottom:10px}.body{padding:18px}.row{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}h3{font-size:20px}.status{font-size:13px;font-weight:600;color:var(--accent)}.issue{color:#903d19}
.preview{display:block;background:var(--wash);text-align:center}.preview img{display:block;width:100%;height:clamp(220px,25vw,340px);object-fit:contain}
dl{display:grid;grid-template-columns:auto minmax(0,1fr);margin:12px 0;gap:4px 10px}dd{margin:0;overflow-wrap:anywhere}.numbers{border-block:1px solid var(--line);padding:10px 0;display:grid;grid-template-columns:1fr 1fr;gap:4px 12px;font-variant-numeric:tabular-nums}.numbers div{display:flex;justify-content:space-between;gap:4px}.numbers small{font-size:13px}.summary{margin:10px 0}.links{margin-top:10px;display:flex;flex-wrap:wrap;gap:6px 14px}a{color:#165e45;text-underline-offset:3px}code{font:12px ui-monospace,monospace;overflow-wrap:anywhere}.attempt{font-size:13px;color:var(--dim)}footer{font-size:13px;color:var(--dim);margin-top:28px}ul{padding-left:1.3em}.pending{border:1px dashed var(--line);padding:16px}
@media(max-width:550px){main{padding-top:22px}header nav{margin-left:0}.numbers{grid-template-columns:1fr}.body{padding:14px}}
.audit{padding:14px 18px;background:#e3ede3;border-left:3px solid var(--accent);margin:18px 0 0}.audit.warning{background:#fff1dc;border-color:#9c511f}.audit>:last-child{margin-bottom:0}
.timings{display:flex;gap:18px;align-items:baseline;flex-wrap:wrap;margin:12px 0}.timings strong{display:block;font-size:20px;font-variant-numeric:tabular-nums}.timings small{display:block}.history>summary{font-weight:550;padding:4px}.vlist{font-size:14px}
"""


def esc(value):
    return html.escape(str(value), quote=True)


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def write(path, text):
    with tempfile.NamedTemporaryFile("w", dir=path.parent, delete=False, encoding="utf-8") as fp:
        fp.write(text)
    Path(fp.name).replace(path)


def url(path, batch):
    return quote(path.relative_to(batch).as_posix(), safe="/")


def checked(path, parent):
    return path.is_file() and not path.is_symlink() and path.resolve().is_relative_to(parent.resolve())


def count(value):
    return f"{value:,}" if isinstance(value, int) else "未记录"


def field(value):
    return esc(value if value is not None and value != "" else "未记录")

def duration(ms):
    return f"{ms / 1000:,.2f} 秒" if isinstance(ms, (float, int)) else "未记录"


def audit_panel(audit):
    if audit is None:
        return ""
    deliveries = audit.get("deliveries", [])
    complete = sum(bool(row.get("ok")) and (row.get("coverage") or {}).get("status", "full") == "full"
                   for row in deliveries)
    partial = sum((row.get("coverage") or {}).get("status") == "partial" for row in deliveries)
    issues = ["部分计划组合尚未正常完成" if msg == "部分计划组合尚未取得作品" else msg
              for msg in (audit.get("issues") or [])]
    for row in deliveries:
        label = AGENTS.get(row.get("lane"), row.get("lane", ""))
        issues.extend(f"{label} · {msg}" for msg in row.get("issues", []))
    details = "<ul>" + "".join("<li>" + esc(msg) + "</li>" for msg in issues) + "</ul>" if issues else ""
    summary = ("用量部分交叉核对" if partial else "对账通过") if audit.get("ok") else "对账有待核实"
    other = audit.get("otherAttempts", [])
    with_files = sum(bool(row.get("artifact")) for row in other)
    counts = (f"{complete} / {len(deliveries)} 次正常交付的作品文件、模型与强度、耗时和两路完整用量核对通过。"
              if deliveries else "尚无正常完成的运行可核对全部数据。")
    return (f'<div class="audit {"" if audit.get("ok") else "warning"}"><b>{summary}</b>'
            + '<p>' + counts
            + (f'另有 {partial} 次交付的用量仅能部分交叉核对。' if partial else "")
            + (f'另有 {len(other)} 次运行单独记录。' if other else "")
            + (f'其中 {with_files} 次保留了作品文件。' if with_files else "")
            + ' <a href="audit.json">查看对账记录</a></p>' + details + '</div>')


def report(batch):
    batch = Path(batch).resolve()
    plan = read(batch / "plan.json")
    audit = read(batch / "audit.json") if checked(batch / "audit.json", batch) else None
    audited = {row["attempt"]: row for key in ("deliveries","otherAttempts") for row in (audit or {}).get(key, [])}
    groups, attempts = {}, []
    for path in sorted(batch.glob("*/result.json"), key=lambda p: (p.parent.stat().st_birthtime
                       if hasattr(p.parent.stat(), "st_birthtime") else p.stat().st_mtime, str(p))):
        item = read(path)
        lane = item["requested"]
        key = (item["promptId"], lane["id"])
        groups.setdefault(key, []).append(item)
        item.update(directory=path.parent.name, attempt=len(groups[key]))
        audited_row = audited.get(path.parent.name)
        if audited_row and audited_row.get("status", "delivered") == item["status"]:
            item["audit"] = audited_row
        verification = path.parent / "evidence/verification.json"
        if checked(verification, path.parent / "evidence"):
            item["verification"] = read(verification)
        note = path.parent / "evidence/environment-note.json"
        if checked(note, path.parent / "evidence"):
            item["environmentNote"] = read(note)
        attempts.append(item)

    def card(item):
        directory = batch / item["directory"]
        evidence = directory / "evidence"
        request = item["requested"]
        measure = item.get("measurement") or {}
        usage = measure.get("usage") or {}
        status = item["status"]
        audit_row = item.get("audit") or {}
        title = AGENTS.get(request["agent"], request["agent"])
        work = directory / item["work"]
        target = work / item["entry"]
        links = []
        def link(path, parent, title):
            if checked(path, parent):
                links.append(f'<a href="{url(path,batch)}">{esc(title)}</a>')
        preview = ""
        has_work = checked(target, work) and target.stat().st_size > 0
        if has_work:
            link(target, work, "打开作品")
            image = evidence / "preview.png"
            if checked(image, evidence):
                preview = f'<a class="preview" href="{url(target,batch)}"><img src="{url(image,batch)}" alt="{esc(title)} 作品截图"></a>'
        link(evidence / "sent.txt", evidence, "实际题面")
        link(directory / "result.json", directory, "运行记录")
        sources = [Path(s).name for s in measure.get("sources", []) if isinstance(s, str)]
        for name in dict.fromkeys([*sources, "stdout.jsonl", "stderr.txt"]):
            link(evidence / name, evidence, SOURCE_NAMES.get(name, "补充日志"))
        link(evidence / "verification.json", evidence, "验收记录")
        link(evidence / "environment-note.json", evidence, "运行环境说明")
        expected = field(request.get("model")) + " · " + field(request.get("effort"))
        actual = (field(audit_row.get("actualModel") or measure.get("model")) + " · " +
                  field(audit_row.get("actualEffort") or measure.get("effort")))
        session = audit_row.get("session") or measure.get("session")
        native = audit_row.get("nativeTiming") or {}
        timings = (f'<div class="timings"><div><small>原生制作耗时</small><strong>{duration(native.get("durationMs"))}</strong></div>'
                   f'<div><small>命令行完整耗时</small><strong>{duration(item.get("wallMs"))}</strong></div></div>')
        coverage = audit_row.get("coverage") or measure.get("coverage") or {}
        coverage_text = ""
        if coverage:
            matched = coverage.get("matchedSteps") or []
            missing = coverage.get("stdoutMissingSteps") or []
            incomplete = coverage.get("nativeIncompleteSteps") or []
            conflicts = coverage.get("conflicts") or []
            expected = set(coverage.get("expectedSteps") or [])
            conflict_steps = [str(c["step"]) for c in conflicts if c.get("step")]
            expected.update([*matched, *missing, *incomplete, *conflict_steps])
            native_usage = coverage.get("nativeSubtotal") or {}
            full = status == "delivered" and coverage.get("nativeComplete") and not conflicts
            values = [("原生总 Token", count(native_usage.get("total")) if full else "未记录")]
            if full:
                values.extend([("原生输入", count(native_usage.get("input"))),
                               ("原生输出", count(native_usage.get("output"))),
                               ("缓存命中", count(native_usage.get("cache_read")))])
            else:
                values.append(("原生已知小计", count(native_usage.get("total"))))
            values.extend([("命令行已知小计", count((coverage.get("stdoutSubtotal") or {}).get("total"))),
                           ("双路一致步骤", f"{len(matched)} / {len(expected)}")])
            portions = []
            if missing:
                portions.append("命令行缺用量 " + "、".join(missing) + "（回合/步骤）")
            if incomplete:
                portions.append("原生记录有未结算步骤或尝试 " + "、".join(incomplete))
            for event in coverage.get("unknownAttempts", []):
                message = "未取得用量的重试记录 " + str(event.get("seq", ""))
                if event.get("failureCode"):
                    message += "（" + str(event["failureCode"]) + "）"
                portions.append(message)
            if conflicts:
                portions.append("两路证据冲突 " + "、".join(conflict_steps))
            if portions:
                coverage_text = '<p class="summary">' + esc("。".join(portions) + "。") + "</p>"
        elif status == "delivered":
            values = (("总 Token",count(usage.get("total"))),("输入",count(usage.get("input"))),
                      ("输出",count(usage.get("output"))),("缓存命中",count(usage.get("cache_read"))))
        else:
            subtotal = audit_row.get("usageSubtotal") or {}
            values = [("总 Token","未记录")]
            if audit_row.get("confirmedResponses") is not None or subtotal:
                values.extend([("已确认 Token 小计",count(subtotal.get("total"))),
                               ("已结算响应数",count(audit_row.get("confirmedResponses")))])
        numbers = "".join(f"<div><small>{k}</small><strong>{v}</strong></div>" for k,v in values)
        notes = list(measure.get("notes") or [])
        if item.get("environmentNote", {}).get("summary"):
            notes.append(item["environmentNote"]["summary"])
        verification = item.get("verification") or {}
        verdict = verification.get("summary")
        checks = []
        if verification:
            if verification.get("browser"):
                checks.append("浏览器版本 " + str(verification["browser"]))
            for key, label in (("errors","页面错误"),("networkRequests","外部请求"),("otherLocalFiles","其他本地文件")):
                if isinstance(verification.get(key), list):
                    checks.append(label + " " + str(len(verification[key])) + " 项")
        if native.get("source"):
            notes = [*notes, "制作耗时来源 · " + str(native["source"])]
        notes_html = ("<details><summary>计量说明</summary><ul>" +
                      "".join("<li>"+esc(n)+"</li>" for n in notes)+"</ul></details>") if notes else ""
        assessment = f'<p class="summary">{esc(verdict)}</p>' if verdict else (
            '<p class="summary muted">作品验收待记录</p>' if has_work else '')
        if checks:
            sheet = evidence / Path(verification.get("sheet") or "interaction-check.png").name
            contact = f'<p><a href="{url(sheet,batch)}">交互对照截图</a></p>' if checked(sheet,evidence) else ""
            assessment += ('<details class="vlist"><summary>验收细节</summary><ul>' +
                           "".join(f'<li>{esc(text)}</li>' for text in checks) + "</ul>" + contact + "</details>")
        reason = f'<p class="issue">{esc(item["error"])}</p>' if item.get("error") else ""
        state_class = "status" if status in ("delivered","running","preparing") else "status issue"
        status_label = STATES.get(status,status)
        if verification.get("outcome") == "failed":
            state_class, status_label = "status issue", "文件已生成 · 浏览器验收失败"
        elif verification.get("outcome") == "passed-core-interactions":
            status_label = ("运行超时 · " if status == "timeout" else "") + "核心交互通过"
        elif has_work and status != "delivered":
            status_label += " · 已生成作品"
        return f'''<article>{preview}<div class="body"><div class="row"><h3>{esc(title)}</h3><span class="{state_class}">{esc(status_label)}</span></div>
<p class="attempt">{esc(request["id"])} · 第 {item["attempt"]} 次运行</p>
<dl><dt>预设模型 / 强度</dt><dd>{expected}</dd><dt>日志模型 / 强度</dt><dd>{actual}</dd><dt>会话</dt><dd><code>{field(session)}</code></dd></dl>
{timings}<div class="numbers">{numbers}</div>{coverage_text}{assessment}{reason}{notes_html}<nav class="links">{''.join(links)}</nav></div></article>'''

    sections = []
    for prompt in plan["prompts"]:
        pid = prompt["id"]
        columns = []
        for lane in plan["lanes"]:
            runs = groups.get((pid,lane["id"]),[])
            primary = next((r for r in reversed(runs) if r["status"] == "delivered"), runs[-1] if runs else None)
            cells = card(primary) if primary else ""
            previous = [r for r in reversed(runs) if r is not primary]
            if previous:
                cells += (f'<details class="history"><summary>其他运行记录（{len(previous)} 次）</summary>'
                          + "".join(card(r) for r in previous) + '</details>')
            pending = f'<div class="pending"><b>{esc(AGENTS.get(lane["agent"],lane["agent"]))}</b><p>尚未运行</p></div>'
            columns.append('<div class="lane">'+(cells or pending)+'</div>')
        prompt_title = prompt.get("title") or prompt.get("name") or pid
        heading = "" if len(plan["prompts"]) == 1 and prompt_title in (plan.get("title") or "") else f"<h2>{esc(prompt_title)}</h2>"
        sections.append(f'<section>{heading}<details><summary>查看存档原题</summary><pre>{esc(prompt["prompt"])}</pre></details><div class="grid">{"".join(columns)}</div></section>')
    title = plan.get("title") or plan.get("name") or "提示词评测"
    label = "作品对比" if title == "提示词评测" else "提示词评测"
    output = f'''<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{esc(title)} · {label}</title><style>{CSS}</style>
<main><header><div><h1>{esc(title)}</h1><p class="muted">{len(plan["prompts"])} 道题 · {len(plan["lanes"])} 组配置 · {len(attempts)} 次运行</p></div>
<nav class="links"><a href="plan.json">运行计划</a><a href="results.json">全部数据</a></nav></header>{audit_panel(audit)}{''.join(sections)}
<footer>原生制作耗时取工具日志，命令行完整耗时从启动计至进程结束。输入含缓存 Token，缓存命中单列。每次重试单独计量。</footer></main></html>'''
    write(batch / "results.json", json.dumps({"name": title, "plan": "plan.json", "attempts": attempts},
          ensure_ascii=False, indent=2) + "\n")
    write(batch / "report.html", output)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("batch", type=Path)
    report(ap.parse_args().batch)
