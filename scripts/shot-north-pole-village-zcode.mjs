// 北极圣诞村 · ZCode 变体的验收与截图：用无头 Chromium 走真实 file:// 路径，
// 检查首帧、控制台、拖拽 / 滚轮 / 自动旋转和持续动画，并截取桌面 / 近景 / 窄屏画面。
// 用法：node scripts/shot-north-pole-village-zcode.mjs            输出到 shots/north-pole-village-zcode
//       node scripts/shot-north-pole-village-zcode.mjs preview    另写回 works/north-pole-village/preview 的两张预览图
import { mkdir } from 'node:fs/promises';
import { execFileSync, spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { launchBrowser } from './browser.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const shots = join(root, 'shots/north-pole-village-zcode');
const dir = join(root, 'works/north-pole-village');
const preview = join(dir, 'preview');
const scene = join(dir, 'index-zcode.html');
const url = pathToFileURL(scene).href;
const DEFAULT_THETA = Math.PI / 4 + 0.1;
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
  await p.waitForFunction(() => window.__firstDraw !== undefined, null, { timeout: 90000 });
  const ms = await p.evaluate(() => window.__firstDraw);
  return { p, firstDrawMs: Math.round(ms) };
}
const overflow = (p) => p.evaluate(() => ({
  x: document.documentElement.scrollWidth - window.innerWidth,
  y: document.documentElement.scrollHeight - window.innerHeight
}));
// 两张截图之间相差的像素数；相机不动时，差值全部来自场景自身的动画。
// ImageMagick 7 把结果写到标准错误，形如「31286.8 (0.0195)」。
const changedPixels = (a, b) => {
  const r = spawnSync('magick', ['compare', '-metric', 'AE', a, b, 'null:'], { encoding: 'utf8' });
  return Number((r.stderr || '').trim().split(/\s+/)[0]);
};

const report = { scene: 'works/north-pole-village/index-zcode.html', views: {}, interactions: {} };
try {
  // 1. 桌面：普通打开，和双击文件一致。默认视角只在开头 4 秒内保持不动，之后会自己转。
  const desk = await open('desktop', { viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
  const dp = desk.p;
  report.views.desktopFirstDrawMs = desk.firstDrawMs;
  report.views.desktopOverflow = await overflow(dp);
  await dp.waitForTimeout(2600);
  await dp.screenshot({ path: join(shots, 'desktop-with-hud.png') });
  // 预览图只取场景：隐藏标题与操作提示浮层。
  await dp.evaluate(() => { document.getElementById('hud').style.display = 'none'; });
  await dp.screenshot({ path: join(shots, 'desktop-default.png') });
  await dp.close();

  // 2. 桌面 + 调试钩子：真实鼠标事件验证拖拽、滚轮、自动旋转，并确认场景一直在动。
  const dbg = await open('debug', { viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 }, '?debug');
  const p = dbg.p;
  await p.waitForFunction(() => window.__np?.view, null, { timeout: 60000 });
  await p.evaluate(() => { document.getElementById('hud').style.display = 'none'; });

  const t0 = await p.evaluate(() => window.__np.view.tTheta);
  await p.mouse.move(800, 480);
  await p.mouse.down();
  await p.mouse.move(1010, 540, { steps: 12 });
  await p.mouse.up();
  await p.waitForTimeout(900);
  const t1 = await p.evaluate(() => window.__np.view.tTheta);
  assert.ok(Math.abs(t1 - t0) > 0.05, `拖拽应改变方位角: ${t0} -> ${t1}`);
  assert.ok(await p.evaluate(() => document.getElementById('hint').classList.contains('hide')), '操作后提示应隐藏');
  const z0 = await p.evaluate(() => window.__np.view.tZoom);
  await p.mouse.wheel(0, -600);
  await p.waitForTimeout(900);
  const z1 = await p.evaluate(() => window.__np.view.tZoom);
  assert.ok(z1 > z0 + 0.2, `滚轮应拉近: ${z0} -> ${z1}`);

  // 相机固定住，3 秒前后各截一张，差值来自落雪、行人、烟和灯光。
  await p.evaluate(() => {
    const v = window.__np.view;
    v.tTheta = v.theta = Math.PI / 4 + 0.1; v.tPhi = v.phi = 0.88; v.tZoom = v.zoom = 1;
    window.__np.setTarget(0, 2, 0);
    window.__hold = setInterval(() => { v.last = performance.now(); }, 200);
  });
  await p.waitForTimeout(2000);
  await p.screenshot({ path: join(shots, 'anim-a.png') });
  await p.waitForTimeout(3000);
  await p.screenshot({ path: join(shots, 'anim-b.png') });
  const changed = changedPixels(join(shots, 'anim-a.png'), join(shots, 'anim-b.png'));
  assert.ok(changed > 20000, `场景应持续运动，两张截图相差 ${changed} 个像素`);
  report.interactions.animation = { changedPixels: changed, overSeconds: 3 };

  // 停止固定相机，4 秒无操作后应自己缓慢转起来。
  await p.evaluate(() => { clearInterval(window.__hold); window.__np.view.last = 0; });
  const a0 = await p.evaluate(() => window.__np.view.tTheta);
  await p.waitForTimeout(6500);
  const a1 = await p.evaluate(() => window.__np.view.tTheta);
  assert.ok(a1 - a0 > 0.05, `无人操作时应自动旋转: ${a0} -> ${a1}`);
  report.interactions.orbit = { dragTheta: [t0, t1], wheelZoom: [z0, z1], idleTheta: [a0, a1] };

  // 3. 取景：setView(方位角, 俯仰角, 缩放) + setTarget。
  const poses = [
    ['view-default', [0, 2, 0], [DEFAULT_THETA, 0.88, 1]],
    ['view-island', [0, 0, 0], [DEFAULT_THETA, 0.95, 0.42]],
    ['view-top', [0, 0, 0], [DEFAULT_THETA, 0.2, 0.8]],
    ['view-back', [0, 2, 0], [DEFAULT_THETA + Math.PI, 0.88, 1]],
    ['view-low', [0, 2, 0], [DEFAULT_THETA - 0.6, 1.25, 1]],
    ['close-center', [0, 2, 0], [DEFAULT_THETA, 0.88, 2.3]],
    ['close-workshop', [-12, 3, -7], [DEFAULT_THETA, 0.88, 2.0]],
    ['close-santa', [14, 2, -7], [DEFAULT_THETA, 0.88, 2.2]],
    ['close-sleigh', [10, 1, 7], [DEFAULT_THETA, 0.88, 2.8]],
    ['close-pond', [-13, 1, 9], [DEFAULT_THETA, 0.88, 2.2]]
  ];
  for (const [name, target, v] of poses) {
    await p.evaluate(([target, v]) => {
      const q = window.__np, view = q.view;
      view.last = performance.now();
      q.setTarget(target[0], target[1], target[2]);
      view.tTheta = view.theta = v[0]; view.tPhi = view.phi = v[1]; view.tZoom = view.zoom = v[2];
    }, [target, v]);
    await p.waitForTimeout(1500);
    await p.evaluate(() => { window.__np.view.last = performance.now(); });
    await p.screenshot({ path: join(shots, name + '.png') });
    report.views[name] = await p.evaluate(() => window.__np.info());
  }
  await p.close();

  // 4. 窄屏 390px。
  const phone = await open('mobile', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  report.views.mobileFirstDrawMs = phone.firstDrawMs;
  report.views.mobileOverflow = await overflow(phone.p);
  await phone.p.waitForTimeout(2600);
  await phone.p.screenshot({ path: join(shots, 'mobile-default.png') });
  await phone.p.close();

  assert.deepEqual(issues, []);
  report.requests = [...requests];

  if (process.argv.includes('preview')) {
    await mkdir(preview, { recursive: true });
    const source = join(shots, 'desktop-default.png');
    execFileSync('magick', [source, '-quality', '90', join(preview, 'zcode-stage.webp')]);
    execFileSync('magick', [
      source, '-gravity', 'center', '-crop', '1333x1000+0+0', '+repage', '-resize', '520x390!', '-quality', '90',
      join(preview, 'zcode-thumb.webp')
    ]);
  }

  console.log(JSON.stringify(report, null, 1));
  console.log('首帧已画出；拖拽、滚轮、自动旋转正常；场景持续运动；控制台无报错。');
} finally {
  await browser.close();
}
