# 火山岛 · 造陆模拟（ZCode 变体）

10×10 玻璃水箱里可以玩的火山岛微缩景观：按住火山口蓄压、松开喷发，熔岩沿沟壑入海、冷却成黑色玄武岩并抬高海床，造出新陆地。单文件 `index-zcode.html`；three.js r170 与 Fredoka 字体走 CDN，其余几何、贴图、着色器、音效全部在运行时生成。

## 同目录的两个变体

| 文件 | Agent / 模型 | 目录里的选项 |
| --- | --- | --- |
| `index.html` | DeepSeek Harness / DeepSeek V4.1 Flash 1017 Max | 默认；说明见 `README.md`，预览图 `preview/hero-stage.webp`、`hero-thumb.webp` |
| `index-zcode.html` | ZCode / GLM-5.4 Max | 第二个选项；本文件，预览图 `preview/hero-stage-zcode.webp`、`hero-thumb-zcode.webp` |

两个变体出自同一条提示词、由两个 Agent 并行完成。收藏目录 `目录.html#volcano-island-playable` 里两版并存：旧版仍是默认，在「模型」一行按模型名单选切换到 GLM-5.4 Max（路由 `目录.html#volcano-island-zcode`），Agent、耗时、Token、海报和场景一起切换。

## 信息

- 来源：Tripo 提示词页《火山岛（Volcano Island）可玩微缩景观》，页面标注作者 pokeable.app、模型 Claude Opus 5.5；中文页公开的完整文本，可能是原帖译文
- 提示词来源：<https://www.tripo3d.ai/zh/3d-prompts/playable-volcano-island-lava-wave-simulation>
- Agent：ZCode
- 模型：GLM-5.4 Max（推理强度取自会话日志：max）
- 日期：2026-11-23（2026-11-22 22:15 PST 起做，隔夜暂停后继续）
- 耗时：4 小时 12 分（目录按此记录；目录接入与截图不计入）
- Token：100.50M（会话用量日志逐次请求累计的总数，统计到 2026-11-23 18:37 PST）

## 场景

深色木质底座上立着一只细白框的玻璃水箱，放在深灰摄影棚里，低角度的暖阳把火山、棕榈和木屋的影子拉得很长。箱子里是一座由沙滩环、橄榄色草地和陡峭火山锥组成的岛：锥体上有放射状的脊与沟、火山口附近的灰色火山灰和锈色氧化斑，火山口里是一池发光的岩浆；一条沟壑从火山口缺口一直通到前左侧的海边，村庄在沟壑另一侧的草地上（4 间木屋、6 名村民），沙滩与草地间散布着约 15 棵棕榈、灌木、卵石和横向爬行的螃蟹，3 只海鸥绕岛盘旋。

前侧和右侧的剖切面露出地层：顶部一条沙层，下面是带深色斑点和嵌入卵石的橙棕色分层，几条发光的岩浆通道向火山方向上升，里面有气泡上浮，火山活动越强气泡越快。前侧左下方、水面之下有个洞穴，洞口透着暖橙光，一条青绿色的小龙蜷在里面睡觉，头顶飘着「z」，每隔几秒冒一小团鼾烟。

水面是透明的：浅滩绿松石、深处深蓝，岸边一圈泡沫随时间翻滚推进；镜面一样的水面倒映着火山、棕榈和白框，光标划过会推出尾流，点一下是一圈水花。玻璃之外是水体切面，从水面的浅青渐变到箱底的深藏青。

## 操作

| 操作 | 效果 |
| --- | --- |
| 鼠标在海面移动（手工具） | 划出尾流；快速点击：水花；点击村民：跳一下 |
| 按住火山口 / 按住 `E` / 按住「按住喷发」 | 岛颤动、烟变暗、岩浆室变亮、压力环充能；松开喷发，规模随按住时长 |
| 抓起卵石或椰子再甩出 | 快速低掷过水面会连续打水漂（实测可达 ×8），破纪录会提示 |
| 左键拖动 | 环绕；挖掘 / 降雨工具下拖动留给工具，此时用右键或 Shift 拖动环绕 |
| 右键拖动、Shift + 左键、中键拖动 | 环绕、平移、平移 |
| 滚轮、镜头栏、`+` `−` `0` | 以光标为中心缩放、缩放 / 左右转 45° / 重置（平滑补间） |
| 方向键 / `Shift` + 方向键 | 平移 / 环绕 |
| `1`–`4` | 手、挖掘、降雨、种植 |
| 挖掘 | 挖出沟渠，熔岩会沿着它流；挖到海平面以下会灌入海水 |
| 降雨 | 按住拖动雨云：冷却熔岩、扑灭刚起火的木屋、在海面打出细纹 |
| 种植 | 点击沙地或岩石长出棕榈 / 灌木 / 蕨类（新玄武岩上长蕨），有生长动画；点击废墟可重建一次 |
| `P` / `O` / `B` | 投放卵石 / 椰子 / 巨石 |
| `Space` `R` `N` `M` `S` `C` `X` `K` | 暂停 / 重置 / 新岛屿 / 静音 / 慢动作 / 影院 / 剖面发光 / 小动物 |
| 触屏 | 单指环绕，双指捏合缩放 + 平移（工具手势中落下第二根手指会自动切换成双指） |

## 实现

- **渲染**：three.js r170 `WebGPURenderer`（不可用时回退 WebGL2），TSL 节点材质，`PostProcessing` + `BloomNode`（强度 0.4、阈值 1.7，只有熔岩与火焰过阈），中性色调映射，2048 `PCFSoftShadowMap`（每帧只画一次阴影）。
- **importmap**：r170 的包里没有 `three.tsl.js`，`three`、`three/webgpu`、`three/tsl` 三个说明符都指向 `build/three.webgpu.js`——`BloomNode.js` 从 `'three'` 导入 `PostProcessingUtils`，只有这个构建文件导出它。
- **地形**：高度场网格（桌面 124²、手机 88²、演示 72²），火山锥、放射状脊沟、主沟壑与火山口都是解析高度函数，沟壑中线做了单调下降校正，保证熔岩能一路入海。着色全在片元里完成：沙纹 / 草簇 / 岩台的程序化法线扰动、岩层条带、火山灰与锈斑、浅海焦散、随深度吸收；新玄武岩与焦痕走一张掩码贴图。
- **水**：波动方程高度场，60 Hz 固定步长，波速与阻尼随水深变化，岸边部分反射、玻璃壁近乎全反射，静止时归零不抖。水面材质按深度着色，叠加 `ReflectorNode` 平面倒影（镜头带偏心投影时翻转轴取投影主轴）、菲涅耳与太阳高光、按像素足迹淡出的细波纹、动态拍岸泡沫。
- **熔岩**：第二张网格存深度与热量，雅可比步进：8 个邻居中表面更低的才流，流量受温度决定的流动性限制，低于屈服深度停止；薄的冷得快，海水里瞬间淬火，雨水大幅加速；热量低于阈值冻结成玄武岩并抬高地形，海中 ×1.45，直到顶出水面。
- **粒子**：两个实例化广告牌池（普通混合 / 叠加发光），从 4 种花椰菜形状 + 水滴 / 雨丝 / 柔光 / 亮芯的 canvas 图集取样；烟与蒸汽随风弯曲、上升变大、淡入淡出；火、熔岩喷泉、熔岩弹尾迹、烟花走发光池。
- **模拟调度**：固定 60 Hz，每帧最多追 5 步，多出来的时间丢弃；质量缩放器在帧率低时逐级降低像素比；`prefers-reduced-motion` 下抖动减弱、镜头补间放慢。
- **声音**：全部 WebAudio 合成，主增益进压缩器，首次手势才创建 AudioContext，循环层（海、轰鸣、超低音、蒸汽、雨、熔岩）与一次性音效都有声部数和最小间隔限制，每个调用包在 `try/catch` 里。
- **倒影的一个坑**：镜头低于水面时 `ReflectorNode` 会跳过渲染；若此时渲染尺寸变化（质量缩放器降像素比），倒影贴图会被销毁却不重建，three.js 报 `Bindings._update: binding should be available`。处理办法是让镜子法线始终朝向镜头所在的一侧。
- **目录内嵌**：`?embed=1` 给 `body` 加 `embed` 类隐藏界面，取景的可用区域按整个视口算，`firstGesture()` 直接返回。目录里的变体登记在 `collection/collection.js` → `REALIZED_WORKS["volcano-island-playable"].variants`（`href: "index-zcode.html"`、`sceneHref: "index-zcode.html?embed=1"`、`routeIds: ["volcano-island-zcode"]`）。
- **演示模式**：`?demo=1` / `#demo`。每 4.0 秒从同一个快照恢复，随机源重新播种；实测 1.5 s 喷发、1.73 s 熔岩入海、2.1 s 出现第一块新陆地，两次跑到同一时刻的熔岩场一致。

## 验证

`scripts/shot-volcano-island-zcode.mjs`（Playwright + 本机 Chrome 无头，WebGPU 走 Metal）：

- 默认、喷发、熔岩入海、夜间喷发、小龙、演示四个时刻、手机、WebGL2、沙盒 iframe 共 14 张截图，控制台无 error / warning。
- 真实鼠标 / 键盘事件：手工具左键拖动环绕；挖掘、降雨、种植下拖动不环绕；点击水花与尾流使波能上升；按住火山口 1.1 s 压力到 0.5、松开喷发；Shift / 中键平移、右键环绕；滚轮缩放；镜头栏与方向键；拖拽投掷卵石打水漂到 ×8 并写入最佳纪录。
- 触屏（CDP 合成事件）：单指环绕、双指平移、捏合缩放，挖掘 / 降雨 / 种植工具下捏合同样生效。
- 模拟：中等喷发约 1.8 s 入海，大规模喷发约 9 s 造出 50% 陆地；挖出的支沟里有熔岩 / 玄武岩；挖到海平面以下 `isWater` 为真；降雨加速熔岩冷却；木屋着火 → 3 s 后成废墟 → 重建一次 → 再次烧毁后拒绝重建；小龙 sleep → out → circle → descend → land → back → sleep；40 s 提示；100% 烟花；质量缩放器在低帧率下把像素比从 1 降到 0.75 再恢复。
- 目录页：`目录.html#volcano-island-playable` 默认仍是 DeepSeek 版，信息未变；切到 ZCode 显示 GLM-5.4 Max / ZCode / 4 小时 12 分 / 未知，「独立打开」指向 `index-zcode.html`，内嵌地址 `index-zcode.html?embed=1`，内嵌帧里 `body.embed`、AudioContext 未创建；两个单选来回切换正常。
- 环境：WebGL2 回退显示 `WEBGL2 · LIVE`；`sandbox="allow-scripts allow-pointer-lock"` 下 `localStorage` / cookie 抛 `SecurityError` 被接住，WebGPU 仍可用；390×844 下卡片收成底部抽屉、无横向溢出。

## 已知限制

- 首次打开需要联网加载 three.js（jsDelivr）和 Fredoka（Google Fonts）；字体失败回退到系统圆润无衬线字体，three.js 加载失败会显示提示。
- 声音只验证了结构与时机（首次手势前 AudioContext 为 0 个、之后创建；演示模式不创建），无头环境没有可听输出，音色本身未经人耳确认。
- 触屏与 `prefers-reduced-motion` 分支只通过合成事件和代码路径检查，没有在真机上验证；15 fps 下演示的可读性没有实测。
- 同一规模的喷发在实时运行下造出的陆地比例会有出入（约 30%–50%），因为熔岩弹落点与帧时序有关；演示模式是确定性的。
## 打开方式## 打开方式

`works/volcano-island/index-zcode.html`，双击即可（需联网加载 CDN）；或从 `目录.html#volcano-island-playable` 在「模型」行选 GLM-5.4 Max，用「独立打开」进入完整界面。

- `?demo=1` 或 `#demo`：演示模式。
- `?embed=1`：目录 iframe 内嵌用——隐藏标题、卡片、提示、镜头栏，镜头按整个内嵌区域取景，不创建 AudioContext；场景仍可旋转、缩放、平移，工具用键盘 `1`–`4` 切换。
- `?webgl=1`：强制 WebGL2 后端。

## 文件

- `index-zcode.html`：完整场景，单文件。
- `preview/hero-stage-zcode.webp`：1600×1000 加载预览图；`preview/hero-thumb-zcode.webp`：260×260 缩略图。
- 源码：`src/volcano-island/`（`core` / `tsl-noise` / `textures` / `uniforms` / `terrain` / `tank` / `water` / `lava` / `fx` / `erupt` / `life` / `dragon` / `props` / `audio` / `ui` / `input` / `demo` / `main` + `index.template.html`）。
- 构建：`node scripts/build-volcano-island-zcode.mjs`（esbuild 打包成单文件，three 保持裸导入；加 `--min` 压缩）。
- 回归截图：`node scripts/shot-volcano-island-zcode.mjs`，输出到 `shots/volcano-island-zcode/`。
- 页面暴露 `window.__volc` 调试接口（`state()` / `sim()` / `demoSeek()` / `setCamera()` / `erupt` / `lava` / `life` 等）供脚本驱动。
