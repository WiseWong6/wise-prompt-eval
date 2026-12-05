# 云端铁路大桥 · MiniMax Code 版

三孔石砖铁路桥横跨两座岩山，蒸汽机车拖着绿皮车厢穿过云海。

## 信息
- 来源：@歪斯Wise（同本题存档）
- Agent：MiniMax Code
- 模型：MiniMax-M4 High（会话记录标识 custom_provider:provider-bbe8a0/MiniMax-M4，variant thinking，effort high）
- 日期：2026-12-03 19:35 PST（19:10 PST 开工，19:35 PST 交付）
- 耗时：25 分 02 秒
- Token：5.56M（精确 5,557,428，含缓存读取）

## 场景
三个巨大圆拱洞的灰褐石砖铁路桥连接两座岩石山体，黑红蒸汽机车牵引绿色车厢驶过，烟囱升起白色蒸汽；桥面有轨道与枕木，桥墩厚重；左侧山体挂下垂直瀑布，右侧是亮着暖色窗的铁路值班室和深色屋顶，周围有针叶树、信号灯、道岔、标牌和电线，底部是柔软云雾。操作：左键拖拽旋转，滚轮缩放。

## 看点
三孔石砖拱桥横跨两座岩山，蒸汽机车拖着绿皮车厢穿过，瀑布落入云海；日落色调从蓝到浅杏渐变。

## 实现
- 渲染与引擎：Three.js r187（0.187.0）WebGL，三渲二卡通着色加描边，默认三分之四等距略微俯视视角，自动居中取景。
- 加载方式：esbuild 打包后内联为完全自包含的单文件 HTML（约 1392 KB），零外部依赖，支持 `file://` 离线直接双击打开。
- 交互：OrbitControls 鼠标拖拽旋转、滚轮缩放。
- 已从默认视角、俯视、低角度、背面和近景截图检查渲染效果。
- 源码位置：原工程（8 个源码模块、`build.mjs`）在仓库外的 `minimax-test/08`。

## 已知限制
- 只在无头 Chromium 下验证，未在真实 GPU 上测帧率；Safari、Firefox 与触屏手势未测。

## 打开方式
直接双击打开 `works/cloud-railway-bridge-minimax-code-m4-high/index.html`（无需联网或本地服务器）。

## 复测记录
- 题目标识：16 套微缩世界 Diorama · 08 云端铁路大桥（存档原题，未改写）
- 制作会话：`mvs_9ae31385b8e54b2bb4f21b0258b3abc3`（独立会话）
- 制作目录：`minimax-test/08`（仓库外）
- 起止时间：2026-12-03 19:10 PST – 19:35 PST
- 耗时口径：首条用户消息时间戳至末条助手消息时间戳的墙钟时间，未剔除任何等待
- 用量：输入 59,394、缓存读取 5,337,980、输出 160,054，合计 5,557,428（按会话 messages.jsonl 各次模型请求 usage 汇总，共 36 次请求）
- 原始证据：本机 MiniMax Code 运行时里该会话的 `messages.jsonl`（按会话 ID 定位）

## 接入检查清单
- [x] `index.html` 在 `file://` 下直接双击能打开，首帧无白屏
- [x] 控制台 0 报错；无外部 CDN 依赖
- [x] 桌面与 390px 窄屏各看一次，无内容溢出、无不可操作控件
- [x] `preview/hero-thumb.webp`、`preview/hero-stage.webp` 已生成，尺寸符合
- [x] 场景页在 `目录.html` 中能加载（iframe 正常出画面，非空白）
- [x] `collection/collection.js` 条目已加：Agent、模型、耗时、Token 齐全，无估算值
- [x] 作品 README 按规范模板写完，含「已知限制」
- [x] 作为新变体追加，未覆盖已有版本
