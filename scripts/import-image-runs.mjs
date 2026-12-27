// node scripts/import-image-runs.mjs <reviewed local batch> [preview root]
import assert from "node:assert/strict";
import { readFileSync as read } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { publishImages, sha } from "./image-catalog.mjs";

const [run, preview] = process.argv.slice(2);
if (!run) throw new Error("需要含 batch.json 和 verified.json 的本地目录");
const dest = preview ? resolve(preview) : fileURLToPath(new URL("../", import.meta.url));
const json = file => JSON.parse(read(join(run, file), "utf8"));
const proofs = json("verified.json");
const notices = new Set();
const seen = new Set();
const rows = json("batch.json").map(row => {
  const { id, key, category, translation, sourceKind, sourceLabel, sourceUrl, license, licenseUrl,
    inputNote, inputUrl, referenceRole, referenceSize, sourceSha256, slide } = row;
  assert.match(key, /^[a-z0-9-]+$/);
  assert.match(id, /^poster-\d{2,}$/);
  const job = json(key + "/record.json");
  const proof = proofs[key];
  assert.equal(job.id, key);
  assert.equal(job.tool, "Codex imagegen");
  assert.equal(proof.status, "completed");
  assert.ok(proof.generationId && !seen.has(proof.generationId));
  seen.add(proof.generationId);
  const { title, prompt } = job;
  assert.ok(title && category && sourceLabel && prompt && license);
  assert.ok(["skill", "prompt"].includes(sourceKind));
  assert.equal(prompt, job.args.prompt);
  assert.equal(prompt, proof.prompt);
  assert.deepEqual(job.args.referenced_image_paths ?? [], proof.inputImages);
  const inputs = job.input ? [job.input, ...(job.extraInputs ?? [])] : [];
  assert.deepEqual(inputs, proof.inputImages);
  const files = job.input ? [proof, ...(proof.extraInputs ?? [])] : [];
  assert.equal(files.length, inputs.length);
  if (job.input) {
    assert.ok(inputNote);
    for (const file of files) {
      assert.equal(sha(read(join(run, file.localInput))), file.inputSha256);
    }
  }
  assert.ok(["input", "example"].includes(referenceRole));
  // A correction may take the earlier rendering first, then the original photo.
  const inputSha256 = files[row.photoIndex ?? 0]?.inputSha256;
  if (referenceRole === "input") {
    assert.ok(inputSha256);
    assert.equal(sourceSha256, inputSha256);
  }
  else assert.notEqual(sourceSha256, proof.inputSha256);
  assert.match(referenceSize, /^[1-9]\d* × [1-9]\d*$/);
  for (const url of [sourceUrl, licenseUrl, ...(inputUrl ? [inputUrl] : [])]) assert.match(url, /^https:\/\//);
  if (license === "MIT") notices.add(row.notice);
  const raw = join(run, key, "result.png");
  const generated = read(raw);
  assert.equal(sha(generated), proof.sha256);
  assert.equal(generated.subarray(1, 4).toString(), "PNG");
  assert.ok(generated.subarray(0, 65536).includes("gpt-image"));
  const composed = row.composed === true;
  assert.equal(composed, Boolean(proof.finalSha256));
  if (composed) assert.equal(sourceKind, "skill");
  const png = composed ? join(run, key, "poster.png") : raw;
  const data = composed ? read(png) : generated;
  assert.equal(data.subarray(1, 4).toString(), "PNG");
  const width = data.readUInt32BE(16), height = data.readUInt32BE(20);
  const durationMs = Date.parse(job.ended) - Date.parse(job.started);
  assert.ok(width && height && durationMs > 0);
  const dir = "images/" + id + "/";
  const item = {
    id, title, category, prompt, translation, sourceKind, sourceLabel, sourceUrl, license, licenseUrl,
    referenceRole, slide, inputNote, inputUrl, inputSha256,
    ...(composed ? { method: "GPT Image + 脚本排版", generationSha256: proof.sha256 } : {}),
    agent: "Codex", model: "gpt-image", width, height, durationMs, generatedAt: job.ended,
    thumb: dir + "thumb.webp", preview: dir + "preview.webp", original: dir + "result.png",
    reference: dir + "reference.webp", referenceSize, sha256: proof.finalSha256 ?? proof.sha256, sourceSha256
  };
  return { item, png, source: join(run, row.reference) };
});
assert.ok(rows.length);
publishImages(dest, rows, notices);
console.log(`已核对并接入 ${rows.length} 条独立图像记录。`);
