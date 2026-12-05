# 运河边的日式餐馆 · 垂柳石拱桥与透明运河边的传统餐馆

两三层白墙深木水乡餐馆挂满暖光纸灯笼，左侧巨幅垂柳与竹林映衬前方透明青绿运河、石拱桥、睡莲锦鲤与木码头。

## 信息
- 来源：@歪斯Wise
- Agent：Antigravity
- 模型：Gemini 4 Neon Extra
- 日期：2026-12-02 19:02 PST（2026-12-02 18:38 PST 开工，2026-12-02 19:02 PST 交付；单次无中断完成。）
- 耗时：23 分 45 秒
- Token：5.15M（精确 5,150,001，含缓存读取）

## 场景
展示石材与混凝土层次的正方形底座上，两至三层传统白墙瓦顶日式餐馆临水而建，木阳台与纸灯笼透出温暖室内灯光。左侧簇拥垂柳、竹林与苔藓蕨类，前方蓝绿运河架起灰石拱桥，水面漂浮睡莲、水下可见游鱼与木码头。

## 看点
两三层白墙深木水乡餐馆挂满暖光纸灯笼，左侧巨幅垂柳与竹林映衬前方透明青绿运河、石拱桥、睡莲锦鲤与木码头。

## 实现
- 渲染与引擎：Three.js (^0.174.0) WebGL，日式动画三渲二材质与柔和阴影，支持鼠标/触控自由拖拽旋转、滚轮缩放与平移观察。
- 加载方式：已通过 esbuild 打包内联为完全自包含的单文件 HTML（约 638 KB），零外部 CDN 依赖，支持 `file://` 离线直接双击打开。

## 已知限制
- 依赖浏览器 WebGL 渲染支持；极低端移动设备下帧率可能随像素比下降。

## 打开方式
直接双击打开 `works/canal-side-restaurant/index.html`（无需联网或本地服务器）。

## 接入检查清单
- [x] `index.html` 在 `file://` 下直接双击能打开，首帧无白屏
- [x] 控制台 0 报错；无外部 CDN 依赖
- [x] 桌面与 390px 窄屏各看一次，无内容溢出、无不可操作控件
- [x] `preview/hero-thumb.webp`、`preview/hero-stage.webp` 已生成，尺寸符合
- [x] 场景页在 `目录.html` 中能加载（iframe 正常出画面，非空白）
- [x] `collection/collection.js` 条目已加：Agent、模型、耗时、Token 齐全，无估算值
- [x] 作品 README 按规范模板写完，含「已知限制」
- [x] 独立新作品条目，未覆盖任何已有作品

## 同题其他版本

- Claude Code 用 MiniMax-M4 Max 复测，41 分 53 秒、7.59M Token，见 [README](../canal-side-restaurant-claude-code-m4-max/README.md)，场景入口 `works/canal-side-restaurant-claude-code-m4-max/index.html`。
