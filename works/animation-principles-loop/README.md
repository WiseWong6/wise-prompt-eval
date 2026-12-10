# 动画五原则 · 微缩摄影棚

一块悬浮的时间轴上，像素 Claude 吉祥物用 8 秒循环把动画的五条原则逐条演出来。

这件作品列在目录的视频分栏，条目在 `collection/videos.js`；源页面留在本目录，成片、封面与工程包在 `videos/animation-principles-loop/`。

## 信息
- 来源：摇光
- Agent：Codex
- 模型：GPT-6 Astra Ultra
- 日期：2026-11-13 06:41 PST
- 耗时：14 分 18 秒
- Token：1,964,629（1.96M）

口径：数据取自制作会话 `codex://threads/01a1d54d-a21a-7533-b40f-7419aed15a18` 的原始日志。模型与推理档位取 `turn_context` 的 `model: gpt-6-astra`、`effort: ultra`；耗时取该回合 `task_started` 到 `task_complete` 的起止（06:26:48 → 06:41:06 PST，857,708 毫秒）；Token 是会话里 28 条 `token_usage_record` 按 `response_id` 去重后的合计，含缓存读取。制作中起过一个子代理 `/root/timing_review`，它的会话日志没有落盘，用量查不到，所以 Token 只含主会话；耗时是整回合的墙钟时间，已包含子代理并行的那段。

## 场景
纸色背景上悬着一块 12×6 的白色台面，台面本身就是一条时间轴：三条轨道、带帧号的标尺、中间轨道上五颗关键帧菱形。三盏灯（主光柔光箱、轮廓条灯、吊臂顶灯）在第一秒依次闪亮，吉祥物的眼睛会跟着看过去。随后它沿时间轴连跳四下，每落一次就点亮一颗菱形、掀起一圈格子涟漪并溅出 12 颗体素火花；橙色播放头匀速前进，正好在落地那一帧穿过菱形。第五秒起，一条虚线弧从第五颗菱形画回第一颗，吉祥物深蹲后翻一个 360° 的跟头落回起点，播放头在它身下倒带。左上角的清单在对应帧逐条点亮，最后停一拍、眨一下眼，灯光、菱形与标签同时熄灭，循环回到开头。

## 看点
像素 Claude 吉祥物在悬浮的时间轴上连跳四下、再翻一个 360° 的跟头；每一帧都由时间直接算出，8 秒首尾无缝。

## 成片
1080×1080、60 fps、480 帧、8.000 秒，H.264（libx264，CRF 16，BT.709），没有音轨。成片由 `index.html` 逐帧渲染，在挪入视频分栏时（2026-12-07）生成，用时约 2 分钟（Apple M2 Pro），不计入上面的制作耗时。渲染前脚本先核对第 480 帧与第 0 帧逐像素一致、乱序取帧结果一致。封面取第 360 帧（翻转最高点、五条原则标签全亮），720×720 居中放在 1280×720 的黑底上，与播放时一致。

## 实现
单文件 HTML，three.js 0.160.0 经 jsDelivr 的 importmap 引入，Geist Mono 来自 Google Fonts。画布 1080×1080，后处理依次是景深（焦点跟随吉祥物）、泛光、输出，以及颗粒、暗角与抖动着色器。所有动作都是时间的纯函数：`renderAt(t)` 只根据秒数算出姿态与事件状态，随机数在初始化时用固定种子生成，所以任意帧可复现，第 480 帧与第 0 帧逐像素一致。页面自带播放与暂停、拖动条，以及空格和方向键逐帧；`?frame=N` 停在指定帧，`?capture=1` 隐藏控件。

渲染脚本 `scripts/shot-animation-principles-loop.mjs` 在 1080×1080 的视口里打开 `index.html?capture=1&frame=0`，对第 0 到 479 帧逐帧调用 `renderAt(帧号 / 60)` 并截图，PNG 直接管道送进 ffmpeg 编码。

```
works/animation-principles-loop/
  README.md
  index.html             页面源文件，模型产出的原样
videos/animation-principles-loop/
  animation-principles-loop-1080p.mp4   成片
  poster.webp                           封面
  project.zip                           工程包：源页面、独立渲染脚本与说明
```

## 已知限制
- 需要联网：three.js 与 Geist Mono 都从 CDN 加载，断网时页面只显示一行提示，渲染脚本也会在等页面就绪时报错。
- 作品自身只在宽高都不小于 1080 的窗口里居中正确：1600×1000 时舞台下移 40px、底部被切掉；390 宽时整体偏到右下。直接打开 `index.html` 时请把窗口拉到 1080 以上。
- 场景不能拖拽旋转或缩放，镜头由时间决定。
- 播放控件只在鼠标悬停或暂停时出现，触屏没有悬停，只能看自动循环。
- 成片没有声音，原作品就没有设计声音。

## 打开方式
成片在目录的视频分栏播放。源页面 `works/animation-principles-loop/index.html` 可直接双击打开；需联网，会加载 jsDelivr 的 three@0.160.0 与 Google Fonts 的 Geist Mono。

## 复验
`node scripts/shot-animation-principles-loop.mjs render poster catalog`：核对源页面（规格、循环闭合、乱序取帧、自动播放、控制台），重渲成片与封面，并在目录页的视频分栏里验证条目、播放与下载。
