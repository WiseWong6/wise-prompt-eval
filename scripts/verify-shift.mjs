// 验证重录片段是纯平移：旧片与新片在重叠区域逐像素比较（PSNR 高说明只是窗口平移，没有拉伸或运镜变化）
// 用法：node scripts/verify-shift.mjs <shifts.json> <旧片目录> <新片目录>
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const [shiftsFile, oldDir, newDir] = process.argv.slice(2);
const shifts = JSON.parse(fs.readFileSync(shiftsFile, 'utf8'));
let bad = 0;
for (const [id, [dx, dy]] of Object.entries(shifts)) {
  const oldFile = path.join(oldDir, id + '.mp4'), newFile = path.join(newDir, id + '.mp4');
  if (!fs.existsSync(newFile)) { console.log(id.padEnd(40), '缺新片'); bad++; continue; }
  const w = 1920 - Math.abs(dx), h = 1080 - Math.abs(dy);
  const r = spawnSync('ffmpeg', ['-nostdin', '-v', 'info', '-i', oldFile, '-i', newFile,
    '-lavfi', `[0:v]crop=${w}:${h}:${Math.max(0, dx)}:${Math.max(0, dy)}[a];[1:v]crop=${w}:${h}:${Math.max(0, -dx)}:${Math.max(0, -dy)}[b];[a][b]psnr`, '-f', 'null', '-'], { maxBuffer: 1 << 26 });
  const m = /average:([0-9.]+|inf)/.exec(r.stderr.toString());
  const v = m ? Number(m[1]) : NaN;
  const ok = v >= 34;
  if (!ok) bad++;
  console.log(id.padEnd(40), String(dx).padStart(5), String(dy).padStart(5), (m ? m[1] : '?').padStart(8), ok ? '✓ 纯平移' : '✗ 不是纯平移');
}
console.log(bad ? `\n${bad} 段不是纯平移` : '\n全部是纯平移');
