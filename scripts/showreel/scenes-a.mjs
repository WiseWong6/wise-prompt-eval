// 场景 A：钩子 + 片名（hook）、十个带标签的世界（worlds）、口播点名的七个世界（trio）
import { sec, attr, video, lanes, scene, wrap, push, punch, label, labelWanted, CARD_CSS, LABEL_CSS } from './common.mjs';

// ── hook：四个世界各 24 帧硬切（首镜为雾港钟楼）→ 橙色片名（42 帧）→ 甩镜出（共 138 帧 = 4.60 s）──
export function hook() {
  const worlds = [
    { id: 'mist-harbor-clocktower', ms: 3.3 },
    { id: 'amazon-jelly', ms: 0.5 },
    { id: 'north-atlantic-storm@sol', ms: 1.0 },
    { id: 'endless-miniature-street@sol', ms: 0.5 },
  ];
  const lab = labelWanted(24);
  const clips = [];
  worlds.forEach((w, i) => {
    clips.push({ id: `hk-${i + 1}`, start: i * 24, dur: 24 });
    if (lab) clips.push({ id: `hk-l${i + 1}`, start: i * 24, dur: 24 });
  });
  const L = lanes(clips);
  const vids = worlds
    .map((w, i) => `    ${wrap(`hk-v${i + 1}`, w.id, video(`hk-${i + 1}`, w.id, i * 24, 24, { mediaStart: w.ms, track: L.get(`hk-${i + 1}`) }))}`)
    .join('\n');
  const labs = lab ? worlds.map((w, i) => `    ${label(`hk-l${i + 1}`, w.id, i * 24, 24, L.get(`hk-l${i + 1}`))}`).join('\n') : '';
  const body = `${vids}
${labs}
    <div id="hk-title" class="clip" data-start="${attr(96)}" data-duration="${attr(42)}" data-track-index="9">
      <div id="hk-tw" class="card" style="--shift: 110px">
        <div class="ground sol"></div>
        <div id="hk-n77" class="n77">100</div>
        <div class="w w1"><span id="hk-tiny">TINY</span></div>
        <div class="w w2"><span id="hk-worlds">WORLDS</span></div>
      </div>
    </div>`;
  const script = `${worlds.map((c, i) => push(`#hk-v${i + 1}`, i * 24, 24, 1.06)).join('\n')}
    tl.fromTo("#hk-n77", { scale: 1.5 }, { scale: 1, duration: ${sec(8)}, ease: "expo.out" }, ${sec(96)});
    tl.fromTo("#hk-tiny", { yPercent: 108 }, { yPercent: 0, duration: ${sec(8)}, ease: "expo.out" }, ${sec(102)});
    tl.fromTo("#hk-worlds", { yPercent: 108 }, { yPercent: 0, duration: ${sec(8)}, ease: "expo.out" }, ${sec(106)});
    tl.fromTo("#hk-tw", { x: 0 }, { x: -1920, duration: ${sec(6)}, ease: "power3.in" }, ${sec(132)});`;
  // 片名色块盖住下面的录屏、两行英文在容器里上滑：都是有意为之，声明后 lint 不报
  return scene('hook', `${CARD_CSS}${LABEL_CSS}`, body, script)
    .replace('<div class="ground sol"></div>', '<div class="ground sol" data-layout-allow-occlusion></div>')
    .replace('<div class="w w1">', '<div class="w w1" data-layout-allow-overflow>')
    .replace('<div class="w w2">', '<div class="w w2" data-layout-allow-overflow>');
}

// ── worlds：十个满幅世界，每两拍一个 + 左上角小字标签 ───────────────────
// 第一个镜头含 6 帧甩入（窗口 30 帧），最后一个镜头缓推到 1.05 倍后交给倍增网格的第一格
export function worlds() {
  const W = [
    { id: 'torchlight-depths', ms: 0.4 },
    { id: 'stillwater-moonlit-swamp', ms: 0.4 },
    { id: 'toy-rocket-booster-catch', ms: 1.1 },
    { id: 'railroad-world-voxel@astra', ms: 0.4 },
    { id: 'tiffany-stained-glass-lamp@sol-high', ms: 0.0 },
    { id: 'rice-field-breeze', ms: 0.4 },
    { id: 'corner-court-streetball', ms: 0.0 },
    { id: 'dusk-seaside-slope-town@sol-high', ms: 0.4 },
    { id: 'lintel-stonehenge', ms: 0.4 },
    { id: 'pagoda-mountain-city', ms: 0.4 },
  ];
  // 180 帧 = 6.00 s：首镜 24 帧（含甩入），中段 8 镜各 17 帧，尾镜 20 帧（交棒 grid）
  const win = W.map((_, i) => ({
    s: i === 0 ? 0 : 24 + 17 * (i - 1),
    e: i === 0 ? 24 : i === W.length - 1 ? 180 : 24 + 17 * i,
  }));
  const clips = [];
  W.forEach((_, i) => {
    clips.push({ id: `wd-${i + 1}`, start: win[i].s, dur: win[i].e - win[i].s });
    if (labelWanted(17)) clips.push({ id: `wd-l${i + 1}`, start: win[i].s, dur: win[i].e - win[i].s });
  });
  const L = lanes(clips);
  const vids = W.map(
    (w, i) => `      ${wrap(`wd-v${i + 1}`, w.id, video(`wd-${i + 1}`, w.id, win[i].s, win[i].e - win[i].s, { mediaStart: w.ms, track: L.get(`wd-${i + 1}`) }), { z: i + 1 })}`,
  ).join('\n');
  const labs = labelWanted(17)
    ? W.map((w, i) => `      ${label(`wd-l${i + 1}`, w.id, win[i].s, win[i].e - win[i].s, L.get(`wd-l${i + 1}`), 20)}`).join('\n')
    : '';
  const body = `    <div id="wd-stage">
${vids}
${labs}
    </div>`;
  const last = W.length - 1;
  const lines = [`    tl.fromTo("#wd-stage", { x: 1920 }, { x: 0, duration: ${sec(8)}, ease: "power3.out" }, 0);`];
  lines.push(push('#wd-v1', 0, 24, 1.05));
  for (let i = 1; i < last; i++) lines.push(punch(`#wd-v${i + 1}`, win[i].s, 10));
  lines.push(push(`#wd-v${last + 1}`, win[last].s, 20, 1.05));
  const css = `${LABEL_CSS}
  #wd-stage { position: absolute; inset: 0; }`;
  return scene('worlds', css, body, lines.join('\n'));
}

// ── trio：口播点名的八个世界（浮世绘 / 乐高 / 深夜的蓝眼泪 / 中世纪王国 / 蜂蜜 / 丝带 / 气泡水 / 水晶吊灯，共 249 帧 = 8.30 s）──
export function trio() {
  const T = [
    { id: 'dithered-samurai-pagoda', s: 0, e: 48, ms: 0.5 },
    { id: 'voxel-mammoth-fortress', s: 48, e: 62, ms: 0.4 },
    { id: 'glowing-tide-beach', s: 62, e: 120, ms: 0.4 },
    { id: 'opus-medieval-kingdom@sol', s: 120, e: 160, ms: 0.4 },
    { id: 'honey-drizzle-pour', s: 160, e: 180, ms: 0.6 },
    { id: 'satin-ribbon-bow-loop', s: 180, e: 194, ms: 0.0 },
    { id: 'ice-cream-soda-float', s: 194, e: 211, ms: 0.15 },
    { id: 'crystal-chandelier-burst@sol-high', s: 211, e: 249, ms: 0.6 },
  ];
  const clips = [];
  T.forEach((t, i) => {
    clips.push({ id: `tr-${i + 1}`, start: t.s, dur: t.e - t.s });
    if (labelWanted(t.e - t.s)) clips.push({ id: `tr-l${i + 1}`, start: t.s, dur: t.e - t.s });
  });
  const L = lanes(clips);
  const vids = T.map(
    (t, i) => `    ${wrap(`tr-v${i + 1}`, t.id, video(`tr-${i + 1}`, t.id, t.s, t.e - t.s, { mediaStart: t.ms, track: L.get(`tr-${i + 1}`) }), { z: i + 1 })}`,
  ).join('\n');
  const labs = T.map((t, i) => `    ${label(`tr-l${i + 1}`, t.id, t.s, t.e - t.s, L.get(`tr-l${i + 1}`), 20)}`).join('\n');
  const lines = T.map((t, i) => (t.e - t.s > 24 ? push(`#tr-v${i + 1}`, t.s, t.e - t.s, 1.05) : punch(`#tr-v${i + 1}`, t.s, 12)));
  return scene('trio', LABEL_CSS, `${vids}\n${labs}`, lines.join('\n'));
}
