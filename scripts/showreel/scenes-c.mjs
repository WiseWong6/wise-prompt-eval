// 场景 C：倍增网格（grid）与 77 面墙（wall）
import { sec, n, scene } from './common.mjs';

// 前 36 格是网格里出现过的世界（已剔除框选及集装箱等 7 件，换入其余高质感 6.2 作品）
export const GRID36 = [
  'pagoda-mountain-city',
  'amazon-jelly',
  'esports-den-diorama@sol-high',
  'dithered-samurai-pagoda',
  'tsukimi-mart',
  'night-market@sol',
  'glass-peacock',
  'ship-in-bottle@sol',
  'golden-gate-voxel',
  'the-last-carriage@sol',
  'opus-medieval-kingdom@sol',
  'ward7-cyberpunk-lower-city',
  'ink-bloom-in-glass',
  'tiny-floating-island-village',
  'crystal-chandelier-burst@sol-high',
  'north-pole-village',
  'endless-miniature-street@sol',
  'voxel-sky-turtle',
  'paper-city',
  'winter-village-christmas-eve',
  'toy-rocket-booster-catch',
  'dusk-seaside-slope-town@sol-high',
  'corner-court-streetball',
  'tiffany-stained-glass-lamp@sol-high',
  'voxel-mammoth-fortress',
  'paris-1888-eiffel',
  'taishan-cloud-sunrise@sol-high',
  'construction-site-voxel',
  'shenzhen-voxel-night-market@sol',
  'penguin-island',
  'lintel-stonehenge',
  'satin-ribbon-bow-loop',
  'glass-marble-run@sol-high',
  'cider-pond',
  'ice-cream-soda-float',
  'four-seasons-tiny-tree',
];
export const CENTER = 'abbey-at-vespers';
export const WALL_CENTER_IDX = 44; // 10×10 正中偏左上（第 5 行第 5 列），放大切入实录第 1 镜「晚祷时的修道院」
// 网格第一格承接 worlds 的最后一个世界（山腰上的宝塔城）：
// 静帧取自该镜头最后一帧（录屏第 35 帧），按镜头末尾 1.05 倍的推近居中裁切，所以缩成卡片时接得上
export const FIRST = 'pagoda-mountain-city';

const mk = (cols, rows, cw, gap, x0, y0) => {
  const ch = (cw * 9) / 16;
  const out = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.push({ x: x0 + c * (cw + gap), y: y0 + r * (ch + gap), s: cw / 160 });
  return out;
};
export const LAYOUTS = {
  L1: mk(1, 1, 1152, 0, 384, 216),
  L2: mk(2, 1, 900, 16, 52, 286.875),
  L4: mk(2, 2, 900, 16, 52, 25.75),
  L9: mk(3, 3, 592, 16, 56, 24.5),
  L16: mk(4, 4, 440, 16, 56, 21),
  L36: mk(6, 6, 300, 8, 40, 13.75),
  // 10×10 = 100 格纯 16:9 作品墙（居右铺展 x: 444..1876, y: 44..865，底部干净避开字幕，左侧留给 01→100 计数主标）
  WALL: mk(10, 10, 139.6, 4, 444, 44),
};

const CELL_CSS = `
  .ground { background: var(--paper); }
  .cell { position: absolute; left: 0; top: 0; width: 160px; height: 90px; overflow: hidden; transform-origin: 0 0; }
  .cell > img { width: 160px; height: 90px; object-fit: cover; display: block; }`;

// 每个格子先用一个 0 时刻的 tl.set 定下初始状态，之后所有 fromTo 都不立即渲染，
// 这样任意时刻 seek 都不会被"最后创建的那个 fromTo"覆盖
const cell = (id, i, src) => `<div class="cell" id="${id}${i}"><img src="${src}" alt=""></div>`;
const baseline = (id, i, b, hidden) =>
  `gsap.set("#${id}${i}", { x: ${n(b.x)}, y: ${n(b.y)}, scale: ${n(b.s)}${hidden ? ', opacity: 0' : ''} });`;
const pop = (id, i, to, t0) =>
  `    tl.fromTo("#${id}${i}", { x: ${n(to.x)}, y: ${n(to.y)}, scale: ${n(to.s * 0.7)}, opacity: 0 }, { x: ${n(to.x)}, y: ${n(to.y)}, scale: ${n(to.s)}, opacity: 1, duration: ${sec(5)}, ease: "power4.out", immediateRender: false }, ${sec(t0)});`;
const move = (id, i, from, to, t0, frames) =>
  `    tl.fromTo("#${id}${i}", { x: ${n(from.x)}, y: ${n(from.y)}, scale: ${n(from.s)} }, { x: ${n(to.x)}, y: ${n(to.y)}, scale: ${n(to.s)}, duration: ${sec(frames)}, ease: "power4.out", immediateRender: false }, ${sec(t0)});`;

// ── grid：1 → 2 → 4 → 9 → 16 → 36，每 12 帧一档，共 72 帧（2.40 s） ─────────────────
export function grid() {
  const states = [
    { f: 0, n: 1, lay: LAYOUTS.L1 },
    { f: 12, n: 2, lay: LAYOUTS.L2 },
    { f: 24, n: 4, lay: LAYOUTS.L4 },
    { f: 36, n: 9, lay: LAYOUTS.L9 },
    { f: 48, n: 16, lay: LAYOUTS.L16 },
    { f: 60, n: 36, lay: LAYOUTS.L36 },
  ];
  const firstState = (i) => states.findIndex((st, k) => k > 0 && i < st.n && i >= states[k - 1].n);
  const cells = GRID36.map((id, i) => cell('gd-c', i, i === 0 ? `assets/stills/full/${id}.jpg` : `assets/stills/s/${id}.jpg`)).join('\n');
  const body = `    <div class="ground"></div>
    <div id="gd-sheet">
${cells}
    </div>`;
  const lines = [];
  lines.push(baseline('gd-c', 0, { x: 0, y: 0, s: 12 }, false));
  for (let i = 1; i < 36; i++) {
    const st = states[firstState(i)];
    lines.push(baseline('gd-c', i, { x: st.lay[i].x, y: st.lay[i].y, s: st.lay[i].s * 0.7 }, true));
  }
  lines.push(move('gd-c', 0, { x: 0, y: 0, s: 12 }, states[0].lay[0], 0, 8).replace('"power4.out"', '"power3.inOut"'));
  states.forEach((st, k) => {
    if (k === 0) return;
    const prev = states[k - 1];
    for (let i = 0; i < st.n; i++) {
      if (i < prev.n) lines.push(move('gd-c', i, prev.lay[i], st.lay[i], st.f - 4, 5));
      else lines.push(pop('gd-c', i, st.lay[i], st.f - 2 + (i - prev.n) * 0.5));
    }
  });
  return scene('grid', `${CELL_CSS}
  #gd-sheet { position: absolute; inset: 0; }`, body, lines.join('\n'));
}

// ── wall：10×10（100 格真实 GPT-6.2 作品）弹入（0–26 帧），计数 01→100（统一得意黑）从第 8 帧匀速走到第 46 帧，
//    透视倾斜缓推（46–62），正中一格（晚祷时的修道院）无畸变长成整幅（66–84），共 84 帧 = 2.80 s ──
export function wall(ids) {
  const ci = WALL_CENTER_IDX;
  const order = [...ids.map((id, i) => ({ id, i })).filter((c) => c.i !== ci), { id: ids[ci], i: ci }];
  const cells = order.map(({ id, i }) => cell('wl-c', i, i === ci ? `assets/stills/full/${id}.jpg` : `assets/stills/s/${id}.jpg`)).join('\n');
  const body = `    <div class="ground"></div>
    <div id="wl-band">
      <div id="wl-num">01</div>
      <div class="lab1">TINY<br>WORLDS</div>
      <div class="lab2">GPT-6.2 SOL × ASTRA</div>
    </div>
    <div id="wl-wall">
      <div id="wl-sheet">
${cells}
      </div>
    </div>`;
  const lines = [];
  const step = 26 / Math.max(1, ids.length - 1);
  for (let i = 0; i < ids.length; i++) {
    const to = LAYOUTS.WALL[i];
    lines.push(`    ${baseline('wl-c', i, { x: to.x, y: to.y, s: to.s * 0.7 }, true)} ${pop('wl-c', i, to, i * step).trim()}`);
  }
  lines.push(`    tl.fromTo("#wl-band", { x: -380 }, { x: 0, duration: ${sec(8)}, ease: "power4.out" }, 0);`);
  lines.push(`    for (let i = 1; i <= 99; i++) tl.set("#wl-num", { textContent: String(i + 1).padStart(2, "0"), immediateRender: false }, (8 + (i - 1) * 38 / 99) / 30);`);
  lines.push(`    tl.fromTo("#wl-num", { scale: 1.16 }, { scale: 1, duration: ${sec(6)}, ease: "expo.out", immediateRender: false }, ${sec(46)});`);
  lines.push(`    tl.fromTo("#wl-sheet", { rotationX: 0, rotationY: 0, scale: 1 }, { rotationX: 4, rotationY: -5, scale: 1.04, duration: ${sec(16)}, ease: "sine.inOut" }, ${sec(46)});`);
  lines.push(`    tl.fromTo("#wl-sheet", { rotationX: 4, rotationY: -5, scale: 1.04 }, { rotationX: 0, rotationY: 0, scale: 1, duration: ${sec(18)}, ease: "power3.in", immediateRender: false }, ${sec(66)});`);
  const c = LAYOUTS.WALL[ci];
  lines.push(`    tl.fromTo("#wl-c${ci}", { x: ${n(c.x)}, y: ${n(c.y)}, scale: ${n(c.s)} }, { x: 0, y: 0, scale: 12, duration: ${sec(18)}, ease: "power3.in", immediateRender: false }, ${sec(66)});`);
  lines.push(`    tl.fromTo("#wl-band", { x: 0, opacity: 1 }, { x: -420, opacity: 0, duration: ${sec(8)}, ease: "power3.in", immediateRender: false }, ${sec(66)});`);
  const css = `${CELL_CSS}
  #wl-wall { position: absolute; inset: 0; perspective: 2400px; perspective-origin: 60% 45%; }
  #wl-sheet { position: absolute; inset: 0; transform-origin: 60% 45%; }
  #wl-band { position: absolute; left: 48px; top: 196px; width: 364px; display: flex; flex-direction: column; gap: 18px; }
  #wl-num { font-family: "Smiley Sans", sans-serif; font-size: 204px; line-height: 0.92; color: var(--sol); transform-origin: 0 60%; }
  #wl-band .lab1 { font-family: "Smiley Sans", sans-serif; font-size: 96px; line-height: 0.96; color: var(--ink); }
  #wl-band .lab2 { font-family: "Smiley Sans", sans-serif; font-size: 28px; line-height: 1.1; letter-spacing: 0.06em; color: rgba(14,14,16,0.68); white-space: nowrap; margin-top: 6px; }`;
  return scene('wall', css, body, lines.join('\n'));
}
