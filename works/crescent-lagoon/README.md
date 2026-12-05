# 热带海湾 · Crescent Lagoon

10×10 圆角透明水块中的程序化月牙形热带海湾微缩景观。单文件 `index.html`，无构建步骤，
Three.js r160 通过 import map 从 CDN 加载（OrbitControls / BufferGeometryUtils / RoundedBoxGeometry）。

## 结构

- **渲染管线**：不透明场景 → MSAA HalfFloat RT（含 resolve 到 DepthTexture）→ 复制到第二 RT
  → 水体网格（手动物深度测试 + Beer–Lambert 吸收 + 屏幕空间折射 + 菲涅耳天空反射）→
  全屏 ACES / sRGB / 移轴模糊。画布透明，CSS 暖白背景透出（明暗主题跟随 `prefers-color-scheme`）。
- **地形**：约 400×400 高度场，IQ 式弧形 SDF 月牙峭壁 + fbm 域扭曲，裁剪进圆角水块并沿边界
  裙边；地平线 AO 在 CPU 上按顶点烘焙；高度/坡度/AO 写入 HalfFloat 数据纹理供泡沫与波浪掩膜使用。
- **水体**：顶面 + 顶缘圆角 + 可拉伸侧壁的单一网格（`mergeGeometries` 合并），潮位整体升降；
  256² HalfFloat ping-pong 波动方程模拟（60 Hz 固定步进），鼠标划过注入胶囊水滴、点击水花，
  波浪从陆地掩膜与水块边界反射；海岸泡沫只在缓坡带贴水线生成并带呼吸感；海床程序化焦散。
- **植被与礁石**：约 3.6k 菜花状树冠实例（顶点噪声位移 + 片元凹凸），裸岩区留白；
  巨石 / 海床碎石实例化，岩层、水痕、湿带、藻类全部在片元内按世界高度着色。

## 截图

`scripts/shot-crescent.mjs`（Playwright 无头 Chromium，`window.__bay` 测试 API）。
