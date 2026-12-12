# 微缩提示词评测 · Prompt Eval

收集公开的微缩场景提示词，用同一道题在不同 Agent、模型与推理档位下重做，并排对照结果。每件作品都能拖拽、旋转、缩放观看，右侧保留完整提示词与出处。

## 许可

本仓库以 MIT 许可发布，但 MIT 只覆盖本工作室自己写的评测本体。提示词多来自公开来源，作品由第三方模型生成，这两类内容不归本工作室所有，也不在 MIT 范围内。详见 [NOTICE.md](NOTICE.md)。

## 直接观看

双击打开：

`目录.html`

左侧是收藏列表，中间是可交互的微缩场景，右侧是作品信息与完整提示词。全部为静态文件，可直接打开。所有 GPT 版本均可离线运行，部分其他模型版本首次打开需要联网加载图形库。

预览右上角的「下载代码」保存当前版本的完整 HTML。双击 `file://` 打开时，浏览器不允许页面读取其它本地文件，首次下载会请你选择一次项目文件夹（含 `目录.html` 和 `works/`），之后会记住它；浏览器需要时再确认一次读取权限。部署到网站后直接下载，无需选择。

## 当前收藏

用量以百万 Token（M）表示，1M 等于 1,000,000 Token。各项四舍五入保留两位小数，合计先加总原始 Token 数再四舍五入。

目录共 100 道题，均已接入成品。

有 GPT 版本的收藏默认展示 GPT，《铁道万象》默认展示 Sol。可在目录「模型」对照表中勾选同题的其他模型版本，单选或多选并排对照。

| 收藏 | 说明 | 独立场景 |
| --- | --- | --- |
| 01 常青公寓 | 老榕树穿过三层公寓废墟，气根沿断墙垂下，街面裂缝汇成鱼群游过的水潭 | [打开 GPT 版本](works/changqing-apartment/index-sol.html) |
| 02 树脂港湾 | 七栋石屋围着地中海小海湾 | [打开 GPT 版本](works/resin-harbor/index-sol.html) |
| 03 雨夜便利店街角 | 月见町二丁目的雨夜街角，便利店的暖光越过玻璃，落在路面积水和斑马线上 | [打开 GPT 版本](works/tsukimi-mart/index.html) |
| 04 博丽神社微缩庭院 | 红白本殿立在石砌台地上，穿过鸟居和石板参道就能看见前院 | [打开 GPT 版本](works/hakurei-shrine/index-sol.html) |
| 05 富士山前小湖 | 富士山的雪线在小湖上方展开，樱花沿岸落向水面，栈桥伸进倒影 | [打开 GPT 版本](works/fuji-lake/index-sol.html) |
| 06 黄昏雨后广州骑楼 | 雨后的广州骑楼街角随音乐变换灯光和水面 | [打开 GPT 版本](works/guangzhou-arcade/index-sol.html)（另有 ZCode 变体 `index-zcode.html`） |
| 07 拾光夜市 | 十台餐车在灯笼下排成一条夜市街 | [打开 GPT 版本](works/night-market/index-sol.html) |
| 08 深圳雨后体素夜市 | 30 秒的循环镜头穿过深圳雨后的夜市街口 | [打开 GPT 版本](works/shenzhen-voxel-night-market/index-sol.html) |
| 09 乡村车站 | 双节列车约每 32 秒穿过一次春風駅 | [打开 GPT 版本](works/harukaze-station/index-sol.html) |
| 10 瓶中沧海 | 玻璃瓶里的帆船随浪起伏，灯塔的光束扫过海面，鲸鱼跃出水面后重新潜入 | [打开 GPT 版本](works/ship-in-bottle/index-sol.html) |
| 11 月栖 | 镜头推近时，水逐渐注入热带石灰岩海湾 | [打开 GPT 版本](works/crescent-lagoon/index-sol.html) |
| 12 集装箱港口 | 低角度看向树脂港湾，浅岸到深水航道的颜色穿过透明侧壁，水底光斑随波变形 | [打开 GPT 版本](works/resin-port/index-sol.html) |
| 13 无尽微缩街景 | 配送自行车穿过像素小店，碾过水坑时激起涟漪和水花 | [打开 GPT 版本](works/endless-miniature-street/index-sol.html) |
| 14 涨潮时分的鸟居 | 随着潮位升降，鸟居柱脚逐渐没入水面，又在退潮后露出 | [打开 GPT 版本](works/shiosai-shrine/index-sol.html) |
| 15 月球湖泊 | 月面湖泊被封在岩层剖面中 | [打开 GPT 版本](works/moon-lake/index-sol.html) |
| 16 北大西洋风暴灯塔 | 黄昏的北大西洋上，一艘 30 米拖网船在灯塔外随浪升沉、俯仰和横摇 | [打开 GPT 版本](works/north-atlantic-storm/index-sol.html) |
| 17 最后一节车厢 | 午夜的万圣节铁路每 12 秒绕行一圈 | [打开 GPT 版本](works/the-last-carriage/index-sol.html) |
| 18 火山岛 · 造陆模拟 | 熔岩入海后结壳，新的陆地逐渐长出 | [打开 GPT 版本](works/volcano-island/index-sol.html)（另有 ZCode 变体 `index-zcode.html`） |
| 19 机芯爆炸图 | 手动上链机芯沿装配轴线展开，51 个零件与组件通过独立的引线和标注对应到图中 | [打开 GPT 版本](works/movement-exploded-view/index-sol.html) |
| 20 铁道万象 | 木桌上的 HO 比例铁路把主线环路、调车场、机车库、工业区、港口和小镇连在一起 | [打开 GPT 版本](works/railroad-world-voxel/index.html) |
| 21 纸上都市 | 拖动珊瑚色纸环，墙面、屋顶、遮阳篷和树冠从纸面展开，连猫咪的窗扇也随折页开合 | [打开 GPT 版本](works/paper-city/index.html) |
| 22 腾讯企鹅岛 3D 数字沙盘 | 可以用企鹅化身在岛上漫游，也能从空中观察人车、水面和降雨 | [打开 GPT 版本](works/penguin-island/index.html) |
| 23 雾港钟楼 | 蒸汽朋克钟楼的钟面显示设备本地时间 | [打开 GPT 版本](works/mist-harbor-clocktower/index.html) |
| 24 琉璃机械孔雀 | 孔雀开场时 55 根琉璃尾羽全部展开 | [打开 GPT 版本](works/glass-peacock/index.html) |
| 另 76 件 | GPT 版本已实测 | 见 `目录.html` |

下方保留各模型版本的原始制作记录。在其他模型版本中，常青公寓、树脂港湾、雨夜便利店、博丽神社、拾光夜市、集装箱港口、月球湖泊、北大西洋风暴灯塔与最后一节车厢的 Three.js 与全部程序化材质均已内联；机芯爆炸图为纯内联 SVG 静态插画，不依赖任何库；富士山前小湖、黄昏雨后广州骑楼、深圳雨后体素夜市、乡村车站、瓶中沧海、月栖、涨潮时分的鸟居与火山岛通过 CDN 引入 Three.js。独立制作的 102 个 GPT 版本使用可离线打开的单文件网页。资料原文仍在 `_local/reference/收集补充-20261118-2020PST/`。

### 01 常青公寓

作品信息来自会话 `session-c5820f35-8d09-464a-8dd9-2b74bbf6446b`：

- 来源：哈尔莫尼亚
- 模型：DeepSeek V4.1 Flash 1017 Max
- Agent：DeepSeek Harness
- 耗时：1 小时 01 分（有效执行 49 分 05 秒）
- Token：85.60M（输出 0.33M，含缓存）

### 02 树脂港湾

- 来源：本工作室原创
- 模型：DeepSeek V4.1 Flash 1017 High
- Agent：DeepSeek Harness
- 耗时：36 分 32 秒
- Token：36.70M
- 提示词：由《静泊随机_v2》精简改写，原稿校验和与来源见 `works/resin-harbor/README.md`

### 03 雨夜便利店街角

- 来源：linux.do 用户 @sallyn 的测试帖（较早公开文本；原作者未核实，故不标作某人原创）
- 模型：DeepSeek V4.1 Flash 1017 Max
- Agent：WorkBuddy
- 耗时：47 分 43 秒
- Token：56.53 积分
- 提示词：与 01 属同一提示词家族，但来源不是同一人，署名按存档记录处理
- 目录默认版本由 Codex 使用 GPT-6.2 Astra Ultra 独立制作与验收，耗时 22 分 20 秒，使用 3.12M Token。[月见町二丁目 · 雨夜便利店版本说明](works/tsukimi-mart/README.md)

### 04 博丽神社微缩庭院

- 来源：linux.do 用户 @sallyn 的测试帖；发帖人称为「原始提示词」，原作者未核实（[原帖](https://linux.do/t/topic/2892710)）
- 模型：DeepSeek V4.1 Flash 1017 Max
- Agent：DeepSeek Harness
- 耗时：1 小时 45 分 18 秒
- Token：62.30M
- 提示词：本次用户提供的完整原文，已接入 `collection/collection.js`

### 05 富士山前小湖

- 来源：HTML 建模画廊 / vibe-demo 单页作品，页面作者标记为 @hit10567（[作品页](https://html.happy-pet.fun/work/mvccr91i059c96f2)）
- 模型：DeepSeek V4.1 Flash 1017 High
- Agent：DeepSeek Harness
- 耗时：2 小时 05 分 44 秒
- Token：68.30M
- 提示词：作品页公开的完整文本，已接入 `collection/collection.js`

### 06 黄昏雨后广州骑楼

- 来源：HTML 建模画廊 / vibe-demo 单页作品，页面作者标记为 @CRF2004（[作品页](https://html.happy-pet.fun/work/mven8ol9db1d5844)）
- 模型：DeepSeek V4.1 Flash 1017 High
- Agent：DeepSeek Harness
- 耗时：51 分 40 秒
- Token：47.00M（输出约 0.30M，含缓存）
- 提示词：作品页公开的完整文本，已接入 `collection/collection.js`
- 场景：Three.js 通过 CDN importmap 引入；湿石板、积水镜面反射、骑楼商铺、路灯、布线与音频频谱联动均为程序化实现

同一提示词的第三个变体（不替换上面两版，在目录「模型」对照表里勾选切换）：

- 变体：ZCode / GLM-5.4 High，`works/guangzhou-arcade/index-zcode.html`，路由 `#guangzhou-arcade-zcode`
- 日期：2026-11-26
- 耗时：1 小时 38 分 29 秒（有效执行）
- Token：29.99M
- 场景：同一道题的另一份实现——单文件 HTML，Three.js r170 走 CDN importmap；整块底座顶面共用一次平面反射，积水是镜面、湿石板是弱反射；打开即随内置演示曲的节拍律动，点底座播放键后切到真实的 Web Audio 分析。作品说明与预览见 `works/guangzhou-arcade/README-zcode.md`

### 07 拾光夜市

- 来源：作者仓库 KoriIku/night-market 中的 `docs/prompt-night-market.md`，作者标明这是改写版（[原文](https://github.com/KoriIku/night-market/blob/master/docs/prompt-night-market.md)）
- 模型：DeepSeek V4.1 Flash 1017 High
- Agent：DeepSeek Harness
- 耗时：1 小时 44 分（会话统计的模型 + 工具有效执行，不含中途长暂停）
- Token：87.30M（会话累计 totalTokens，含缓存；输出约 0.48M）
- 提示词：仓库公开文本，已接入 `collection/collection.js`
- 场景：单文件 HTML，Three.js 与全部程序化贴图、招牌、菜单牌和霓虹均内联；十台手推餐车、五道灯笼串、沿街低楼与可走位点单的小游戏层。作品说明见 `works/night-market/README.md`

### 08 深圳雨后体素夜市

- 来源：作者仓库 KostiKoNeuro/kimi-vs-astra 中的 `prompts/2a-diorama.md`（[原文](https://github.com/KostiKoNeuro/kimi-vs-astra/blob/main/prompts/2a-diorama.md)）
- 模型：Gemini 4 Neon High
- Agent：Antigravity
- 耗时：19 分 01 秒（会话 `6a057c8a-4130-40fb-8713-743c122e55a7`）
- Token：4.80M（输出 0.09M，含缓存）
- 提示词：作者仓库公开原文，已接入 `collection/collection.js`
- 场景：单文件 HTML，Three.js 通过 CDN importmap 引入；体素隐面剔除与四邻域 AO 烘焙、实时雨后湿路水洼倒影与雨滴涟漪、七处烟火摊档、握手楼群与体素霓虹招牌、穿行外卖电动车与行人、默认 30 秒无缝电影循环（按 `C` 切自由视角）。作品说明见 `works/shenzhen-voxel-night-market/README.md`

### 09 乡村车站

- 来源：jasonzhu.ai 提示词页，页面称转自原帖作者回复、保持原语言未改，原作者账号未核实（[提示词页](https://jasonzhu.ai/en/prompts/claude-opus-5-5/2111965632338292943)）
- 模型：GLM-5.3 Max
- Agent：ZCode
- 耗时：60 分 42 秒（两次会话：27 分 16 秒 + 33 分 26 秒）
- Token：未记录（会话侧未提供累计用量）
- 提示词：转载页公开的完整英文原文，已接入 `collection/collection.js`
- 场景：单文件 HTML，Three.js r164 通过 CDN importmap 引入；低多边形漂浮地块、MeshToonMaterial 三阶着色 + OutlineEffect 墨线、列车 32 秒循环（方向逐轮交替、clipping planes 藏车入隧道）、平交道拦木与闪灯联动、460 片 instanced 花瓣、日夜切换（星空 / 暖窗 / 点光光晕 / 前照灯）、固定种子随机、静态几何按材质合并约 54 个 mesh。作品说明见 `works/harukaze-station/README.md`

### 10 瓶中沧海

- 来源：与「铁道万象」同一篇 linux.do @yuzhi 帖；发帖人标明来自抖音、非原创，原作者未核实（[原帖](https://linux.do/t/topic/2865751)）
- 模型：DeepSeek V4.1 Flash 1017 Max
- Agent：DeepSeek Harness
- 耗时：54 分 10 秒
- Token：49.80M
- 提示词：公开转载的完整文本，已接入 `collection/collection.js`
- 场景：单文件 HTML，Three.js r160 通过 CDN importmap 引入；体素浪面 GPU 位移、半透明渐变水体与玻璃 Fresnel 着色器，瓶内珊瑚岛、红白灯塔、码头、沉没宝藏与珊瑚，三桅方帆船带四点浮力与绕岛航行，六只海鸥、鲸鱼、鱼群、风暴闪电与四段昼夜延时。瓶内造景做了封闭性检查。作品说明与预览见 `works/ship-in-bottle/README.md`

### 11 月栖

- 来源：本工作室原创
- 模型：GLM-5.3 Flash Max
- Agent：ZCode
- 耗时：1 小时 31 分
- Token：未计算
- 场景：单文件 HTML，Three.js r160 通过 CDN import map 引入；不规则圆角水块中的月牙形海湾、程序化高度场、水体折射与波动模拟、约 5k 个树冠实例。作品说明见 `works/crescent-lagoon/README.md`

### 12 集装箱港口

- 来源：luoban25/resin-diorama-collection · resin-port（提示词据该项目公开特征新拟；仓库无许可证，未复制源码或资源）
- 模型：DeepSeek V4.1 Flash 1017 Max
- Agent：DeepSeek Harness
- 耗时：57 分 37 秒（初次建模 53 分 37 秒 + 黄色箱位修复 4 分 00 秒；目录接入不计入）
- Token：76.11M（输出 0.38M，含缓存；目录接入不计入）
- 提示词：原项目公开特征新拟稿，已接入 `collection/collection.js`；原提示词路由为 `#resin-port-prompt-v1`
- 场景：单文件 HTML，Three.js r172、全部几何、Canvas 程序化贴图与着色器均内联；透明树脂块、码头与护舷、彩色集装箱堆场、岸桥与货船；水下焦散、点击涟漪叠加、拖动后的水面轻晃和货船浮力响应。作品说明与预览见 `works/resin-port/README.md`

### 13 无尽微缩街景

- 来源：Tripo 提示词页，标注作者 Dash、模型 GPT-6 Astra（[提示词页](https://www.tripo3d.ai/zh/3d-prompts/gpt-6-astra-2096956214680965501)）
- 模型：Gemini 4 Neon Extra
- Agent：Antigravity
- 耗时：43 分钟（会话 `3c935fad-53ae-422b-804c-55770a157043`，有效构建 43 分 19 秒；目录接入不计入）
- Token：8.02M（输出 0.14M，含缓存；目录接入不计入）
- 提示词：来源页公开完整文本，已接入 `collection/collection.js`
- 场景：单文件 HTML，Three.js r172 WebGPU + TSL 通过 CDN importmap 引入（不支持 WebGPU 时自动回退至内置 WebGL2 后端）；16 间无缝循环微缩店铺、配送自行车与逆运动学踩踏骑手、湿润沥青与同源水坑实时 `reflector()` 倒影、24 槽位轮胎同心涟漪与像素水花、动态消退湿胎痕、尾流卷起的散落秋叶、弯曲世界顶点变换、像素化墨线/高光与 4×4 拜耳抖动后处理，以及含 5 套预设、27 项实时参数的 Forge World Studio 面板（支持移动端流畅运行与触屏操控）。作品说明与预览见 `works/endless-miniature-street/README.md`

### 14 涨潮时分的鸟居

- 来源：Tripo 提示词页，标注作者 Vib3Coded、模型 GPT-6 Astra；页面为中文（可能是译文），原作者与英文原文未核实（[提示词页](https://www.tripo3d.ai/zh/3d-prompts/torii-high-tide-interactive-shrine-diorama)）
- 模型：DeepSeek V4.1 Flash 1017 Max（两轮分别经 deepseek-official 与 cchub 两个供应商，同一模型）
- Agent：DeepSeek Harness
- 耗时：1 小时 59 分 55 秒（有效执行，两轮合计；总时长 2 小时 04 分 57 秒，已排除一次 300 秒流空闲超时与重试空转，不含两轮之间 12 分 46 秒的阅读间隔。第一轮 15 分 52 秒在 07:44 因账户余额不足中断，第二轮 1 小时 44 分 03 秒完成）
- Token：65.51M（两轮合计，输入 1.80M + 输出 0.47M + 缓存读取 63.25M；仅统计前两轮的成功响应）
- 提示词：来源页公开的完整文本，已接入 `collection/collection.js`；`t.co` 形式的 Three.js 地址在实现中按跳转目标改用 jsDelivr 的 `three@0.160.0`
- 场景：单文件 HTML，Three.js r160 通过 CDN import map 引入；10×10 圆角水块中的程序化神社岛，400² 高度场与边界裙边、CPU 烘焙顶点 AO、约 4.6k 树冠实例、六柱鸟居、神社平台/舞台/折返廊道、五重塔、石灯笼、潮汐与 256² GPU 波动方程、Beer–Lambert 水体与 26 步屏幕空间反射、四季与花瓣/枫叶/雪、7 条锦鲤、11:00–19:10 的一天。作品说明见 `works/shiosai-shrine/README.md`

### 15 月球湖泊

- 来源：luoban25/resin-diorama-collection 的 lunar-resin 条目（[仓库](https://github.com/luoban25/resin-diorama-collection/tree/main/lunar-resin)）；仓库无许可证，未复制源码或资源，提示词据其公开说明与本次需求整理
- 模型：DeepSeek V4.1 Flash 1017 Max
- Agent：DeepSeek Harness
- 耗时：3 小时 48 分（本次会话 07:25:44–11:33 PST，按相邻步骤间隔累计，单段停顿超过 5 分钟不计；17:54 之后只做目录接入，未计入）
- Token：162.15M（输入 4.77M + 输出 0.54M + 缓存读取 156.84M；553 步，取自本次会话用量记录）
- 提示词：目录第 17 件，原文存于 `collection/pending-works.js`，实测结果在 `collection/collection.js` 的已实测映射里接上
- 场景：单文件 HTML，Three.js、全部几何、Canvas 程序化贴图与着色器均内联；301×231 高度场与七个撞击坑、斜向湖岸与延伸到前缘的水面、六级实心岩台组成的西岸岩舌、三面起伏岩层剖面、与岩层外沿齐平的湖水前切面、由水面坡度驱动的湖底光斑、右侧嵌在矿物透镜里的侧卧骨骸、后侧居住舱/探测车/线缆/通讯塔，以及圆角透明树脂外壳。作品说明与预览见 `works/moon-lake/README.md`

### 16 北大西洋风暴灯塔

- 来源：Tripo 提示词页《北大西洋风暴——逼真的 3D 海洋与灯塔模拟》，页面署名 Kunal（kunal_twts）；中文页公开完整文本，可能为译文（[提示词页](https://www.tripo3d.ai/zh/3d-prompts/north-atlantic-storm-ocean-lighthouse-simulation)）
- 模型：qwen4-max-preview
- Agent：DeepSeek Harness
- 耗时：52 分（本次会话 17:56–18:48 PST，含三轮无头浏览器截图复核与修复；目录接入不计入）
- Token：8.80M（会话累计用量）
- 提示词：原文仍存档在 `collection/pending-works.js`，经 `REALIZED_WORKS` 映射接入，路由 `#north-atlantic-storm`
- 场景：单文件 HTML，Three.js r184 与全部几何、Canvas 程序化贴图、着色器均内联；12 组 Gerstner 分层波谱（GPU 顶点与 CPU 浮力同源，默认有效浪高约 9.7 m）、四点浮力 30 米拖网船（船头拍浪、甲板上浪、翻滚尾流）、岩石岛红白石砌灯塔与穿透雨幕的双向体积光束、GPU 雨幕、闪电与按声速延迟的雷声、四组电影机位与 3 秒无输入自动巡航。作品说明与预览见 `works/north-atlantic-storm/README.md`

### 17 最后一节车厢

- 来源：Tripo 提示词页《最后一节车厢（THE LAST CARRIAGE）》，页面署名 Happycapy（happycapyai）；中文页公开完整文本，可能为译文（[提示词页](https://www.tripo3d.ai/zh/3d-prompts/haunted-halloween-train-station-3d-experience)）
- 模型：DeepSeek V4.1 Flash 1017 Max
- Agent：DeepSeek Harness
- 日期：2026-11-20
- 耗时：3 小时 38 分 19 秒（本次会话实测，目录接入不计入）
- Token：139.00M（会话累计用量）
- 提示词：原文仍存档在 `collection/pending-works.js`，经 `REALIZED_WORKS` 映射接入，路由 `#the-last-carriage`
- 场景：单文件 HTML，Three.js 与全部几何、Canvas 程序化贴图、着色器与 WebAudio 音景均内联。博物馆展柜式构图：前景三只手雕南瓜灯（洞真的挖通，可见内壁与烛光）、中景暖灯下的车站与三节车厢幽灵列车、后景歪斜村舍与钟楼、树林中的隧道口。36 秒固定逻辑循环：每穿一次隧道站台就少一个人、最后一节车厢多一个身影，约 26 秒最后一节车厢经过前景南瓜时火焰倾斜、苍白车窗映出乘客、站台灯变暗，随后车厢灯逐盏熄灭；所有复位都发生在车厢被隧道遮住的时间窗内。三个镜头预设、拖拽/缩放/重置、点击站台灯、`H` 隐藏界面，以及减少动态效果与页面隐藏时的暂停。作品说明与预览见 `works/the-last-carriage/README.md`

### 18 火山岛 · 造陆模拟

- 来源：Tripo 提示词页《火山岛（Volcano Island）可玩微缩景观》，页面标注作者 pokeable.app、模型 Claude Opus 5.5；中文页公开完整文本，可能是原帖译文（[提示词页](https://www.tripo3d.ai/zh/3d-prompts/playable-volcano-island-lava-wave-simulation)）
- 模型：DeepSeek V4.1 Flash 1017 Max
- Agent：DeepSeek Harness
- 日期：2026-11-23
- 耗时：2 小时 30 分 31 秒（本次会话制作；目录接入、截图与封面不计入）
- Token：94.30M（会话统计）
- 提示词：原文仍存档在 `collection/pending-works.js`，经 `REALIZED_WORKS` 映射接入，路由 `#volcano-island-playable`
- 场景：单文件 HTML，Three.js r170 WebGPU + TSL 通过 CDN importmap 引入（不支持 WebGPU 时自动回退至内置 WebGL2 后端）；10×10 玻璃水箱、程序化高度场火山岛、波动方程海水、熔岩深度/热量元胞模拟、八向流动与冷却成黑色玄武岩、海底 ×1.45 加积造陆、0.5 平方世界单位的完成目标与烟花、四种工具、木屋火灾/救火/重建、卵石打水漂、昼夜星空、小龙洞穴彩蛋、完整 WebAudio 音景，以及 4 秒确定性无 UI 演示模式。作品说明与预览见 `works/volcano-island/README.md`
- 目录内嵌：iframe 使用 `index.html?embed=1`，隐藏场景自身 UI 与声音，保留可旋转/缩放的微缩场景；「独立打开」进入完整界面与声音。

同一提示词的第二个变体（不替换上面这版，在目录「模型」对照表里勾选切换，可多选并排显示）：

- 变体：ZCode / GLM-5.4 Max，`works/volcano-island/index-zcode.html`，路由 `#volcano-island-zcode`
- 日期：2026-11-23
- 耗时：4 小时 12 分
- Token：100.50M
- 场景：同一套要求的另一份实现——three.js r170 WebGPU + TSL、平面倒影的水面、熔岩深度/热量网格、四工具、小龙与 4 秒确定性演示；按提示词的极角下限采用约 14° 的低机位。作品说明与预览见 `works/volcano-island/README-zcode.md`
- 目录内嵌：iframe 使用 `index-zcode.html?embed=1`，同样隐藏自身界面与声音；「独立打开」进入完整界面。

### 19 机芯爆炸图

- 来源：linux.do 帖《6.2Astra对比6Astra的前端效果一览，主观认为：大提升》（帖主 ferret）公开转贴的实测提示词；原提示词出处未核实（[帖子](https://linux.do/t/topic/3132699)）
- 模型：GLM-5.4 Max
- Agent：ZCode
- 日期：2026-11-23
- 耗时：7 小时
- Token：38.58M（输入 1.60M + 缓存读取 35.75M + 输出 1.23M；88 次模型请求，取自本次会话用量记录）
- 提示词：原文仍存档在 `collection/pending-works.js`，经 `REALIZED_WORKS` 映射接入，路由 `#movement-exploded-view`
- 场景：单文件 HTML，纯内联 SVG + JavaScript 程序化绘制的等轴测爆炸图：47 个零件另加 10 个装于宿主的小件共 55 条编号，自 01 表镜按真实装配顺序排到 55 底盖防水圈；全图共用同一套椭圆投影（短长轴 0.577）与中轴装配点划线，齿轮按模数生成齿廓与轮辐镂空，夹板有日内瓦波纹、宝石轴承与烧蓝螺丝，游丝与发条为螺线，左右标注栏引线零交叉；无位图、无外部依赖，加载约 67ms，两次渲染逐像素一致。作品说明见 `works/movement-exploded-view/README.md`
- 单文件场景：`works/movement-exploded-view/index.html`，可直接双击打开

### 20 铁道万象

- 来源为 linux.do 用户 @yuzhi 公开转载的提示词，原作者未核实。[论坛原帖](https://linux.do/t/topic/2865751)
- Sol 版本由 Codex 使用 GPT-6.2-Sol Ultra 独立制作与验收，耗时 35 分 35 秒，使用 4.31M Token。[Bellwether Harbor 港湾铁路版本说明](works/railroad-world-voxel/README.md)
- Astra 版本由 Codex 使用 GPT-6.2 Astra Ultra 独立制作与验收，耗时 33 分 29 秒，使用 4.46M Token。[黄铜湾 · Brasswater Bay版本说明](works/railroad-world-voxel/README-astra.md) 目录路由为 `#railroad-world-voxel-astra`。
- 木桌上的 HO 比例铁路把主线环路、调车场、机车库、工业区、港口和小镇连在一起。列车、吊机、拖船与街道车辆从白天一直运行到夜里。 目录路由为 `#railroad-world-voxel`。

### 21 纸上都市

- 本次使用用户提供的中文提示词，与收藏中的存档全文一致。存档所列的 Tripo 中文页面署名为 shmopix。[提示词来源](https://www.tripo3d.ai/zh/3d-prompts/interactive-pop-up-paper-city)
- Codex 使用 GPT-6.2 Astra Ultra 独立制作与验收，耗时 39 分 38 秒，使用 3.23M Token。[纸上都市版本说明](works/paper-city/README.md)
- 拖动珊瑚色纸环，墙面、屋顶、遮阳篷和树冠从纸面展开，连猫咪的窗扇也随折页开合。城市初始展开 38%，松手就能停在当前姿态。 目录路由为 `#paper-city`。

### 22 腾讯企鹅岛 3D 数字沙盘

- 来源为本次用户提供的中文提示词，全文与收藏库已有的「腾讯企鹅岛数字沙盘」条目一致。
- Codex 使用 GPT-6.2 Astra Ultra 独立制作与验收，耗时 23 分 19 秒，使用 2.91M Token。[腾讯企鹅岛 3D 数字沙盘版本说明](works/penguin-island/README.md)
- 可以用企鹅化身在岛上漫游，也能从空中观察人车、水面和降雨。选中五组建筑中的一组即可查看资料、剖开楼层，电影导览会自动转到下一处。 目录路由为 `#penguin-island-sandbox`。

### 23 雾港钟楼

- 本次使用用户提供的中文提示词，与收藏存档正文一致。Tripo 来源页署名 AgentSky。[提示词来源](https://www.tripo3d.ai/zh/3d-prompts/steampunk-clock-tower-threejs-night-scene)
- Codex 使用 GPT-6.2-Sol Ultra 独立制作与验收，耗时 14 分 59 秒，使用 2.00M Token。[雾港钟楼版本说明](works/mist-harbor-clocktower/README.md)
- 蒸汽朋克钟楼的钟面显示设备本地时间。飞艇绕塔飞过雾层，螺旋桨持续转动，镜头会自动环绕整座钟楼。 目录路由为 `#mist-harbor-clocktower`。

### 24 琉璃机械孔雀

- 本次使用用户提供的中文提示词，与目录第 56 件的存档原文一致。存档列出的来源为 linux.do 用户 ferret 的公开转载，原作者待考。[转载帖](https://linux.do/t/topic/3132699)
- Codex 使用 GPT-6.2 Astra Ultra 独立制作与验收，耗时 14 分 47 秒，使用 2.61M Token。[琉璃机械孔雀版本说明](works/glass-peacock/README.md)
- 孔雀开场时 55 根琉璃尾羽全部展开。尾羽逐层摆动，光泽从扇面中央扫向两侧，随后合拢并重新开屏。 目录路由为 `#glass-peacock`。

## GPT 用量汇总

当前共计 100 件收藏、102 个 GPT 版本。《铁道万象》和《中世纪王国》各有两个 GPT 版本。每个版本只计一次。

| 模型 | 版本数 | 非缓存输入 | 缓存读取 | 输出 | 制作合计 |
| --- | ---: | ---: | ---: | ---: | ---: |
| GPT-6.2-Sol Ultra | 22 | 2.71M | 86.88M | 1.16M | 90.75M |
| GPT-6.2 Astra Ultra | 38 | 2.49M | 152.54M | 1.90M | 156.92M |
| GPT-6.2-Sol Max | 5 | 0.66M | 19.67M | 0.33M | 20.66M |
| GPT-6.2-Sol High | 27 | 2.81M | 97.47M | 1.24M | 101.52M |
| GPT-6.2-Astra Max | 5 | 0.51M | 32.87M | 0.42M | 33.80M |
| GPT-6.2-Astra High | 5 | 0.34M | 13.26M | 0.16M | 13.75M |
| **合计** | 102 | 9.52M | 402.69M | 5.20M | 417.41M |

每个版本使用独立会话制作，计至交付。有返修时计入原会话，各轮间等待和目录接入另计。


## GPT-6.2 Max 与 High 实测记录

| 目录编号 | 作品 | 模型 | 制作耗时 | Token |
| ---: | --- | --- | ---: | ---: |
| 75 | [冰淇淋苏打浮](works/ice-cream-soda-float/README.md) | GPT-6.2-Sol Max | 25 分 29 秒 | 3.24M |
| 76 | [青苔小庭园蘑菇冒芽](works/moss-garden-mushroom-pop/README.md) | GPT-6.2-Sol Max | 24 分 35 秒 | 4.01M |
| 77 | [四季小树盆景](works/four-seasons-tiny-tree/README.md) | GPT-6.2-Sol Max | 30 分 44 秒 | 4.65M |
| 78 | [缎面蝴蝶结解绑循环](works/satin-ribbon-bow-loop/README.md) | GPT-6.2-Sol Max | 31 分 44 秒 | 4.30M |
| 79 | [水杯中绽放的墨彩](works/ink-bloom-in-glass/README.md) | GPT-6.2-Sol Max | 29 分 25 秒 | 4.46M |
| 80 | [蜂蜜淋落瞬间](works/honey-drizzle-pour/README.md) | GPT-6.2-Sol High | 18 分 13 秒 | 2.40M |
| 81 | [苹果酒色的秋日湖塘](works/cider-pond/README.md) | GPT-6.2-Sol High | 25 分 48 秒 | 5.59M |
| 82 | [天体竖琴](works/celestial-harp-gravity/README.md) | GPT-6.2-Sol High | 14 分 41 秒 | 1.54M |
| 83 | [巨石阵上梁](works/lintel-stonehenge/README.md) | GPT-6.2-Sol High | 19 分 17 秒 | 2.77M |
| 84 | [有生命的小行星](works/living-asteroid/README.md) | GPT-6.2-Sol High | 13 分 18 秒 | 1.77M |
| 85 | [晚祷时的修道院](works/abbey-at-vespers/README.md) | GPT-6.2-Astra Max | 45 分 07 秒 | 8.08M |
| 86 | [北极圣诞村](works/north-pole-village/README.md)（另有 ZCode / GLM-5.4 High 变体，[说明](works/north-pole-village/README-zcode.md)） | GPT-6.2-Astra Max | 50 分 46 秒 | 7.60M |
| 87 | [火把探幽](works/torchlight-depths/README.md) | GPT-6.2-Astra Max | 43 分 57 秒 | 7.95M |
| 88 | [发光的潮汐](works/glowing-tide-beach/README.md) | GPT-6.2-Astra Max | 41 分 05 秒 | 6.73M |
| 89 | [体素家麻雀](works/voxel-house-sparrow/README.md) | GPT-6.2-Astra Max | 33 分 11 秒 | 3.44M |
| 90 | [抖动版画里的武士与塔](works/dithered-samurai-pagoda/README.md) | GPT-6.2-Astra High | 14 分 26 秒 | 1.49M |
| 91 | [漂浮小岛上的风车村](works/tiny-floating-island-village/README.md) | GPT-6.2-Astra High | 16 分 10 秒 | 2.18M |
| 92 | [山腰上的宝塔城](works/pagoda-mountain-city/README.md) | GPT-6.2-Astra High | 19 分 29 秒 | 4.30M |
| 93 | [圣诞夜的冬日山村](works/winter-village-christmas-eve/README.md) | GPT-6.2-Astra High | 19 分 53 秒 | 3.28M |
| 94 | [第七区下层街](works/ward7-cyberpunk-lower-city/README.md) | GPT-6.2-Astra High | 19 分 01 秒 | 2.50M |
| 95 | [一八八八年的巴黎](works/paris-1888-eiffel/README.md) | GPT-6.2-Sol High | 18 分 37 秒 | 2.17M |
| 96 | [金门大桥体素湾](works/golden-gate-voxel/README.md) | GPT-6.2-Sol High | 16 分 50 秒 | 2.22M |
| 97 | [低多边形露营浮岛](works/lowpoly-camping-island/README.md) | GPT-6.2-Sol High | 13 分 09 秒 | 1.00M |
| 98 | [墙角球场](works/corner-court-streetball/README.md) | GPT-6.2-Sol High | 18 分 00 秒 | 1.60M |
| 99 | [波尔格瑞恩码头](works/polgrain-pier-fishing/README.md) | GPT-6.2-Sol High | 15 分 49 秒 | 0.72M |
| 100 | [行星发动机](works/planetary-engine-diorama/README.md) | GPT-6.2-Sol High | 7 分 18 秒 | 0.19M |

## Grok 与 Sol High 同题实测

| 编号 | 作品 | Sol High 耗时 | Sol High Token | Grok 耗时 |
| ---: | --- | ---: | ---: | ---: |
| 27 | [中世纪王国](works/opus-medieval-kingdom/README-sol-high.md) | 30 分 17 秒 | 6.82M | 45 分 6 秒 |
| 60 | [微缩电竞小屋](works/esports-den-diorama/README-sol-high.md) | 28 分 44 秒 | 9.58M | 38 分 34 秒 |
| 61 | [月夜蘑菇森林与萤火虫电车](works/mushroom-firefly-tram/README-sol-high.md) | 28 分 11 秒 | 7.51M | 46 分 45 秒 |
| 62 | [蒂凡尼彩绘台灯](works/tiffany-stained-glass-lamp/README-sol-high.md) | 29 分 02 秒 | 7.14M | 23 分 50 秒 |
| 63 | [云海之上的漂浮神社](works/floating-shrine-star-whale/README-sol-high.md) | 24 分 42 秒 | 4.99M | 23 分 32 秒 |
| 64 | [夏日黄昏海边坡道小镇](works/dusk-seaside-slope-town/README-sol-high.md) | 23 分 53 秒 | 5.53M | 21 分 38 秒 |
| 65 | [夏日樱花篮球场](works/cherry-basketball-court/README-sol-high.md) | 20 分 01 秒 | 4.21M | 31 分 31 秒 |
| 66 | [紧凑机械键盘](works/orbit-65-keyboard/README-sol-high.md) | 19 分 21 秒 | 3.85M | 41 分 46 秒 |
| 67 | [泰山 · 云海日出](works/taishan-cloud-sunrise/README-sol-high.md) | 22 分 45 秒 | 2.98M | 28 分 12 秒 |
| 68 | [烘焙坊橱窗的点心雨](works/bakery-window-treats/README-sol-high.md) | 22 分 14 秒 | 7.00M | 40 分 11 秒 |
| 69 | [玻璃罐里的仙人掌绽放](works/cactus-glass-terrarium/README-sol-high.md) | 14 分 35 秒 | 4.46M | 32 分 42 秒 |
| 70 | [浴缸小黄鸭泡泡浴](works/bathtub-rubber-duck/README-sol-high.md) | 18 分 05 秒 | 2.78M | 35 分 3 秒 |
| 71 | [蜜桃小树摇落水果雨](works/peach-tree-shake-drop/README-sol-high.md) | 14 分 43 秒 | 2.10M | 36 分 6 秒 |
| 72 | [玻璃罐里的小风暴](works/storm-cloud-in-a-jar/README-sol-high.md) | 21 分 57 秒 | 4.04M | 22 分 2 秒 |
| 73 | [玻璃弹珠轨道塔](works/glass-marble-run/README-sol-high.md) | 17 分 19 秒 | 3.05M | 31 分 19 秒 |
| 74 | [水晶吊灯折光绽放](works/crystal-chandelier-burst/README-sol-high.md) | 17 分 21 秒 | 3.51M | 30 分 19 秒 |

Grok 版 Token 未记录。

## 同题换工具复测 · WorkBuddy

WorkBuddy 侧按积分计量，与 Token 计费口径不同，因此单列一表，不并入上面的 Token 汇总，也不做换算。两版并列，各自保留场景、预览与数据。

| 目录编号 | 作品 | 模型 | Agent | 耗时 | 用量 |
| ---: | --- | --- | --- | ---: | ---: |
| 100 | [行星发动机](works/planetary-engine-diorama/README-workbuddy.md) | DeepSeek V4.1 Flash 1017 High | WorkBuddy | 21 分 45 秒 | 95.17 积分 |
| 99 | [波尔格瑞恩码头](works/polgrain-pier-fishing/README-workbuddy.md) | DeepSeek V4.1 Flash 1017 Max | WorkBuddy | 40 分 53 秒 | 50.49 积分 |
| 96 | [金门大桥体素湾](works/golden-gate-voxel/README-workbuddy.md) | DeepSeek V4.1 Flash 1017 High | WorkBuddy | 30 分 35 秒 | 46.85 积分 |

耗时从会话开工计至交付，目录接入、预览图重出与验收另计。Token 未记录。

## GPT-6.2 Astra Ultra 实测记录

38 个独立制作版本共使用 **156.92M** Token。按收藏目录的顺序排列，作品名链接到对应版本的说明。

| 目录编号 | 作品 | 制作与验收耗时 | Token |
| ---: | --- | ---: | ---: |
| 03 | [雨夜便利店街角](works/tsukimi-mart/README.md) | 22 分 20 秒 | 3.12M |
| 14 | [铁道万象](works/railroad-world-voxel/README-astra.md) | 33 分 29 秒 | 4.46M |
| 15 | [体素工地沙盘](works/construction-site-voxel/README.md) | 48 分 16 秒 | 6.66M |
| 18 | [充分摇匀 · 果冻雪花球](works/jelly-snow-globe-village/README.md) | 32 分 26 秒 | 8.50M |
| 19 | [云间巨龟](works/voxel-sky-turtle/README.md) | 30 分 13 秒 | 2.93M |
| 20 | [猛犸冰霜堡垒](works/voxel-mammoth-fortress/README.md) | 36 分 28 秒 | 6.84M |
| 21 | [月夜沼泽](works/stillwater-moonlit-swamp/README.md)（另有 ZCode / GLM-5.4 High 变体，[说明](works/stillwater-moonlit-swamp/README-zcode.md)） | 38 分 18 秒 | 4.80M |
| 22 | [恐龙岛](works/verdant-dino-island/README.md) | 40 分 26 秒 | 4.34M |
| 24 | [腾讯企鹅岛数字沙盘](works/penguin-island/README.md) | 23 分 19 秒 | 2.91M |
| 25 | [纸上都市](works/paper-city/README.md) | 39 分 38 秒 | 3.23M |
| 26 | [海盗果冻](works/pirate-jelly/README.md) | 42 分 19 秒 | 4.37M |
| 28 | [亚马逊果冻](works/amazon-jelly/README.md) | 61 分 3 秒 | 6.74M |
| 29 | [漂浮游乐园](works/wonderlight-amusement-park/README.md) | 29 分 14 秒 | 3.61M |
| 30 | [万圣节南瓜浮岛](works/voxel-pumpkin-island/README.md) | 27 分 18 秒 | 2.70M |
| 31 | [雨夜鬼宅庄园](works/haunted-victorian-mansion/README.md) | 22 分 17 秒 | 3.48M |
| 33 | [体素珊瑚礁沉船](works/voxel-reef-shipwreck/README.md) | 20 分 37 秒 | 3.32M |
| 34 | [玩具火箭回收](works/toy-rocket-booster-catch/README.md) | 17 分 41 秒 | 2.05M |
| 35 | [一乐拉面馆雨夜](works/ichiraku-ramen-diorama/README.md) | 30 分 40 秒 | 4.85M |
| 36 | [风吹稻田](works/rice-field-breeze/README.md) | 23 分 55 秒 | 2.32M |
| 37 | [沙漠篝火夜](works/desert-campfire/README.md) | 31 分 48 秒 | 5.59M |
| 38 | [绿洲果冻](works/oasis-jelly/README.md) | 30 分 21 秒 | 3.25M |
| 39 | [藻井星河 · 莫高窟](works/mogao-caijing-xinghe/README.md) | 42 分 43 秒 | 5.58M |
| 40 | [亡灵节祭坛](works/day-of-dead-ofrenda/README.md) | 16 分 47 秒 | 1.97M |
| 41 | [红树林之光](works/mangrove-lights/README.md) | 26 分 37 秒 | 4.10M |
| 42 | [果冻城堡](works/castle-jelly/README.md) | 27 分 20 秒 | 3.74M |
| 43 | [潮池水母](works/tidepool-jelly/README.md) | 29 分 7 秒 | 5.45M |
| 45 | [咖啡杯里的海洋](works/coffee-cup-marine/README.md) | 27 分 59 秒 | 4.05M |
| 46 | [北行 · 维京长船](works/viking-longship-northbound/README.md) | 50 分 54 秒 | 10.18M |
| 47 | [樱花小镇](works/sakuragaoka-walkable-town/README.md) | 32 分 51 秒 | 5.74M |
| 48 | [涂鸦后院](works/fresh-coat-graffiti/README.md) | 34 分 29 秒 | 4.67M |
| 49 | [拉合尔卡车艺术](works/lahore-truck-art/README.md) | 22 分 6 秒 | 2.66M |
| 50 | [樱花山谷体素景观](works/dotey-sakura-valley/README.md) | 26 分 21 秒 | 3.10M |
| 51 | [微型星球漫游](works/small-planet-roam/README.md) | 21 分 39 秒 | 3.03M |
| 52 | [无限程序生成世界](works/endless-procedural-world/README.md) | 24 分 17 秒 | 2.88M |
| 53 | [从数据中心到原子](works/datacenter-to-atom/README.md) | 21 分 49 秒 | 3.51M |
| 56 | [琉璃机械孔雀](works/glass-peacock/README.md) | 14 分 47 秒 | 2.61M |
| 57 | [云上龙城](works/cloud-dragon-city/README.md) | 18 分 32 秒 | 1.48M |
| 59 | [十二生肖图](works/zodiac-gongbi-scroll/README.md) | 26 分 45 秒 | 2.11M |

## GPT-6.2-Sol Ultra 实测记录

22 个独立制作版本共使用 **90.75M** Token。按收藏目录的顺序排列，作品名链接到对应版本的说明。

| 目录编号 | 作品 | 制作与验收耗时 | Token |
| ---: | --- | ---: | ---: |
| 01 | [常青公寓](works/changqing-apartment/README-sol.md) | 25 分 36 秒 | 3.10M |
| 02 | [树脂港湾](works/resin-harbor/README-sol.md) | 18 分 28 秒 | 2.85M |
| 04 | [博丽神社微缩庭院](works/hakurei-shrine/README-sol.md) | 22 分 27 秒 | 3.25M |
| 05 | [富士山前小湖](works/fuji-lake/README-sol.md) | 17 分 38 秒 | 2.09M |
| 06 | [黄昏雨后广州骑楼](works/guangzhou-arcade/README-sol.md) | 20 分 31 秒 | 2.31M |
| 07 | [拾光夜市](works/night-market/README-sol.md) | 20 分 58 秒 | 2.96M |
| 08 | [深圳雨后体素夜市](works/shenzhen-voxel-night-market/README-sol.md) | 18 分 35 秒 | 4.48M |
| 09 | [乡村车站](works/harukaze-station/README-sol.md) | 21 分 7 秒 | 3.31M |
| 10 | [瓶中沧海](works/ship-in-bottle/README-sol.md) | 23 分 16 秒 | 3.59M |
| 11 | [集装箱港口](works/resin-port/README-sol.md) | 26 分 47 秒 | 3.64M |
| 12 | [无尽微缩街景](works/endless-miniature-street/README-sol.md) | 38 分 43 秒 | 3.96M |
| 13 | [涨潮时分的鸟居](works/shiosai-shrine/README-sol.md) | 36 分 32 秒 | 4.13M |
| 14 | [铁道万象](works/railroad-world-voxel/README.md) | 35 分 35 秒 | 4.31M |
| 16 | [热带海湾](works/crescent-lagoon/README-sol.md) | 25 分 4 秒 | 4.94M |
| 17 | [月球湖泊](works/moon-lake/README-sol.md) | 24 分 43 秒 | 2.81M |
| 23 | [风向带机场](works/windsock-field/README-sol.md) | 34 分 12 秒 | 7.61M |
| 27 | [中世纪王国](works/opus-medieval-kingdom/README-sol.md) | 31 分 41 秒 | 4.84M |
| 32 | [雾港钟楼](works/mist-harbor-clocktower/README.md) | 14 分 59 秒 | 2.00M |
| 44 | [火山岛 · 造陆模拟](works/volcano-island/README-sol.md) | 34 分 57 秒 | 8.83M |
| 54 | [北大西洋风暴灯塔](works/north-atlantic-storm/README-sol.md) | 24 分 4 秒 | 3.86M |
| 55 | [最后一节车厢](works/the-last-carriage/README-sol.md) | 36 分 56 秒 | 9.88M |
| 58 | [机芯爆炸图](works/movement-exploded-view/README-sol.md) | 15 分 33 秒 | 2.03M |

## 目录

```
目录.html                   收藏页入口（双击打开）
README.md                   项目说明、收藏清单与各模型实测记录
接入规范.md                 新作品接入的字段、目录约定与检查清单
复测规范.md                 同题换工具 / 模型 / 推理档位的独立复测流程
collection/                 收藏页样式、交互、字体与数据
  collection.js             已实测作品、各次复测的变体与提示词
  pending-works.js          待实测条目的提示词存档（由资料包生成）
  theme.js                  白天 / 黑夜外观切换
works/                      每件作品一个目录：单文件场景 + README + preview 预览图
videos/                     视频分栏的成片与封面（工程包放在 GitHub Releases）
src/                        程序化场景源码，按作品分目录
  index.html                常青公寓的开发入口（npm run dev，不是收藏入口）
scripts/                    构建、截图与验证脚本，索引见 scripts/README.md
skills/                     项目自带的技能
_local/                     本机资料，不属于网页运行代码
  backups/                  历次改动前的页面快照
  reference/                提示词资料原文与精简改写稿
  build/                    旧构建产物
```

作品目录的命名约定：

```
works/<id>/
  index.html                默认场景，单文件，可直接双击打开
  index-<版本>.html         同题的 Agent / 模型 / 档位版本，如 index-sol.html、index-grok-bot.html
  README.md                 默认版本的说明
  README-<版本>.md          其他版本的说明
  preview/
    hero-stage.webp         加载图 16:10（1600×1000）
    hero-thumb.webp         列表缩略图 520×390（4:3）
    <版本>-stage.webp       其他版本的预览图
```

每个作品只有一份场景文件，放在 `works/<id>/` 下，直接双击即可打开。自定义目录（如 `works/rainy-conbini-clean/`）保留自己的 `src/`、`tools/`，不与 `src/` 混放。

## 继续收录

已实测的作品：在 `collection/collection.js` 的 `EXISTING_WORKS` 里追加一条记录，并放入对应场景与两张预览图：

- `href`：单文件场景路径
- `poster`：加载时的 16:10 预览图
- `thumb`：左侧目录卡片缩略图（520×390，4:3）
- `prompt`：完整提示词
- `source`、`model`、`agent`、`duration`、`tokens`：作品信息

尚未实测的提示词：写入 `collection/pending-works.js`，网页以「待实测」条目展示。已有存档的提示词完成实测后，在 `collection/collection.js` 的 `REALIZED_WORKS` 中按原 ID 登记场景和实测数据，继续使用存档的提示词和目录位置。

字段口径、Agent / 模型 / 耗时 / Token 各怎么记、作品 README 模板与接入检查清单，统一见 [`接入规范.md`](接入规范.md)。

## 开发与构建

```bash
npm install
npm run dev
```

- 常青公寓源码在 `src/scene/` 与 `src/main.ts`，开发入口是 `src/index.html`：`npm run dev` 起它的开发服务器，`npm run build` 的产物写 `临时产物/build/changqing-apartment/`，都不进仓库根目录。
- 雨夜便利店源码在 `src/rainy/`，构建命令：`node scripts/build-rainy.mjs`（截图：`node scripts/shot-rainy.mjs`）。
- 拾光夜市源码在 `src/market/`，构建命令：`node scripts/build-market.mjs`（截图与预览：`node scripts/shot-market.mjs`）。
- 树脂港湾源码在 `src/jingbo/`，构建命令：

```bash
node scripts/build-jingbo.mjs
```

该命令生成 `works/resin-harbor/index.html`。场景不依赖外部贴图：石墙、瓦顶、木纹、水色与泡沫均为 Canvas 或着色器程序化生成。

- 集装箱港口源码在 `src/port/`，构建命令：

```bash
node scripts/build-container-port.mjs
```

该命令生成 `works/resin-port/index.html`。Three.js、程序化贴图与全部着色器均内联，无外部网络依赖。

- 最后一节车厢源码在 `src/last-carriage/`，构建命令：

```bash
node scripts/build-last-carriage.mjs          # 生产：works/the-last-carriage/index.html
node scripts/build-last-carriage.mjs --dev    # 开发：临时产物/build/last-carriage/index.html
```

Three.js、程序化贴图、着色器与音景全部内联，单文件可离线打开。
