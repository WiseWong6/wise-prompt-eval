# 无尽微缩街景 · MiniMax Code 版

一条循环不息的像素风微缩街道：配送自行车驶过整排小店，压过水坑留下涟漪、水花和逐渐消退的轮胎痕。

## 信息
- 来源：Tripo 提示词页（标注作者 Dash、模型 GPT-6 Astra），同本题存档
- Agent：MiniMax Code
- 模型：MiniMax-M4 Max（会话记录标识 custom_provider:provider-bbe8a0/MiniMax-M4，variant thinking，effort max）
- 日期：2026-12-03 22:03 PST（21:09 PST 开工，22:03 PST 交付）
- 耗时：53 分 33 秒
- Token：13.87M（精确 13,873,365，含缓存读取）

## 场景
湿润的沥青路面上，配送自行车载着骑手和车尾配送箱一路驶过一排小店——条纹雨棚、像素招牌、橱窗、屋顶杂物，间或有秋树和背景楼群；路面有镜面水坑，倒映店面灯光，车轮压过时荡开涟漪并扬起水花，轮胎痕随时间消散；树叶被车带起、被阵风吹走，也会从树上飘落；整个世界在顶点阶段按 x²、z² 轻微下压，呈弯曲感。右侧 Forge 面板可调 7 组 30 多个参数。操作：鼠标拖拽旋转、滚轮缩放，触屏单指拖拽、双指缩放。

## 看点
16 种 8 米街区变体预先建好、14 个网格槽位循环复用，128 米一个周期，接缝前后画面连续；涟漪与轮胎痕共用一张 1024×160 的波动方程模拟纹理；像素风靠低分辨率缓冲整数倍放大加色阶量化与有序抖动。

## 实现
- 渲染与引擎：Three.js 0.180，WebGPU 渲染路径（three/webgpu 与 TSL 着色器节点），不支持时回退 WebGL2。
- 加载方式：单文件 HTML（约 84 KB，1643 行），无构建步骤；three.js 从公共 CDN 加载，因此需要联网。
- 交互：鼠标拖拽旋转、滚轮缩放，触屏单指拖拽、双指缩放；Forge 面板参数改动实时生效。
- 渲染走 three.js WebGPU（three/webgpu + TSL），不支持时自动回退 WebGL2（?renderer=webgl 可强制）；每帧约 40 个 draw call、1.3 万三角形，帧率低于 43 时自动降渲染分辨率。
- 源码位置：单文件作品即源码，在仓库外的 `minimax-test/17`。

## 已知限制
- 没有在真实手机上跑过：60 fps 是 M2 Pro 上的数据，软件渲染下只有 24–50 fps，不能代表手机。涟漪与轮胎痕依赖半浮点渲染目标，检测不到时会关闭，这条降级路径没有实际触发过。竖屏默认取景只看过一张截图。需联网从 CDN 加载 three.js 0.180（默认 jsdelivr，不通时在地址后加 ?cdn=unpkg）。

## 打开方式
直接双击打开 `works/endless-miniature-street-minimax-code-m4-max/index.html`，需联网加载 three.js CDN；CDN 不通时在地址后加 `?cdn=unpkg`，强制 WebGL2 加 `?renderer=webgl`。

## 复测记录
- 题目标识：无尽微缩街道（WebGPU 像素风弯世界街道，存档原题，未改写）
- 制作会话：`mvs_f99379ff85294ef4a9e10f478a82a23d`（本会话的子任务，worker 智能体）
- 制作目录：`minimax-test/17`（仓库外）
- 起止时间：2026-12-03 21:09 PST – 22:03 PST
- 耗时口径：首条用户消息时间戳至末条助手消息时间戳的墙钟时间，未剔除任何等待
- 用量：输入 102,966、缓存读取 13,531,244、输出 239,155，合计 13,873,365（按会话 messages.jsonl 各次模型请求 usage 汇总，共 59 次请求）
- 原始证据：本机 MiniMax Code 运行时里该会话的 `messages.jsonl`（按会话 ID 定位）

## 接入检查清单
- [x] `index.html` 在 `file://` 下直接双击能打开（需联网），首帧无白屏
- [x] 控制台 0 报错；外部依赖只有 three.js CDN
- [x] 桌面与 390px 窄屏各看一次，无内容溢出、无不可操作控件
- [x] `preview/hero-thumb.webp`、`preview/hero-stage.webp` 已生成，尺寸符合（截图时用本地同版本 three.js 副本顶替 CDN，因为本机截图环境访问不到公共 CDN）
- [x] 场景页在 `目录.html` 中能加载（iframe 正常出画面，非空白）
- [x] `collection/collection.js` 条目已加：Agent、模型、耗时、Token 齐全，无估算值
- [x] 作品 README 按规范模板写完，含「已知限制」
- [x] 作为新变体追加，未覆盖已有版本
