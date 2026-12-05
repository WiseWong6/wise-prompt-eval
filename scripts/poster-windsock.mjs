import { fileURLToPath, pathToFileURL } from "node:url";
import { homedir } from "node:os";
import path from "node:path";

const { chromium } = await import("playwright").catch(() =>
  import(pathToFileURL(path.join(homedir(), ".npm-global/lib/node_modules/playwright/index.mjs")).href)
);

const output = fileURLToPath(new URL("../works/windsock-field/preview/hero-stage.png", import.meta.url));

const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
page.on("pageerror", (e) => console.log("PAGEERROR", e.message));
await page.goto("http://127.0.0.1:8899/works/windsock-field/index.html");
await page.waitForTimeout(2600);

// 场景铺满画布，镜头稍拉远以给缩略图的方形裁切留出余量。
await page.evaluate(() => {
  document.body.style.margin = "0";
  const wrap = document.querySelector(".wrap");
  wrap.style.cssText = "padding:0;max-width:none;margin:0";
  for (const sel of [".top", ".board", ".caption", ".footer", ".sidebar"]) {
    document.querySelector(sel).style.display = "none";
  }
  document.querySelector(".layout").style.cssText = "display:block;margin:0";
  document.querySelector(".main").style.cssText = "display:block";
  const shell = document.getElementById("sceneShell");
  shell.style.cssText =
    "position:fixed;inset:0;width:1600px;height:1000px;aspect-ratio:auto;border:0;border-radius:0;box-shadow:none";
  document.querySelector(".scene-badge").style.display = "none";
  document.querySelector(".scene-help").style.display = "none";
  // 拉远镜头：滚轮缩放受 camZoom 控制，用 wheel 事件模拟。
});
await page.mouse.move(800, 500);
await page.mouse.wheel(0, 40);

await page.waitForFunction(
  () => [...document.querySelectorAll(".plane-state")].some((n) => /FINAL|UPWIND|CROSSWIND|DOWNWIND|LOW PASS|LOOP/.test(n.textContent)),
  { timeout: 70000 }
);
await page.waitForTimeout(3000);
await page.screenshot({ path: output });
console.log("stage captured");
await browser.close();
