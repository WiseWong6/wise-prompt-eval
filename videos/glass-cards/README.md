# 玻璃卡片显现折射

六张黑银玻璃卡片在空间中展开。音乐、天气和控制中心依次移到前景，随后一枚凸泡放大短信「海边见」，收进 WISE MOTION 的第一个 O。

## 观看

在[作品目录](../../目录.html#video/ji-think-in-light)的「视频 → 界面动效 → 悬浮卡片」中取消勾选「极光透镜」，即可同步播放两版玻璃卡片。拖到 5.64 秒附近可以比较短信折射。两版均为 1066×600、60 fps、7.20 秒，无音轨。

| 成片 | 制作工具 | 制作耗时 | Token |
| --- | --- | --- | --- |
| [GPT-6.3 Astra Extra High](glass-cards-astra-600p.mp4) | Codex | 16 分 18 秒 | 4,173,742 |
| [MiniMax-M4 Max](glass-cards-600p.mp4) | MiniMax Code | 1 小时 13 分 14 秒（两段有效执行） | 16.74M |

两版共用 [Wise Motion 原题](https://github.com/WiseWong6/wise-motion/blob/main/references/effects/glass-interface-sequence.md)。「极光透镜」使用另一份题面。

## Codex 版制作记录

2026-12-14 01:18:45 至 01:35:03 PST，包含渲染与自验，目录接入另计。按制作会话的 53 条响应去重汇总，输入 4,141,128 Token（含缓存读取 4,059,392），输出 32,614。同期有其他任务运行，本片未使用子代理。

目录使用原始 MP4，封面取自第 61 帧（从 0 开始）。本机可从播放器右上角下载含成片的 Remotion 工程包。解压后在 `GlassMotion` 目录执行 `npm ci`，再用 `npm run preview` 预览、`npm test` 检查或 `npm run render` 重新导出。重新导出会覆盖包内同名 MP4。

## 已知限制

制作会话使用了本机已有的依赖和字体，未做严格的读取隔离。短信与片尾短句由制作会话补写。字标取自 Oswald Bold 字形，未与题面提及的参考工程逐像素比对。
