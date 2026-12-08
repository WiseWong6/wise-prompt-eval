#!/usr/bin/env node
// 微缩提示词评测目录的取数与按需下载脚本：
// 1) 独立安装模式：读取本技能内联的 assets/catalog.json 与 assets/thumbs-*.json，
//    检索、看缩略图对比、取完整提示词 100% 离线可用；仅单文件 HTML 源码按需从多镜像拉取。
// 2) 本地仓库模式：自动回退读取仓库根目录的 collection/collection.js 与本地 works/ 文件。
//
// 用法（任意工作目录执行）：
//   node "<技能目录>/scripts/catalog.js" index
//   node "<技能目录>/scripts/catalog.js" grep <词> [<词> …] [--all]
//   node "<技能目录>/scripts/catalog.js" show <作品id> [<作品id> …] [--fetch-thumbs] [--base <URL前缀>]
//   node "<技能目录>/scripts/catalog.js" prompt <作品id>
//   node "<技能目录>/scripts/catalog.js" code <作品id> [--out-dir <目标目录>] [--variant <序号或模型名>] [--base <URL前缀>]

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const SKILL_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const REPO_ROOT = path.resolve(SKILL_DIR, "../..");
const BUNDLED_CATALOG = path.join(SKILL_DIR, "assets/catalog.json");
const BUNDLED_THUMBS_INDEX = path.join(SKILL_DIR, "assets/thumbs-index.json");
const BUNDLED_THUMB_SHARDS = new Set([
  "thumbs-01.json",
  "thumbs-02.json",
  "thumbs-03.json",
  "thumbs-04.json"
]);
const CACHE_DIR = path.join(SKILL_DIR, "cache");
const FALLBACK_CACHE_DIR = path.join(os.tmpdir(), "prompt-match-cache");
const DEFAULT_REMOTE_BASES = [
  "https://cdn.jsdelivr.net/gh/WiseWong6/wise-prompt-eval@main/",
  "https://fastly.jsdelivr.net/gh/WiseWong6/wise-prompt-eval@main/",
  "https://raw.githubusercontent.com/WiseWong6/wise-prompt-eval/main/"
];
const GITHUB_TREE_BASE = "https://github.com/WiseWong6/wise-prompt-eval/tree/main/";
const GITHUB_BLOB_BASE = "https://github.com/WiseWong6/wise-prompt-eval/blob/main/";
const DATA_END = "\n  const $ = (selector, root = document) => root.querySelector(selector);";
const MISSING = "未记录";
const GREP_LIMIT = 30;

function hasLocalRepo() {
  return existsSync(path.join(REPO_ROOT, "collection/collection.js"))
    && existsSync(path.join(REPO_ROOT, "works"));
}

function loadWorks() {
  if (existsSync(BUNDLED_CATALOG)) {
    const raw = JSON.parse(readFileSync(BUNDLED_CATALOG, "utf8"));
    const works = Array.isArray(raw) ? raw : raw.works;
    if (!Array.isArray(works)) throw new Error("assets/catalog.json 格式异常：缺少 works 数组");
    return works.filter((work) => Array.isArray(work.variants) && work.variants.length);
  }
  if (!hasLocalRepo()) {
    throw new Error("未找到 assets/catalog.json，且当前目录不在完整评测仓库内");
  }
  const context = { window: {}, console };
  vm.createContext(context);
  const pendingPath = path.join(REPO_ROOT, "collection/pending-works.js");
  if (existsSync(pendingPath)) {
    vm.runInContext(readFileSync(pendingPath, "utf8"), context);
  }
  const source = readFileSync(path.join(REPO_ROOT, "collection/collection.js"), "utf8");
  const cut = source.indexOf(DATA_END);
  if (cut < 0) {
    throw new Error("collection/collection.js 里找不到数据段结束标记（const $ = …），请同步更新本脚本的 DATA_END");
  }
  const works = vm.runInContext(source.slice(0, cut) + "\n  return WORKS;\n})();\n", context);
  return works.filter((work) => Array.isArray(work.variants) && work.variants.length);
}

function resolveAsset(work, relative) {
  const value = relative || "";
  if (!value) return "";
  const base = work && work.workDir ? String(work.workDir).replace(/\/$/, "") : "";
  return !base || /^(?:https?:|data:|\/|works\/)/i.test(value) ? value : `${base}/${value}`;
}

function variantThumb(work, variant) {
  const original = variant === work.variants[0];
  return resolveAsset(work, variant.thumb || (original && work.thumb) || variant.poster);
}

function orderedVariants(work) {
  const primary = work.variants.find((item) => /^GPT(?:[-\s]|$)/i.test(item.model)) || work.variants[0];
  return work.variants.length < 2 ? work.variants.slice() : [primary, ...work.variants.filter((item) => item !== primary)];
}

const tokensPerUnit = { "": 1, K: 1_000, M: 1_000_000, B: 1_000_000_000 };
const millionsFormat = new Intl.NumberFormat("en-US", {
  useGrouping: false,
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

function formatTokens(value) {
  const raw = String(value ?? "").trim();
  const match = raw.match(/^(\d[\d,\s]*(?:\.\d+)?)\s*([KMB]?)\s*(?:tokens?\s*)?([（(].*[）)])?$/i);
  if (!match) return raw || MISSING;
  const [, number, unit, note = ""] = match;
  const tokens = Number(number.replace(/[,\s]/g, "")) * tokensPerUnit[unit.toUpperCase()];
  return `${millionsFormat.format(tokens / tokensPerUnit.M)}M${note}`;
}

function formatDuration(variant) {
  const duration = String(variant.duration || "").trim() || MISSING;
  const note = String(variant.durationNote || "").trim();
  if (!note) return duration;
  return /[（(]/.test(duration) ? `${duration}，${note}` : `${duration}（${note}）`;
}

const cleanRel = (relative) => String(relative || "").split("?")[0].replace(/^\/+/, "");
const text = (value) => String(value ?? "").trim() || MISSING;

function encodePath(rel) {
  return cleanRel(rel).split("/").map(encodeURIComponent).join("/");
}

function getRemoteBases(override) {
  const custom = override || process.env.PROMPT_MATCH_ASSET_BASE || "";
  if (custom) {
    if (!custom.endsWith("/")) throw new Error("--base 需要以 / 结尾的 URL 前缀");
    return [custom];
  }
  return DEFAULT_REMOTE_BASES;
}

let cachedThumbsIndex = null;
const cachedThumbShards = new Map();

function loadThumbsIndex() {
  if (cachedThumbsIndex !== null) return cachedThumbsIndex;
  if (!existsSync(BUNDLED_THUMBS_INDEX)) {
    cachedThumbsIndex = {};
    return cachedThumbsIndex;
  }
  cachedThumbsIndex = JSON.parse(readFileSync(BUNDLED_THUMBS_INDEX, "utf8"));
  return cachedThumbsIndex;
}

function writeWithFallback(targetPath, buf, fallbackPath = "") {
  try {
    mkdirSync(path.dirname(targetPath), { recursive: true });
    writeFileSync(targetPath, buf);
    return targetPath;
  } catch (err) {
    if (!fallbackPath) throw err;
    mkdirSync(path.dirname(fallbackPath), { recursive: true });
    writeFileSync(fallbackPath, buf);
    return fallbackPath;
  }
}

function extractBundledThumb(relative) {
  const rel = cleanRel(relative);
  if (!rel) return "";
  const index = loadThumbsIndex();
  const shardName = index[rel];
  if (!shardName || !BUNDLED_THUMB_SHARDS.has(shardName)) return "";
  let shard = cachedThumbShards.get(shardName);
  if (!shard) {
    const shardPath = path.join(SKILL_DIR, "assets", shardName);
    if (!existsSync(shardPath)) return "";
    shard = JSON.parse(readFileSync(shardPath, "utf8"));
    cachedThumbShards.set(shardName, shard);
  }
  const b64 = shard[rel];
  if (!b64) return "";
  const buf = Buffer.from(b64, "base64");
  const dest = path.join(CACHE_DIR, rel);
  const fallback = path.join(FALLBACK_CACHE_DIR, rel);
  return writeWithFallback(dest, buf, fallback);
}

function existingLocalPath(relative) {
  const rel = cleanRel(relative);
  if (!rel) return "";
  if (hasLocalRepo()) {
    const repoPath = path.join(REPO_ROOT, rel);
    if (existsSync(repoPath)) return repoPath;
  }
  const cachePath = path.join(CACHE_DIR, rel);
  if (existsSync(cachePath)) return cachePath;
  const tmpCachePath = path.join(FALLBACK_CACHE_DIR, rel);
  if (existsSync(tmpCachePath)) return tmpCachePath;
  return "";
}

async function fetchToLocal(relative, targetPath, remoteBases, fallbackPath = "") {
  const rel = cleanRel(relative);
  const bases = Array.isArray(remoteBases) ? remoteBases : [remoteBases];
  const errors = [];
  for (const base of bases) {
    const url = `${base}${encodePath(rel)}`;
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(20_000) });
      if (!res.ok) {
        errors.push(`HTTP ${res.status} (${url})`);
        continue;
      }
      const buf = Buffer.from(await res.arrayBuffer());
      const savedPath = writeWithFallback(targetPath, buf, fallbackPath);
      return { targetPath: savedPath, bytes: buf.length, url };
    } catch (err) {
      errors.push(`${err.message} (${url})`);
    }
  }
  throw new Error(`全部镜像下载失败：${errors.join("；")}`);
}

function findWork(works, key) {
  const wanted = String(key ?? "").trim().toLowerCase();
  const exact = works.find((work) => work.id.toLowerCase() === wanted
    || work.routeId === key
    || work.variants.some((item) => (item.routeIds || []).includes(key)));
  if (exact) return exact;
  const near = works.filter((work) => work.id.toLowerCase().includes(wanted)).slice(0, 5);
  throw new Error(`没有 id 为「${key}」的作品。${near.length ? `相近的有：${near.map((work) => work.id).join("、")}` : "用 index 查看全部 id"}`);
}

function highlight(work) {
  return work.uniquePoint || orderedVariants(work).map((variant) => variant.uniquePoint).find(Boolean) || "";
}

const shortText = (work) => [work.title, work.subtitle, highlight(work)].filter(Boolean).join("｜");

function parseFlags(args) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--all" || arg === "--fetch-thumbs") {
      flags[arg.slice(2)] = true;
    } else if (arg === "--out-dir" || arg === "--base" || arg === "--variant") {
      if (!args[i + 1] || args[i + 1].startsWith("--")) throw new Error(`${arg} 缺少参数值`);
      flags[arg.slice(2)] = args[++i];
    } else if (arg.startsWith("--")) {
      throw new Error(`未知参数：${arg}`);
    } else {
      positional.push(arg);
    }
  }
  return { positional, flags };
}

function printIndex(works) {
  const variants = works.reduce((sum, work) => sum + work.variants.length, 0);
  console.log(`已实测 ${works.length} 件、${variants} 个版本。每行：id｜标题｜副标题｜看点`);
  for (const work of works) {
    console.log(`${work.id}｜${work.title}｜${work.subtitle}｜${highlight(work)}`);
  }
}

function printGrep(works, positional, flags) {
  const escape = (word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const patterns = positional
    .map((word) => word.trim()).filter(Boolean)
    .map((word) => ({ word, pattern: new RegExp(escape(word), "gi") }));
  if (!patterns.length) throw new Error("grep 至少要给一个词");

  const hits = [];
  for (const work of works) {
    const prompt = String(work.prompt || "");
    const short = shortText(work);
    const found = patterns.filter(({ pattern }) => pattern.test(short) || pattern.test(prompt));
    if (!found.length) continue;
    const inShort = found.some(({ pattern }) => pattern.test(short));
    const count = found.reduce((sum, { pattern }) => sum + (prompt.match(pattern) || []).length, 0);
    let snippet = "";
    if (!inShort) {
      const first = found.map(({ pattern }) => prompt.search(pattern)).filter((index) => index >= 0).sort((a, b) => a - b)[0];
      if (first !== undefined) {
        snippet = `…${prompt.slice(Math.max(0, first - 24), first + 40).replace(/\s+/g, " ")}…`;
      }
    }
    hits.push({ work, inShort, count, snippet });
  }
  hits.sort((a, b) => Number(b.inShort) - Number(a.inShort) || b.count - a.count);

  console.log(`「${patterns.map(({ word }) => word).join(" ")}」命中 ${hits.length} 件。每行：id｜标题｜副标题｜提示词命中次数｜上下文`);
  const listed = flags.all ? hits : hits.slice(0, GREP_LIMIT);
  for (const { work, count, snippet } of listed) {
    console.log(`${work.id}｜${work.title}｜${work.subtitle}｜提示词×${count}${snippet ? `｜${snippet}` : ""}`);
  }
  if (hits.length > listed.length) console.log(`还有 ${hits.length - listed.length} 件未列出，加 --all 查看。`);
}

async function printShow(works, keys, flags) {
  const remoteBases = getRemoteBases(flags.base);
  const localRepo = hasLocalRepo();
  const blocks = [];

  for (const key of keys) {
    const work = findWork(works, key);
    const point = highlight(work);
    const detail = point && point !== work.subtitle ? `${work.subtitle}。${point}` : work.subtitle;
    const rows = [];

    for (const variant of orderedVariants(work)) {
      const model = text(variant.model);
      const rel = cleanRel(variantThumb(work, variant));
      let thumbTarget = existingLocalPath(rel) || extractBundledThumb(rel);
      if (!thumbTarget && flags["fetch-thumbs"] && rel) {
        const dest = path.join(CACHE_DIR, rel);
        const fallback = path.join(FALLBACK_CACHE_DIR, rel);
        try {
          const saved = await fetchToLocal(rel, dest, remoteBases, fallback);
          thumbTarget = saved.targetPath;
        } catch (err) {
          console.error(`警告：缩略图下载失败（${rel}）：${err.message}`);
        }
      }
      if (!thumbTarget && rel) {
        thumbTarget = `${remoteBases[0]}${encodePath(rel)}`;
      }
      const thumbCell = thumbTarget ? `![${model}](${thumbTarget})` : MISSING;
      rows.push(`| ${thumbCell} | ${model} | ${text(variant.agent)} | ${formatDuration(variant)} | ${formatTokens(variant.tokens)} |`);
    }

    const catalogLink = localRepo
      ? `[目录页](${path.join(REPO_ROOT, "目录.html")}#${work.id})`
      : `[在线目录源码](${GITHUB_TREE_BASE}${encodePath(work.workDir || `works/${work.id}`)})`;

    blocks.push([
      `### ${work.title}`, "",
      detail, "",
      catalogLink, "",
      "| 缩略图 | 模型 | Agent | 耗时 | Token |",
      "| --- | --- | --- | --- | --- |",
      ...rows
    ].join("\n"));
  }
  console.log(blocks.join("\n\n"));
}

function printPrompt(works, key) {
  const work = findWork(works, key);
  const prompt = String(work.prompt || "");
  const longestRun = Math.max(2, ...(prompt.match(/`+/g) || []).map((run) => run.length));
  const fence = "`".repeat(longestRun + 1);
  const source = work.sourceLabel || work.source || MISSING;
  console.log([
    `### ${work.title} 的提示词`, "",
    `来源：${source}${work.sourceUrl ? `（${work.sourceUrl}）` : ""} · ${prompt.length} 字`, "",
    `${fence}text`, prompt, fence
  ].join("\n"));
}

function pickVariants(work, variantQuery) {
  const all = orderedVariants(work);
  if (!variantQuery) return all;
  const q = String(variantQuery).trim();
  if (/^\d+$/.test(q)) {
    const idx = Number(q) - 1;
    if (idx < 0 || idx >= all.length) throw new Error(`版本序号超出范围（1..${all.length}）：${q}`);
    return [all[idx]];
  }
  const lower = q.toLowerCase();
  const matched = all.filter((v) => text(v.model).toLowerCase().includes(lower) || text(v.agent).toLowerCase().includes(lower));
  if (!matched.length) throw new Error(`未找到匹配「${q}」的版本；可选：${all.map((v, i) => `${i + 1}:${text(v.model)}`).join("、")}`);
  return matched;
}

async function printCode(works, key, flags) {
  const work = findWork(works, key);
  const variants = pickVariants(work, flags.variant);
  const remoteBases = getRemoteBases(flags.base);
  const outDir = flags["out-dir"] ? path.resolve(flags["out-dir"]) : "";

  console.log(`### ${work.title} 的代码\n`);
  for (let i = 0; i < variants.length; i++) {
    const variant = variants[i];
    const rel = cleanRel(resolveAsset(work, variant.href));
    if (!rel) {
      console.log(`- ${text(variant.model)}（${text(variant.agent)}）：未记录源码路径`);
      continue;
    }

    const baseName = path.basename(rel);
    const localExisting = existingLocalPath(rel);
    const githubUrl = `${GITHUB_BLOB_BASE}${encodePath(rel)}`;

    if (outDir) {
      const targetName = variants.length > 1
        ? `${work.id}-${i + 1}-${baseName}`
        : `${work.id}-${baseName}`;
      const targetPath = path.join(outDir, targetName);
      if (existsSync(targetPath)) {
        throw new Error(`目标文件已存在，已停止写入以避免覆盖：${targetPath}`);
      }
      if (localExisting) {
        mkdirSync(outDir, { recursive: true });
        writeFileSync(targetPath, readFileSync(localExisting));
      } else {
        await fetchToLocal(rel, targetPath, remoteBases);
      }
      console.log(`- ${text(variant.model)}（${text(variant.agent)}）：已导出到 [${targetName}](${targetPath})（仓库：[${baseName}](${githubUrl})）`);
      continue;
    }

    if (localExisting) {
      console.log(`- ${text(variant.model)}（${text(variant.agent)}）：[${baseName}](${localExisting})`);
      continue;
    }

    const cacheTarget = path.join(CACHE_DIR, rel);
    const fallbackTarget = path.join(FALLBACK_CACHE_DIR, rel);
    try {
      const saved = await fetchToLocal(rel, cacheTarget, remoteBases, fallbackTarget);
      console.log(`- ${text(variant.model)}（${text(variant.agent)}）：已下载到 [${baseName}](${saved.targetPath})（仓库：[${baseName}](${githubUrl})）`);
    } catch (err) {
      console.log(`- ${text(variant.model)}（${text(variant.agent)}）：在线源码 [${baseName}](${githubUrl})（本地下载失败：${err.message}）`);
    }
  }
}

const COMMANDS = {
  index: { usage: "index", run: (works) => printIndex(works) },
  grep: { usage: "grep <词> [<词> …] [--all]", run: (works, pos, flags) => printGrep(works, pos, flags) },
  show: { usage: "show <作品id> [<作品id> …] [--fetch-thumbs] [--base <URL>]", needsTarget: true, run: (works, pos, flags) => printShow(works, pos, flags) },
  prompt: { usage: "prompt <作品id>", needsTarget: true, run: (works, pos) => printPrompt(works, pos[0]) },
  code: { usage: "code <作品id> [--out-dir <目录>] [--variant <序号或模型名>] [--base <URL>]", needsTarget: true, run: (works, pos, flags) => printCode(works, pos[0], flags) }
};

async function main() {
  const [name, ...rest] = process.argv.slice(2);
  const command = COMMANDS[name];
  if (!command) {
    console.log(`用法：catalog.js ${Object.values(COMMANDS).map((item) => item.usage).join(" | ")}`);
    process.exit(name ? 1 : 0);
  }
  const { positional, flags } = parseFlags(rest);
  if (command.needsTarget && !positional.length) throw new Error(`${name} 至少要给一个作品 id`);
  await command.run(loadWorks(), positional, flags);
}

main().catch((error) => {
  console.error(`catalog.js：${error.message}`);
  process.exit(1);
});
