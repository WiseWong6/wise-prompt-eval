// 生成 scripts/showreel/fit-data.mjs：标签字色表 TONE 与取景表 FIT
// 用法：node scripts/make-fit-data.mjs [--clip-dir=<最终片段目录>] [--decisions=<决策表>]
// 决策表：{ shifted: [已用相机补丁居中的片段], fit: { 片段: [x0, x1, y0, y1] } }
// TONE：每个满幅镜头左上角标签区域按最终画面量亮度，纸白/墨色哪个对比度高用哪个。
// FIT：相机补丁没生效或用不了补丁的片段，在成片里放大平移，把主体包围盒移到画面中心。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { USES, measure, labelTone, fitFor } from './analyze-fit.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name, fallback) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
};
const CLIP_DIR = path.resolve(ROOT, arg('clip-dir', 'showreel-gpt62-sol-astra/assets/clips'));
const dec = JSON.parse(fs.readFileSync(path.resolve(ROOT, arg('decisions', '临时产物/v4-decisions.json')), 'utf8'));

const FIT = {}, TONE = {};
const seen = new Set();
for (const u of USES) {
  if (seen.has(u.clip)) continue;
  seen.add(u.clip);
  const m = measure(u, CLIP_DIR);
  if (m.w !== 1920 || m.h !== 1080) continue;
  const box = dec.fit[u.clip];
  let fit = box ? fitFor(box) : null;
  if (fit && fit.s === 1 && !fit.dx && !fit.dy) fit = fitFor(box, 0); // 留边放不下时改为贴边
  const tone = labelTone(m, fit);
  if (tone) TONE[u.clip] = tone.tone;
  if (fit && (fit.s !== 1 || fit.dx || fit.dy)) FIT[u.clip] = fit;
}
const body = `// 由 scripts/make-fit-data.mjs 根据最终片段生成：取景表与标签字色表
export const FIT = ${JSON.stringify(FIT, null, 1)};
export const TONE = ${JSON.stringify(TONE, null, 1)};
`;
fs.writeFileSync(path.join(ROOT, 'scripts/showreel/fit-data.mjs'), body);
console.log(`FIT ${Object.keys(FIT).length} 个：` + Object.entries(FIT).map(([k, v]) => `${k}(×${v.s})`).join(' '));
console.log(`TONE ${Object.keys(TONE).length} 个（纸白 ${Object.values(TONE).filter((t) => t === 'paper').length} / 墨色 ${Object.values(TONE).filter((t) => t === 'ink').length}）`);
