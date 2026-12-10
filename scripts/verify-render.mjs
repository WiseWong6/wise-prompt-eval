/**
 * 校验渲染成片：规格（分辨率 / 帧率 / 帧数 / 时长 / 音轨）、黑帧、冻结帧，
 * 以及上下两块面板的亮度是否正常、是否一直在动。只做数值判断，不做视觉验收。
 *
 * 用法：node scripts/verify-render.mjs <mp4> [--width=2880] [--height=3840] [--fps=30]
 *        [--frames=1728] [--duration=57.6] [--no-audio]
 */
import { spawnSync } from 'node:child_process';

const run = (cmd, args, options) => {
  const result = spawnSync(cmd, args, options);
  if (result.error || result.status !== 0) throw new Error(cmd + ' 解码失败：' + (result.error?.message || result.stderr?.toString().slice(-1200)));
  return result;
};

const file = process.argv[2];
if (!file) throw new Error('用法：node scripts/verify-render.mjs <mp4> [选项]');
const arg = (name, fallback) => {
  const hit = process.argv.find((a) => a.startsWith('--' + name + '='));
  return hit ? hit.slice(name.length + 3) : fallback;
};
const expect = {
  width: Number(arg('width', '0')),
  height: Number(arg('height', '0')),
  fps: Number(arg('fps', '0')),
  frames: Number(arg('frames', '0')),
  duration: Number(arg('duration', '0')),
  audio: !process.argv.includes('--no-audio'),
};
const problems = [];
const check = (ok, label, detail) => {
  if (!ok) problems.push(label + '：' + detail);
  console.log((ok ? '✓ ' : '✗ ') + label + '：' + detail);
};

// 1. 规格
const probe = JSON.parse(run('ffprobe', ['-v', 'error', '-count_frames', '-show_streams', '-show_format', '-of', 'json', file],
  { maxBuffer: 1 << 24 }).stdout.toString());
const v = probe.streams.find((s) => s.codec_type === 'video');
const a = probe.streams.find((s) => s.codec_type === 'audio');
const [num, den] = v.r_frame_rate.split('/').map(Number);
const fps = num / den;
const frames = Number(v.nb_read_frames);
const duration = Number(probe.format.duration);
check(!expect.width || v.width === expect.width, '宽度', v.width + '（期望 ' + (expect.width || '不限') + '）');
check(!expect.height || v.height === expect.height, '高度', v.height + '（期望 ' + (expect.height || '不限') + '）');
check(!expect.fps || Math.abs(fps - expect.fps) < 0.01, '帧率', fps.toFixed(3) + '（期望 ' + (expect.fps || '不限') + '）');
check(!expect.frames || frames === expect.frames, '帧数', frames + '（期望 ' + (expect.frames || '不限') + '）');
check(!expect.duration || Math.abs(duration - expect.duration) < 0.1, '时长', duration.toFixed(3) + ' s（期望 ' + (expect.duration || '不限') + '）');
check(expect.audio ? !!a : true, '音轨', a ? a.codec_name + ' ' + a.sample_rate + ' Hz ' + a.channels + ' ch' : '没有音轨');
console.log('  视频编码 ' + v.codec_name + ' ' + v.pix_fmt + '，码率 ' + (Number(probe.format.bit_rate) / 1e6).toFixed(1) + ' Mbps，文件 ' + (Number(probe.format.size) / 1048576).toFixed(1) + ' MB');

// 2. 黑帧 / 冻结帧
const det = run('ffmpeg', ['-v', 'info', '-i', file,
  '-vf', 'blackdetect=d=0:pix_th=0.10:pic_th=0.98,freezedetect=n=-60dB:d=0.4', '-an', '-f', 'null', '-'],
{ maxBuffer: 1 << 26 }).stderr.toString();
const blacks = [...det.matchAll(/black_start:([\d.]+) black_end:([\d.]+)/g)].map((m) => m[1] + '–' + m[2]);
const freezes = [...det.matchAll(/freeze_start: ([\d.]+)/g)].map((m) => m[1]);
check(blacks.length === 0, '黑帧', blacks.length ? blacks.join('，') : '无');
check(freezes.length === 0, '冻结帧（≥0.4 s 画面不变）', freezes.length ? '起点 ' + freezes.join('，') : '无');

// 3. 全帧检查上下两块面板的单帧亮度脉冲，再每0.5秒采样检查持续运动。
const GW = 96, GH = 128;
const allRaw = run('ffmpeg', ['-v', 'error', '-i', file, '-vf', 'scale=' + GW + ':' + GH + ':flags=area,format=gray',
  '-f', 'rawvideo', '-'], { maxBuffer: 1 << 28 }).stdout;
const allN = Math.floor(allRaw.length / (GW * GH));
check(allN === frames, '逐帧解码完整', allN + ' / ' + frames + ' 帧');
const panelLuma = [[], []];
for (let f = 0; f < allN; f++) {
  const off = f * GW * GH;
  for (let side = 0; side < 2; side++) {
    let sum = 0;
    for (let i = 0; i < GW * GH / 2; i++) sum += allRaw[off + side * GW * GH / 2 + i];
    panelLuma[side].push(sum / (GW * GH / 2));
  }
}
const pulses = panelLuma.map(luma => luma.flatMap((v, f) => {
  if (!f || f === luma.length - 1) return [];
  const prev = luma[f - 1], next = luma[f + 1];
  return Math.abs(prev - next) < 3 && Math.abs(v - (prev + next) / 2) > 12 ? [(f / fps).toFixed(3)] : [];
}));
check(pulses.every(p => !p.length), '单帧明暗闪烁（面板平均亮度脉冲>12/255）', '上 ' + (pulses[0].join(',') || '无') + '，下 ' + (pulses[1].join(',') || '无'));
const stride = Math.max(1, Math.round(fps / 2));
const raw = Buffer.concat(Array.from({length: allN}, (_, f) => f).filter(f => f % stride === 0)
  .map(f => allRaw.subarray(f * GW * GH, (f + 1) * GW * GH)));
const n = Math.floor(raw.length / (GW * GH));
check(n >= Math.floor(duration * 2) - 1, '采样解码完整', n + ' 帧');
const half = GH / 2;
const top = [], bot = [], diffTop = [], diffBot = [];
let prev = null;
for (let f = 0; f < n; f++) {
  const off = f * GW * GH;
  let t = 0, b = 0, dt = 0, db = 0;
  for (let y = 0; y < GH; y++) {
    for (let x = 0; x < GW; x++) {
      const val = raw[off + y * GW + x];
      if (y < half) { t += val; if (prev) dt += Math.abs(val - prev[y * GW + x]); }
      else { b += val; if (prev) db += Math.abs(val - prev[y * GW + x]); }
    }
  }
  top.push(t / (GW * half));
  bot.push(b / (GW * half));
  if (prev) { diffTop.push(dt / (GW * half)); diffBot.push(db / (GW * half)); }
  prev = raw.subarray(off, off + GW * GH);
}
const range = (arr) => [Math.min(...arr), Math.max(...arr)].map((x) => x.toFixed(1)).join(' – ');
const still = (arr) => arr.filter((d) => d < 0.02).length;
check(Math.min(...top) > 8 && Math.min(...bot) > 8, '面板亮度（不是黑屏）', '上 ' + range(top) + '，下 ' + range(bot));
check(still(diffTop) === 0 && still(diffBot) === 0, '面板一直在动', '相邻采样画面几乎不变（平均差 < 0.02）的次数：上 ' + still(diffTop) + '，下 ' + still(diffBot) + '（共 ' + n + ' 个采样）');

console.log('\n' + (problems.length ? problems.length + ' 项有问题' : '全部通过'));
process.exit(problems.length ? 1 : 0);
