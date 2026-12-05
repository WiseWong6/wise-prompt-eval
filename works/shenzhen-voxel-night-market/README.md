# 深圳雨后体素夜市 · Night Market Voxel Diorama

一座程序化生成的雨后深圳夜市三维体素微缩景观：握手楼与城中村住宅高塔、竖排与横排体素霓虹招牌、雨后湿润反光路面与水洼涟漪、红灯笼与细线架空电缆、七处烟火摊档（炒粉 wok 火苗、炭火烧烤、关东煮/汤粉、鲜果切、手打柠檬茶、鸡蛋仔糖水、潮流小摊）、露天大排档桌椅、榕树与共享单车、穿行外卖电动车与行人、飘升蒸汽与细雨。单文件 HTML，Three.js 通过 CDN importmap 引入，零构建。

## 打开

通过任意本地 HTTP 服务器打开 `index.html`（或通过 `目录.html` 直接预览）：

- 默认进入 **30 秒无缝循环电影运镜模式**（无任何 UI 元素）
- 按 **`C`** 键切换到自由轨道视角（左键拖拽旋转 · 滚轮缩放 · 右键平移）
- 再按 **`C`** 键平滑过渡回 30 秒电影循环

首次打开需要联网加载 Three.js CDN 模块；之后浏览器会自动缓存。

## 场景与技术

- **体素引擎**：`92 × 94 × 92` 整数体素网格，隐面剔除 + 四邻域顶点环境光遮蔽（AO）烘焙；按材质分为哑光体素、湿润表面、低过曝 HDR 霓虹、暖光窗景与半透明玻璃五个静态网格。
- **雨后地面倒影**：基于 Three.js `Reflector` 的自定义线性 HDR 着色器，结合程序化路面/水洼遮罩纹理、雨滴同心涟漪扰动与菲涅尔视角反射，让招牌、灯笼、车灯与楼窗实时倒映在湿滑路面。
- **动态世界**：全部动态角色与道具均由体素方块实例化渲染（`InstancedMesh`），包括 30 名步行路人（持伞、刷手机、提购物袋、拿柠檬茶）、5 辆穿行外卖与通勤电动车（黄/蓝外卖箱、前照灯与尾灯）、摊主翻炒与讨价还价、大排档食客、摇曳纸灯笼、旋转空调外机风扇、墙角蜷缩摆尾的橘猫，以及蒸汽、炭烟、火星与细雨粒子。
- **后处理**：`EffectComposer` + `UnrealBloomPass` + `OutputPass`（ACES Filmic 色调映射）。

## 来源

- 提示词：作者仓库 KostiKoNeuro/kimi-vs-astra 的 `prompts/2a-diorama.md`：<https://github.com/KostiKoNeuro/kimi-vs-astra/blob/main/prompts/2a-diorama.md>
- 模型：Gemini 4 Neon High
- Agent：Antigravity
- 耗时：19 分 01 秒（会话 `6a057c8a-4130-40fb-8713-743c122e55a7`）
- Token：4.80M（输出 0.09M，含缓存）

## 预览

`preview/hero-stage.webp`（1600×1000 加载图）、`preview/hero-thumb.webp`（260×260 列表缩略图）。
