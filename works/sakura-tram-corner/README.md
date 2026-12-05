# 樱花电车街角 · 樱花树冠下的复古电车道口

深绿奶油白复古电车沿铁轨驶过春日交叉道口，两侧巨型樱花树织成粉色花冠，伴随飘落花瓣、道口栏杆与复古小车。

## 信息
- 来源：@歪斯Wise
- Agent：Antigravity
- 模型：Gemini 4 Neon High
- 日期：2026-12-02 02:20 PST（2026-12-01 09:02 PST 开工，2026-12-02 02:20 PST 交付；有效执行已剔除API 网络重试/超时 34.4 分与休眠/人工等待 981.4 分。）
- 耗时：22 分 08 秒（有效执行）
- Token：4.76M（精确 4,764,577，含缓存读取）

## 场景
正方形街区底座呈现铁路与街道斜向交叉的春日道口，复古深绿配奶油白电车透出明亮座椅，两侧盛开的巨大樱花树在空中交汇。周围点缀道口栏杆、信号灯、站牌、候车棚、浅黄复古轿车、自行车与花坛小花，花瓣随柔和春光缓缓飘落。

## 看点
深绿奶油白复古电车沿铁轨驶过春日交叉道口，两侧巨型樱花树织成粉色花冠，伴随飘落花瓣、道口栏杆与复古小车。

## 实现
- 渲染与引擎：Three.js (^0.174.0) WebGL，日式动画三渲二材质与柔和阴影，支持鼠标/触控自由拖拽旋转、滚轮缩放与平移观察。
- 加载方式：已通过 esbuild 打包内联为完全自包含的单文件 HTML（约 599 KB），零外部 CDN 依赖，支持 `file://` 离线直接双击打开。

## 已知限制
- 依赖浏览器 WebGL 渲染支持；极低端移动设备下帧率可能随像素比下降。

## 打开方式
直接双击打开 `works/sakura-tram-corner/index.html`（无需联网或本地服务器）。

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

- DeepSeek Harness 用 MiniMax-M4 Max 复测，47 分 19 秒、16.34M Token，见 [README](../sakura-tram-corner-deepseek-harness-m4-max/README.md)，场景入口 `works/sakura-tram-corner-deepseek-harness-m4-max/index.html`。
