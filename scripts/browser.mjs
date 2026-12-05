/**
 * Playwright 的统一入口，避免把本机安装路径写进仓库。
 *
 * - 优先用项目内安装的 playwright，找不到再用全局安装的兜底。
 * - 启动时先按 Playwright 自带的浏览器启动，失败则回退到系统 Chrome。
 */
import { homedir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const candidates = [
  'playwright',
  pathToFileURL(path.join(homedir(), '.npm-global/lib/node_modules/playwright/index.mjs')).href,
];

let playwright;
for (const spec of candidates) {
  try {
    playwright = await import(spec);
    break;
  } catch {
    /* 换下一个候选 */
  }
}
if (!playwright) {
  throw new Error('找不到 Playwright：请在项目根目录安装（npm i -D playwright），或确认全局安装可用。');
}

export const { chromium, devices } = playwright;

/**
 * 与 chromium.launch 参数一致，只是不要求调用方指定浏览器路径。
 * 仍可显式传 executablePath 或 channel 覆盖。
 */
export async function launchBrowser(options = {}) {
  const opts = { headless: true, ...options };
  if (opts.executablePath || opts.channel) return chromium.launch(opts);
  try {
    return await chromium.launch(opts);
  } catch {
    // Playwright 自带浏览器未下载时，回退到系统 Chrome。
    return chromium.launch({ ...opts, channel: 'chrome' });
  }
}
