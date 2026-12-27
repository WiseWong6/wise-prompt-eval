// Import a verified text-to-image run without copying local paths, session IDs or logs.
// node scripts/build-image-catalog.mjs <poster archive> <run directory> [preview root]
import { readFileSync as read } from "node:fs";
import { publishImages, sha } from "./image-catalog.mjs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const [archive, run, preview] = process.argv.slice(2);
if (!archive || !run) throw new Error("需要海报素材目录与复测记录目录");
const root = fileURLToPath(new URL("../", import.meta.url));
const dest = preview ? resolve(preview) : root;
const records = JSON.parse(read(join(run, "verified.json"), "utf8"));
const original = JSON.parse(read(join(archive, "素材清单.json"), "utf8"));
const seen = new Set();
let terms;

function promptOf(text, license) {
  if (license === "MIT") {
    const prompt = text.split("作者公开的中文提示词：\n")[1].split("\n\n来源备注：")[0].trim();
    const notice = text.slice(text.indexOf("MIT License")).trim();
    assert.ok(notice.startsWith("MIT License") && notice.includes("Copyright (c)"));
    terms ??= notice;
    assert.equal(terms, notice);
    return { prompt };
  }
  assert.equal(license, "CC0");
  const [head, content] = text.split(/\n\n原[始文]提示词：\n/);
  const prompt = content.split(/\n\n(?:图片)?来源：/)[0].trim();
  const translation = head.split("：\n")[1].trim();
  assert.ok(translation && !/https?:/.test(prompt));
  return { prompt, translation };
}

const rows = [];
for (const row of original) {
  const number = row.图片.match(/^图片\/(\d{2})_/)[1];
  const id = "poster-" + number;
  const dir = join(run, number);
  const evidence = records[number];
  if (!evidence && preview && dest !== root) continue;
  assert.ok(evidence, "缺复测凭据 " + id);
  assert.ok(evidence.generationId && !seen.has(evidence.generationId), "缺失或重复生成记录 " + id);
  seen.add(evidence.generationId);
  const job = JSON.parse(read(join(dir, "record.json"), "utf8"));
  const source = join(archive, row.图片);
  assert.equal(sha(read(source)), row.sha256);
  const text = read(join(archive, row.提示词), "utf8").replace(/\r\n/g, "\n");
  const license = row.许可简称;
  const { prompt, translation } = promptOf(text, license);
  assert.equal(job.number, Number(number));
  assert.equal(row.名称, job.name);
  assert.equal(prompt, job.prompt);
  assert.equal(prompt, evidence.prompt);
  assert.deepEqual(job.references, []);
  assert.equal(evidence.status, "completed");
  const file = join(dir, "result.png");
  const png = read(file);
  assert.equal(sha(png), evidence.sha256);
  assert.equal(png.subarray(1, 4).toString(), "PNG");
  assert.ok(png.subarray(0, 65536).includes("gpt-image"), "原图未披露相同的工具系列 " + id);
  const width = png.readUInt32BE(16);
  const height = png.readUInt32BE(20);
  const durationMs = Date.parse(job.ended) - Date.parse(job.started);
  assert.ok(width && height && durationMs > 0 && /^https:\/\//.test(row.来源));
  rows.push({ source, png: file, item: {
    id, title: row.名称, category: row.分类, prompt, translation,
    sourceLabel: license === "MIT" ? row.作者 : row.作者 === "system" ? "Poster.sh" : row.作者 + " · Poster.sh",
    sourceUrl: row.来源, license,
    licenseUrl: row.许可, agent: "Codex", model: "gpt-image", requestedModel: "GPT Image 2.6",
    width, height, durationMs, generatedAt: job.ended,
    thumb: `images/${id}/thumb.webp`, preview: `images/${id}/preview.webp`,
    original: `images/${id}/result.png`, reference: `images/${id}/reference.webp`,
    referenceSize: row.尺寸,
    sha256: evidence.sha256, sourceSha256: row.sha256
  } });
}

assert.ok(rows.length && terms);
if (dest === root) assert.equal(rows.length, original.length);
publishImages(dest, rows, [terms]);
console.log(`已核对 ${rows.length} 条提示词、独立生成编号和图片校验值。`);
