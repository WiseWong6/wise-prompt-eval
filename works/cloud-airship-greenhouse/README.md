# 云端飞艇温室 · 漂浮云海中的蒸汽朋克穹顶温室

浅绿色玻璃穹顶植物温室坐落于悬浮飞艇甲板中央，左侧红白气囊以绳索支架相连，配黄铜齿轮、蒸汽管线与环绕云朵。

## 信息
- 来源：@歪斯Wise
- Agent：Antigravity
- 模型：Gemini 4 Neon High
- 日期：2026-12-02 02:24 PST（2026-12-01 09:02 PST 开工，2026-12-02 02:24 PST 交付；有效执行已剔除API 网络重试/超时 34.8 分与休眠/人工等待 981.1 分，Token 含浏览器验收子代理 98,474。）
- 耗时：26 分 16 秒（有效执行）
- Token：5.75M（精确 5,750,618，含缓存读取与子代理用量）

## 场景
漂浮在柔和云层间的复古蒸汽朋克飞艇微缩景观，中央大型浅绿玻璃穹顶温室内部层次丰富，包含多层盆栽、乔木、花卉与暖光休憩区。外圈设环形观景台与金属栏杆，左侧悬系红白条纹气囊，船身布满黄铜齿轮、仪表、烟囱与悬挂链条。

## 看点
浅绿色玻璃穹顶植物温室坐落于悬浮飞艇甲板中央，左侧红白气囊以绳索支架相连，配黄铜齿轮、蒸汽管线与环绕云朵。

## 实现
- 渲染与引擎：Three.js (^0.174.0) WebGL，日式动画三渲二材质与柔和阴影，支持鼠标/触控自由拖拽旋转、滚轮缩放与平移观察。
- 加载方式：已通过 esbuild 打包内联为完全自包含的单文件 HTML（约 611 KB），零外部 CDN 依赖，支持 `file://` 离线直接双击打开。

## 已知限制
- 依赖浏览器 WebGL 渲染支持；极低端移动设备下帧率可能随像素比下降。

## 打开方式
直接双击打开 `works/cloud-airship-greenhouse/index.html`（无需联网或本地服务器）。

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

- DeepSeek Harness 用 MiniMax-M4 Max 复测，66 分 54 秒、21.23M Token，见 [README](../cloud-airship-greenhouse-deepseek-harness-m4-max/README.md)，场景入口 `works/cloud-airship-greenhouse-deepseek-harness-m4-max/index.html`。
