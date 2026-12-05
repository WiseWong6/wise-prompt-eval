# 极地冰山科研站 · MiniMax Code 版

漂浮冰山的雪顶科研营地与水下蓝冰洞穴同框，极光挂在天上。

## 信息
- 来源：@歪斯Wise（同本题存档）
- Agent：MiniMax Code
- 模型：MiniMax-M4 Max（会话记录标识 custom_provider:provider-bbe8a0/MiniMax-M4，variant thinking，effort max）
- 日期：2026-12-03 20:41 PST（19:53 PST 开工，20:41 PST 交付）
- 耗时：48 分 01 秒
- Token：7.45M（精确 7,447,711，含缓存读取）

## 场景
漂浮冰山顶上是白色雪地、两层科研站、橙色帐篷和红色越野车，科研站有明亮暖窗、楼梯和天线；冰山上下剖面可见半透明浅蓝冰晶、裂纹、气泡和水下洞穴，水里有鲸鱼、鱼群和水母；营地有储物箱、探照灯和旗帜，天空是绿色与紫色极光。操作：左键拖拽旋转，滚轮缩放（平移已关闭）。

## 看点
同一块冰山同时呈现雪顶营地与水下蓝冰洞穴两层世界，鲸鱼在剖面水体内游弋，极光始终挂在画面上部。

## 实现
- 渲染与引擎：Three.js r187（0.187.0）WebGL，三渲二卡通着色加描边，默认三分之四等距略微俯视视角，自动居中取景。
- 加载方式：esbuild 打包后内联为完全自包含的单文件 HTML（约 660 KB），零外部依赖，支持 `file://` 离线直接双击打开。
- 交互：OrbitControls 鼠标拖拽旋转、滚轮缩放。
- 软件渲染下会多出 4 条 GPU stall due to ReadPixels 驱动提示，空白 WebGL 页同样触发，与页面代码无关。
- 源码位置：原工程（9 个源码模块、`build.mjs`）在仓库外的 `minimax-test/11`。

## 已知限制
- 只在本机无头 Chrome 上验证；硬件 GPU 路径下确认过控制台与交互，但没有逐帧核对性能；Firefox、Safari、触屏手势和高分屏未测。极光按镜头相对方位绘制，是有意设计而非物理天空；窗口缩放时会重置缩放。

## 打开方式
直接双击打开 `works/polar-iceberg-station-minimax-code-m4-max/index.html`（无需联网或本地服务器）。

## 复测记录
- 题目标识：16 套微缩世界 Diorama · 11 极地冰山科研站（存档原题，未改写）
- 制作会话：`mvs_abaf492a0b2e4281ac2285e802697797`（本会话的子任务（worker 智能体））
- 制作目录：`minimax-test/11`（仓库外）
- 起止时间：2026-12-03 19:53 PST – 20:41 PST
- 耗时口径：首条用户消息时间戳至末条助手消息时间戳的墙钟时间，未剔除任何等待
- 用量：输入 55,421、缓存读取 7,197,968、输出 194,322，合计 7,447,711（按会话 messages.jsonl 各次模型请求 usage 汇总，共 46 次请求）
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
