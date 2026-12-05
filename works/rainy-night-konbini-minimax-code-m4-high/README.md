# 雨夜24小时便利店 · MiniMax Code 版

深蓝雨夜里高架桥下的街角便利店微缩模型，湿润路面实时倒映店灯与霓虹。

## 信息
- 来源：@歪斯Wise（同本题存档）
- Agent：MiniMax Code
- 模型：MiniMax-M4 High（会话记录标识 custom_provider:provider-bbe8a0/MiniMax-M4，variant thinking，effort high）
- 日期：2026-12-03 19:00 PST（18:23 PST 开工，19:00 PST 交付）
- 耗时：37 分 17 秒
- Token：9.12M（精确 9,122,199，含缓存读取）

## 场景
深蓝夜色里的街角便利店：绿白招牌、透明玻璃幕墙、货架、冰柜、收银台、微波炉与明亮顶灯；上方斜向横跨一段混凝土高架公路，带护栏、车道标线、路灯、交通标识和车辆；下方有浅灰面包车、售货机、电话亭、红色邮筒和电线杆，整块正方形道路底座上雨丝落下、积水倒映灯光。操作：左键拖拽旋转，滚轮缩放。

## 看点
湿润路面用平面镜像实时反射店灯与霓虹，再叠泛光与法线/深度描边，冷蓝夜色与暖白店灯形成强烈对比；雨丝与积水涟漪持续流动。

## 实现
- 渲染与引擎：Three.js r187（0.187.0）WebGL，三渲二卡通着色加描边，默认三分之四等距略微俯视视角，自动居中取景。
- 加载方式：esbuild 打包后内联为完全自包含的单文件 HTML（约 668 KB），零外部依赖，支持 `file://` 离线直接双击打开。
- 交互：OrbitControls 鼠标拖拽旋转、滚轮缩放。
- 后期链：主渲染 → 描边 → UnrealBloom → OutputPass → FXAA；另有地面镜像反射贴图。合成缓冲与反射贴图都是半浮点且不开 MSAA（HalfFloat + 多重采样在 ANGLE Metal 下会产出无效值，经泛光扩散后整帧只剩背景色），抗锯齿由链尾 FXAA 承担。
- 源码位置：原工程（12 个源码模块、`build.mjs`）在仓库外的 `minimax-test/05`。

## 已知限制
- 在无头 Chrome 的 ANGLE Metal（Apple M2 Pro，真实 GPU）与 SwiftShader 软件渲染两条路径下都确认过画面与交互；未做帧率测量。Safari、Firefox 与触屏手势未测。

## 打开方式
直接双击打开 `works/rainy-night-konbini-minimax-code-m4-high/index.html`（无需联网或本地服务器）。

## 复测记录
- 题目标识：16 套微缩世界 Diorama · 05 雨夜24小时便利店（存档原题，未改写）
- 制作会话：`mvs_35b03a23998348018ef90e4c09dce1a1`（独立会话）
- 制作目录：`minimax-test/05`（仓库外）
- 起止时间：2026-12-03 18:23 PST – 19:00 PST
- 耗时口径：首条用户消息时间戳至末条助手消息时间戳的墙钟时间，未剔除任何等待
- 用量：输入 64,658、缓存读取 8,877,832、输出 179,709，合计 9,122,199（按会话 messages.jsonl 各次模型请求 usage 汇总，共 49 次请求）
- 原始证据：本机 MiniMax Code 运行时里该会话的 `messages.jsonl`（按会话 ID 定位）
- 接入后修复（不计入耗时与 Token）：目录接入时发现该场景在 ANGLE Metal 下只渲染出背景色（原工程与内联版同样如此，子会话当时只在软件渲染下验证）。逐个关闭后期环节定位到合成缓冲与反射贴图的 HalfFloat + 4 倍 MSAA 组合，关闭两处 MSAA 后在 Metal 与 SwiftShader 下均正常出画面

## 接入检查清单
- [x] `index.html` 在 `file://` 下直接双击能打开，首帧无白屏
- [x] 控制台 0 报错；无外部 CDN 依赖
- [x] 桌面与 390px 窄屏各看一次，无内容溢出、无不可操作控件
- [x] `preview/hero-thumb.webp`、`preview/hero-stage.webp` 已生成，尺寸符合
- [x] 场景页在 `目录.html` 中能加载（iframe 正常出画面，非空白）
- [x] `collection/collection.js` 条目已加：Agent、模型、耗时、Token 齐全，无估算值
- [x] 作品 README 按规范模板写完，含「已知限制」
- [x] 作为新变体追加，未覆盖已有版本
