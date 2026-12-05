# 海岛灯塔 · MiniMax Code 版

透明海水块中央的礁石小岛，红白灯塔、圆顶建筑与冒烟木屋错落其上。

## 信息
- 来源：@歪斯Wise（同本题存档）
- Agent：MiniMax Code
- 模型：MiniMax-M4 High（会话记录标识 custom_provider:provider-bbe8a0/MiniMax-M4，variant thinking，effort high）
- 日期：2026-12-03 18:41 PST（18:23 PST 开工，18:41 PST 交付）
- 耗时：18 分 30 秒
- Token：4.68M（精确 4,680,821，含缓存读取）

## 场景
礁石小岛位于正方形透明海水底座中央：红白条纹圆柱灯塔带红色灯室、玻璃窗和护栏，左侧是蓝绿色圆顶建筑，右侧是橙红瓦顶木屋，带阳台和冒烟的烟囱；前方木码头停着白帆船，周围有浮标、木桶、渔网、路灯和树；水下可见沙石、海草、珊瑚与岩石。操作：左键拖拽旋转，滚轮缩放。

## 看点
透明海水块把水上街景与水下珊瑚海草做成上下两个可看的层次，木屋烟囱持续冒烟；三渲二色阶加描边，阴影柔和。

## 实现
- 渲染与引擎：Three.js r187（0.187.0）WebGL，三渲二卡通着色加描边，默认三分之四等距略微俯视视角，自动居中取景。
- 加载方式：esbuild 打包后内联为完全自包含的单文件 HTML（约 1438 KB），零外部依赖，支持 `file://` 离线直接双击打开。
- 交互：OrbitControls 鼠标拖拽旋转、滚轮缩放。
- three r187 已移除 PCFSoftShadowMap，阴影改用 PCFShadowMap 加 shadow.radius 实现柔和阴影。
- 源码位置：原工程（11 个源码模块、`build.mjs`）在仓库外的 `minimax-test/06`。

## 已知限制
- 只在无头 Chromium（SwiftShader 软件渲染）下验证，未在真实 GPU 上测帧率；Safari、Firefox 与触屏手势未测。

## 打开方式
直接双击打开 `works/island-lighthouse-minimax-code-m4-high/index.html`（无需联网或本地服务器）。

## 复测记录
- 题目标识：16 套微缩世界 Diorama · 06 海岛灯塔（存档原题，未改写）
- 制作会话：`mvs_72add709f9564d84a5bd8931f544fc81`（独立会话）
- 制作目录：`minimax-test/06`（仓库外）
- 起止时间：2026-12-03 18:23 PST – 18:41 PST
- 耗时口径：首条用户消息时间戳至末条助手消息时间戳的墙钟时间，未剔除任何等待
- 用量：输入 64,512、缓存读取 4,490,540、输出 125,769，合计 4,680,821（按会话 messages.jsonl 各次模型请求 usage 汇总，共 33 次请求）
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
