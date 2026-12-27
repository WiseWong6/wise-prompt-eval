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
  for (const [i, p] of images.entries()) {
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

test("photo and Skill runs keep the source, actual input and output distinct", () => {
  const runs = images.slice(60, 77);
  assert.equal(runs.length, 17);
  assert.doesNotMatch(data, /xsec_token|xsec_source|Downloads\//i);
  const split = runs.filter(p => p.slide);
  assert.deepEqual(Array.from(split, p => p.slide), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.equal(new Set(split.map(p => p.prompt)).size, 1);
  for (const key of ["inputSha256", "sourceSha256"]) assert.equal(new Set(split.map(p => p[key])).size, 9);
  for (const p of split) {
    assert.equal(p.width * 4, p.height * 3);
    assert.equal(p.referenceRole, "example");
    assert.match(p.sourceLabel, /一闪一闪亮晶晶/);
    assert.equal(p.license, "未注明许可");
    assert.equal(p.inputNote.includes("上半幅"), p.slide === 3 || p.slide === 6);
  }
  const skills = runs.filter(p => p.sourceKind === "skill");
  assert.equal(skills.length, 2);
  assert.equal(skills[0].inputSha256, skills[1].inputSha256);
  assert.equal(skills[0].inputSha256, split[3].inputSha256);
  for (const p of runs) {
    if (p.inputNote) {
      assert.match(p.inputSha256, /^[a-f0-9]{64}$/);
      assert.notEqual(p.inputSha256, p.sha256);
      assert.equal(p.referenceRole === "input", p.inputSha256 === p.sourceSha256);
    }
    if (p.license === "MIT") {
      assert.match(p.translation, /[\u3400-\u9fff]/);
      assert.match(p.licenseUrl, /\/LICENSE$/);
    }
  }
  const license = read("images/MIT.txt").toString();
  for (const name of ["Wise Wong", "LiamGvchi", "Studio Sophie", "Paper Signal contributors", "Jerry"]) {
    assert.ok(license.includes("Copyright (c) 2026 " + name));
  }
});

test("the seven photo retests preserve separate inputs, attribution and production method", () => {
  const runs = images.slice(77, 84);
  assert.deepEqual(Array.from(runs, p => p.sourceKind),
    ["skill", "prompt", "skill", "skill", "prompt", "skill", "prompt"]);
  assert.equal(new Set(runs.map(p => p.inputSha256)).size, 7);
  for (const p of runs) {
    assert.equal(p.referenceRole, "input");
    assert.equal(p.inputSha256, p.sourceSha256);
    assert.ok(p.inputNote && p.sourceLabel && !p.sample && !p.archiveOnly);
    if (p.license === "MIT") assert.match(p.licenseUrl, /\/LICENSE$/);
  }
  assert.equal(runs[0].method, "GPT Image + 脚本排版");
  assert.match(runs[0].generationSha256, /^[a-f0-9]{64}$/);
  assert.notEqual(runs[0].generationSha256, runs[0].sha256);
  assert.equal(runs[0].width * 16, runs[0].height * 9);
  for (const text of [runs[4].prompt, runs[4].translation]) {
    assert.match(text, /CHONGQING[\s\S]*06 JUL 2023/);
    assert.doesNotMatch(text, /\{[^}]+\}/);
  }
  const context = { window: { CITY_COLLECTION_IMAGES: images } };
  vm.runInNewContext(read("collection/image-series.js").toString(), context);
  const groups = context.window.CITY_IMAGE_GROUPS;
  const start = groups.findIndex(g => g.id === "paper-signal") + 1;
  assert.deepEqual(Array.from(groups.slice(start, start + 7), g => [g.members[0].id, g.workflow]),
    Array.from(runs, p => [p.id, p.sourceKind === "skill"]));
});

test("the structural drawings and double-sided postcards have two independent gallery cards", () => {
  const context = { window: { CITY_COLLECTION_IMAGES: images } };
  vm.runInNewContext(read("collection/image-series.js").toString(), context);
  const groups = context.window.CITY_IMAGE_GROUPS;
  const drawings = groups.find(g => g.id === "poster-85");
  const cards = groups.find(g => g.id === "poster-87");
  assert.deepEqual(Array.from(drawings.members.slice(0, 2), p => p.id), ["poster-85", "poster-86"]);
  assert.deepEqual(Array.from(cards.members.slice(0, 3), p => p.id), ["poster-87", "poster-88", "poster-89"]);
  assert.equal(drawings.workflow, false);
  assert.equal(cards.workflow, true);
  assert.equal(drawings.match("摩天轮").id, "poster-86");
  assert.equal(cards.match("孤树").id, "poster-88");
  const [tower, wheel, lake, tree, back] = images.slice(84, 89);
  assert.equal(tower.prompt, wheel.prompt);
  assert.equal(tower.sourceUrl, wheel.sourceUrl);
  for (const item of [tower, wheel, lake, tree, back]) {
    assert.equal(item.referenceRole, "input");
    assert.equal(item.inputSha256, item.sourceSha256);
    assert.ok(!item.archiveOnly && !item.sample);
    assert.equal(item.width * (item.sourceKind === "prompt" ? 4 : 3),
      item.height * (item.sourceKind === "prompt" ? 3 : 2));
  }
  for (const front of [lake, tree]) {
    assert.match(front.generationSha256, /^[a-f0-9]{64}$/);
    assert.notEqual(front.generationSha256, front.sha256);
    assert.equal(front.sourceUrl, back.sourceUrl);
    assert.equal(front.license, "MIT");
  }
  assert.equal(back.inputSha256, lake.generationSha256);
  assert.match(read("images/MIT.txt").toString(), /Copyright \(c\) 2026 Enbozhao/);
});

test("image opens first with a compact source, model and optional prompt", () => {
  const html = read("目录.html").toString();
  assert.match(html, /<html[^>]*data-section="image"/);
  assert.deepEqual([...html.matchAll(/<button[^>]+data-kind="(\w+)"/g)].map((m) => m[1]),
    ["image", "miniature", "video"]);
  const panel = html.split('id="image-view"')[1].split("</aside>")[0];
  assert.match(panel, /image-compare" class="pane-action"[^>]*对照样张/);
  assert.match(panel, /class="inspector"[\s\S]+image-title[\s\S]+class="facts"[\s\S]+来源[\s\S]+id="image-model"[\s\S]+id="image-members"[\s\S]+提示词/);
  assert.doesNotMatch(panel, /版本对照|version-matrix|来源样张|<details/);
  const image = read("collection/image-view.js").toString();
  assert.doesNotMatch(panel, /model-table|模型对照|推理强度|Token|耗时/);
  assert.doesNotMatch(image, /createModelTable|durationMs|tokens:|inputNote|licenseUrl/);
  assert.match(image, /active\.workflow \|\| !current\.prompt/);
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
    assert.equal(work.archiveOnly, p.archiveOnly);
    for (const key of ["id", "prompt", "sourceUrl", "license", "sha256", "translation", "referenceSize", "inputSha256", "inputNote", "sourceKind", "referenceRole"]) assert.equal(work[key], p[key]);
    const expectedVariants = Array.isArray(p.variants) && p.variants.length ? p.variants : [{ model: p.model }];
    assert.equal(work.variants.length, expectedVariants.length);
    assert.deepEqual(work.variants.map((v) => v.model), Array.from(expectedVariants, (v) => v.model));
  }
});

test("the gallery excludes archived runs and groups the published prompts and workflows", () => {
  const code = read("collection/image-series.js").toString();
  assert.doesNotMatch(code, /xsec_token|xsec_source|Downloads|\/Users\//i);
  vm.runInNewContext(code, sandbox);
  const groups = sandbox.window.CITY_IMAGE_GROUPS;
  const all = groups.flatMap(group => group.members);
  const find = id => groups.find(group => group.id === id);
  assert.equal(new Set(groups.map(g => g.id)).size, groups.length);
  assert.equal(new Set(all.map(p => p.id)).size, all.length);
  assert.equal(new Set(all.map(p => p.sha256)).size, all.length);
  const published = images.filter(p => !p.archiveOnly);
  assert.deepEqual(Array.from(images.slice(0, 60).filter(p => !p.archiveOnly), p => p.id.slice(7)),
    "01 14 15 16 17 18 19 26 30 31 32 34 42 45 46 48 50 51 52 53 56 57 58".split(" "));
  assert.deepEqual(new Set(all.filter(p => !p.sample)), new Set(published));
  assert.ok(images.slice(60, 77).every(item => all.includes(item)));
  const zine = find("gc-minimal-zine-poster");
  assert.equal(zine.sourceLabel, "LiamGvchi · gc-minimal-zine-poster");
  assert.equal(zine.workflow, true);
  assert.equal(zine.match("gcminimal").id, "zine-01");
  assert.equal(zine.match("月亮怕黑").id, "zine-07");
  assert.equal(zine.match("夜信号").id, "poster-62");
  assert.deepEqual(Array.from(zine.members.slice(0, 8), p => p.id),
    ["zine-01", "zine-02", "zine-03", "zine-04", "zine-05", "zine-06", "zine-07", "poster-62"]);
  assert.ok(zine.members.slice(0, 7).every(p => p.sample && p.width === 971 && p.height === 1619));
  assert.equal(zine.members[7], images[61]);
  assert.equal(find("blue-poster").match("blueposter").id, "blue-01");
  const split = find("photo-geometry");
  assert.ok(!split.workflow);
  assert.equal(split.match("窗边的猫").id, "poster-68");
  assert.equal(split.match("poster-66").id, "poster-66");
  assert.equal(new Set(split.members.map(p => p.prompt)).size, 1);
  assert.deepEqual(Array.from(split.members.slice(0, 9), p => p.slide), [1,2,3,4,5,6,7,8,9]);
  for (const [id, size] of Object.entries({
    "blue-poster": 11, "travel-memory-sticker-card": 5, "memory-fragment-posters": 20,
    "collage-poster-skill": 3, "paper-signal": 2
  })) {
    assert.equal(find(id).workflow, true);
    assert.ok(find(id).members.length >= size);
  }
  const samples = all.filter(item => item.sample);
  assert.ok(samples.length >= 42);
  for (const item of samples) {
    assert.equal(item.durationMs, undefined);
    assert.equal(item.original, undefined);
    assert.equal(item.prompt, undefined);
    assert.match(item.sourceUrl, /^https:\/\/github\.com\//);
    assert.equal(read(item.thumb).toString("ascii", 8, 12), "WEBP");
    const files = [[item.preview, item.sha256]];
    if (item.reference) files.push([item.reference, item.sourceSha256]);
    for (const [file, digest] of files) {
      const bytes = read(file);
      assert.equal(bytes.toString("ascii", 8, 12), "WEBP");
      assert.equal(createHash("sha256").update(bytes).digest("hex"), digest);
    }
  }
  assert.ok(find("memory-fragment-posters").members.every(item => item.method === "原照裁切" && !item.model));
  assert.ok(find("blue-poster").members.every(item => item.reference && item.referenceSize));
});

test("new repeated prompts group automatically and distinct source records survive", () => {
  const copy = { ...images[0], id: "new-poster", title: "新一张", prompt: images[0].prompt + "  " };
  const local = { window: { CITY_COLLECTION_IMAGES: [...images, copy] } };
  vm.runInNewContext(read("collection/image-series.js").toString(), local);
  const group = local.window.CITY_IMAGE_GROUPS.find(group => group.id === images[0].id);
  assert.equal(group.members.at(-1), copy);
  assert.equal(group.match(copy.title), copy);
});

test("the torn-paper study and the two Chongqing edits keep their selected renders and inputs", () => {
  const context = { window: { CITY_COLLECTION_IMAGES: images } };
  vm.runInNewContext(read("collection/image-series.js").toString(), context);
  const picks = [
    ["poster-90", "纸艺拼贴", "7086eadb90fdd65dc30afd58638b8f2783f09d5bb2cf3672d63565708fcdf1f5"],
    ["poster-91", "城市黑金", "77a34c5cee4926b3d528b524dcde85acf9373d36375ea6a12d02a3549818b230"],
    ["poster-92", "蓝调时刻", "6f79307fad629d805b5ef05e3da0f3951ec227da6f0732ee1a28ee60bda2dc55"]
  ];
  const [paper, gold, blue] = picks.map(([id, query, digest]) => {
    const group = context.window.CITY_IMAGE_GROUPS.find(g => g.id === id);
    const item = group.match(query);
    assert.equal(item.id, id);
    assert.equal(item.sha256, digest);
    assert.equal(item.referenceRole, "input");
    assert.equal(createHash("sha256").update(read(item.reference)).digest("hex"), item.inputSha256);
    assert.equal(group.workflow, id === "poster-90");
    if (!group.workflow) assert.match(item.translation, /重庆/);
    return item;
  });
  assert.equal(paper.sourceUrl, "https://github.com/saakuu/eumenes-photo-collage-v2");
  // These edits used the published WebP references, not the full camera files.
  assert.deepEqual(read(paper.reference), read("images/poster-84/reference.webp"));
  assert.deepEqual(read(gold.reference), read("images/poster-82/reference.webp"));
  assert.equal(gold.inputSha256, blue.inputSha256);
  assert.notEqual(gold.prompt, blue.prompt);
});

test("all comparison entries carry verified GPT Image and Nano Banana variants", () => {
  const published = images.filter((p) => !p.archiveOnly);
  const singles = published.filter(p => !p.variants);
  assert.deepEqual(Array.from(singles, p => p.id), ["poster-90", "poster-91", "poster-92"]);
  const paired = published.filter(p => p.variants);
  assert.ok(paired.length >= 52);
  const hashes = new Set();
  for (const p of paired) {
    assert.ok(Array.isArray(p.variants) && p.variants.length >= 2, "missing variants on " + p.id);
    const gpt = p.variants.find((v) => v.id === "gpt-image");
    const nb = p.variants.find((v) => v.id === "nano-banana");
    assert.ok(gpt && nb, "missing gpt-image or nano-banana variant on " + p.id);
    assert.equal(gpt.sha256, p.sha256);
    assert.equal(nb.model, "Nano Banana");
    assert.equal(nb.agent, "Antigravity");
    assert.ok(nb.width > 0 && nb.height > 0 && nb.durationMs > 0);
    assert.ok(!hashes.has(nb.sha256), "duplicate Nano Banana sha256 on " + p.id);
    hashes.add(nb.sha256);
    assert.notEqual(nb.sha256, gpt.sha256);
    const origBytes = read(nb.original);
    assert.equal(createHash("sha256").update(origBytes).digest("hex"), nb.sha256);
    for (const key of ["thumb", "preview"]) {
      const bytes = read(nb[key]);
      assert.equal(bytes.toString("ascii", 8, 12), "WEBP", nb[key]);
    }
  }
  const context = { window: { CITY_COLLECTION_IMAGES: images } };
  vm.runInNewContext(read("collection/image-series.js").toString(), context);
  const models = new Set(context.window.CITY_IMAGE_GROUPS.flatMap((g) => (g.variants || []).map((v) => v.model)));
  assert.ok(models.has("GPT Image") && models.has("Nano Banana"));
});
