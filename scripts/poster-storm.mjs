// 临时：采集收藏封面帧（灯塔光束扫向镜头 + 船同框）
import { chromium, launchBrowser } from './browser.mjs';
import path from 'node:path';

const root = process.cwd();
const browser = await launchBrowser({
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=metal', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto('file://' + path.join(root, 'works/north-atlantic-storm/index.html'), { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__storm, null, { timeout: 60000 });
await page.keyboard.press('Enter');
await page.waitForTimeout(2500);
await page.evaluate(() => {
  window.__storm.setStorm(0.85);
  const s = window.__storm.state.ship;
  // 机位：船与灯塔连线中点的外侧，略高于浪
  const mx = s.x * 0.5, mz = s.z * 0.5;
  const len = Math.hypot(s.x, s.z) || 1;
  const px = -s.z / len, pz = s.x / len;
  window.__storm.setCamera([mx + px * 150, 30, mz + pz * 150], [mx * 0.9, 16, mz * 0.9]);
});
// 等光束扫向镜头方向
await page.waitForFunction(() => {
  const d = window.__storm.debug;
  const dir = d.island.getBeamDir();
  const cam = d.camera.position;
  const lx = cam.x - 0, lz = cam.z - 0;
  const l = Math.hypot(lx, lz) || 1;
  return (dir.x * lx / l + dir.z * lz / l) > 0.86;
}, null, { timeout: 20000, polling: 100 });
await page.waitForTimeout(300);
await page.screenshot({ path: path.join(root, 'shots/storm/poster.png') });
console.log('poster captured');
await browser.close();