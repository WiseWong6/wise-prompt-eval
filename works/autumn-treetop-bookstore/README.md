# 秋日树顶书店 · 金黄秋树贯穿两层街角书店

巨大金黄秋树从两层落地玻璃街角书店中央破顶展开，深绿遮阳棚、户外金属楼梯、复古轿车与雨后积水倒影构成暖秋收藏级街角。

## 信息
- 来源：@歪斯Wise
- Agent：Antigravity
- 模型：Gemini 4 Neon High
- 日期：2026-12-02 02:12 PST（2026-12-01 09:02 PST 开工，2026-12-02 02:12 PST 交付；有效执行已剔除API 网络重试/超时 8.8 分与休眠/人工等待 996.1 分，Token 含浏览器验收子代理 427,307。）
- 耗时：25 分 24 秒（有效执行）
- Token：4.63M（精确 4,630,799，含缓存读取与子代理用量）

## 场景
正方形城市街区底座上立着一座两层街角书店，一层深绿色遮阳棚与落地橱窗透出书架与暖灯，二层为通透玻璃阅读空间；一株金黄色大树贯穿建筑并在屋顶舒展浓密树冠。周围配有柏油路、斑马线、复古汽车、自动售货机、自行车、侧面金属楼梯与雨后积水倒影，整体呈暖金秋日三渲二动画质感。

## 看点
巨大金黄秋树从两层落地玻璃街角书店中央破顶展开，深绿遮阳棚、户外金属楼梯、复古轿车与雨后积水倒影构成暖秋收藏级街角。

## 实现
- 渲染与引擎：Three.js (^0.170.0) WebGL，日式动画三渲二材质与柔和阴影，支持鼠标/触控自由拖拽旋转、滚轮缩放与平移观察。
- 加载方式：已通过 esbuild 打包内联为完全自包含的单文件 HTML（约 604 KB），零外部 CDN 依赖，支持 `file://` 离线直接双击打开。

## 已知限制
- 依赖浏览器 WebGL 渲染支持；极低端移动设备下帧率可能随像素比下降。

## 打开方式
直接双击打开 `works/autumn-treetop-bookstore/index.html`（无需联网或本地服务器）。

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

- DeepSeek Harness 用 MiniMax-M4 Max 复测，51 分 41 秒、21.88M Token，见 [README](../autumn-treetop-bookstore-deepseek-harness-m4-max/README.md)，场景入口 `works/autumn-treetop-bookstore-deepseek-harness-m4-max/index.html`。
