// 把音乐的电平包络（carve 生成的 gain 节点那条 lane）换成按口播窗口手工设定的包络
// 用法：node patch-n5.mjs <index.html>
import fs from 'node:fs';
const file = process.argv[2];
// [时间 s, 增益 dB]：口播窗口内压低，句间抬回，爆点段 0 dB
export const ENV = [
  [0.0, 0], [0.05, 0], [0.30, -6.5],             // v1 0.13–7.31（开场争议与反问）
  [7.31, -6.5], [7.55, -3.5], [7.80, -7.5],      // v2 7.80–14.90（77次评测与惊喜）
  [14.90, -7.5], [15.05, -4], [15.22, -10.5],    // v3 15.22–18.36（浮世绘/乐高/蓝眼泪）
  [18.36, -10.5], [18.70, -3], [19.10, -8],      // v4 19.10–22.56（蜂蜜/丝带/气泡水）
  [22.56, -8], [22.78, -2.5], [22.98, -5.5],     // v5 22.98–24.48（快闪实录）
  [24.48, -5.5], [24.80, 0],                     // 爆点段 0 dB
  [49.20, 0], [49.42, -6], [50.90, -6], [51.15, -7.5], [52.78, -7.5], [53.05, -5.5], [54.36, -5.5], // 收尾三镜与语言即世界
];
const html = fs.readFileSync(file, 'utf8');
const tag = html.match(/<audio id="music"[^>]*>/)[0];
const unesc = (v) => v.replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const esc = (v) => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
const chain = JSON.parse(unesc(tag.match(/data-fx-chain="([^"]*)"/)[1]));
const duck = chain.nodes.find((n) => n.type === 'gain' && n.fromCarve);
if (!duck) throw new Error('音乐链里没有 carve 的 gain 节点');
const auto = JSON.parse(unesc(tag.match(/data-automation="([^"]*)"/)[1]));
const lane = auto.lanes.find((l) => l.target === `fx.${duck.id}.gain`);
if (!lane) throw new Error('没有找到电平包络 lane');
const before = lane.points.length;
lane.points = ENV.map(([t, v]) => ({ t, v }));
const next = tag.replace(/data-automation="[^"]*"/, `data-automation="${esc(JSON.stringify(auto))}"`);
if (next === tag) throw new Error('替换没有生效');
fs.writeFileSync(file, html.replace(tag, next));
console.log(`电平包络 ${duck.id}：${before} 点 -> ${lane.points.length} 点`);
