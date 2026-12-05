# 无尽微缩街景 · Endless Pixel Street (WebGPU)

一条基于 **Three.js WebGPU + TSL（Three.js Shading Language）** 构建的无尽像素风微缩街道：一辆配送自行车沿湿润积水的沥青街道穿行于一排温暖灯火的小店之间，车轮碾过水坑时激起同心涟漪与飞溅水花，车后留下逐渐消退的湿润胎痕，秋日落叶随风与车尾气流四处散落，整个微缩世界沿地平线呈轻微弯曲。单文件 `index.html`，零构建，兼容桌面与手机端流畅运行，内置完整的 **Forge World Studio** 实时参数调节面板。

## 打开与交互

直接通过本地 HTTP 服务器或现代支持 WebGPU 的浏览器打开 `index.html`（不支持 WebGPU 的移动端/旧浏览器会自动无缝回退至 Three.js 内置 WebGL2 后端，共享同一套 TSL 着色器）：

- **`⚙ FORGE` 按钮 / `F` 键**：展开或收起 Forge 参数面板（含 5 套一键氛围预设与 27 项实时可调参数）
- **`A` / `D` 或 `←` / `→`**（移动端右下角 `◀` `▶` 触屏按钮）：手动转向，主动压过路面积水坑激起水花与涟漪
- **拖拽画布**：在预设视角下轻柔环顾微缩街景；在「自由环绕」视角下可完整旋转与缩放
- **`1`–`5`**：切换五种镜头视角（斜侧微缩 / 追尾跟拍 / 低角贴水 / 高空俯瞰 / 自由环绕）
- **`Space`**：暂停 / 继续模拟

## 核心技术与设计

- **弯曲世界 + 实时倒影对齐**：全部网格共享 TSL `applyWorldCurveFn` 顶点弯曲节点（同时支持前后弧度 `curvePitch`、横向弧度 `curveRoll` 与道路弯道 `curveTurn`）；在 `reflector()` 镜像通道（`cameraPosition.y < 0`）自动翻转垂直弯曲符号，令弯曲路面与水坑中的店铺/路灯/单车实时倒影在任意曲率下像素级贴合且无近裁剪面断层。
- **JS / TSL 同源水坑与同心涟漪**：水坑分布场在 CPU 轮胎碰撞检测与 GPU TSL 路面着色器中完全同源。前后轮胎碾过积水时实时向 24 槽位 GPU 环形缓冲区注入同心波纹，同步驱动倒影 UV 折射与高光涟漪环，并触发侧向 V 型与车尾水花粒子池。
- **动态消退湿胎痕**：170 段动态 GPU 弯曲网格紧贴后轮轨迹生成像素人字胎纹，驶过水坑时湿润度补满、驶离后随时间按 `trackFadeTime` 平滑消退。
- **无尽街区与配送单车**：16 间模块化微缩店铺（面包屋、喫茶馆、拉面屋、旧书店、花房、24H 便利店、唱片铺、甜品角）搭配纯程序化 `NearestFilter` 像素贴图、架空电线、复古路灯与秋叶行道树无缝循环；配送自行车配备旋转辐条轮、发光复古车灯、双节逆运动学踩踏骑手与随风飘动围巾。
- **像素艺术管线与移动端优化**：基于 WebGPU `PostProcessing` + `pixelationPass`（MRT 深度轮廓墨线 + 法线高光勾边）+ `renderOutput` + 像素网格锁定的 4×4 拜耳有序抖动与色阶量化；移动端自动启用低分辨率反射、精简 DPR 与底部抽屉式 Forge 面板。

## 来源

- 提示词：Tripo 提示词页（标注作者 Dash、模型 GPT-6 Astra）：<https://www.tripo3d.ai/zh/3d-prompts/gpt-6-astra-2096956214680965501>
- 模型：Gemini 4 Neon Extra
- Agent：Antigravity
- 耗时：43 分钟（会话 `3c935fad-53ae-422b-804c-55770a157043`）
- Token：8.02M（输出 0.14M，含缓存）

## 校验与预览

运行 `node scripts/shot-endless-street.mjs` 可在无头 Chromium（WebGPU）下执行桌面与移动端回归截图，并生成 `preview/hero-stage.webp`（1600×1000）与 `preview/hero-thumb.webp`（260×260）。
