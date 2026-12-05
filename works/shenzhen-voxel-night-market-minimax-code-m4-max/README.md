# 深圳雨后体素夜市 · MiniMax Code 版

雨后的深圳夜市体素沙盘：摊位蒸汽、霓虹与灯笼、缠绕电线、穿行的电动车和讨价还价的小人，背景是亮窗的住宅楼。

## 信息
- 来源：作者仓库 KostiKoNeuro/kimi-vs-astra 的 prompts/2a-diorama.md（GitHub @KostiKoNeuro），同本题存档
- Agent：MiniMax Code
- 模型：MiniMax-M4 Max（会话记录标识 custom_provider:provider-bbe8a0/MiniMax-M4，variant thinking，effort max）
- 日期：2026-12-03 22:24 PST（21:09 PST 开工，22:24 PST 交付）
- 耗时：74 分 31 秒
- Token：35.67M（精确 35,667,241，含缓存读取）

## 场景
一小块密集的城区在雨后入夜：16 个摊位带炒锅、面锅和蒸笼，23 处蒸汽与油烟升起；霓虹招牌与灯箱闪烁，68 只纸灯笼和灯串摇曳；电线杆之间拉着缠绕的电缆；8 辆电动车开着车灯在两条环线里穿行，另有 7 辆停着；86 个体素小人行走、吃东西、讨价还价；湿润地面有平面反射、水坑和雨滴涟漪；身后 4 栋住宅楼亮着窗。打开即播放 30 秒无缝循环的电影运镜，此模式下没有任何 UI；按 C 切到自由轨道（拖拽旋转、滚轮缩放、右键平移），再按 C 回到运镜。

## 看点
30 秒循环首尾真正无缝：接缝处位置差 0.002 单位，跨缝前后的速度是 23.98 与 23.94 u/s；运镜路径不穿过任何体素，速度在 8.8–30 u/s 之间无跳变。

## 实现
- 渲染与引擎：Three.js 0.160（WebGL），体素场景加泛光后期。
- 加载方式：单文件 HTML（约 90 KB，1174 行），无构建步骤；three.js 从公共 CDN（jsdelivr）加载，因此需要联网。
- 交互：默认电影运镜、无 UI；按 C 切换自由轨道（OrbitControls：拖拽旋转、滚轮缩放、右键平移），再按 C 以 1.6 秒过渡回到运镜。
- 体素全部由代码程序化生成（无外部模型、图片、贴图），光照烘焙后网格化；泛光后期；每帧 52 个 draw call、约 127 万三角形（两个通道合计），960×540 与 1920×1080（DPR 2）下 60 fps。
- 源码位置：单文件作品即源码，在仓库外的 `minimax-test/18`。

## 已知限制
- 只在 macOS 的无头 Chromium（ANGLE Metal）上测过，其他浏览器、GPU 与系统没有跑。没有中文字体的系统上的拉丁回退只通过 ?latin=1 验证过，没在真实无字体机器上试。蒸汽在摊位附近呈发光雾气，没有逐个发射器核对。窗口缩放处理未测。首屏加载约 4–6 秒（主要是 CDN）。需联网从 jsdelivr 加载 three.js 0.160。

## 打开方式
按提示词要求用本地 HTTP server 打开：`cd works/shenzhen-voxel-night-market-minimax-code-m4-max && python3 -m http.server 8766`，然后访问 `http://127.0.0.1:8766/index.html`；直接双击也能打开（需联网）。

## 复测记录
- 题目标识：Night Market Voxel Diorama（深圳夜市体素沙盘，存档原题，未改写）
- 制作会话：`mvs_881d9196ac7b4e478ec66a522804b909`（本会话的子任务，worker 智能体）
- 制作目录：`minimax-test/18`（仓库外）
- 起止时间：2026-12-03 21:09 PST – 22:24 PST
- 耗时口径：首条用户消息时间戳至末条助手消息时间戳的墙钟时间，未剔除任何等待
- 用量：输入 137,954、缓存读取 35,220,932、输出 308,355，合计 35,667,241（按会话 messages.jsonl 各次模型请求 usage 汇总，共 122 次请求）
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
