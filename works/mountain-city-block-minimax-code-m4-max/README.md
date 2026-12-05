# 立体山城街区 · MiniMax Code 版

沿陡坡层叠的山城街区，从顶层阳台一直到底层剖面站台。

## 信息
- 来源：@歪斯Wise（同本题存档）
- Agent：MiniMax Code
- 模型：MiniMax-M4 Max（会话记录标识 custom_provider:provider-bbe8a0/MiniMax-M4，variant thinking，effort max）
- 日期：2026-12-03 20:40 PST（19:53 PST 开工，20:40 PST 交付）
- 耗时：47 分 39 秒
- Token：10.33M（精确 10,329,356，含缓存读取）

## 场景
三至四层城市混合建筑沿陡峭混凝土山坡层叠而上：上层是住宅与商业空间，中层是茶馆和街道，下层是开放剖面的轨道交通站台；住宅有阳台、窗户、空调外机和晾晒设施，街道有室外楼梯、栏杆、绿植、招牌和路灯，底部站台有轨道、钢结构和红黄蓝城市管线。操作：左键拖拽旋转，滚轮缩放。

## 看点
从顶层民居阳台一路走到中层茶馆梯道，再下到底层剖面站台与彩色管线，竖向层次分明；暖黄窗灯带柔和辉光。

## 实现
- 渲染与引擎：Three.js r187（0.187.0）WebGL，三渲二卡通着色加描边，默认三分之四等距略微俯视视角，自动居中取景。
- 加载方式：esbuild 打包后内联为完全自包含的单文件 HTML（约 1400 KB），零外部依赖，支持 `file://` 离线直接双击打开。
- 交互：OrbitControls 鼠标拖拽旋转、滚轮缩放。
- 制作中修掉了立面坐标系混用绝对标高导致上层窗户阳台悬空，以及滚轮缩放不触发重绘（渲染循环只依赖 controls.update() 返回值）两个缺陷。
- 源码位置：原工程（10 个源码模块、`build.mjs`）在仓库外的 `minimax-test/12`。

## 已知限制
- 只在无头 Chromium 下验证，未在 Safari、Firefox 或真实 GPU 上验证；触屏手势未测，未做帧率测量。站台额外加了一节提示词未要求的短编组列车，不需要可删掉 src/station.js 里的 buildTrain(b) 调用。

## 打开方式
直接双击打开 `works/mountain-city-block-minimax-code-m4-max/index.html`（无需联网或本地服务器）。

## 复测记录
- 题目标识：16 套微缩世界 Diorama · 12 立体山城街区（存档原题，未改写）
- 制作会话：`mvs_2db0dab78ea54e1aa2577d81aa8e2057`（本会话的子任务（worker 智能体））
- 制作目录：`minimax-test/12`（仓库外）
- 起止时间：2026-12-03 19:53 PST – 20:40 PST
- 耗时口径：首条用户消息时间戳至末条助手消息时间戳的墙钟时间，未剔除任何等待
- 用量：输入 148,020、缓存读取 9,966,336、输出 215,000，合计 10,329,356（按会话 messages.jsonl 各次模型请求 usage 汇总，共 50 次请求）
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
