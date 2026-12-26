import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const read = (rel) => readFileSync(new URL("../" + rel, import.meta.url));
const sandbox = { window: {} };
const data = read("collection/images.js").toString();
vm.runInNewContext(data, sandbox);
const images = sandbox.window.CITY_COLLECTION_IMAGES;

test("each archived poster has one distinct, identified result and a licensed source", () => {
  assert.doesNotMatch(data, /\/Users\/|\.codex\/|generationId|thread_id|runs\//);
  const initial = images.slice(0, 60);
  assert.equal(initial.length, 60);
  assert.equal(new Set(initial.map((p) => p.category)).size, 23);
  assert.equal(initial.filter((p) => p.license === "CC0").length, 54);
  assert.equal(initial.filter((p) => p.license === "MIT").length, 6);
  assert.equal(new Set(images.map((p) => p.sha256)).size, images.length);
  assert.equal(new Set(images.map((p) => p.id)).size, images.length);
  assert.match(read("images/MIT.txt").toString(), /MIT License[\s\S]*Copyright[\s\S]*THE SOFTWARE IS PROVIDED/);
  for (const [i, p] of initial.entries()) {
    assert.equal(p.id, "poster-" + String(i + 1).padStart(2, "0"));
    assert.equal(p.model, "gpt-image");
    assert.equal(p.agent, "Codex");
    assert.match(p.prompt, /\S/);
    if (p.license === "CC0") assert.match(p.translation, /[\u3400-\u9fff]/);
    assert.ok(p.durationMs > 0 && Number.isFinite(Date.parse(p.generatedAt)));
    assert.match(p.sourceUrl, /^https:\/\//);
    assert.match(p.licenseUrl, /^https:\/\//);
    assert.match(p.sourceSha256, /^[a-f0-9]{64}$/);
    assert.match(p.referenceSize, /^[1-9]\d* × [1-9]\d*$/);
    assert.notEqual(p.sourceSha256, p.sha256);
    const png = read(p.original);
    assert.equal(createHash("sha256").update(png).digest("hex"), p.sha256);
    assert.equal(png.readUInt32BE(16), p.width);
    assert.equal(png.readUInt32BE(20), p.height);
    for (const key of ["reference", "thumb", "preview"]) {
      const bytes = read(p[key]);
      assert.equal(bytes.toString("ascii", 8, 12), "WEBP", p[key]);
    }
  }
});

test("image opens first and uses the miniature model table without a sample column or audit notes", () => {
  const html = read("目录.html").toString();
  assert.match(html, /<html[^>]*data-section="image"/);
  assert.deepEqual([...html.matchAll(/<button[^>]+data-kind="(\w+)"/g)].map((m) => m[1]),
    ["image", "miniature", "video"]);
  const panel = html.split('id="image-view"')[1].split("</aside>")[0];
  assert.match(panel, /image-compare" class="pane-action"[^>]*对照样张/);
  assert.match(panel, /class="inspector"[\s\S]+image-title[\s\S]+class="facts"[\s\S]+来源[\s\S]+模型对照[\s\S]+class="model-table"[\s\S]+提示词/);
  assert.doesNotMatch(panel, /版本对照|version-matrix|来源样张|<details/);
  const image = read("collection/image-view.js").toString();
  assert.match(image, /window\.createModelTable\(\$\("#image-model-table-body"\)/);
  assert.doesNotMatch(image, /createVersionTable|image-record|复测与用量说明|sha256|requestedModel/);
  const shared = read("collection/collection.js").toString();
  assert.match(shared, /createModelTable\(modelTableBody, MODEL_CHECKBOX_NAME/);
  assert.match(shared, /table\.tHead\.cloneNode\(true\)/);
  assert.match(read("collection/video-view.js").toString(), /window\.createVersionTable\(/);
});

test("the offline prompt matcher preserves original language, tool family and license", () => {
  const bundled = JSON.parse(read("skills/prompt-match/assets/catalog.json"));
  const matched = bundled.works.filter((work) => work.kind === "image");
  assert.equal(matched.length, images.length);
  assert.equal(bundled.workCount, bundled.works.length);
  assert.equal(bundled.variantCount, bundled.works.reduce((sum, work) => sum + work.variants.length, 0));
  assert.deepEqual(read("images/MIT.txt"), read("skills/prompt-match/assets/poster-MIT.txt"));
  for (const [i, p] of images.entries()) {
    const work = matched[i];
    for (const key of ["id", "prompt", "sourceUrl", "license", "sha256", "translation", "referenceSize"]) assert.equal(work[key], p[key]);
    assert.equal(work.variants.length, 1);
    assert.equal(work.variants[0].model, p.model);
  }
});
