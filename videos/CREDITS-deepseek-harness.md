# DeepSeek Harness 视频复测版（2026-12-15）

本页记录 2026-12-15 视频提示词批量测试中 **DeepSeek Harness** 完成的 26 条视频成片，以及它们的用时、Token 口径与第三方素材署名。测试原始目录在本机 `~/Downloads/video-prompt-test-20261215/`（完整工程与原始日志不在本仓库内）；本仓库只收录网页播放用的 720p/原比例压缩成片与封面。

## 测试条件与口径

- **Agent**：DeepSeek Harness（DSH headless，每份提示词一个独立文件夹、独立空白会话）。
- **模型与档位**：`cchub / deepseek-v4.1-flash-1214`，`reasoningEffort=max`；目录显示名按接入规范写作 **DeepSeek V4.1 Flash 1214 Max**。
- **设备**：Apple M4 · 24 GB。
- **隔离方式**：各题使用独立空目录与空白会话；权限为 `danger-full-access`、审批 `never`，未做文件系统读取隔离，属「仅提示词约束」。
- **耗时**：独立会话从开工到首次交付的墙钟时间，包含制作、渲染与自验，目录接入不计入。01-1/01-2/01-3 首次尝试被外部 SIGTERM 中断，记录为两次尝试实际耗时之和（间隔不计）；07-一叶成城曾暂停，记录为恢复后 26 分 53 秒（不含暂停前约 10 分钟）；11/13/14/15/16 首轮按提示词停在输入询问，之后以原会话续跑完成，记录为两段实际用时合计（不含等待输入时间）。
- **Token**：取主会话及全部子代理会话日志中每条模型响应（含会话摘要 `compaction/summary`）的 `totalTokens` 合计，已包含缓存读取；01-1、03-2、18、20 含子代理会话。07-一叶成城及 11/13/14/15/16 的 Token 含首轮会话与恢复后全部会话。
- **并行任务**：制作期间存在子代理或并发后台任务记为「存在」。
- **成片规格**：横版 1920×1080 成片压为 1280×720（H.264 CRF23、保留帧率与音轨、faststart）；竖版/方形与 1066×600 成片保持原分辨率重编码，便于网页直接播放。

## 收录清单与指标

| 测试目录 | 作品条目 | 版本 | 日期（PST，开工） | 耗时 | Token | 子代理 | 并行任务 | 会话 ID |
| --- | --- | --- | --- | ---: | ---: | ---: | --- | --- |
| 01-1-游光 | resonance | 游光 | 2026-12-14 19:37:58 PST | 1 小时 26 分 10 秒 | 55,563,590 | 1 | 存在 | `session-df303bf1-218a-47c8-ba1d-a1cfc6743fab` |
| 01-2-共振 | resonance | 共振 | 2026-12-14 19:37:58 PST | 1 小时 27 分 59 秒 | 62,098,517 | 0 | 存在 | `session-c7fe2d61-73f4-45f4-b936-fa4ff43ecbd2` |
| 01-3-Clawd | resonance | Clawd | 2026-12-14 19:37:58 PST | 1 小时 27 分 16 秒 | 72,789,863 | 0 | 存在 | `session-fe695849-e352-48ac-9fd5-eb2430a614a3` |
| 02-勇者闯关 | pixel-quest | — | 2026-12-14 19:37:58 PST | 34 分 7 秒 | 45,874,811 | 0 | 不存在 | `session-a8af5d18-3391-4a9b-a839-c289148665c1` |
| 03-1-绿洲 | motion-oasis | 绿洲 | 2026-12-14 20:12:04 PST | 46 分 58 秒 | 53,034,399 | 0 | 不存在 | `session-d5ae42e9-c1c3-4a3b-98e5-88154a5540b8` |
| 03-2-BIT-CITY | motion-oasis | BIT CITY | 2026-12-14 20:51:27 PST | 1 小时 6 分 31 秒 | 99,848,582 | 1 | 存在 | `session-11367686-55aa-4b81-a219-dd7fd78f43b8` |
| 04-三体水滴 | waterdrop | — | 2026-12-14 20:51:27 PST | 1 小时 33 分 2 秒 | 104,891,305 | 0 | 存在 | `session-af160851-785d-4d7b-9fcc-e10d02efb8eb` |
| 05-把清晨寄给你 | voluvi | — | 2026-12-14 20:51:27 PST | 43 分 11 秒 | 35,017,370 | 0 | 存在 | `session-bd5132ff-5c25-4e65-ad38-e41c1f3295d5` |
| 06-ploop | ploop | — | 2026-12-14 21:34:38 PST | 58 分 25 秒 | 59,406,131 | 0 | 不存在 | `session-5f25f9c7-796c-417f-9db3-7b6df3c00f77` |
| 07-一叶成城 | avrelune | — | 2026-12-14 23:23:20 PST | 26 分 53 秒 | 28,056,792 | 0 | 存在 | `session-071069b9-ece3-47e2-b6f4-c898499df617` |
| 08-1-音乐播放 | one-shape-never-cut | 音乐播放 | 2026-12-14 23:23:20 PST | 51 分 55 秒 | 38,717,412 | 0 | 不存在 | `session-51994285-0141-4921-b51b-a9b23b327c44` |
| 08-2-Sprites | one-shape-never-cut | Sprites | 2026-12-14 23:23:20 PST | 1 小时 5 分 38 秒 | 61,811,372 | 0 | 不存在 | `session-a9d2730e-ac4b-4f5b-9640-9408105cd008` |
| 09-1-玻璃卡片 | ji-think-in-light | 玻璃卡片 | 2026-12-14 23:23:20 PST | 1 小时 8 分 53 秒 | 47,762,121 | 0 | 存在 | `session-81a078ff-0ae7-4e7f-bcf2-aa2758616c54` |
| 09-2-极光透镜 | ji-think-in-light | 极光透镜 | 2026-12-14 23:50:14 PST | 1 小时 2 分 47 秒 | 47,801,302 | 0 | 不存在 | `session-d66fcaf4-62a4-4718-a3c3-d3b2d6800379` |
| 10-1-霓虹雷达 | target-locked | 霓虹雷达 | 2026-12-15 00:15:17 PST | 54 分 41 秒 | 53,587,271 | 0 | 存在 | `session-095add79-925a-4e9f-a535-55787d7b58cf` |
| 10-2-星巡 | target-locked | 星巡 | 2026-12-15 00:28:59 PST | 43 分 32 秒 | 43,834,242 | 0 | 存在 | `session-14d07df7-e942-4ed2-aa00-b1a8bbdf91e4` |
| 12-Savor-点餐 | savor | — | 2026-12-15 00:32:29 PST | 1 小时 18 分 20 秒 | 91,051,211 | 0 | 存在 | `session-068a529e-5e52-43f1-a79c-3954e3c5c389` |
| 17-TanStack-AI | tanstack-ai | — | 2026-12-15 00:54:12 PST | 42 分 32 秒 | 40,384,898 | 0 | 不存在 | `session-fb4e89b1-565a-48d6-9d0d-22718e610ede` |
| 18-Prompt-Motion | prompt-motion | — | 2026-12-15 01:09:59 PST | 1 小时 44 分 56 秒 | 110,808,458 | 1 | 存在 | `session-eabd0e8c-bde4-4324-9136-140d3c658a08` |
| 19-软糖弹跳实验 | mollo | — | 2026-12-15 01:12:33 PST | 1 小时 25 分 56 秒 | 66,307,799 | 0 | 存在 | `session-24eec996-caf0-45f3-8a51-87f2c2910847` |
| 20-拆解未来手机 | orbit-2056 | — | 2026-12-15 01:36:46 PST | 1 小时 27 分 28 秒 | 181,719,767 | 2 | 存在 | `session-173d3459-c16d-4e51-87ae-b457c269c0f6` |
| 11-Frame-by-Frame | frame-by-frame | — | 2026-12-15 00:32:15 PST | 40 分 27 秒 | 35,588,581 | 0 | 不存在 | `session-21cce40a-ece4-4861-8245-ce50a555d090` |
| 14-Orbit-一键渲染 | orbit-render | — | 2026-12-15 00:53:38 PST | 35 分 28 秒 | 27,493,735 | 0 | 不存在 | `session-759815aa-e090-4c1b-8fda-a706d94127d3` |
| 13-从聊天到播放器 | every-frame | — | 2026-12-15 00:53:02 PST | 58 分 50 秒 | 55,475,411 | 0 | 存在 | `session-66400a10-dcfd-4fa6-b08a-0f2a689e16f3` |
| 15-Nightshift | nightshift | — | 2026-12-15 00:53:51 PST | 1 小时 24 分 29 秒 | 79,933,553 | 0 | 存在 | `session-6d8f7be5-dd15-4c8a-926b-e3350cffdc6c` |
| 16-Castr-选角 | castr | — | 2026-12-15 00:54:00 PST | 1 小时 5 分 17 秒 | 49,998,087 | 0 | 存在 | `session-04226276-f30f-40d1-8448-075e07c0e119` |

说明：上述 26 条按原提示词一一对应到既有作品条目，作为新的变体保留原版本；全部 26 条提示词测试均已交付并收入目录（11/13/14/15/16 五条在首轮按题面要求询问输入后，均以原会话补充默认输入完成）。

## 第三方素材与配乐署名

各成片画面与音频多由代码/Blender 原创生成，以下列出需要保留的第三方素材、字体与许可线索（完整清单见各测试目录的 `README.md` 与 `CREDITS.md`）。

- **01-1 游光**：配乐 `'Light in Dark Places' by Scott Buckley - released under CC-BY 4.0. www.scottbuckley.com.au`；音效来自 Mixkit（Mixkit Sound Effects Free License）。
- **01-2 共振**：配乐 “Opalescent” by Eugenio Mininni（Mixkit Stock Music Free License），64 个 Mixkit 音效；画面与 Three.js 场景原创。
- **01-3 Clawd**：配乐 “Machinery of the Stars” by Scott Buckley（CC BY 4.0）；音效来自 Mixkit（47 个 Mixkit 音效）；画面为 Blender 原创渲染。
- **02 勇者闯关**：画面、音乐与音效原创；使用 Fusion Pixel Font（© 2022 TakWolf，SIL OFL 1.1）。
- **03-1 绿洲**：画面引擎部分改编自 `WiseWong6/wise-motion`（Apache-2.0）；字体 Archivo、Noto Sans SC（SIL OFL 1.1）；无声。
- **03-2 BIT CITY**：画面与合成配乐原创；字体 Sora、Noto Sans SC、Space Mono（SIL OFL 1.1）。
- **04 三体水滴**：单文件 Three.js 交互 HTML 的 37.2 秒录屏预览，画面运行时生成；Three.js r169（MIT，经 jsDelivr 引入）；无声。
- **05 把清晨寄给你**：画面与合成配乐原创；字体 Noto Serif SC、Noto Sans SC、Instrument Serif、Space Grotesk（SIL OFL 1.1）。
- **06 plöop**：画面、着色器与合成配乐原创；字体 Unbounded、Space Grotesk（SIL OFL 1.1）。
- **07 一叶成城**：画面与合成配乐原创；字体 Italiana、Noto Serif SC、Jost（SIL OFL 1.1）。
- **08-1 音乐播放**：配乐 “Electro Dreams” by Arulo（Mixkit Stock Music Free License），其余音效为代码合成；字体 Geist（SIL OFL 1.1）。
- **08-2 Sprites**：画面与 UI 音效原创；字体 Geist、Geist Mono（SIL OFL 1.1）。
- **09-1 玻璃卡片**：画面与动效原创；本地 OFL 字库（Oswald Bold、思源黑体）；无声。
- **09-2 极光透镜**：画面、交互与合成配乐原创；字体 Instrument Sans、Instrument Serif、Geist Mono（SIL OFL 1.1）。
- **10-1 霓虹雷达**：Three.js 全息场景与合成配乐原创；地理数据 Natural Earth（公有领域）；字体 Barlow Condensed、Space Grotesk、IBM Plex Mono、Noto Sans SC、Noto Serif SC（SIL OFL 1.1）。
- **10-2 星巡**：Remotion 界面动效与画面原创；字体 Noto Sans SC、Rajdhani、JetBrains Mono（SIL OFL 1.1）；无声。
- **12 Savor 点餐**：配乐 “Cat Walk” by Arulo 与音效来自 Mixkit；食物照片来自 Pexels（照片编号 40000086 / 34289264 / 8463449 / 24182618 / 18713429 / 19555232，Pexels License）；字体 Geist、Instrument Serif（SIL OFL 1.1）。
- **17 TanStack AI**：画面与原创合成配乐；字体 Inter 等（SIL OFL 1.1）。
- **18 Prompt Motion**：画面素材来自 prompt-motion.com 的公开作品与预览（版权归各署名创作者，片中保留作者 `@handle`）；配乐 “House Vibes”（Mixkit Free Stock Music License）；字体 Geist / Geist Mono（SIL OFL 1.1）。
- **19 软糖弹跳实验**：画面、Blender 场景与合成配乐原创；字体 Noto Serif SC、Noto Sans SC、Instrument Sans、Geist Mono（SIL OFL 1.1）。
- **20 拆解未来手机**：画面、Blender 场景与原创合成配乐；字体 Inter、JetBrains Mono（SIL OFL 1.1），中文使用 macOS 系统字体 PingFang SC。
- **11 Frame by Frame**：配乐 “Rising Forest” by Diego Nava（Mixkit Stock Music Free License），音效为代码合成；字体 Inter（SIL OFL 1.1）；画面素材为程序生成。
- **14 Orbit 一键渲染**：配乐 “Electro Dreams” by Arulo（Mixkit Stock Music Free License），音效为代码合成；字体 Inter（SIL OFL 1.1）；画面素材为程序生成。
- **13 从聊天到播放器**：配乐 “Head Bang” by Arulo（Mixkit Stock Music Free License），18 个 Mixkit 音效；专辑封面为 Unsplash 照片（Unsplash License）；字体 Geist（SIL OFL 1.1）；片尾使用 Claude spark 标志（Simple Icons CC0 路径，商标归 Anthropic）。
- **15 Nightshift**：配乐 “Tech House vibes” by Alejandro Magaña（Mixkit Stock Music Free License），音效来自 Mixkit；照片来自 Wikimedia Commons 的 Dllu（匹兹堡夜景/日景）与 Maoileann（爱尔兰山景），均按 CC BY-SA 4.0 署名；字体 Geist / Geist Mono（SIL OFL 1.1）；使用 macOS 系统指针图形（Apple 系统素材）。
- **16 Castr 选角**：配乐 “Cat Walk” by Arulo 与 80 个 Mixkit 音效；4 条竖版视频与 12 张头像来自 Pexels（Pexels License，编号见测试目录 `beat-map.md`）；6 张透明贴纸来自 Pixabay（Pixabay Content License）；字体为本地打包 OFL 字体。

完整提示词原文、来源与各版本对照见 [`目录.html`](../目录.html) 的「视频」分栏。
