# Castle Jelly

瀑布流进果冻城堡的水下世界，帆船在吊桥旁巡航。拖过水面能造浪，倾斜方块或触碰松树可观察回弹，入夜后城堡亮窗，还会自动升起烟花。

## 作品信息

- 提示词来源：Tripo 提示词页《Castle Jelly 互动式 WebGPU 立体微缩场景》，标注作者 Vib3Coded、模型 GPT-6 Astra。此为该中文页公开的完整文本；若原帖是英文/日文，此或为站点译文。TripoGrowthLab/awesome-astra-prompts 目录收录同文与作者原文对照。 [转载出处](https://www.tripo3d.ai/zh/3d-prompts/castle-jelly-interactive-webgpu-diorama)。来源页公开的完整文本（可能是译文）；作者按页面署名为 Vib3Coded。
- 制作工具与模型　Codex · GPT-6.2 Astra Ultra
- 制作日期　2026-11-24（洛杉矶时间）
- 制作与验收耗时　27 分 20 秒
- Token 用量　3.74M

## 打开与操作

双击 [index.html](index.html) 打开。可以升降吊桥、投币、投球或触发落水礼炮。三套配色和四个滑块可调，手机从底部抽屉打开控件。 [场景预览](preview/hero-stage.webp)

## 实现与验收

在支持 WebGPU 的 Chrome 实测了水上与水下流动、航船、吊桥、投掷、造浪、方块倾斜、亮窗和烟花。390 × 844 模拟视口中检查了抽屉展开、滚动和操作。

手机真机和其他浏览器尚未实测。

## 制作记录

独立制作会话 `01a20df9-9fed-70a1-bb3d-90de1ec14eca` 于 06:33:16.023 开始，07:00:35.901 首次交付。按这段时间内 47 次不同的模型响应结算，涵盖准备、制作、测试和修正。输入 3.69M（其中缓存读取 3.59M），输出 0.05M，合计 3.74M。目录接入另计。
