// 月夜沼泽 · ZCode 变体的验收与截图：用无头 Chromium 走真实 file:// 路径，
// 检查首帧、控制台、HUD 文案、拖拽 / 暂停 / 摄影模式 / 隐藏界面，并截取八个镜头与窄屏画面。
// 用法：node scripts/shot-stillwater-moonlit-swamp-zcode.mjs            输出到 shots/stillwater-moonlit-swamp-zcode
//       node scripts/shot-stillwater-moonlit-swamp-zcode.mjs preview    另写回 works/stillwater-moonlit-swamp/preview 的两张预览图
import { mkdir } from 'node:fs/promises';
import { execFileSync, spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { launchBrowser } from './browser.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const shots = join(root, 'shots/stillwater-moonlit-swamp-zcode');
const dir = join(root, 'works/stillwater-moonlit-swamp');
const preview = join(dir, 'preview');
const url = pathToFileURL(join(dir, 'index-zcode.html')).href;
// 预览图取自哪个镜头：制作会话交付时的主视觉用的是 gaze。
const HERO = 'gaze';
await mkdir(shots, { recursive: true });

const browser = await launchBrowser({
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=metal', '--ignore-gpu-blocklist']
});

const issues = [];
const requests = new Set();
function monitor(p, tag) {
  p.on('pageerror', (e) => { issues.push(tag + ' pageerror: ' + e.message); console.error(e.message); });
  p.on('console', (m) => { if (m.type() === 'error') { issues.push(tag + ' console: ' + m.text()); console.error(m.text()); } });
  p.on('requestfailed', (r) => issues.push(tag + ' requestfailed: ' + r.url() + ' ' + r.failure()?.errorText));
  p.on('response', (r) => { if (/^https?:/.test(r.url())) requests.add(`${r.status()} ${r.url()}`); });
}

// 记录第一笔 WebGL 绘制发生的时刻，作为「首帧已画出」的依据。
const firstDrawHook = () => {
  for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
    for (const Proto of [globalThis.WebGLRenderingContext, globalThis.WebGL2RenderingContext]) {
      if (!Proto?.prototype?.[name]) continue;
      const original = Proto.prototype[name];
      Proto.prototype[name] = function (...args) { window.__firstDraw ??= performance.now(); return original.apply(this, args); };
    }
  }
};
async function open(tag, ctx, query = '') {
  const p = await browser.newPage(ctx);
  monitor(p, tag);
  await p.addInitScript(firstDrawHook);
  await p.goto(url + query);
  await p.waitForFunction(() => window.__stillwater?.ready === true && window.__firstDraw !== undefined, null, { timeout: 120000 });
  return { p, firstDrawMs: await p.evaluate(() => Math.round(window.__firstDraw)) };
}
// 开场遮罩淡出要 2.6 秒，界面随后再淡入。
async function settled(p) {
  await p.waitForFunction(() => {
    const intro = document.getElementById('intro');
    return !intro || parseFloat(getComputedStyle(intro).opacity) < 0.01;
  }, null, { timeout: 40000 });
  await p.waitForTimeout(2000);
}
const overflow = (p) => p.evaluate(() => ({
  x: document.documentElement.scrollWidth - window.innerWidth,
  y: document.documentElement.scrollHeight - window.innerHeight
}));
// 两张截图之间相差的像素数。ImageMagick 7 把结果写到标准错误，形如「31286.8 (0.0195)」。
const changedPixels = (a, b) => Number((spawnSync('magick', ['compare', '-metric', 'AE', a, b, 'null:'], { encoding: 'utf8' }).stderr || '').trim().split(/\s+/)[0]);
// 八个镜头按播放顺序排布，p 是走到镜头时长的第几分之几。
const EDITS = [['emerge', 10], ['chase', 37], ['low', 64], ['side', 88], ['bow', 111], ['gaze', 135], ['detail', 157], ['quarter', 180]];

const report = { scene: 'works/stillwater-moonlit-swamp/index-zcode.html', views: {}, interactions: {} };
try {
  // 1. 桌面：普通打开，和双击文件一致。
  const desk = await open('desktop', { viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
  const p = desk.p;
  report.views.desktopFirstDrawMs = desk.firstDrawMs;
  await settled(p);
  report.views.desktopOverflow = await overflow(p);
  await p.screenshot({ path: join(shots, 'desktop-hud.png') });

  // 2. HUD 文案按题面逐项核对。
  const hud = await p.evaluate(() => {
    const t = (s) => document.querySelector(s)?.textContent.trim().replace(/\s+/g, ' ') ?? null;
    const shown = (s) => { const n = document.querySelector(s); return n ? parseFloat(getComputedStyle(n).opacity) : null; };
    return {
      brand: t('.brand-name'), place: t('.place-name'), clock: t('[data-hud="clock"]'), bearing: t('[data-hud="bearing"]'),
      title: t('.explore .title'), tagline: t('.tagline'), speed: t('[data-hud="speed"]'), mode: t('[data-hud="mode"]'),
      photo: t('[data-hud="photoLabel"]'), pause: t('[data-hud="pauseLabel"]'), hintKey: t('[data-hud="hintKey"]'), hintText: t('[data-hud="hintText"]'),
      discovery: t('[data-hud="discovery"]'), discoveryOpacity: shown('[data-hud="discovery"]'), hudOpacity: shown('#hud'), fps: t('[data-hud="fps"]')
    };
  });
  assert.equal(hud.brand, 'Stillwater');
  assert.equal(hud.place, '深沼泽');
  assert.equal(hud.clock, '19:26');
  assert.ok(/^\d{2,3}$/.test(hud.bearing ?? ''), `罗盘朝向应为度数: ${hud.bearing}`);
  assert.equal(hud.title, '苍鹭湾');
  assert.equal(hud.tagline, '给荒野留一点余地。');
  assert.equal(hud.speed, '15.9');
  assert.equal(hud.mode, '引导漂流');
  assert.equal(hud.photo, '摄影模式');
  assert.equal(hud.pause, '暂停');
  assert.match(hud.discovery ?? '', /^已发现\s*苍鹭湾$/);
  report.interactions.hud = hud;

  // 3. 真实鼠标与键盘：拖拽环顾、暂停、摄影模式、隐藏界面。
  const direction = () => p.evaluate(() => {
    const d = window.__stillwater.debug;
    return d.camera.getWorldDirection(new d.THREE.Vector3()).toArray().map((v) => +v.toFixed(4));
  });
  const before = await direction();
  await p.mouse.move(800, 500);
  await p.mouse.down();
  await p.mouse.move(560, 470, { steps: 14 });
  await p.mouse.up();
  await p.waitForTimeout(900);
  const after = await direction();
  assert.ok(before.some((v, i) => Math.abs(v - after[i]) > 0.01), `拖拽应改变视线: ${before} -> ${after}`);
  report.interactions.drag = { before, after };

  const mode = () => p.evaluate(() => document.querySelector('[data-hud="mode"]').textContent.trim());
  await p.keyboard.press('Space');
  await p.waitForTimeout(500);
  assert.equal(await mode(), '停泊');
  const speedPaused = await p.evaluate(() => document.querySelector('[data-hud="speed"]').textContent.trim());
  await p.keyboard.press('Space');
  await p.waitForTimeout(500);
  assert.equal(await mode(), '引导漂流');
  report.interactions.pause = { speedWhilePaused: speedPaused };

  await p.keyboard.press('p');
  await p.waitForTimeout(1200);
  assert.ok(await p.evaluate(() => document.getElementById('photoHud').classList.contains('is-on')), '按 P 应进入摄影模式');
  assert.equal(await mode(), '摄影模式');
  await p.screenshot({ path: join(shots, 'desktop-photo-mode.png') });
  await p.keyboard.press('Escape');
  await p.waitForTimeout(1200);
  assert.ok(!(await p.evaluate(() => document.getElementById('photoHud').classList.contains('is-on'))), 'Esc 应退出摄影模式');

  await p.keyboard.press('h');
  await p.waitForTimeout(1600);
  assert.ok(await p.evaluate(() => document.getElementById('hud').classList.contains('is-hidden')), '按 H 应隐藏界面');
  await p.keyboard.press('h');
  await p.waitForTimeout(1600);
  assert.ok(!(await p.evaluate(() => document.getElementById('hud').classList.contains('is-hidden'))), '再按 H 应恢复界面');

  // 小艇在漂流、水面在动：相机不动也该持续有变化，这里直接比整帧。
  await p.screenshot({ path: join(shots, 'anim-a.png') });
  await p.waitForTimeout(3000);
  await p.screenshot({ path: join(shots, 'anim-b.png') });
  const changed = changedPixels(join(shots, 'anim-a.png'), join(shots, 'anim-b.png'));
  assert.ok(changed > 20000, `场景应持续运动，两张截图相差 ${changed} 个像素`);
  report.interactions.changedPixelsOver3s = changed;
  report.views.stats = await p.evaluate(() => window.__stillwater.stats());
  await p.close();

  // 4. 八个镜头：用地址参数定位到确定时刻，隐藏界面只留画面。
  for (const [name, t] of EDITS) {
    const s = await open(name, { viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 }, `?t=${t}&shot=${name}&instant=1&ui=0&q=high&p=0.4`);
    await settled(s.p);
    await s.p.waitForTimeout(800);
    await s.p.screenshot({ path: join(shots, `shot-${name}.png`) });
    report.views[name] = await s.p.evaluate(() => window.__stillwater.stats());
    await s.p.close();
  }

  // 5. 窄屏 390px。
  const phone = await open('mobile', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  report.views.mobileFirstDrawMs = phone.firstDrawMs;
  await settled(phone.p);
  report.views.mobileOverflow = await overflow(phone.p);
  await phone.p.screenshot({ path: join(shots, 'mobile-hud.png') });
  await phone.p.close();

  assert.deepEqual(issues, []);
  report.requests = [...requests];

  if (process.argv.includes('preview')) {
    await mkdir(preview, { recursive: true });
    const source = join(shots, `shot-${HERO}.png`);
    execFileSync('magick', [source, '-quality', '90', join(preview, 'zcode-stage.webp')]);
    execFileSync('magick', [
      source, '-gravity', 'center', '-crop', '1333x1000+0+0', '+repage', '-resize', '520x390!', '-quality', '90',
      join(preview, 'zcode-thumb.webp')
    ]);
  }

  console.log(JSON.stringify(report, null, 1));
  console.log('首帧已画出；HUD 文案与题面一致；拖拽、暂停、摄影模式、隐藏界面正常；控制台无报错。');
} finally {
  await browser.close();
}
