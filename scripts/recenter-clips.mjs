// 主体偏心的片段：用更大的视口重录，再裁出以主体为中心的 1920x1080 窗口（清晰度不降）。
// 视口高度决定缩放：纵向要留出 2|dy| 的余量就得放大 k 倍，裁出的窗口再缩回 1920x1080。
// 用法：node scripts/recenter-clips.mjs [--src=<录屏目录>] [--plan=<plan.json>] [--wide=<宽录目录>] [--out=<输出目录>] [--only=id,id] [--dry]
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { USES, TOL, measure } from './analyze-fit.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name, fallback) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
};
const flag = (name) => process.argv.includes(`--${name}`);
const SRC = path.resolve(ROOT, arg('src', '临时产物/v4-clips-new'));
const WIDE = path.resolve(ROOT, arg('wide', '临时产物/v4-wide'));
const OUT = path.resolve(ROOT, arg('out', '临时产物/v4-clips-new'));
const PLAN = path.resolve(ROOT, arg('plan', '临时产物/v4-fit/plan.json'));
const ONLY = arg('only', '').split(',').filter(Boolean);
const dry = flag('dry');
const even = (v) => Math.ceil(v / 2) * 2;

const plan = JSON.parse(fs.readFileSync(PLAN, 'utf8'));
const clips = [...new Set(plan.filter((r) => r.action === 'wide').map((r) => r.clip))].filter((id) => !ONLY.length || ONLY.includes(id));
fs.mkdirSync(WIDE, { recursive: true });
fs.mkdirSync(OUT, { recursive: true });

// 主体中心按各次使用的帧数加权，包围盒取并集
const subject = (id, dir) => {
  let wsum = 0, cx = 0, cy = 0, bw = 0, bh = 0;
  for (const u of USES.filter((x) => x.clip === id)) {
    const m = measure(u, dir);
    cx += m.cx * u.frames; cy += m.cy * u.frames; wsum += u.frames;
    bw = Math.max(bw, m.box[1] - m.box[0]); bh = Math.max(bh, m.box[3] - m.box[2]);
  }
  return { cx: cx / wsum, cy: cy / wsum, bw, bh };
};

const results = [];
for (const id of clips) {
  const s = subject(id, SRC);
  const dx = s.cx - 960, dy = s.cy - 540;
  const need = (v, tol) => Math.max(0, Math.abs(v) - tol / 2);
  const k = 1 + (2 * need(dy, TOL[1])) / 1080;
  const vw = even((1920 + 2 * need(dx, TOL[0]) + 48) * k), vh = even(1080 * k);
  const win = [even(1920 * k), even(1080 * k)];
  const row = { id, dx: Math.round(dx), dy: Math.round(dy), k: +k.toFixed(4), vw, vh, win };
  if (dry) { console.log(JSON.stringify(row)); results.push(row); continue; }

  const rec = spawnSync('node', [path.join(ROOT, 'scripts/record-gpt62-showreel.mjs'), `--only=${id}`, `--vw=${vw}`, `--vh=${vh}`, `--out=${WIDE}`, '--jobs=1'], { encoding: 'utf8' });
  if (rec.status !== 0) { row.error = (rec.stdout + rec.stderr).slice(-300); console.log('✗', id, row.error); results.push(row); continue; }

  const w = subject(id, WIDE);
  row.scaleCheck = [+((w.bw / s.bw) / k).toFixed(3), +((w.bh / s.bh) / k).toFixed(3)]; // 应该接近 1
  const x0 = Math.min(Math.max(Math.round(w.cx - win[0] / 2), 0), vw - win[0]);
  const y0 = Math.min(Math.max(Math.round(w.cy - win[1] / 2), 0), vh - win[1]);
  row.crop = [win[0], win[1], x0, y0];
  const ff = spawnSync('ffmpeg', ['-nostdin', '-y', '-v', 'error', '-i', path.join(WIDE, `${id}.mp4`),
    '-vf', `crop=${win[0]}:${win[1]}:${x0}:${y0},scale=1920:1080:flags=lanczos`, '-r', '30',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '14', '-pix_fmt', 'yuv420p', '-g', '15', '-movflags', '+faststart', '-an',
    path.join(OUT, `${id}.mp4`)], { encoding: 'utf8' });
  if (ff.status !== 0) { row.error = ff.stderr.slice(-300); console.log('✗', id, row.error); results.push(row); continue; }

  const o = subject(id, OUT);
  row.offAfter = [Math.round(o.cx - 960), Math.round(o.cy - 540)];
  console.log(`✓ ${id.padEnd(38)} 偏心 ${String(row.dx).padStart(4)},${String(row.dy).padStart(4)} → 视口 ${vw}x${vh} 裁 ${row.crop.join(',')}  缩放核对 ${row.scaleCheck.join('/')}  裁后偏移 ${row.offAfter.join(',')}`);
  results.push(row);
}
fs.writeFileSync(path.join(ROOT, '临时产物/v4-fit/recenter.json'), JSON.stringify(results, null, 1));
