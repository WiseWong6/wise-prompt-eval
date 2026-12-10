/**
 * 生成 gemini × minimax 同场景对比片的 HyperFrames 工程（index.html + 五个分镜合成）。
 *
 * 标签数据来自 collection/collection.js 的实测值（模型、耗时、Token），
 * 标签用深色还是浅色字由每个片段左上角标签区的实测亮度决定，不靠肉眼猜。
 *
 * 用法：node scripts/build-compare-showreel.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { SCENES, SCENE_GROUPS, CLIP_WIDTH, CLIP_HEIGHT } from './compare-pages.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PROJECT = path.join(REPO_ROOT, 'showreel-gemini-x-minimax-3x4');
const arg = (name, fallback) => {
  const hit = process.argv.find((a) => a.startsWith('--' + name + '='));
  return hit ? hit.slice(name.length + 3) : fallback;
};
// 默认版式2880×3840；源片段始终为单侧2880×1920。标签亮度先归一到1080×720测量。
// --out 可选择输出工程目录。主工程直接使用交付4K版式。
const SCALE = Number(arg('scale', String(8 / 3)));
if (!(SCALE >= 0.5 && SCALE <= 8)) throw new Error('--scale 需在 0.5–8 之间');
const OUT_DIR = path.resolve(REPO_ROOT, arg('out', 'showreel-gemini-x-minimax-3x4'));
const px = (v) => Math.round(v * SCALE);
const CLIP_W = CLIP_WIDTH, CLIP_H = CLIP_HEIGHT;                    // 片段本身的规格
const W = px(1080), H = px(1440), PANEL_H = px(720);  // 版式尺寸
const TAG_BOX = { x: 32, y: 24, w: 380, h: 96 };      // 片段坐标系：量标签区亮度用
const TAG_POS = { x: px(TAG_BOX.x), y: px(TAG_BOX.y) }; // 版式坐标系：标签落位
const FONT_MODEL = px(30), FONT_META = px(28);

// 模型 / 耗时 / Token：collection/collection.js 中各变体的实测值，Token 统一保留两位小数
const formatDuration = value => {
  const h = Number(value.match(/(\d+)\s*小时/)?.[1] || 0);
  const m = Number(value.match(/(\d+)\s*分/)?.[1] || 0);
  const sec = Number(value.match(/(\d+)\s*秒/)?.[1] || 0);
  return (h * 60 + m) + 'm ' + String(sec).padStart(2, '0') + 's';
};
const formatTokens = value => {
  const match = String(value).replaceAll(',', '').match(/^(\d+(?:\.\d+)?)\s*([KMB])?/i);
  if (!match) throw new Error('无效 Token 数据：' + value);
  const n = Number(match[1]) * ({K:1e3,M:1e6,B:1e9}[match[2]?.toUpperCase()] || 1);
  return (n / 1e6).toFixed(2) + 'M';
};
const PAIRS = SCENES.map(scene => ({ scene: scene.id, frames: scene.frames, duration: scene.duration,
  gemini: [scene.gemini.model, formatDuration(scene.gemini.duration), formatTokens(scene.gemini.tokens)],
  minimax: [scene.minimax.model, formatDuration(scene.minimax.duration), formatTokens(scene.minimax.tokens)],
}));
const GROUPS = SCENE_GROUPS.map(group => ({
  id: group.id, pairs: group.scenes.map(scene => PAIRS.find(pair => pair.scene === scene.id)),
}));

// 量出片段左上角标签区的平均亮度与起伏，决定字色和角部柔光强度。
// 镜头在动，标签区底下的画面会变：取前中后三帧一起量。
function measureLabel(clip, duration) {
  const samples = [];
  for (const at of [0.4, duration / 2, duration - 0.4].map(t => String(t))) {
    const out = spawnSync('ffmpeg', ['-v', 'error', '-ss', at, '-i', clip,
      '-vf', 'scale=1080:720:flags=area,crop=' + TAG_BOX.w + ':' + TAG_BOX.h + ':' + TAG_BOX.x + ':' + TAG_BOX.y + ',format=gray,scale=32:8:flags=area',
      '-frames:v', '1', '-f', 'rawvideo', '-'], { maxBuffer: 1 << 20 }).stdout;
    if (!out || out.length !== 256) throw new Error('无法量取标签区亮度：' + clip + ' @' + at);
    samples.push(out);
  }
  const n = samples.length * 256;
  let sum = 0;
  for (const s of samples) for (const v of s) sum += v;
  const mean = sum / n;
  let sq = 0;
  for (const s of samples) for (const v of s) sq += (v - mean) * (v - mean);
  const sd = Math.sqrt(sq / n);
  const light = mean <= 145; // 画面偏暗 → 用浅色字
  const scrim = light
    ? Math.min(0.56, 0.3 + sd / 255 * 0.85)
    : Math.min(0.45, 0.18 + sd / 255 * 0.75);
  return { mean: +mean.toFixed(1), sd: +sd.toFixed(1), ink: light ? 'ink-light' : 'ink-dark', scrim: +scrim.toFixed(3) };
}

function probeClip(clip) {
  const out = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-count_frames',
    '-show_entries', 'stream=width,height,r_frame_rate,nb_read_frames', '-of', 'csv=p=0', clip]).stdout.toString().trim();
  const [w, h, rate, frames] = out.split(',');
  return { w: Number(w), h: Number(h), rate, frames: Number(frames) };
}

const tagHtml = (id, side, data, ink, scrim) => `
        <div class="scrim ${ink === 'ink-light' ? 'scrim-black' : 'scrim-white'}" style="--scrim: ${scrim}"></div>
        <div id="${id}" class="tag ${ink}">
          <div class="tag-model">${data[0]}</div>
          <div class="tag-meta">${data[1]} · ${data[2]}</div>
        </div>`;

const style = (rootId) => `
    @font-face {
      font-family: "CompareSans";
      src: url("assets/fonts/SourceHanSansSC-Medium.otf") format("opentype");
      font-weight: 500;
      font-style: normal;
    }
    @font-face {
      font-family: "CompareSans";
      src: url("assets/fonts/SourceHanSansSC-Regular.otf") format("opentype");
      font-weight: 400;
      font-style: normal;
    }
    #${rootId} {
      position: absolute;
      inset: 0;
      overflow: hidden;
      /* 根节点保持透明：分镜合成交界处新合成淡入时，旧合成要能透出来，否则会闪一段黑 */
      background: transparent;
      font-family: "CompareSans", sans-serif;
    }
    .pair {
      position: absolute;
      inset: 0;
      opacity: 0;
    }
    .panel {
      position: absolute;
      left: 0;
      width: ${W}px;
      height: ${PANEL_H}px;
      overflow: hidden;
      background: #0b0c10;
    }
    .panel-top { top: 0; }
    .panel-bot { top: ${PANEL_H}px; }
    .panel video {
      width: 100%;
      height: 100%;
      object-fit: contain;
      display: block;
    }
    /* 角部柔光：只在标签所在一角渐隐，不做底板、不压画面主体 */
    .scrim {
      position: absolute;
      left: 0;
      top: 0;
      width: ${px(540)}px;
      height: ${px(210)}px;
      pointer-events: none;
    }
    .scrim-black {
      background: radial-gradient(120% 120% at 0% 0%, rgba(0, 0, 0, var(--scrim)) 0%, rgba(0, 0, 0, 0) 70%);
    }
    .scrim-white {
      background: radial-gradient(120% 120% at 0% 0%, rgba(255, 255, 255, var(--scrim)) 0%, rgba(255, 255, 255, 0) 70%);
    }
    .ink-light .tag-model, .ink-light .tag-meta { color: rgba(248, 246, 241, 0.96); }
    .ink-dark .tag-model, .ink-dark .tag-meta { color: rgba(16, 18, 22, 0.92); }
    .tag {
      position: absolute;
      left: ${TAG_POS.x}px;
      top: ${TAG_POS.y}px;
      z-index: 4;
      white-space: nowrap;
    }
    .tag-model {
      font-weight: 500;
      font-size: ${FONT_MODEL}px;
      line-height: 1.12;
      letter-spacing: 0.01em;
    }
    .tag-meta {
      margin-top: ${px(2)}px;
      font-weight: 400;
      font-size: ${FONT_META}px;
      line-height: 1.16;
      letter-spacing: 0.02em;
      font-variant-numeric: tabular-nums;
      opacity: 0.86;
    }
    .tag.ink-light { text-shadow: 0 ${px(1)}px ${px(10)}px rgba(0, 0, 0, 0.45); }
    .tag.ink-dark { text-shadow: 0 ${px(1)}px ${px(9)}px rgba(255, 255, 255, 0.28); }
    .seam {
      position: absolute;
      left: 0;
      right: 0;
      top: ${PANEL_H - px(1)}px;
      height: ${px(2)}px;
      background: rgba(12, 13, 16, 0.62);
      z-index: 6;
    }
`;

const report = [];
const groupHtml = GROUPS.map((group, gi) => {
  const pairsHtml = [];
  const tlLines = [];
  let localCursor = 0;
  group.pairs.forEach((pair, pi) => {
    const pairDur = pair.duration;
    const pid = group.id + '-p' + (pi + 1);
    const start = localCursor;
    localCursor = +(localCursor + pairDur - 0.6).toFixed(2);
    const clipG = path.join(PROJECT, 'assets', 'clips-native-4k', pair.scene + '__gemini.mp4');
    const clipM = path.join(PROJECT, 'assets', 'clips-native-4k', pair.scene + '__minimax.mp4');
    for (const [side, clip] of [['gemini', clipG], ['minimax', clipM]]) {
      if (!fs.existsSync(clip)) throw new Error('缺少片段：' + clip);
      const info = probeClip(clip);
      if (info.w !== CLIP_W || info.h !== CLIP_H || info.frames !== pair.frames || info.rate !== '30/1') {
        throw new Error('片段规格不符（应为 ' + CLIP_W + 'x' + CLIP_H + ' / ' + pair.frames + ' 帧）：' + clip + ' → ' + JSON.stringify(info));
      }
      const m = measureLabel(clip, pair.duration);
      report.push({ group: group.id, pair: pid + '-' + side, scene: pair.scene, side, ...info, ...m });
      pair[side + 'Measure'] = m;
    }
    const basis = start > 0 ? ' data-hf-media-start-basis="local"' : '';
    pairsHtml.push(`
    <!-- ${pair.scene} · 上 Gemini / 下 MiniMax -->
    <div id="${pid}" class="pair" style="z-index: ${pi + 1}">
      <div class="panel panel-top">
        <video id="${pid}-g" class="clip" src="assets/clips-native-4k/${pair.scene}__gemini.mp4" muted playsinline data-start="${start}" data-duration="${pairDur}"${basis}></video>
${tagHtml(pid + '-tg', 'gemini', pair.gemini, pair.geminiMeasure.ink, pair.geminiMeasure.scrim)}
      </div>
      <div class="panel panel-bot">
        <video id="${pid}-m" class="clip" src="assets/clips-native-4k/${pair.scene}__minimax.mp4" muted playsinline data-start="${start}" data-duration="${pairDur}"${basis}></video>
${tagHtml(pid + '-tm', 'minimax', pair.minimax, pair.minimaxMeasure.ink, pair.minimaxMeasure.scrim)}
      </div>
      <div class="seam"></div>
    </div>`);

    const tagSel = '#' + pid + ' .tag';
    if (gi === 0 && pi === 0) {
      tlLines.push('tl.set("#' + pid + '", { opacity: 1 }, 0);');
    } else {
      tlLines.push('tl.fromTo("#' + pid + '", { opacity: 0 }, { opacity: 1, duration: 0.56, ease: "power2.inOut", immediateRender: false }, ' + start + ');');
      tlLines.push('tl.fromTo("' + tagSel + '", { opacity: 0, y: ' + px(8) + ' }, { opacity: 1, y: 0, duration: 0.42, ease: "power2.out", immediateRender: false }, ' + (start + 0.22).toFixed(2) + ');');
    }
    tlLines.push('tl.to("' + tagSel + '", { opacity: 0, duration: 0.22, ease: "power2.in" }, ' + (start + pairDur - 0.82).toFixed(2) + ');');
    const isLast = gi === GROUPS.length - 1 && pi === group.pairs.length - 1;
    if (!isLast) tlLines.push('tl.set("#' + pid + '", { opacity: 0 }, ' + (start + pairDur).toFixed(2) + ');');
  });
  const compDur = +(localCursor + 0.6).toFixed(2);
  return { id: group.id, dur: compDur, html: `<template>
  <style>${style(group.id)}  </style>

  <div id="${group.id}" data-composition-id="${group.id}" data-width="${W}" data-height="${H}">${pairsHtml.join('')}
  </div>

  <script>
    const tl = gsap.timeline({ paused: true });
${tlLines.map((l) => '    ' + l).join('\n')}
    window.__timelines["${group.id}"] = tl;
  </script>
</template>
` };
});

let cursor = 0;
const hosts = groupHtml.map((g, i) => {
  const host = `
      <div
        id="${g.id}"
        class="clip"
        data-composition-id="${g.id}"
        data-composition-src="compositions/${g.id}.html"
        data-track-index="${i + 1}"
        data-track-kind="graphics"
        data-start="${cursor.toFixed(2)}"
        data-duration="${g.dur.toFixed(2)}"
        data-width="${W}"
        data-height="${H}"
        style="z-index: ${(i + 1) * 10}"
      ></div>`;
  cursor = +(cursor + g.dur - 0.6).toFixed(2);
  return host;
});
const total = +(cursor + 0.6).toFixed(2);
if (PAIRS.length !== 18 || total > 60) throw new Error('必须为18组且不超过一分钟');

const indexHtml = `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=${W}, height=${H}" />
    <title>Gemini 4 Neon × MiniMax-M4 · 同场景对比（3:4）</title>
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.14.2/dist/gsap.min.js"></script>
    <style>
      * { box-sizing: border-box; }
      html, body {
        margin: 0;
        padding: 0;
        width: 100%;
        height: 100%;
        background: #0b0c10;
        overflow: hidden;
      }
      #root {
        position: relative;
        width: 100%;
        height: 100%;
        overflow: hidden;
        background: #0b0c10;
      }
    </style>
  </head>
  <body>
    <div
      id="root"
      data-composition-id="main"
      data-start="0"
      data-duration="${total}"
      data-width="${W}"
      data-height="${H}"
    >${hosts.join('')}
      <!-- 配乐：沿用正片的 editorial 氛围曲，从 110 s 处起，片尾随最后一组淡出 -->
      <audio
        id="bgm-compare"
        class="clip"
        src="assets/audio/bgm-editorial.wav"
        data-track-index="10"
        data-track-kind="audio"
        data-start="0"
        data-duration="${total}"
        data-media-start="110"
        data-fx-chain="{&quot;version&quot;:1,&quot;nodes&quot;:[{&quot;type&quot;:&quot;highpass&quot;,&quot;id&quot;:&quot;n1&quot;,&quot;label&quot;:&quot;Clean Sub Rumble&quot;,&quot;params&quot;:{&quot;frequency&quot;:32,&quot;q&quot;:0.707,&quot;poles&quot;:&quot;2&quot;}},{&quot;type&quot;:&quot;truepeak&quot;,&quot;id&quot;:&quot;n2&quot;,&quot;label&quot;:&quot;Broadcast Ceiling&quot;,&quot;params&quot;:{&quot;ceiling&quot;:-1.5,&quot;lookahead&quot;:3,&quot;release&quot;:100}}]}"
        data-automation="{&quot;version&quot;:1,&quot;lanes&quot;:[{&quot;target&quot;:&quot;volume&quot;,&quot;points&quot;:[{&quot;t&quot;:0,&quot;v&quot;:0},{&quot;t&quot;:0.9,&quot;v&quot;:0.85},{&quot;t&quot;:${(total - 1.6).toFixed(2)},&quot;v&quot;:0.85},{&quot;t&quot;:${(total - 0.25).toFixed(2)},&quot;v&quot;:0}]}]}"
      ></audio>
    </div>

    <script>
      const mainTl = gsap.timeline({ paused: true });
      mainTl.to({}, { duration: ${total} }, 0);
      window.__timelines["main"] = mainTl;
    </script>
  </body>
</html>
`;

fs.mkdirSync(path.join(OUT_DIR, 'compositions'), { recursive: true });
fs.writeFileSync(path.join(OUT_DIR, 'index.html'), indexHtml);
for (const g of groupHtml) fs.writeFileSync(path.join(OUT_DIR, 'compositions', g.id + '.html'), g.html);
const labelsName = OUT_DIR === PROJECT ? 'labels.json' : 'labels-' + path.basename(OUT_DIR) + '.json';
fs.mkdirSync(path.join(REPO_ROOT, '临时产物', 'compare-record-4k'), {recursive:true});
fs.writeFileSync(path.join(REPO_ROOT, '临时产物', 'compare-record-4k', labelsName), JSON.stringify(report, null, 1));
console.log('输出 ' + OUT_DIR + '（' + W + 'x' + H + '，缩放 ' + SCALE + '）');
console.log('总时长 ' + total + ' s；分组：' + groupHtml.map((g) => g.id + '=' + g.dur + 's').join('，'));
for (const r of report) console.log('  ' + (r.pair).padEnd(22) + r.scene.padEnd(30) + r.ink.padEnd(10) + 'mean=' + String(r.mean).padStart(6) + ' sd=' + String(r.sd).padStart(6) + ' scrim=' + r.scrim);
