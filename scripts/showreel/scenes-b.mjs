// 场景 B：速度与 Token 实测表（stats）、实录开场（drop1）、均匀节奏实录（drop2）、收尾三镜（coda）、语言即世界（endcard）、开源卡（opensource）、用途三联（benefits）、告别三连（farewell）
// 全片统一使用得意黑（Smiley Sans）
import { sec, attr, video, lanes, scene, wrap, push, punch, label, labelWanted, LABEL_CSS } from './common.mjs';

// ── stats：不同模型与思考强度的 Token / 耗时实测数据表（23.40–29.50 s，183 帧 = 6.10 s）──
export function stats() {
  const ROWS = [
    { model: 'GPT-6.2 Sol', effort: 'HIGH', tone: 'sol', n: 27, tok: '3.76M', min: 19.8 },
    { model: 'GPT-6.2 Sol', effort: 'MAX', tone: 'sol', n: 5, tok: '4.13M', min: 28.4 },
    { model: 'GPT-6.2 Sol', effort: 'ULTRA', tone: 'sol', n: 22, tok: '4.13M', min: 25.8 },
    { model: 'GPT-6.2 Astra', effort: 'HIGH', tone: 'astra', n: 5, tok: '2.75M', min: 17.8 },
    { model: 'GPT-6.2 Astra', effort: 'MAX', tone: 'astra', n: 5, tok: '6.76M', min: 42.8 },
    { model: 'GPT-6.2 Astra', effort: 'ULTRA', tone: 'astra', n: 38, tok: '4.13M', min: 31.0 },
  ];
  const maxMin = 45;
  const rowsHtml = ROWS.map((r, i) => {
    const pct = ((r.min / maxMin) * 100).toFixed(1);
    return `          <div class="st-row" id="st-r${i}">
            <div class="st-c-model">
              <span class="st-dot ${r.tone}"></span>
              <span class="st-mname">${r.model}</span>
              <span class="st-badge ${r.tone}">${r.effort}</span>
            </div>
            <div class="st-c-n">${r.n}</div>
            <div class="st-c-tok">${r.tok}</div>
            <div class="st-c-dur">
              <div class="st-bar-track"><div class="st-bar-fill ${r.tone}" id="st-b${i}" style="width:${pct}%"></div></div>
              <span class="st-min">${r.min.toFixed(1)} 分</span>
            </div>
          </div>`;
  }).join('\n');

  const body = `    <div class="st-bg" data-layout-ignore></div>
    <div id="st-stage" data-layout-allow-overflow>
      <div id="st-left">
        <div class="st-pill" id="st-pill">实测速度与消耗</div>
        <div class="st-kpi-wrap" id="st-kpi-wrap">
          <div class="st-kpi-num" id="st-kpi-num">0.0</div>
          <div class="st-kpi-unit">分钟 / 场景</div>
        </div>
        <div class="st-sub" id="st-sub">
          <div class="st-sub-item"><span class="st-sub-k">平均 Token</span><span class="st-sub-v">4.09M</span></div>
          <div class="st-sub-sep"></div>
          <div class="st-sub-item"><span class="st-sub-k">实测档位</span><span class="st-sub-v">6 档</span></div>
        </div>
        <div class="st-legend" id="st-legend">
          <span class="st-leg"><i class="st-dot sol"></i>GPT-6.2 Sol</span>
          <span class="st-leg"><i class="st-dot astra"></i>GPT-6.2 Astra</span>
        </div>
      </div>
      <div id="st-card">
        <div class="st-thead">
          <div class="st-c-model">模型 · 思考强度</div>
          <div class="st-c-n">样本</div>
          <div class="st-c-tok">平均 Token</div>
          <div class="st-c-dur">平均单场景耗时</div>
        </div>
        <div class="st-tbody">
${rowsHtml}
        </div>
        <div class="st-foot">全量 100 组微缩提示词（102 份实测）单 HTML 均值 · 耗时越短柱条越紧凑</div>
      </div>
    </div>`;

  const script = `    const D = 5.7;
    const counter = { val: 0 };
    const kpiEl = document.getElementById("st-kpi-num");
    tl.fromTo("#st-stage", { scale: 0.985 }, { scale: 1.015, duration: D, ease: "none" }, 0);
    tl.fromTo("#st-pill", { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: 0.24, ease: "power3.out" }, 0.04);
    tl.fromTo("#st-kpi-wrap", { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.30, ease: "power3.out" }, 0.10);
    tl.to(counter, { val: 26.4, duration: 0.95, ease: "power3.out", onUpdate: function () { kpiEl.textContent = counter.val.toFixed(1); } }, 0.14);
    tl.fromTo("#st-sub", { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: 0.28, ease: "power3.out" }, 0.28);
    tl.fromTo("#st-legend", { opacity: 0 }, { opacity: 1, duration: 0.26, ease: "power2.out" }, 0.38);
    tl.fromTo("#st-card", { x: 48, opacity: 0 }, { x: 0, opacity: 1, duration: 0.30, ease: "power3.out" }, 0.06);
    for (let i = 0; i < 6; i++) {
      const t = 0.18 + i * 0.11;
      tl.fromTo("#st-r" + i, { x: 24, opacity: 0 }, { x: 0, opacity: 1, duration: 0.24, ease: "power3.out", immediateRender: false }, t);
      tl.fromTo("#st-b" + i, { scaleX: 0 }, { scaleX: 1, duration: 0.44, ease: "power3.out", immediateRender: false }, t + 0.06);
    }
    // 2.40 s 起口播点名“即便是 Astra Ultra，平均也才 31 分钟”，温和点亮第 6 行（Astra Ultra 31.0 分）
    tl.to("#st-r5", { backgroundColor: "rgba(30,60,255,0.20)", borderColor: "rgba(94,123,255,0.72)", duration: 0.30, ease: "power2.out", immediateRender: false }, 2.40);`;

  const css = `
  .st-bg { position: absolute; inset: 0; background:
    radial-gradient(circle at 18% 36%, rgba(255,75,20,.14) 0%, rgba(14,14,16,0) 48%),
    radial-gradient(circle at 82% 70%, rgba(30,60,255,.14) 0%, rgba(14,14,16,0) 48%),
    linear-gradient(rgba(243,240,232,.04) 1px, transparent 1px) 0 0 / 64px 64px,
    linear-gradient(90deg, rgba(243,240,232,.04) 1px, transparent 1px) 0 0 / 64px 64px,
    var(--ink); }
  #st-stage { position: absolute; inset: 0; transform-origin: 50% 45%; }
  #st-left { position: absolute; left: 96px; top: 152px; width: 496px; display: flex; flex-direction: column; gap: 28px; }
  .st-pill { align-self: flex-start; padding: 10px 22px 8px; border-radius: 8px; background: var(--sol); color: var(--ink); font-size: 32px; line-height: 1; letter-spacing: .04em; }
  .st-kpi-wrap { display: flex; flex-direction: column; gap: 8px; margin-top: 8px; }
  .st-kpi-num { font-size: 204px; line-height: 0.92; color: var(--paper); letter-spacing: -0.02em; }
  .st-kpi-unit { font-size: 46px; line-height: 1.1; color: var(--sol); letter-spacing: .04em; }
  .st-sub { display: flex; align-items: center; gap: 28px; padding: 20px 24px; border-radius: 12px; background: rgba(243,240,232,.06); border: 1px solid rgba(243,240,232,.12); }
  .st-sub-item { display: flex; flex-direction: column; gap: 6px; }
  .st-sub-k { font-size: 24px; line-height: 1; color: rgba(243,240,232,.66); }
  .st-sub-v { font-size: 46px; line-height: 1; color: var(--paper); }
  .st-sub-sep { width: 1px; height: 56px; background: rgba(243,240,232,.16); }
  .st-legend { display: flex; align-items: center; gap: 28px; margin-top: 4px; }
  .st-leg { display: flex; align-items: center; gap: 10px; font-size: 26px; line-height: 1; color: rgba(243,240,232,.84); }
  .st-dot { display: inline-block; width: 14px; height: 14px; border-radius: 4px; flex: none; }
  .st-dot.sol { background: var(--sol); }
  .st-dot.astra { background: var(--astra); }
  #st-card { position: absolute; left: 636px; top: 132px; width: 1188px; height: 688px; border-radius: 16px; background: #141419; border: 1px solid rgba(243,240,232,.14); padding: 28px 34px; display: flex; flex-direction: column; }
  .st-thead { display: flex; align-items: center; padding: 0 12px 18px; border-bottom: 2px solid rgba(243,240,232,.14); font-size: 26px; line-height: 1; color: rgba(243,240,232,.62); letter-spacing: .04em; }
  .st-tbody { display: flex; flex-direction: column; flex: 1; justify-content: space-evenly; padding: 8px 0; }
  .st-row { display: flex; align-items: center; padding: 14px 12px; border-radius: 10px; background: rgba(243,240,232,.035); border: 1px solid transparent; opacity: 0; }
  .st-c-model { width: 396px; display: flex; align-items: center; gap: 14px; flex: none; }
  .st-mname { font-size: 32px; line-height: 1; color: var(--paper); white-space: nowrap; }
  .st-badge { padding: 5px 12px 4px; border-radius: 6px; font-size: 22px; line-height: 1; letter-spacing: .05em; }
  .st-badge.sol { background: rgba(255,75,20,.22); color: #FF7A4D; border: 1px solid rgba(255,75,20,.45); }
  .st-badge.astra { background: rgba(30,60,255,.26); color: #8CA2FF; border: 1px solid rgba(90,118,255,.5); }
  .st-c-n { width: 96px; text-align: center; font-size: 30px; line-height: 1; color: rgba(243,240,232,.78); flex: none; }
  .st-c-tok { width: 176px; text-align: right; padding-right: 28px; font-size: 32px; line-height: 1; color: var(--paper); flex: none; }
  .st-c-dur { flex: 1; display: flex; align-items: center; gap: 18px; }
  .st-bar-track { flex: 1; height: 22px; border-radius: 6px; background: rgba(243,240,232,.08); overflow: hidden; }
  .st-bar-fill { height: 100%; border-radius: 6px; transform-origin: 0 50%; }
  .st-bar-fill.sol { background: linear-gradient(90deg, #FF4B14, #FF7D45); }
  .st-bar-fill.astra { background: linear-gradient(90deg, #1E3CFF, #5E7BFF); }
  .st-min { width: 112px; text-align: right; font-size: 32px; line-height: 1; color: var(--paper); white-space: nowrap; flex: none; }
  .st-foot { padding-top: 14px; border-top: 1px solid rgba(243,240,232,.10); font-size: 22px; line-height: 1; color: rgba(243,240,232,.52); text-align: right; }`;
  return scene('stats', css, body, script);
}

// ── drop1：实录开场（28.10–33.60 s，165 帧 = 5.50 s）
//    顺序：晚祷时的修道院 → 最后一节车厢（替换移至首镜的雾港钟楼）→ 花霞谷 → 云海之上的漂浮神社 → 雨夜便利店（0.0s 全景推近放大）→ 广州骑楼特写 ──
export function drop1() {
  const SHOTS = [
    { id: 'abbey-at-vespers', s: 0, e: 27, ms: 0.4, mode: 'push', k: 1.05 },
    { id: 'the-last-carriage@sol', s: 27, e: 54, ms: 0.4, mode: 'push', k: 1.05 },
    { id: 'dotey-sakura-valley', s: 54, e: 81, ms: 0.4, mode: 'push', k: 1.05 },
    { id: 'floating-shrine-star-whale@sol-high', s: 81, e: 103, ms: 0.4, mode: 'push', k: 1.05 },
    // 雨夜便利店：ms=0.0 从雨夜街景全景起步，配合镜头自然推进 + 轻推缩放，先小后放大看清全景再入细节；排在骑楼前面
    { id: 'tsukimi-mart', s: 103, e: 133, ms: 0.0, mode: 'push', k: 1.06 },
    // 广州骑楼特写：从这里开始进入均匀节奏
    { id: 'guangzhou-arcade@sol', s: 133, e: 150, ms: 2.5, mode: 'push', k: 1.04 },
  ];
  const clips = [];
  SHOTS.forEach((sh, i) => {
    clips.push({ id: `d1-${i + 1}`, start: sh.s, dur: sh.e - sh.s });
    if (labelWanted(sh.e - sh.s)) clips.push({ id: `d1-l${i + 1}`, start: sh.s, dur: sh.e - sh.s });
  });
  const L = lanes(clips);
  const vids = SHOTS.map(
    (sh, i) => `    ${wrap(`d1-v${i + 1}`, sh.id, video(`d1-${i + 1}`, sh.id, sh.s, sh.e - sh.s, { mediaStart: sh.ms, track: L.get(`d1-${i + 1}`) }), { z: i + 1 })}`,
  ).join('\n');
  const labs = SHOTS.map((sh, i) => `    ${label(`d1-l${i + 1}`, sh.id, sh.s, sh.e - sh.s, L.get(`d1-l${i + 1}`), 40)}`).join('\n');
  const lines = SHOTS.map((sh, i) => push(`#d1-v${i + 1}`, sh.s, sh.e - sh.s, sh.k));
  return scene('drop1', LABEL_CSS, `${vids}\n${labs}`, lines.join('\n'));
}

// ── drop2：骑楼之后的均匀节奏实录（38.00–45.00 s，210 帧 = 7.00 s）
//    13 件代表作均匀推进（前 12 镜统一 16 帧，尾镜 18 帧自然收口），已去除末尾闪烁模型名色块 ──
export function drop2() {
  const EVEN = [
    { id: 'shenzhen-voxel-night-market@sol', ms: 0.5 },
    { id: 'glass-peacock', ms: 0.4 },
    { id: 'ship-in-bottle@sol', ms: 0.3 },
    { id: 'winter-village-christmas-eve', ms: 0.4 },
    { id: 'ward7-cyberpunk-lower-city', ms: 0.4 },
    { id: 'golden-gate-voxel', ms: 0.4 },
    { id: 'taishan-cloud-sunrise@sol-high', ms: 0.4 },
    { id: 'paris-1888-eiffel', ms: 0.4 },
    { id: 'mushroom-firefly-tram@sol-high', ms: 0.5 },
    { id: 'ink-bloom-in-glass', ms: 0.0 },
    { id: 'penguin-island', ms: 0.4 },
    { id: 'glass-marble-run@sol-high', ms: 0.4 },
    { id: 'orbit-65-keyboard@sol-high', ms: 0.4 },
  ];
  const STEP = 15; // 13 镜全部统一 15 帧（0.50 s/镜），共 195 帧 = 6.50 s，完全均匀
  const durOf = () => STEP;
  const clips = [];
  const labs = [];
  EVEN.forEach((item, i) => {
    const s = i * STEP;
    const d = durOf(i);
    clips.push({ id: `d2-e${i + 1}`, start: s, dur: d });
    if (labelWanted(d)) {
      clips.push({ id: `d2-el${i + 1}`, start: s, dur: d });
      labs.push([`d2-el${i + 1}`, item.id, s, d]);
    }
  });
  const L = lanes(clips);

  const vids = EVEN.map(
    (item, i) => `    ${wrap(`d2-ev${i + 1}`, item.id, video(`d2-e${i + 1}`, item.id, i * STEP, durOf(i), { mediaStart: item.ms, track: L.get(`d2-e${i + 1}`) }), { z: i + 1 })}`,
  ).join('\n');
  const labels = labs.map(([id, clip, s, d]) => `    ${label(id, clip, s, d, L.get(id), 60)}`).join('\n');

  const lines = [];
  EVEN.forEach((_, i) => lines.push(push(`#d2-ev${i + 1}`, i * STEP, durOf(i), 1.045)));

  return scene('drop2', LABEL_CSS, `${vids}\n${labels}`, lines.join('\n'));
}

// ── coda：收尾三镜（41.10–43.90 s，84 帧 = 2.80 s），承接真人配音「当有了好的提示词，模型瞬间提高了一个档次」
//    画面持续缓推，最后以「纸上都市」（展开的立体书变成城市）自然切进 43.90 s 的「语言即世界」──
export function coda() {
  const C = [
    { id: 'esports-den-diorama@sol-high', s: 0, e: 28, ms: 0.4, k: 1.05 },
    { id: 'construction-site-voxel', s: 28, e: 56, ms: 0.4, k: 1.05 },
    { id: 'paper-city', s: 56, e: 84, ms: 0.0, k: 1.06 },
  ];
  const clips = [];
  C.forEach((c, i) => {
    clips.push({ id: `cd-${i + 1}`, start: c.s, dur: c.e - c.s });
    if (labelWanted(c.e - c.s)) clips.push({ id: `cd-l${i + 1}`, start: c.s, dur: c.e - c.s });
  });
  const L = lanes(clips);
  const vids = C.map(
    (c, i) => `    ${wrap(`cd-v${i + 1}`, c.id, video(`cd-${i + 1}`, c.id, c.s, c.e - c.s, { mediaStart: c.ms, track: L.get(`cd-${i + 1}`) }), { z: i + 1 })}`,
  ).join('\n');
  const labs = C.map((c, i) => `    ${label(`cd-l${i + 1}`, c.id, c.s, c.e - c.s, L.get(`cd-l${i + 1}`), 20)}`).join('\n');
  const lines = C.map((c, i) => push(`#cd-v${i + 1}`, c.s, c.e - c.s, c.k));
  return scene('coda', LABEL_CSS, `${vids}\n${labs}`, lines.join('\n'));
}

// ── endcard：纯橙底极简「语言即世界 / LANGUAGE IS THE WORLD」（43.90–46.30 s，72 帧 = 2.40 s），全得意黑，持续缓推 ──
export function endcard() {
  const body = `    <div class="card ec">
      <div class="ec-bg" data-layout-ignore></div>
      <div class="ec-in" id="ec-in">
        <div class="zh" id="ec-zh">语言即世界</div>
        <div class="en" id="ec-en">LANGUAGE IS THE WORLD</div>
      </div>
    </div>`;
  const script = `    tl.fromTo("#ec-zh", { opacity: 0, filter: "blur(8px)", y: 20 }, { opacity: 1, filter: "blur(0px)", y: 0, duration: ${sec(10)}, ease: "power3.out" }, 0);
    tl.fromTo("#ec-en", { opacity: 0, filter: "blur(8px)", y: 14 }, { opacity: 1, filter: "blur(0px)", y: 0, duration: ${sec(10)}, ease: "power3.out" }, ${sec(5)});
    tl.fromTo("#ec-in", { scale: 1 }, { scale: 1.05, duration: ${sec(72)}, ease: "none" }, 0);`;
  const css = `
  .card { position: absolute; inset: 0; }
  .ec-bg { position: absolute; inset: 0; background: radial-gradient(ellipse 80% 70% at 50% 46%, #FF561F 0%, #FF4B14 60%, #EE400B 100%); }
  .ec-in { position: absolute; inset: 0; padding-bottom: 40px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 28px; color: var(--ink); transform-origin: 50% 48%; }
  .ec-in .zh { font-family: "Smiley Sans", sans-serif; font-size: 168px; line-height: 1; white-space: nowrap; }
  .ec-in .en { font-family: "Smiley Sans", sans-serif; font-size: 68px; line-height: 1; letter-spacing: 0.08em; white-space: nowrap; }`;
  return scene('endcard', css, body, script);
}

// ── opensource：提示词和源码即将开源（48.60–50.60 s，60 帧 = 2.00 s），全得意黑 ──
export function opensource(wallIds) {
  const cols = 10;
  const tileW = 160, tileH = 90, gap = 8;
  const tiles = wallIds
    .map((id, idx) => {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      return `<div class="os-tile" style="left:${c * (tileW + gap)}px;top:${r * (tileH + gap)}px;width:${tileW}px;height:${tileH}px"><img src="assets/stills/s/${id}.jpg" alt=""></div>`;
    })
    .join('');
  const body = `    <div id="os-wall" data-layout-ignore>
      <div class="os-stage"><div class="os-grid">${tiles}</div></div>
      <div class="os-dim"></div>
    </div>
    <div id="os-shade" data-layout-ignore></div>
    <div id="os-list" data-layout-allow-overflow>
      <div id="os-i0" class="os-item"><span class="os-no">1</span><span class="os-t">100 个微缩世界</span></div>
      <div id="os-i1" class="os-item"><span class="os-no">2</span><span class="os-t">完整提示词</span></div>
      <div id="os-i2" class="os-item"><span class="os-no">3</span><span class="os-t">源码即将开源</span></div>
    </div>
    <div id="os-card" data-layout-allow-overflow>
      <div class="os-code">
        <div class="os-head"><span class="os-tag">PROMPT</span><span class="os-file">prompt · 253 chars</span></div>
        <div class="os-prompt">请制作一个「武士与塔」微缩场景，交付为可直接打开的单个 HTML 文件，可以拖拽旋转、滚轮缩放。

这是一座真实的立体庭院：有塔、有石灯或松、有一名武士的身影，构图稳定，像一帧被看见的时代剧。但最终画面必须呈现手印半色调的味道——低分辨率、有限的调色、仔细的抖动，让人想起那种把立体世界印成版画的游戏静帧，而不是光滑的现代卡通。如果把这种印制感拿掉，画面应该立刻显得不一样。</div>
        <div class="os-head" style="margin-top:16px"><span class="os-tag">SOURCE</span><span class="os-file">index.html · 4391 lines · single file</span></div>
        <div class="os-src"><div id="os-l0" class="os-line">const camera=new T.PerspectiveCamera(35,1,.1,160);</div><div id="os-l1" class="os-line">const controls=new T.OrbitControls(camera,canvas);</div><div id="os-l2" class="os-line c">// A rocky terrace overlooking the valley.</div><div id="os-l3" class="os-line">let seed=8159;</div><div id="os-l4" class="os-line">const tau=Math.PI*2, sin=Math.sin,cos=Math.cos;</div><div id="os-l5" class="os-line">const vec=(x,y,z)=&gt;new T.Vector3(x,y,z);</div><div id="os-l6" class="os-line c">// Stone tōrō, carved in separate tiers.</div></div>
      </div>
    </div>`;
  const script = `    const D = 2.9;
    const ACC = "#FF4B14", INK = "#0E0E10", OFF = "rgba(14,14,16,0)", LINE = "rgba(243,240,232,0.4)", DIM = "rgba(243,240,232,0.72)";
    tl.fromTo("#os-wall .os-grid", { rotationX: 26, rotationZ: -9, scale: 0.92, x: 0, y: 24 }, { rotationX: 20, rotationZ: -5, scale: 0.88, x: 0, y: 24, duration: D, ease: "none" }, 0);
    tl.fromTo("#os-wall", { scale: 1.12 }, { scale: 1, duration: 0.40, ease: "power3.out" }, 0);
    tl.fromTo("#os-card", { x: 140, opacity: 0 }, { x: 0, opacity: 1, duration: 0.24, ease: "power3.out" }, 0);
    const T = [0.04, 0.22, 0.40];
    [0, 1, 2].forEach(function (i) {
      const t = T[i];
      tl.fromTo("#os-i" + i, { x: -24, opacity: 0.32 }, { x: 0, opacity: 1, duration: 0.18, ease: "power3.out", immediateRender: false }, t);
      tl.set("#os-i" + i + " .os-no", { backgroundColor: ACC, borderColor: ACC, color: INK }, t);
      if (i < 2) {
        tl.set("#os-i" + i, { opacity: 0.72 }, T[i + 1]);
        tl.set("#os-i" + i + " .os-no", { backgroundColor: OFF, borderColor: LINE, color: DIM }, T[i + 1]);
      }
    });
    for (let k = 0; k < 7; k++) {
      tl.fromTo("#os-l" + k, { clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)", duration: 0.14, ease: "steps(8)", immediateRender: false }, 0.14 + k * 0.10);
    }
    tl.set("#os-i0", { opacity: 1 }, 0.98);
    tl.set("#os-i1", { opacity: 1 }, 0.98);
    tl.set("#os-i0 .os-no", { backgroundColor: ACC, borderColor: ACC, color: INK }, 0.98);
    tl.set("#os-i1 .os-no", { backgroundColor: ACC, borderColor: ACC, color: INK }, 0.98);`;
  const css = `
  #os-wall { position: absolute; inset: 0; z-index: 1; }
  .os-stage { position: absolute; inset: 0; perspective: 1700px; perspective-origin: 50% 44%; overflow: hidden; }
  .os-grid { position: absolute; left: 50%; top: 50%; width: 1672px; height: 972px; margin: -486px 0 0 -836px; }
  .os-tile { position: absolute; border-radius: 6px; overflow: hidden; background: #151518; }
  .os-tile img { display: block; width: 100%; height: 100%; object-fit: cover; }
  .os-dim { position: absolute; inset: 0; background: radial-gradient(ellipse 62% 46% at 50% 50%, rgba(14,14,16,.92) 0%, rgba(14,14,16,.66) 55%, rgba(14,14,16,.24) 100%); }
  #os-shade { position: absolute; inset: 0; z-index: 2; background: rgba(14,14,16,.84); }
  #os-list { position: absolute; left: 96px; top: 372px; z-index: 5; }
  .os-item { display: flex; align-items: center; gap: 22px; height: 96px; opacity: 0.32; }
  .os-no { width: 60px; height: 60px; border-radius: 10px; border: 2px solid rgba(243,240,232,.4); display: flex; align-items: center; justify-content: center; font-family: "Smiley Sans", sans-serif; font-size: 38px; line-height: 1; color: rgba(243,240,232,.72); flex: none; }
  .os-t { font-family: "Smiley Sans", sans-serif; font-size: 56px; line-height: 1; color: var(--paper); white-space: nowrap; letter-spacing: .02em; }
  #os-card { position: absolute; left: 800px; top: 228px; width: 1024px; height: 576px; z-index: 5; border-radius: 14px; overflow: hidden; background: #141418; border: 1px solid rgba(243,240,232,.12); }
  .os-code { position: absolute; inset: 0; padding: 24px 28px; }
  .os-head { display: flex; align-items: center; gap: 14px; height: 34px; }
  .os-tag { display: inline-block; padding: 5px 14px 4px; border-radius: 6px; background: var(--sol); color: var(--ink); font-family: "Smiley Sans", sans-serif; font-size: 24px; line-height: 1; letter-spacing: .06em; }
  .os-file { font-family: "Smiley Sans", sans-serif; font-size: 24px; line-height: 1; color: rgba(243,240,232,.66); letter-spacing: .02em; }
  .os-prompt { margin-top: 10px; font-family: "Smiley Sans", sans-serif; font-size: 24px; line-height: 31px; color: rgba(243,240,232,.92); white-space: pre-wrap; letter-spacing: .01em; }
  .os-src { margin-top: 10px; }
  .os-line { font-family: "Smiley Sans", sans-serif; font-size: 22px; line-height: 27px; color: rgba(243,240,232,.86); white-space: pre; clip-path: inset(0 100% 0 0); letter-spacing: .02em; }
  .os-line.c { color: var(--sol); }`;
  return scene('opensource', css, body, script);
}

// ── benefits：开源用途三联（50.60–57.30 s，201 帧 = 6.70 s），全得意黑 ──
export function benefits(wallIds) {
  const cols = 10;
  const tileW = 160, tileH = 90, gap = 8;
  const tiles = wallIds
    .map((id, idx) => {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      return `<div class="bf-tile" style="left:${c * (tileW + gap)}px;top:${r * (tileH + gap)}px;width:${tileW}px;height:${tileH}px"><img src="assets/stills/s/${id}.jpg" alt=""></div>`;
    })
    .join('');
  const body = `    <div id="bf-wall" data-layout-ignore>
      <div class="bf-stage"><div class="bf-grid">${tiles}</div></div>
      <div class="bf-dim"></div>
    </div>
    <div id="bf-shade" data-layout-ignore></div>
    <div id="bf-list" data-layout-allow-overflow>
      <div id="bf-i0" class="bf-item"><span class="bf-no">1</span><span class="bf-t">查看不同模型表现</span></div>
      <div id="bf-i1" class="bf-item"><span class="bf-no">2</span><span class="bf-t">学习提示词的写法</span></div>
      <div id="bf-i2" class="bf-item"><span class="bf-no">3</span><span class="bf-t">寻找匹配的视觉风格</span></div>
    </div>
    <div id="bf-card" data-layout-allow-overflow>
      <div id="bf-s1" class="bf-scene" data-layout-allow-overflow>
        <div class="bf-cap">同题多模型对比 · <b>100</b> 组微缩实测</div>
        <div class="bf-p" style="left:28px">
          <video id="bf-v1a" class="clip" src="assets/clips/railroad-world-voxel.mp4" data-start="0.00000" data-duration="2.10000" data-media-start="0.5" data-track-index="8" muted playsinline></video>
          <div class="bf-badge"><span>GPT-6.2 Sol</span><span class="bf-tier sol">ULTRA</span></div>
        </div>
        <div class="bf-p" style="left:528px">
          <video id="bf-v1b" class="clip" src="assets/clips/railroad-world-voxel@astra.mp4" data-start="0.00000" data-duration="2.10000" data-media-start="0.5" data-track-index="9" muted playsinline></video>
          <div class="bf-badge"><span>GPT-6.2 Astra</span><span class="bf-tier astra">ULTRA</span></div>
        </div>
      </div>
      <div id="bf-s2" class="bf-scene" data-layout-allow-overflow>
        <div class="bf-pwrap">
          <div class="bf-phead"><span class="bf-ptag">PROMPT ANATOMY</span><span class="bf-psub">三层结构拆解 · 可直接复用</span></div>
          <div class="bf-row" id="bf-r0"><span class="bf-rno">01</span><div class="bf-rtxt"><div class="bf-rt">主体与构图锚点</div><div class="bf-rd">明确核心建筑、人物比例与镜头关系，保证画面稳定有焦点</div></div></div>
          <div class="bf-row" id="bf-r1"><span class="bf-rno">02</span><div class="bf-rtxt"><div class="bf-rt">材质与画风硬约束</div><div class="bf-rd">写清半色调抖动、限定色板或玻璃/纸艺质感，避免默认塑料感</div></div></div>
          <div class="bf-row" id="bf-r2"><span class="bf-rno">03</span><div class="bf-rtxt"><div class="bf-rt">交互与单文件交付</div><div class="bf-rd">约定单 HTML 直开、拖拽旋转缩放及触发式动态效果</div></div></div>
        </div>
      </div>
      <div id="bf-s3" class="bf-scene" data-layout-allow-overflow>
        <div class="bf-sgrid">
          <div class="bf-stile"><img src="assets/stills/s/dithered-samurai-pagoda.jpg" alt=""><div class="bf-sbar"><span>手印半色调 · 浮世绘</span></div></div>
          <div class="bf-stile"><img src="assets/stills/s/paper-city.jpg" alt=""><div class="bf-sbar"><span>立体折纸书 · 轻质模型</span></div></div>
          <div class="bf-stile"><img src="assets/stills/s/honey-drizzle-pour.jpg" alt=""><div class="bf-sbar"><span>微距拟真 · 流体材质</span></div></div>
          <div class="bf-stile"><img src="assets/stills/s/ward7-cyberpunk-lower-city.jpg" alt=""><div class="bf-sbar"><span>体素霓虹 · 赛博夜景</span></div></div>
        </div>
      </div>
    </div>`;
  const script = `    const D = 7.4;
    const ACC = "#FF4B14", INK = "#0E0E10", OFF = "rgba(14,14,16,0)", LINE = "rgba(243,240,232,0.4)", DIM = "rgba(243,240,232,0.72)";
    const T = [0.05, 1.85, 3.10, 5.90];
    tl.fromTo("#bf-wall .bf-grid", { rotationX: 20, rotationZ: -5, scale: 0.88, x: 0, y: 24 }, { rotationX: 25, rotationZ: -8, scale: 0.92, x: 0, y: 24, duration: D, ease: "none" }, 0);
    [0, 1, 2].forEach(function (i) {
      const t = T[i];
      tl.fromTo("#bf-i" + i, { x: -24, opacity: 0.32 }, { x: 0, opacity: 1, duration: 0.22, ease: "power3.out", immediateRender: false }, t);
      tl.set("#bf-i" + i + " .bf-no", { backgroundColor: ACC, borderColor: ACC, color: INK }, t);
      tl.fromTo("#bf-s" + (i + 1), { x: 120, opacity: 0 }, { x: 0, opacity: 1, duration: 0.26, ease: "power3.out", immediateRender: false }, t);
      if (i > 0) tl.fromTo("#bf-s" + i, { x: 0, opacity: 1 }, { x: -120, opacity: 0, duration: 0.18, ease: "power2.in", immediateRender: false }, t);
      if (i < 2) {
        tl.set("#bf-i" + i, { opacity: 0.65 }, T[i + 1]);
        tl.set("#bf-i" + i + " .bf-no", { backgroundColor: OFF, borderColor: LINE, color: DIM }, T[i + 1]);
      }
    });
    [0, 1, 2].forEach(function (k) {
      tl.fromTo("#bf-r" + k, { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: 0.24, ease: "power3.out", immediateRender: false }, T[1] + 0.08 + k * 0.14);
    });
    tl.set("#bf-i0", { opacity: 1 }, T[3]);
    tl.set("#bf-i1", { opacity: 1 }, T[3]);
    tl.set("#bf-i0 .bf-no", { backgroundColor: ACC, borderColor: ACC, color: INK }, T[3]);
    tl.set("#bf-i1 .bf-no", { backgroundColor: ACC, borderColor: ACC, color: INK }, T[3]);`;
  const css = `
  #bf-wall { position: absolute; inset: 0; z-index: 1; }
  .bf-stage { position: absolute; inset: 0; perspective: 1700px; perspective-origin: 50% 44%; overflow: hidden; }
  .bf-grid { position: absolute; left: 50%; top: 50%; width: 1672px; height: 972px; margin: -486px 0 0 -836px; }
  .bf-tile { position: absolute; border-radius: 6px; overflow: hidden; background: #151518; }
  .bf-tile img { display: block; width: 100%; height: 100%; object-fit: cover; }
  .bf-dim { position: absolute; inset: 0; background: radial-gradient(ellipse 62% 46% at 50% 50%, rgba(14,14,16,.92) 0%, rgba(14,14,16,.66) 55%, rgba(14,14,16,.24) 100%); }
  #bf-shade { position: absolute; inset: 0; z-index: 2; background: rgba(14,14,16,.84); }
  #bf-list { position: absolute; left: 96px; top: 372px; z-index: 5; }
  .bf-item { display: flex; align-items: center; gap: 22px; height: 96px; opacity: 0.32; }
  .bf-no { width: 60px; height: 60px; border-radius: 10px; border: 2px solid rgba(243,240,232,.4); display: flex; align-items: center; justify-content: center; font-family: "Smiley Sans", sans-serif; font-size: 38px; line-height: 1; color: rgba(243,240,232,.72); flex: none; }
  .bf-t { font-family: "Smiley Sans", sans-serif; font-size: 52px; line-height: 1; color: var(--paper); white-space: nowrap; letter-spacing: .02em; }
  #bf-card { position: absolute; left: 800px; top: 228px; width: 1024px; height: 576px; z-index: 5; border-radius: 14px; overflow: hidden; background: #141418; border: 1px solid rgba(243,240,232,.12); }
  .bf-scene { position: absolute; inset: 0; opacity: 0; }
  .bf-cap { position: absolute; left: 0; right: 0; top: 28px; text-align: center; font-family: "Smiley Sans", sans-serif; font-size: 36px; line-height: 1; color: var(--paper); white-space: nowrap; }
  .bf-cap b { font-family: "Smiley Sans", sans-serif; font-size: 44px; color: var(--sol); margin: 0 6px; }
  .bf-p { position: absolute; top: 92px; width: 468px; height: 370px; }
  .bf-p video { position: absolute; left: 0; top: 0; width: 468px; height: 370px; object-fit: cover; border-radius: 10px; }
  .bf-badge { position: absolute; left: 0; top: 392px; display: flex; align-items: center; gap: 14px; font-family: "Smiley Sans", sans-serif; font-size: 32px; line-height: 1; color: var(--paper); white-space: nowrap; }
  .bf-tier { display: inline-block; padding: 5px 14px 4px; border-radius: 6px; font-family: "Smiley Sans", sans-serif; font-size: 24px; line-height: 1; letter-spacing: .06em; }
  .bf-tier.sol { background: var(--sol); color: var(--ink); }
  .bf-tier.astra { background: var(--astra); color: var(--paper); }
  .bf-pwrap { position: absolute; inset: 0; padding: 34px 36px; display: flex; flex-direction: column; gap: 22px; }
  .bf-phead { display: flex; align-items: center; gap: 16px; }
  .bf-ptag { display: inline-block; padding: 6px 14px 5px; border-radius: 6px; background: var(--sol); color: var(--ink); font-family: "Smiley Sans", sans-serif; font-size: 26px; line-height: 1; letter-spacing: .06em; }
  .bf-psub { font-family: "Smiley Sans", sans-serif; font-size: 26px; line-height: 1; color: rgba(243,240,232,.76); }
  .bf-row { display: flex; align-items: flex-start; gap: 20px; padding: 20px 24px; border-radius: 12px; background: rgba(243,240,232,.05); border-left: 4px solid var(--sol); }
  .bf-rno { font-family: "Smiley Sans", sans-serif; font-size: 42px; line-height: 1; color: var(--sol); width: 52px; flex: none; }
  .bf-rtxt { display: flex; flex-direction: column; gap: 8px; }
  .bf-rt { font-family: "Smiley Sans", sans-serif; font-size: 32px; line-height: 1.15; color: var(--paper); }
  .bf-rd { font-family: "Smiley Sans", sans-serif; font-size: 24px; line-height: 1.35; color: rgba(243,240,232,.82); }
  .bf-sgrid { position: absolute; inset: 24px; display: grid; grid-template-columns: 1fr 1fr; grid-template-rows: 1fr 1fr; gap: 18px; }
  .bf-stile { position: relative; border-radius: 10px; overflow: hidden; background: #0E0E10; }
  .bf-stile img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .bf-sbar { position: absolute; left: 0; right: 0; bottom: 0; padding: 14px 18px 12px; background: linear-gradient(to top, rgba(14,14,16,.92) 0%, rgba(14,14,16,.62) 65%, rgba(14,14,16,0) 100%); }
  .bf-sbar span { font-family: "Smiley Sans", sans-serif; font-size: 28px; line-height: 1; color: var(--paper); }`;
  return scene('benefits', css, body, script);
}

// ── farewell：告别三连（57.30–61.30 s，120 帧 = 4.00 s），全得意黑 + 信号橙 #FF4B14 ──
export function farewell() {
  return `<template>
<style>
  @font-face { font-family: "Smiley Sans"; src: url("assets/fonts/SmileySans-Oblique.otf") format("opentype"); font-display: block; }
  #root { position: absolute; inset: 0; overflow: hidden; background: #0E0E10; font-family: "Smiley Sans", sans-serif; }
  #root * { margin: 0; padding: 0; box-sizing: border-box; }
  #fw-black { position: absolute; inset: 0; background: #0E0E10; opacity: 0; }
  #fw-screen { position: absolute; inset: 0; transform-origin: 50% 50%; background: radial-gradient(ellipse 90% 70% at 50% 46%, #1A1A1E 0%, #111114 55%, #0E0E10 100%); }
  #fw-stage { position: absolute; left: 0; top: 30px; width: 1920px; height: 1020px; }
  #fw-flash { position: absolute; inset: 0; background: #F3F0E8; opacity: 0; pointer-events: none; }
  #fw-core { position: absolute; left: 50%; top: 50%; width: 12px; height: 12px; margin: -6px; opacity: 0; background: radial-gradient(circle, #F3F0E8 0%, rgba(255,75,20,.85) 28%, rgba(255,75,20,0) 72%); }
</style>
<div id="root" data-composition-id="farewell" data-width="1920" data-height="1080">
  <div id="fw-black" data-layout-allow-overflow>
    <div id="fw-screen">
      <div id="fw-stage"></div>
      <div id="fw-flash"></div>
    </div>
    <div id="fw-core"></div>
  </div>
</div>
<script>
(function () {
  const stage = document.getElementById('fw-stage');
  let fw = null;
  try {
    fw = MotionFactories['farewell-actions'](stage, { width: 1920, height: 1020 });
    const theme = document.createElement('style');
    theme.textContent = \`
      .viewport { background: transparent; }
      #root { color: #F3F0E8; font-family: "Smiley Sans", sans-serif !important; }
      #s08-name { font-family: "Smiley Sans", sans-serif !important; }
      #s08-name span { color: #FF4B14; font-family: "Smiley Sans", sans-serif !important; }
      #s08-farewell { color: rgba(243,240,232,.80); font-family: "Smiley Sans", sans-serif !important; }
      .s08-action-label { font-family: "Smiley Sans", sans-serif !important; }
      .s08-action-icon path { fill: #FF4B14; }
      .s08-action-burst line { stroke: #FF4B14; }
    \`;
    stage.firstElementChild.shadowRoot.appendChild(theme);
    const followPath = stage.firstElementChild.shadowRoot.querySelector('#s08-action2 .s08-action-icon path');
    if (followPath) followPath.setAttribute('d', 'M5 7.5a4 4 0 1 0 8 0a4 4 0 0 0 -8 0 M17 18.5h5 M19.5 16v5 M3 21v-1a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v1z');
  } catch (e) { console.error('farewell-actions 初始化失败', e); }
  const fontsReady = document.fonts.load('64px "Smiley Sans"', '我是 Wise 我们下一期再见 点赞 收藏 关注').catch(function () {});
  Promise.all([fw ? fw.ready : Promise.resolve(), fontsReady]).then(function () {
    const screen = document.getElementById('fw-screen');
    const flash = document.getElementById('fw-flash');
    const core = document.getElementById('fw-core');
    const clock = { time: 0 };
    const D = 3.5, LEAD = 0.06, LEN = 3.13, SPEED = 1.22, OFF = 2.55, OFF_CLOCK = 1150;
    const paint = function () {
      if (fw) fw(Math.min(Math.max(0, (clock.time - LEAD) * SPEED), LEN) * 1000);
      const power = MotionFactories['crt-collapse'].stateAt(Math.max(0, clock.time - OFF) * OFF_CLOCK);
      screen.style.transform = 'scale(' + power.scaleX + ', ' + power.scaleY + ')';
      screen.style.opacity = power.screenOpacity;
      flash.style.opacity = power.lineOpacity;
      core.style.opacity = power.glowOpacity;
      core.style.width = core.style.height = (power.glowRadius * 2) + 'px';
      core.style.margin = (-power.glowRadius) + 'px';
    };
    const tl = gsap.timeline({ paused: true });
    tl.fromTo('#fw-black', { opacity: 0 }, { opacity: 1, duration: 0.18, ease: 'power2.out' }, 0);
    tl.to(clock, { time: D, duration: D, ease: 'none', onUpdate: paint }, 0);
    paint();
    window.__timelines['farewell'] = tl;
  });
})();
</script>
</template>
`;
}
