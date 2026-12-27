# Wise Prompt Eval

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/github/license/WiseWong6/wise-prompt-eval?style=for-the-badge" alt="MIT License"></a>
  <a href="https://wisewong.com/projects/prompt-eval/"><img src="https://img.shields.io/badge/Live%20Demo-在线观看-191917?style=for-the-badge" alt="在线观看"></a>
  <a href="https://github.com/WiseWong6/wise-skills"><img src="https://img.shields.io/badge/More-Wise%20Skills-173F5F?style=for-the-badge" alt="Wise Skills"></a>
</p>

<p align="center">
  <a href="#精选预览">精选预览</a> ·
  <a href="#观看与对比">观看与对比</a> ·
  <a href="#自带-skill">自带 Skill</a> ·
  <a href="#复测与收录">复测与收录</a> ·
  <a href="#许可与来源说明">许可与来源说明</a>
</p>

**共收录 247 件作品 · 414 次实测**，包含微缩 3D 场景、AI 编程视频和[海报图像](https://wisewong.com/projects/prompt-eval/#image/poster-01)。

同一个提示词，换模型、Agent 或推理档位后，画面、交互、耗时和 Token 会变多少？微缩、视频和图像均支持勾选多个实测版本同屏并排对照。图像按 Skill 或相同提示词聚合，每组可左右切换，并可叠看来源样张或输入照片、下载各模型复测原图。作品许可见 [NOTICE](NOTICE.md)。

| 覆盖类型 | 作品数 | 实测版本数 | 同题多版本对照 | 覆盖模型数 | 细分类别与产物形态 |
| --- | ---: | ---: | ---: | ---: | --- |
| **微缩 3D 场景** | 117 | 183 | 58 件 | 13 个 | 可拖拽旋转、缩放观察的单文件交互网页（`works/`） |
| **AI 编程视频** | 38 | 87 | 36 件 | 6 个 | 界面动效（13）· 影视动画（12）· 图形动画（4）· 文字标志（4）· 三维物体（3）· 数学可视化（2），全部由代码生成画面并渲染成片（`videos/`） |
| **海报图像** | 92 | 144 | 52 件 | 2 个（GPT Image / Nano Banana） | 34 类图像，含文生图、照片改绘、旅行修图和 Skill 实测。画廊在展 55 题，其中 52 题可双模型对照，另 3 题展示入选的 GPT Image 成品（`images/`） |
| **合计** | **247** | **414** | **146 件** | 编程部分 16 个 | 编程部分覆盖 9 个 Agent。完整画廊见 [在线展台](https://wisewong.com/projects/prompt-eval/) 或本地 [目录.html](目录.html) |

首批 60 张海报以 GPT Image 2.6 为目标，Codex 工具未提供具体版本号，原图元数据仅标明 `gpt-image`。画廊中的 52 道双模型对照题使用 Antigravity 内置 Nano Banana（底层接口返回标识 `gemini-nano-banana-3`，工具未披露正式对外版本号）完成单次同题复测，支持与 GPT Image 并排对照；其中第 78 题因工具最多接受 3 张输入图，省略仅作排字留白参考的第 4 张样图后沿用同一脚本合版排字。图像用时含工具等待，Token 未披露。对照图标有「输入照片」或「来源样张」。只有前者直接送入模型。图文分区题使用单张照片，原帖整张海报只供对照。

## 精选预览

以下画面均直接取自仓库内实测作品的真实渲染结果。点击任意卡片可直达在线展台旋转观看或播放成片；全部作品可在在线展台浏览，或克隆后双击本地 `目录.html` 打开。

### 微缩 3D 场景

全部为可拖拽旋转、缩放观察的单文件网页，右侧保留完整提示词原文与多模型对照表。

<table>
  <tr>
    <td width="33.33%" valign="top"><a href="https://wisewong.com/projects/prompt-eval/#autumn-treetop-bookstore"><img src="works/autumn-treetop-bookstore/preview/hero-stage.webp" alt="秋日树顶书店微缩场景" width="100%"></a><sub><b>秋日树顶书店</b> · 金黄银杏树冠穿过两层绿框街角书店</sub></td>
    <td width="33.33%" valign="top"><a href="https://wisewong.com/projects/prompt-eval/#amalfi-in-suitcase"><img src="works/amalfi-in-suitcase/preview/hero-stage.webp" alt="行李箱里的阿马尔菲小镇微缩场景" width="100%"></a><sub><b>行李箱里的阿马尔菲小镇</b> · 敞开的复古皮箱里藏着地中海坡地小镇与海湾</sub></td>
    <td width="33.33%" valign="top"><a href="https://wisewong.com/projects/prompt-eval/#voxel-mammoth-fortress"><img src="works/voxel-mammoth-fortress/preview/hero-stage.webp" alt="猛犸冰霜堡垒微缩场景" width="100%"></a><sub><b>猛犸冰霜堡垒</b> · 极光雪夜中猛犸巨兽背负霜堡，冰龙掠过云海</sub></td>
  </tr>
  <tr>
    <td width="33.33%" valign="top"><a href="https://wisewong.com/projects/prompt-eval/#dithered-samurai-pagoda"><img src="works/dithered-samurai-pagoda/preview/hero-stage.webp" alt="抖动版画里的武士与塔微缩场景" width="100%"></a><sub><b>抖动版画里的武士与塔</b> · 浮世绘木版画质感里的红日、苍松、古塔与武士</sub></td>
    <td width="33.33%" valign="top"><a href="https://wisewong.com/projects/prompt-eval/#ship-in-bottle"><img src="works/ship-in-bottle/preview/sol-stage.webp" alt="瓶中沧海微缩场景" width="100%"></a><sub><b>瓶中沧海</b> · 玻璃瓶里的体素海岛、三桅帆船、灯塔与跃水鲸鱼</sub></td>
    <td width="33.33%" valign="top"><a href="https://wisewong.com/projects/prompt-eval/#north-atlantic-storm"><img src="works/north-atlantic-storm/preview/sol-stage.webp" alt="北大西洋风暴灯塔微缩场景" width="100%"></a><sub><b>北大西洋风暴灯塔</b> · 暴风雨巨浪中拖网渔船驶过探照灯塔礁石</sub></td>
  </tr>
</table>

### 海报图像

[蓝晒海报](https://wisewong.com/projects/prompt-eval/#image/blue-01)、[旅行记忆](https://wisewong.com/projects/prompt-eval/#image/travel-01)、[拼图与票根](https://wisewong.com/projects/prompt-eval/#image/puzzle-06) 和[极简小志](https://wisewong.com/projects/prompt-eval/#image/zine-01) 共收录 42 张历史定稿。上表统计完整实测归档，画廊只展示精选实测和历史定稿。

用同一张东京塔照片比较 [blue-poster](https://wisewong.com/projects/prompt-eval/#image/poster-61)、[极简小志](https://wisewong.com/projects/prompt-eval/#image/poster-62)、[摄影与几何](https://wisewong.com/projects/prompt-eval/#image/poster-66) 和 [复古手绘](https://wisewong.com/projects/prompt-eval/#image/poster-77)。搜索「摄影与几何」可按原帖顺序查看 9 张独立复测。英文提示词可切换中文译文。

[![荧光绿波浪文字](images/poster-01/thumb.webp)](https://wisewong.com/projects/prompt-eval/#image/poster-01) [![侘寂陶瓶与枯枝](images/poster-17/thumb.webp)](https://wisewong.com/projects/prompt-eval/#image/poster-17)

### AI 编程视频

覆盖影视动画、三维物体、界面动效、图形动画、文字标志与数学可视化六类题材，全部由代码生成画面并渲染成片。

<table>
  <tr>
    <td width="33.33%" valign="top"><a href="https://wisewong.com/projects/prompt-eval/#video/bay-07"><img src="videos/bay-07/poster.webp" alt="高达轨道出击视频封面" width="100%"></a><sub><b>高达轨道出击</b> · 机甲动画<br>30 秒高达机库整备与弹射出击短片</sub></td>
    <td width="33.33%" valign="top"><a href="https://wisewong.com/projects/prompt-eval/#video/waterdrop"><img src="videos/waterdrop/poster-astra.webp" alt="三体水滴视频封面" width="100%"></a><sub><b>三体水滴</b> · 太空特效<br>36 秒三体水滴摧毁太空舰队实时动画</sub></td>
    <td width="33.33%" valign="top"><a href="https://wisewong.com/projects/prompt-eval/#video/orbit-2056"><img src="videos/orbit-2056/poster.webp" alt="拆解未来手机视频封面" width="100%"></a><sub><b>拆解未来手机</b> · 工业设计<br>44 秒概念手机分层拆解与镜组微距</sub></td>
  </tr>
  <tr>
    <td width="33.33%" valign="top"><a href="https://wisewong.com/projects/prompt-eval/#video/bit-city"><img src="videos/bit-city/poster-astra.webp" alt="BIT CITY 微缩智慧城视频封面" width="100%"></a><sub><b>BIT CITY 微缩智慧城</b> · 等距微缩<br>方格里长出的环线智慧小城与立体交通</sub></td>
    <td width="33.33%" valign="top"><a href="https://wisewong.com/projects/prompt-eval/#video/target-locked"><img src="videos/target-locked/poster-astra.webp" alt="霓虹雷达视频封面" width="100%"></a><sub><b>霓虹雷达</b> · BI 看板<br>赛博朋克全球轨道监控界面从扫描到锁定</sub></td>
    <td width="33.33%" valign="top"><a href="https://wisewong.com/projects/prompt-eval/#video/youguang"><img src="videos/resonance/poster-astra.webp" alt="游光吉祥物奇遇记视频封面" width="100%"></a><sub><b>游光 · 吉祥物奇遇记</b> · 角色动画<br>一分钟无对白 IP 吉祥物与锦鲤奇幻短片</sub></td>
  </tr>
</table>

### 同题多模型对照

以《黄昏雨后广州骑楼》为例，同一道提示词交给三个模型在独立空目录中从零完成的效果与成本对照（展台支持勾选任意版本同屏并排比较）：

<table>
  <tr>
    <td width="33.33%" valign="top"><a href="https://wisewong.com/projects/prompt-eval/#qilou-guangzhou-dusk"><img src="works/guangzhou-arcade/preview/sol-stage.webp" alt="广州骑楼 GPT-6.2-Sol Ultra 版本" width="100%"></a><sub><b>GPT-6.2-Sol Ultra</b> · Codex<br>20 分 31 秒 · 2.31M Token</sub></td>
    <td width="33.33%" valign="top"><a href="https://wisewong.com/projects/prompt-eval/#qilou-guangzhou-dusk"><img src="works/guangzhou-arcade/preview/hero-stage.webp" alt="广州骑楼 DeepSeek V4.1 Flash 1017 High 版本" width="100%"></a><sub><b>DeepSeek V4.1 Flash 1017 High</b> · DeepSeek Harness<br>51 分 40 秒 · 47.00M Token</sub></td>
    <td width="33.33%" valign="top"><a href="https://wisewong.com/projects/prompt-eval/#qilou-guangzhou-dusk"><img src="works/guangzhou-arcade/preview/zcode-stage.webp" alt="广州骑楼 GLM-5.4 High 版本" width="100%"></a><sub><b>GLM-5.4 High</b> · ZCode<br>1 小时 38 分 29 秒 · 29.99M Token</sub></td>
  </tr>
</table>

## 观看与对比

- **在线观看**：直接打开 [https://wisewong.com/projects/prompt-eval/](https://wisewong.com/projects/prompt-eval/)。
- **本地观看**：克隆仓库后直接双击根目录 [目录.html](目录.html)，全静态文件无需启动服务器，右上角支持深浅外观切换。

展台功能一览：

- 默认打开「图像」。三个分栏分别保留搜索词与筛选条件，作品直链仍打开对应的图像、微缩场景或视频。图像可按分类、标题、提示词原文或译文检索。
- 点海报下方的箭头、按左右键或在画面上横滑可切换同组作品。点画面放大，点对照按钮可并排看原照或来源样张，再选「只看」可打开或下载对照图。普通提示词可复制，有译文时可切换语言。直接出图的 Skill 只展示来源和制作信息。
- **3:4 同屏多版本对照**：右栏模型表可同时勾选同一道题的多个版本，在中间展台上下并排对比；展台同屏最多显示 3 个版本，勾选更多时可在展台内纵向滚动。微缩场景支持鼠标拖拽旋转与滚轮缩放，视频分栏配有常驻播放控制条。
- **原始提示词与透明口径**：右栏展示提示词来源、完整原文（支持一键复制）与各版本的模型、Agent、推理强度、有效耗时及 Token 用量（`1M = 1,000,000 Token`，查不到的字段写「未记录」，外部工具积分照原文记录、不换算）。
- **源码与工程包下载**：微缩场景右上角可一键下载当前版本的单文件 HTML（通过 `file://` 本地打开时，浏览器首次会请求授权一次项目目录，部署到网站后直接下载）；视频原始工程包（含音频、字体、Blender 工程等大文件）托管在 [GitHub Releases](https://github.com/WiseWong6/wise-prompt-eval/releases/tag/projects-v1)，可在展台内按需获取。

## 自带 Skill

仓库内附带两个可直接配合 AI Agent 使用的 Skill：

- **[prompt-match](skills/prompt-match/README.md)**：按视觉风格在已实测的微缩 3D、编程视频与海报库中匹配相近作品，返回缩略图和实测指标，并按需原样提取完整提示词，或导出单文件 HTML 源码、视频成片与工程包。
- **[prompt-eval](skills/prompt-eval/SKILL.md)**：按 [复测规范.md](复测规范.md) 在独立空目录和空白会话中，组织不同工具、模型与推理档位的同题复测、耗时统计与验收。

### 安装 `prompt-match`

把这句话发给你的 Agent 即可：

```text
帮我安装这个 skill：https://github.com/WiseWong6/wise-prompt-eval/tree/main/skills/prompt-match
```

### 快速开始

在对话中直接描述想要的视觉风格或参考方向：

```text
$prompt-match 找几个赛博夜景或体素风格的 3D 微缩场景，对比不同模型的效果和耗时
$prompt-match 找几个丝滑的一镜到底界面动效视频参考，给我完整提示词
```

也可以在命令行直接使用（仅依赖 Node.js，全部目录元数据与提示词已内联，可离线检索）：

```sh
node skills/prompt-match/scripts/catalog.js index
node skills/prompt-match/scripts/catalog.js grep 蒸汽朋克
node skills/prompt-match/scripts/catalog.js show glass-peacock --fetch-thumbs
node skills/prompt-match/scripts/catalog.js prompt glass-peacock
node skills/prompt-match/scripts/catalog.js code glass-peacock --out-dir ./demo
```

完整参数与离线镜像说明见 [skills/prompt-match/README.md](skills/prompt-match/README.md)。

## 仓库结构

```text
目录.html            收藏与多模型对比展台入口（双击打开）
collection/          展台样式、交互脚本，以及微缩、视频和图像目录数据
works/               微缩 3D 作品目录（单文件 HTML、版本说明与预览图）
videos/              AI 编程视频成片与封面（工程包托管于 GitHub Releases）
images/              海报复测原图、缩略图、预览、来源样张与 MIT 许可文本
skills/              项目自带 Skill（prompt-match 与 prompt-eval）
src/                 部分早期内联作品的开发源码
scripts/             构建、截图与校验脚本，索引见 scripts/README.md
复测规范.md          同题换工具 / 模型 / 推理档位的独立隔离复测流程
接入规范.md          新作品接入的字段口径、目录约定与验收清单
NOTICE.md            许可范围、原创作品开源口径与第三方来源说明
```

## 复测与收录

- **编程任务独立复测**：同题换模型、Agent 或推理档位重跑前，按 [复测规范.md](复测规范.md) 建立仓库外独立空目录与空白会话，确保上下文隔离、避免串读。
- **作品接入**：目录字段、模型名与推理档位抄写、耗时/Token 统计口径及验收清单统一见 [接入规范.md](接入规范.md)。
- **同步 Skill 目录**：更新 `collection/collection.js`、`collection/videos.js` 或 `collection/images.js` 后，运行 `node skills/prompt-match/scripts/sync-catalog.js` 同步 `prompt-match` 索引。
- **源码构建与截图**：多数实测作品以 `works/<id>/index*.html` 单文件为正式源码，无需构建；仅维护 `src/` 下早期源码作品时执行 `npm install`、`npm run dev` 或对应脚本，完整清单见 [scripts/README.md](scripts/README.md)。

## 关于作者

全网同名 **@歪斯Wise**，持续分享 AI 创作、Agent 工作流、视觉设计与效率工具。

<p>
  <a href="https://wisewong.com">个人网站</a> ·
  <a href="https://x.com/killthewhys">X / Twitter</a> ·
  <a href="https://www.xiaohongshu.com/user/profile/61f3ea4f000000001000db73">小红书</a> ·
  <a href="https://github.com/WiseWong6/wise-skills">Wise Skills</a>
</p>

<p><img src="collection/xiaohongshu-card.jpg" width="220" alt="歪斯Wise 小红书名片，扫码在小红书找到我"></p>

## Star 增长趋势

<a href="https://www.star-history.com/?repos=WiseWong6%2Fwise-prompt-eval&amp;type=date&amp;legend=top-left">
  <img src="https://api.star-history.com/svg?repos=WiseWong6/wise-prompt-eval&amp;type=date&amp;legend=top-left" width="100%" alt="Wise Prompt Eval 的 GitHub Star 增长趋势">
</a>

## 许可与来源说明

[MIT License](LICENSE) © 2026 Wise Wong

- **MIT 开源范围**：本工作室编写的评测本体（展台页面、规范文档、脚本、Skill 与实测数据），以及目录中标注为本工作室原创的提示词与对应作品（`works/`、`videos/` 及其工程包）。
- **公开收集提示词与复测产物**：仓库收录的公开提示词归各自原作者所有；`works/` 与 `videos/` 下对应复测产物均由本工作室使用自有额度独立运行生成，但因基于第三方提示词、部分涉及第三方 IP 及 AI 生成物的法域版权边界，不纳入 MIT 授权，仅按现状（AS IS）提供用于评测对比与学习参考。
- **第三方资源**：内联或随工程包分发的开源库、字体、音频与外部素材均保留各自原许可。详见 [NOTICE.md](NOTICE.md)。
