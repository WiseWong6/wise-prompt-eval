// 量每个满幅镜头里主体的位置：主体中心偏出画面中心多少、要不要用更大的视口重录来居中、标签用深色还是浅色字。
// 用法：node scripts/analyze-fit.mjs [--clip-dir=<目录>] [--out=<输出目录>] [--only=tag,tag] [--sheet]
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name, fallback) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
};
const flag = (name) => process.argv.includes(`--${name}`);
const CLIP_DIR = path.resolve(ROOT, arg('clip-dir', 'showreel-gpt62-sol-astra/assets/clips'));
const OUT = path.resolve(ROOT, arg('out', '临时产物/v4-fit'));
const ONLY = arg('only', '').split(',').filter(Boolean);
const W = 1920, H = 1080;
// 主体中心允许的偏移：画面宽高的 2%
export const TOL = [38, 22];
// 左上角标签在成片里占的区域（用来判断字色）
const LABEL_RECT = [96, 560, 64, 150];

const U = (tag, scene, clip, ms, frames) => ({ tag, scene, clip, ms, frames });
export const USES = [
  U('hk-1', 'hook', 'shenzhen-voxel-night-market@sol', 0.5, 24),
  U('hk-2', 'hook', 'resin-port@sol', 0.5, 24),
  U('hk-3', 'hook', 'north-atlantic-storm@sol', 0.5, 24),
  U('hk-4', 'hook', 'endless-miniature-street@sol', 0.5, 24),
  U('wd-1', 'worlds', 'torchlight-depths', 0.4, 30),
  U('wd-2', 'worlds', 'stillwater-moonlit-swamp', 0.4, 24),
  U('wd-3', 'worlds', 'toy-rocket-booster-catch', 0.4, 24),
  U('wd-4', 'worlds', 'moon-lake@sol', 0.4, 24),
  U('wd-5', 'worlds', 'tiffany-stained-glass-lamp@sol-high', 0.4, 24),
  U('wd-6', 'worlds', 'rice-field-breeze', 0.4, 24),
  U('wd-7', 'worlds', 'corner-court-streetball', 0.4, 24),
  U('wd-8', 'worlds', 'dusk-seaside-slope-town@sol-high', 0.4, 24),
  U('wd-9', 'worlds', 'lintel-stonehenge', 0.4, 24),
  U('wd-10', 'worlds', 'pagoda-mountain-city', 0.4, 24),
  U('tr-1', 'trio', 'dithered-samurai-pagoda', 0.5, 24),
  U('tr-2', 'trio', 'voxel-mammoth-fortress', 0.4, 24),
  U('tr-3', 'trio', 'glowing-tide-beach', 0.4, 24),
  U('tr-4', 'trio', 'opus-medieval-kingdom@sol', 0.4, 60),
  U('tr-5', 'trio', 'honey-drizzle-pour', 0.6, 24),
  U('tr-6', 'trio', 'satin-ribbon-bow-loop', 0.6, 24),
  U('tr-7', 'trio', 'ice-cream-soda-float', 0.6, 24),
  U('d1-1', 'drop1', 'guangzhou-arcade@sol', 2.5, 48),
  U('d1-2', 'drop1', 'tsukimi-mart', 1.0, 48),
  U('d1-3', 'drop1', 'glass-peacock', 0.4, 48),
  U('d1-m1', 'drop1', 'winter-village-christmas-eve', 0.4, 24),
  U('d1-m2', 'drop1', 'abbey-at-vespers', 0.4, 24),
  U('d1-m3', 'drop1', 'mist-harbor-clocktower', 3.3, 24),
  U('d1-m4', 'drop1', 'ward7-cyberpunk-lower-city', 0.4, 24),
  U('d1-m5', 'drop1', 'golden-gate-voxel', 0.4, 24),
  U('d1-m6', 'drop1', 'the-last-carriage@sol', 0.4, 24),
  U('d1-m7', 'drop1', 'taishan-cloud-sunrise@sol-high', 0.4, 24),
  U('d1-m8', 'drop1', 'paris-1888-eiffel', 0.4, 24),
  U('br-1', 'breath', 'ship-in-bottle@sol', 0.3, 48),
  U('d2-b1', 'drop2', 'crystal-chandelier-burst@sol-high', 1, 12),
  U('d2-b2', 'drop2', 'ink-bloom-in-glass', 0, 12),
  U('d2-b3', 'drop2', 'north-pole-village', 1, 12),
  U('d2-b4', 'drop2', 'floating-shrine-star-whale@sol-high', 1, 12),
  U('d2-b5', 'drop2', 'dotey-sakura-valley', 1, 12),
  U('d2-b6', 'drop2', 'tiny-floating-island-village', 1, 12),
  U('d2-b7', 'drop2', 'railroad-world-voxel', 1, 12),
  U('d2-b8', 'drop2', 'voxel-house-sparrow', 1, 12),
  U('d2-h1', 'drop2', 'changqing-apartment@sol', 0.6, 6),
  U('d2-h2', 'drop2', 'crescent-lagoon@sol', 0.6, 6),
  U('d2-h3', 'drop2', 'hakurei-shrine@sol', 0.6, 6),
  U('d2-h4', 'drop2', 'storm-cloud-in-a-jar@sol-high', 0.6, 6),
  U('d2-h5', 'drop2', 'resin-harbor@sol', 0.6, 6),
  U('d2-h6', 'drop2', 'shiosai-shrine@sol', 0.6, 6),
  U('d2-h7', 'drop2', 'windsock-field@sol', 0.6, 6),
  U('d2-h8', 'drop2', 'cider-pond', 0.6, 6),
  U('d2-h9', 'drop2', 'polgrain-pier-fishing', 0.6, 6),
  U('d2-h10', 'drop2', 'four-seasons-tiny-tree', 0.6, 6),
  U('d2-h11', 'drop2', 'bathtub-rubber-duck@sol-high', 0.6, 6),
  U('d2-h12', 'drop2', 'moss-garden-mushroom-pop', 0.6, 6),
  U('d2-h13', 'drop2', 'bakery-window-treats@sol-high', 0.6, 6),
  U('d2-h14', 'drop2', 'cactus-glass-terrarium@sol-high', 0.6, 6),
  U('d2-h15', 'drop2', 'cherry-basketball-court@sol-high', 0.6, 6),
  U('d2-h16', 'drop2', 'peach-tree-shake-drop@sol-high', 0.6, 6),
  U('d2-f1', 'drop2', 'penguin-island', 0.4, 24),
  U('d2-f2', 'drop2', 'glass-marble-run@sol-high', 0.4, 27),
  U('d2-f3', 'drop2', 'mushroom-firefly-tram@sol-high', 0.4, 24),
  U('d2-f4', 'drop2', 'orbit-65-keyboard@sol-high', 0.4, 24),
  U('d2-f5', 'drop2', 'volcano-island@sol', 0.4, 6),
  U('d2-f6', 'drop2', 'coffee-cup-marine', 0.4, 6),
  U('d2-f7', 'drop2', 'voxel-mammoth-fortress', 2.4, 6),
];

export const probe = (file) => {
  const r = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', file]);
  const [w, h] = r.stdout.toString().trim().split(',').map(Number);
  return { w, h };
};

// 取若干帧，缩到 320 宽的 RGB 原始数据
export const grab = (file, frames, w, h) => {
  const sw = 480, sh = Math.round((480 * h) / w / 2) * 2;
  const sel = frames.map((f) => `eq(n\\,${f})`).join('+');
  const r = spawnSync('ffmpeg', ['-nostdin', '-v', 'error', '-i', file,
    '-vf', `select='${sel}',scale=${sw}:${sh}:flags=area`, '-fps_mode', 'passthrough', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'],
  { maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error(`${file}: ${r.stderr.toString().slice(-200)}`);
  return { buf: r.stdout, sw, sh };
};

// 一帧：按边缘能量找主体。渐变背景、阴影、光斑几乎没有边缘，主体的轮廓和内部细节有；
// 取边缘最密的最大连通块（外加紧挨着它、面积够大的块），它的包围盒就是主体。
// 边缘铺满整幅画面时说明是整屏场景，没有可以居中的单一主体。
export function analyze(buf, sw, sh) {
  const N = sw * sh;
  const g = new Float32Array(N);
  for (let y = 1; y < sh - 1; y++) {
    for (let x = 1; x < sw - 1; x++) {
      const i = y * sw + x, p = i * 3;
      let m = 0;
      for (let c = 0; c < 3; c++) {
        const v = Math.abs(buf[p + 3 + c] - buf[p - 3 + c]) + Math.abs(buf[p + sw * 3 + c] - buf[p - sw * 3 + c]);
        if (v > m) m = v;
      }
      g[i] = m;
    }
  }
  const sorted = Float32Array.from(g).sort();
  const T = Math.max(14, sorted[Math.floor(N * 0.86)]);
  const mask = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (g[i] >= T) mask[i] = 1;
  // 膨胀一圈，把断开的轮廓连起来
  const fg = new Uint8Array(N);
  for (let y = 1; y < sh - 1; y++) for (let x = 1; x < sw - 1; x++) {
    const i = y * sw + x;
    if (mask[i] || mask[i - 1] || mask[i + 1] || mask[i - sw] || mask[i + sw]) fg[i] = 1;
  }
  const lab = new Int32Array(N);
  const sizes = [0];
  const stack = [];
  for (let i = 0; i < N; i++) {
    if (!fg[i] || lab[i]) continue;
    const id = sizes.length;
    let count = 0;
    stack.push(i);
    lab[i] = id;
    while (stack.length) {
      const j = stack.pop();
      count++;
      const x = j % sw, y = (j - x) / sw;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= sw || ny >= sh) continue;
        const k = ny * sw + nx;
        if (fg[k] && !lab[k]) { lab[k] = id; stack.push(k); }
      }
    }
    sizes.push(count);
  }
  let best = 0;
  for (let i = 1; i < sizes.length; i++) if (sizes[i] > sizes[best]) best = i;
  const bb = new Map();
  for (let y = 0, i = 0; y < sh; y++) for (let x = 0; x < sw; x++, i++) {
    const id = lab[i];
    if (!id) continue;
    const b = bb.get(id);
    if (!b) bb.set(id, [x, x, y, y]);
    else { if (x < b[0]) b[0] = x; if (x > b[1]) b[1] = x; if (y < b[2]) b[2] = y; if (y > b[3]) b[3] = y; }
  }
  const main = bb.get(best);
  const box = main ? [...main] : [0, sw - 1, 0, sh - 1];
  const gap = Math.round(sw * 0.06);
  for (const [id, b] of bb) {
    if (id === best || sizes[id] < sizes[best] * 0.2) continue;
    if (b[0] > box[1] + gap || b[1] < box[0] - gap || b[2] > box[3] + gap || b[3] < box[2] - gap) continue;
    box[0] = Math.min(box[0], b[0]); box[1] = Math.max(box[1], b[1]); box[2] = Math.min(box[2], b[2]); box[3] = Math.max(box[3], b[3]);
  }
  const bw = (box[1] - box[0]) / sw, bh = (box[3] - box[2]) / sh;
  return { full: bw > 0.9 && bh > 0.9, box, frac: sizes[best] / N, T };
}

// 一次使用：取片内用到的几帧，合成主体包围盒与中心
export function measure(use, dir = CLIP_DIR) {
  const file = path.join(dir, `${use.clip}.mp4`);
  const { w, h } = probe(file);
  const from = Math.round(use.ms * 30), to = from + use.frames - 1;
  const samples = use.frames >= 24 ? [from, Math.round((from + to) / 2), to] : [from, to];
  const { buf, sw, sh } = grab(file, samples, w, h);
  const per = samples.map((_, i) => analyze(buf.subarray(i * sw * sh * 3, (i + 1) * sw * sh * 3), sw, sh));
  const K = w / sw;
  const med = (arr) => { const s = [...arr].sort((a, b) => a - b); return s[s.length >> 1]; };
  const box = [0, 1, 2, 3].map((k) => med(per.map((p) => p.box[k])) * K);
  const cx = (box[0] + box[1]) / 2, cy = (box[2] + box[3]) / 2;
  return { w, h, sw, sh, K, buf, samples, per, box, cx, cy, off: [cx - w / 2, cy - h / 2], mode: per.every((p) => p.full) ? 'full' : 'edge', frac: per.map((p) => +p.frac.toFixed(2)) };
}

// 主体仍然偏心、没法重录的片段：在成片里放大平移，把主体中心移到画面中心（主体完整可见优先，取景尽量大）
export function fitFor(box, margin = 0.05) {
  const [x0, x1, y0, y1] = box;
  const bw = x1 - x0, bh = y1 - y0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const wFit = Math.max(bw + 2 * margin * W, ((bh + 2 * margin * H) * 16) / 9);
  const wCenter = 2 * Math.min(cx, W - cx, (cy * 16) / 9, ((H - cy) * 16) / 9);
  const w = wCenter >= wFit ? Math.max(wCenter, W / 1.5) : Math.min(W, wFit);
  const h = (w * 9) / 16;
  const vx0 = Math.min(Math.max(cx - w / 2, 0), W - w);
  const vy0 = Math.min(Math.max(cy - h / 2, 0), H - h);
  const s = W / w;
  return { s: +s.toFixed(4), dx: +(-vx0 * s).toFixed(1), dy: +(-vy0 * s).toFixed(1) };
}

// 标签区域的平均亮度（按 1920x1080 成片里标签的位置换算回源画面）；纸白字和墨色字哪个对比度高用哪个
export function labelTone(m, fit) {
  const f = fit || { s: 1, dx: 0, dy: 0 };
  const mx = (v) => Math.round((v - f.dx) / f.s / m.K), my = (v) => Math.round((v - f.dy) / f.s / m.K);
  const [x0, x1, y0, y1] = [mx(LABEL_RECT[0]), mx(LABEL_RECT[1]), my(LABEL_RECT[2]), my(LABEL_RECT[3])];
  let sum = 0, n = 0;
  for (let s = 0; s < m.samples.length; s++) {
    const base = s * m.sw * m.sh * 3;
    for (let y = Math.max(0, y0); y < Math.min(m.sh, y1); y++) for (let x = Math.max(0, x0); x < Math.min(m.sw, x1); x++) {
      const p = base + (y * m.sw + x) * 3;
      sum += 0.2126 * m.buf[p] + 0.7152 * m.buf[p + 1] + 0.0722 * m.buf[p + 2];
      n++;
    }
  }
  const L = sum / Math.max(1, n);
  const rel = (v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  const bg = rel(L), paper = rel(0.2126 * 243 + 0.7152 * 240 + 0.0722 * 232), ink = rel(0.2126 * 14 + 0.7152 * 14 + 0.0722 * 16);
  const cp = (Math.max(bg, paper) + 0.05) / (Math.min(bg, paper) + 0.05);
  const ci = (Math.max(bg, ink) + 0.05) / (Math.min(bg, ink) + 0.05);
  return { L: Math.round(L), tone: ci > cp ? 'ink' : 'paper', contrast: +Math.max(cp, ci).toFixed(2) };
}

function main() {
  const sheet = flag('sheet');
  fs.mkdirSync(path.join(OUT, 'frames'), { recursive: true });
  const rows = [];
  for (const u of USES) {
    if (ONLY.length && !ONLY.includes(u.tag) && !ONLY.includes(u.clip)) continue;
    const m = measure(u);
    const action = m.mode === 'full' || m.w !== W || m.h !== H ? 'ok' : (Math.abs(m.off[0]) > TOL[0] || Math.abs(m.off[1]) > TOL[1] ? 'shift' : 'ok');
    const shift = action === 'shift' ? [Math.round(m.off[0]), Math.round(m.off[1])] : null; // 窗口朝主体方向挪
    const fit = action === 'shift' ? fitFor(m.box) : null;
    const tone = m.w === W && m.h === H ? labelTone(m, shift ? { s: 1, dx: -shift[0], dy: -shift[1] } : null) : null;
    rows.push({ ...u, w: m.w, h: m.h, mode: m.mode, frac: m.frac, box: m.box.map((v) => Math.round(v)), cx: Math.round(m.cx), cy: Math.round(m.cy), off: m.off.map((v) => Math.round(v)), action, shift, fit, tone });
    if (sheet) {
      const mid = Math.floor(m.samples.length / 2);
      const out = Buffer.from(m.buf.subarray(mid * m.sw * m.sh * 3, (mid + 1) * m.sw * m.sh * 3));
      const [bx0, bx1, by0, by1] = m.per[mid].box;
      const put = (x, y, c) => { if (x < 0 || y < 0 || x >= m.sw || y >= m.sh) return; const p = (y * m.sw + x) * 3; out[p] = c[0]; out[p + 1] = c[1]; out[p + 2] = c[2]; };
      const col = m.per[mid].full ? [255, 60, 200] : [0, 255, 90];
      for (let x = bx0; x <= bx1; x++) { put(x, by0, col); put(x, by1, col); }
      for (let y = by0; y <= by1; y++) { put(bx0, y, col); put(bx1, y, col); }
      for (let x = 0; x < m.sw; x += 2) put(x, m.sh >> 1, [255, 255, 255]);
      for (let y = 0; y < m.sh; y += 2) put(m.sw >> 1, y, [255, 255, 255]);
      fs.writeFileSync(path.join(OUT, 'frames', `${u.tag}.ppm`), Buffer.concat([Buffer.from(`P6\n${m.sw} ${m.sh}\n255\n`), out]));
    }
  }
  fs.writeFileSync(path.join(OUT, 'plan.json'), JSON.stringify(rows, null, 1));

  const pad = (v, n) => String(v).padEnd(n);
  const num = (v, n = 5) => String(Math.round(v)).padStart(n);
  console.log(pad('tag', 7) + pad('clip', 38) + pad('mode', 5) + pad('size', 10) + 'box(x0,x1,y0,y1)      off(x,y)    action  tone');
  for (const r of rows) {
    console.log(pad(r.tag, 7) + pad(r.clip, 38) + pad(r.mode, 5) + pad(`${r.w}x${r.h}`, 10) + pad(r.box.join(','), 22) + num(r.off[0]) + ',' + num(r.off[1], 4) + '  ' +
      pad(r.action, 7) + (r.tone ? `${r.tone} L${r.tone.L} ${r.tone.contrast}:1` : '-'));
  }
  const bad = rows.filter((r) => r.action !== 'ok');
  console.log(`\n${rows.length} 个满幅镜头；偏心 ${bad.length} 个：` + bad.map((r) => `${r.tag}(${r.clip} ${r.off[0]},${r.off[1]})`).join(' '));

  if (sheet) {
    const files = rows.map((r) => path.join(OUT, 'frames', `${r.tag}.ppm`)).sort();
    const perSheet = 16;
    const font = ['/System/Library/Fonts/Supplemental/Arial.ttf', '/System/Library/Fonts/Helvetica.ttc'].find((f) => fs.existsSync(f));
    for (let i = 0; i * perSheet < files.length; i++) {
      const part = files.slice(i * perSheet, (i + 1) * perSheet);
      const r = spawnSync('magick', ['montage', ...part, '-label', '%t', '-font', font, '-pointsize', '13', '-background', '#222', '-fill', '#fff',
        '-tile', '4x4', '-geometry', '+3+3', path.join(OUT, `sheet-${i + 1}.png`)], { maxBuffer: 1 << 24 });
      if (r.status !== 0) console.log('montage 失败：' + r.stderr.toString().slice(-300));
    }
    console.log('总览：' + path.join(OUT, 'sheet-*.png'));
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
