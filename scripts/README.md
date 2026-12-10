# scripts

在项目根目录执行脚本。独立复测后的 GPT 作品以 `works/` 里的单文件 HTML 为正式源码；只有从 `src/` 打包的作品才需要构建，其余直接打开或截图。其他作品沿用各自的构建与截图流程。

| 作品 | 构建 | 截图 / 预览 |
| --- | --- | --- |
| 常青公寓 | Vite 构建，见 `package.json` 与 `vite.config.js`（开发入口 `src/index.html`） | `shot.mjs`、`views.mjs`、`interiorviews.mjs`（都连 `npm run dev` 起的开发服务器） |
| 树脂港湾 | `build-jingbo.mjs` | `shot-jingbo.mjs` |
| 雨夜便利店街角 | `build-rainy.mjs` | `shot-rainy.mjs` |
| 博丽神社微缩庭院 | `build-hakurei.mjs` | `shot-hakurei.mjs` |
| 拾光夜市 | `build-market.mjs` | `shot-market.mjs` |
| 月球湖泊 | `build-moon-lake.mjs` | `shot-moon-lake.mjs` |
| 北大西洋风暴 | `build-storm.mjs` | `shot-storm.mjs` |
| 集装箱港口 | `build-container-port.mjs` | 无专用截图脚本（`build-container-port.mjs --dev` 出调试页） |
| 最后一节车厢 | `build-last-carriage.mjs` | `dev-last-carriage.mjs` |
| 机芯爆炸图 | 无构建（单文件手写） | `shot-movement.mjs`（`preview` 参数另出目录预览图） |
| 铁道万象 | Sol 用 `index.html`，Astra 用 `index-astra.html` | 在各自页面测试运行、调速与实体控制杆 |
| 纸上都市 | 无构建（单文件手写） | 在正式页面检查展开、收拢与中间状态 |
| 腾讯企鹅岛 | 无构建（单文件手写） | 在正式页面检查巡游、视角切换、截图与录制 |
| 雾港钟楼 | 直接打开对应单文件 | 在正式页面检查当地时间、飞艇与镜头动画 |
| 行星发动机（WorkBuddy 版） | 无构建（单文件手写） | `shot-planetary-workbuddy.mjs`（`preview` 参数另出目录预览图） |
| 波尔格瑞恩码头（WorkBuddy 版） | 无构建（单文件手写） | `shot-polgrain-workbuddy.mjs`（连拍挑帧，`preview` 参数另出目录预览图） |
| 金门大桥体素湾（WorkBuddy 版） | 无构建（单文件手写） | `shot-golden-gate-workbuddy.mjs`（七组取景，`SHOT=` 选机位，`preview` 参数另出目录预览图） |
| 16 套微缩世界 Diorama（Claude Code 版） | 无构建（单文件 HTML） | `shot-diorama-claude-code.mjs`（打开验证 + 桌面与 390px 窄屏截图，输出到 `shots/`） |
| 16 套微缩世界 Diorama（DeepSeek Harness 版） | 无构建（单文件 HTML） | `shot-diorama-deepseek-harness.mjs`（打开验证 + 桌面与 390px 窄屏截图，输出到 `shots/`） |
| 目录封面（全部作品） | 无 | `rebuild-covers.mjs` 重截并裁成 4:3 缩略图；`apply-covers.mjs` 写回 `works/<id>/preview` |
| Gemini 4 Neon 3:4 合集素材 | 无 | `record-dioramas-stepped.mjs`：固定时钟、直接控制相机轨迹，默认写 `assets/clips_v9/`，逐帧相机数据写 `临时产物/record-dioramas/clips_v9/`；七个局部表面修复场景保留原生深度、3× 画布及 PNG 无损截图，每帧默认 4 次时间采样后合成（`--samples=1` 可作单次采样对照），最终仍为 30 fps，其余沿用 2×、每帧 1 次；PNG 检查复用已有 Playwright 的解码器；`record-street-stepped.mjs`：固定机位，默认 1×、108 帧（3.6 秒） |
| 动画五原则 · 微缩摄影棚（视频分栏） | 无构建（单文件 HTML，源页面在 `works/` 下） | `shot-animation-principles-loop.mjs`（默认核对源页面；`render` 逐帧渲染成片，`poster` 出封面，`catalog` 验证目录视频分栏；成片与封面写 `videos/`） |

约定：

- 旧实现的专用截图脚本依赖当时的控件、场景接口和取景。复测版本的页面操作与验收结果以对应作品说明为准，目录海报来自该版真实浏览器截图。
- `--dev` 开发构建与调试输出写 `临时产物/`（`临时产物/build/`、`临时产物/output/`），不进仓库。
- 预览图输出到 `works/<id>/preview/`：`hero-stage.webp` 是 16:10 的加载图，`hero-thumb.webp` 是 520×390（4:3）的列表缩略图。
- 临时截图写到 `shots/`，属于本机产物，不随仓库分发。
- 根目录只保留入口 `目录.html`；常青公寓的开发入口在 `src/index.html`，作品页面一律在 `works/<id>/` 下。
- 脚本按 `build-<id>`（从 `src/` 打包）、`shot-<id>`（截图与预览）、`verify-<id>`（交互验证）、`poster-<id>`（目录海报）平铺命名；`sol-*`、`dev-*` 等前缀表示特定版本或调试用途。
- 需要浏览器的脚本统一从 `scripts/browser.mjs` 取 `chromium` / `launchBrowser`：优先用项目内 Playwright，找不到再用全局安装，启动失败回退系统 Chrome；不要在脚本里写死本机浏览器或 Playwright 的绝对路径。
