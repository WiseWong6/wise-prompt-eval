/**
 * 数值审计对比片段：逐帧解码后看四件事——
 *   重复帧（相邻帧几乎一致，而前后都在动）、黑帧、单帧跳变（某一帧的变化量远高于邻域）、
 *   以及两侧规格是否一致。只做数值判断，不做视觉验收。
 *
 * 用法：node scripts/audit-compare-clips.mjs [片段目录]
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PAGES, CLIP_WIDTH, CLIP_HEIGHT } from './compare-pages.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.resolve(REPO_ROOT, process.argv[2] || 'showreel-gemini-x-minimax-3x4/assets/clips-native-4k');
const GW = 270, GH = 180;
const run = (cmd, args, options) => {
  const r = spawnSync(cmd, args, options);
  if (r.error || r.status !== 0) throw new Error(cmd + ' 解码失败：' + (r.error?.message || r.stderr?.toString().slice(-1200)));
  return r;
};

const median = (arr) => {
  const s = [...arr].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : 0;
};

function audit(file) {
  const probe = run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-count_frames',
    '-show_entries', 'stream=width,height,r_frame_rate,nb_read_frames', '-of', 'csv=p=0', file]).stdout.toString().trim();
  const [w, h, rate, frames] = probe.split(',');
  const raw = run('ffmpeg', ['-v', 'error', '-i', file, '-vf', 'scale=' + GW + ':' + GH + ':flags=area,format=gray',
    '-f', 'rawvideo', '-'], { maxBuffer: 1 << 28 }).stdout;
  const n = Math.floor(raw.length / (GW * GH));
  const means = [];
  const diffs = [];
  let prev = null;
  for (let f = 0; f < n; f++) {
    const off = f * GW * GH;
    let sum = 0;
    for (let i = 0; i < GW * GH; i++) sum += raw[off + i];
    means.push(sum / (GW * GH));
    if (prev) {
      let d = 0;
      for (let i = 0; i < GW * GH; i++) d += Math.abs(raw[off + i] - prev[i]);
      diffs.push(d / (GW * GH));
    }
    prev = raw.subarray(off, off + GW * GH);
  }
  const maxDiff = Math.max(...diffs);
  const staticScene = maxDiff < 0.05;
  const med = median(diffs);
  // 编码器每 10 帧一个关键帧（-g 10），关键帧处解码差异天然偏高；单独量出来，不混进跳变判定
  const isGop = diffs.map((_, i) => (i + 1) % 10 === 0);
  const gopDiffs = diffs.filter((_, i) => isGop[i]);
  const plainDiffs = diffs.filter((_, i) => !isGop[i]);
  const mean = (arr) => (arr.length ? arr.reduce((s, v) => s + v, 0) / arr.length : 0);
  const gopPulse = +(mean(gopDiffs) - mean(plainDiffs)).toFixed(4);
  // 完全相同帧（截图拿到旧画面）才叫重复帧；差异很小但不为 0 是场景本身近乎静止
  let identical = 0, nearStatic = 0, spikes = 0, black = 0;
  const spikeAt = [];
  for (let i = 0; i < diffs.length; i++) {
    if (diffs[i] < 0.0005) identical++;
    if (diffs[i] < 0.02) nearStatic++;
    if (isGop[i]) continue;
    const lo = Math.max(0, i - 3), hi = Math.min(diffs.length, i + 4);
    const local = median(diffs.slice(lo, hi).filter((_, k) => !isGop[lo + k]));
    if (diffs[i] > 0.4 && local > 0 && diffs[i] > local * 3) { spikes++; if (spikeAt.length < 6) spikeAt.push(i + 1); }
  }
  for (const m of means) if (m < 6) black++;
  // 页面本身没有动画时，帧间差异只剩编码器噪声：排除关键帧后，绝大多数差异都极小。
  // 这类片段全部帧几乎相同是预期结果，不算缺陷
  const nonGop = diffs.filter((_, i) => !isGop[i]);
  const quiet = nonGop.filter((d) => d < 0.005).length;
  const fullyStatic = nonGop.length > 0 && quiet >= nonGop.length * 0.9;
  // 黑块扫描：逐帧在 68x45 网格上找「边缘笔直的实心近黑矩形」（填充率高、包围盒不占满全画面）
  const MW = 68, MH = 45;
  const mraw = run('ffmpeg', ['-v', 'error', '-i', file, '-vf', 'scale=' + MW + ':' + MH + ':flags=area,format=gray',
    '-f', 'rawvideo', '-'], { maxBuffer: 1 << 26 }).stdout;
  const mn = Math.floor(mraw.length / (MW * MH));
  const rectFrames = [];
  for (let f = 0; f < mn; f++) {
    const off = f * MW * MH;
    let cnt = 0, minX = MW, maxX = -1, minY = MH, maxY = -1;
    for (let y = 0; y < MH; y++) {
      for (let x = 0; x < MW; x++) {
        if (mraw[off + y * MW + x] < 8) {
          cnt++;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (!cnt) continue;
    const bbox = (maxX - minX + 1) * (maxY - minY + 1);
    if (cnt / (MW * MH) >= 0.02 && cnt / bbox >= 0.9 && bbox / (MW * MH) <= 0.9) rectFrames.push(f);
  }
  return {
    file: path.basename(file), width: Number(w), height: Number(h), rate, frames: Number(frames), decoded: n,
    staticScene, meanLuma: +median(means).toFixed(2), medianDiff: +med.toFixed(4), maxDiff: +maxDiff.toFixed(4),
    identicalFrames: identical, fullyStatic, nearStaticFrames: nearStatic, spikeFrames: spikes, spikeAt, blackFrames: black,
    blackRectFrames: rectFrames.length, blackRectAt: rectFrames.slice(0, 6),
    keyframePulse: gopPulse,
  };
}

const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.mp4')).sort();
if (files.length === 0) throw new Error('目录里没有片段：' + DIR);
const expected = PAGES.map(p => p.key + '.mp4');
const absent = expected.filter(f => !files.includes(f));
const unexpected = files.filter(f => !expected.includes(f));
if (absent.length || unexpected.length) throw new Error('片段清单不符：缺少 ' + absent.join(',') + '；多出 ' + unexpected.join(','));
const rows = files.map((f) => audit(path.join(DIR, f)));
const out = path.join(REPO_ROOT, '临时产物', 'compare-record-4k', 'audit.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(rows, null, 1));

const bad = [];
for (const r of rows) {
  const flags = [];
  const target = PAGES.find(p => p.key + '.mp4' === r.file);
  const evidenceFile = path.join(REPO_ROOT, '临时产物/compare-record-4k', target.key + '.json');
  if (!fs.existsSync(evidenceFile)) flags.push('缺录制证据');
  else {
    const evidence = JSON.parse(fs.readFileSync(evidenceFile));
    if (evidence.page !== target.page) flags.push('源页面不符');
    if (evidence.canvasSize[0] < CLIP_WIDTH || evidence.canvasSize[1] < CLIP_HEIGHT) flags.push('源像素不足');
    if (target.camera?.postZoom && (evidence.canvasSize[0] < Math.ceil(CLIP_WIDTH / target.camera.postZoom) || evidence.canvasSize[1] < Math.ceil(CLIP_HEIGHT / target.camera.postZoom))) flags.push('特写末端源像素不足');
    if (!evidence.camera || evidence.camera.mode === 'unlocked') flags.push('相机未接管');
    if (JSON.stringify(evidence.cameraProgram) !== JSON.stringify(target.camera)) flags.push('运镜程序不符');
    if (evidence.substitutedFrames) flags.push('使用顶替子帧 ' + evidence.substitutedFrames);
    if (evidence.pageErrors.length) flags.push('页面错误 ' + evidence.pageErrors.length);
  }

  if (r.width !== CLIP_WIDTH || r.height !== CLIP_HEIGHT || r.frames !== target.frames || r.decoded !== target.frames || r.rate !== '30/1') flags.push('规格');
  if (r.blackFrames > 0) flags.push('黑帧 ' + r.blackFrames);
  if (r.identicalFrames > 0 && !r.fullyStatic) flags.push('完全相同帧 ' + r.identicalFrames);
  if (r.spikeFrames > 0) flags.push('跳变帧 ' + r.spikeFrames + '@' + r.spikeAt.join('/'));
  if (r.blackRectFrames > 0) flags.push('黑块帧 ' + r.blackRectFrames + '@' + r.blackRectAt.join('/'));
  if (flags.length) bad.push(r.file + ' → ' + flags.join('，'));
  console.log((flags.length ? '✗ ' : '✓ ') + r.file.padEnd(46) + r.width + 'x' + r.height + ' ' + r.frames + 'f  luma=' + String(r.meanLuma).padStart(6) +
    '  medDiff=' + String(r.medianDiff).padStart(7) + '  maxDiff=' + String(r.maxDiff).padStart(7) +
    '  相同帧=' + r.identicalFrames + ' 近静止=' + String(r.nearStaticFrames).padStart(3) + ' 跳变=' + r.spikeFrames + ' 黑块帧=' + r.blackRectFrames +
    ' 关键帧脉冲=' + r.keyframePulse + (r.fullyStatic ? '  页面无动画' : r.staticScene ? '  近静止' : '') + (flags.length ? '  ' + flags.join('，') : ''));
}
// 两侧规格一致性
const pairs = new Map();
for (const r of rows) {
  const key = r.file.replace(/__(gemini|minimax)\.mp4$/, '');
  const side = /__gemini\.mp4$/.test(r.file) ? 'gemini' : 'minimax';
  if (!pairs.has(key)) pairs.set(key, {});
  pairs.get(key)[side] = r;
}
const missing = [...pairs.entries()].filter(([, v]) => !v.gemini || !v.minimax).map(([k]) => k);
if (missing.length) console.log('\n缺少配对：' + missing.join('，'));
console.log('\n共 ' + rows.length + ' 个片段，' + (bad.length ? bad.length + ' 个有问题' : '全部通过') + (missing.length ? '，' + missing.length + ' 组不完整' : ''));

process.exitCode = bad.length || missing.length ? 1 : 0;
