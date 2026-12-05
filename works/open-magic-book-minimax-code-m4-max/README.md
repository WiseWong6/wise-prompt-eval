# 打开的魔法书 · MiniMax Code 版

摊开的古书化作奇幻地貌，树屋、灯塔与瀑布河分布在左右书页。

## 信息
- 来源：@歪斯Wise（同本题存档）
- Agent：MiniMax Code
- 模型：MiniMax-M4 Max（会话记录标识 custom_provider:provider-bbe8a0/MiniMax-M4，variant thinking，effort max）
- 日期：2026-12-03 20:33 PST（19:53 PST 开工，20:33 PST 交付）
- 耗时：40 分 25 秒
- Token：4.10M（精确 4,095,572，含缓存读取）

## 场景
一本厚重古书摊开，书脊、封面与分层书页清晰可辨；左页是古树树屋，右页是灰石圆柱灯塔，带蓝色尖顶和观景平台；中央木桥连接两侧，蓝绿色河流从书页中缝流出形成瀑布，周围有岩石、花草、石子路、飞鸟、飘动纸片和红色书签。操作：左键拖拽旋转，滚轮缩放。

## 看点
书页就是地形：河流自订口流出成瀑布，纸片与飞鸟在书页上空飘动；暖金灯光与深蓝背景对比。

## 实现
- 渲染与引擎：Three.js r187（0.187.0）WebGL，三渲二卡通着色加描边，默认三分之四等距略微俯视视角，自动居中取景。
- 加载方式：esbuild 打包后内联为完全自包含的单文件 HTML（约 1434 KB），零外部依赖，支持 `file://` 离线直接双击打开。
- 交互：OrbitControls 鼠标拖拽旋转、滚轮缩放。
- 制作中修掉了书页顶面、草地与河面三角形绕序反向导致被背面剔除、露出下层封底棕色的问题。
- 源码位置：原工程（10 个源码模块、`build.mjs`）在仓库外的 `minimax-test/10`。

## 已知限制
- 只在本机无头 Chrome 下验证，未测 Safari、Firefox、真实 GPU 帧率与触屏手势；页面保留一个无视觉影响的调试句柄 window.__magicBook。

## 打开方式
直接双击打开 `works/open-magic-book-minimax-code-m4-max/index.html`（无需联网或本地服务器）。

## 复测记录
- 题目标识：16 套微缩世界 Diorama · 10 打开的魔法书（存档原题，未改写）
- 制作会话：`mvs_64e8e3ad6c0b4256ac0a7f70faf3ec6c`（本会话的子任务（worker 智能体））
- 制作目录：`minimax-test/10`（仓库外）
- 起止时间：2026-12-03 19:53 PST – 20:33 PST
- 耗时口径：首条用户消息时间戳至末条助手消息时间戳的墙钟时间，未剔除任何等待
- 用量：输入 75,476、缓存读取 3,842,164、输出 177,932，合计 4,095,572（按会话 messages.jsonl 各次模型请求 usage 汇总，共 26 次请求）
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
