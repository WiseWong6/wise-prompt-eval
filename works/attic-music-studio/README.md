# 阁楼音乐工作室 · 剖切斜顶阁楼里的暖橙音乐创作间

三角斜屋顶阁楼正面剖切呈现左右分区，左侧齐全音乐制作台与设备，右侧几何地毯沙发休闲角，屋梁垂挂暖黄串灯。

## 信息
- 来源：@歪斯Wise
- Agent：Antigravity
- 模型：Gemini 4 Neon Extra
- 日期：2026-12-02 19:05 PST（2026-12-02 18:38 PST 开工，2026-12-02 19:05 PST 交付；单次无中断完成。）
- 耗时：26 分 41 秒
- Token：5.40M（精确 5,398,155，含缓存读取）

## 场景
深色正方形底座上呈现一座切除正面墙体与局部瓦顶的斜顶阁楼音乐工作室：红棕砖墙与木梁间垂挂暖黄串灯，左侧摆放显示器、合成器键盘、监听音箱、混音器、麦克风与唱片架，右侧布置沙发、茶几、落地灯、绿植与单车。

## 看点
三角斜屋顶阁楼正面剖切呈现左右分区，左侧齐全音乐制作台与设备，右侧几何地毯沙发休闲角，屋梁垂挂暖黄串灯。

## 实现
- 渲染与引擎：Three.js (^0.174.0) WebGL，日式动画三渲二材质与柔和阴影，支持鼠标/触控自由拖拽旋转、滚轮缩放与平移观察。
- 加载方式：已通过 esbuild 打包内联为完全自包含的单文件 HTML（约 629 KB），零外部 CDN 依赖，支持 `file://` 离线直接双击打开。

## 已知限制
- 依赖浏览器 WebGL 渲染支持；极低端移动设备下帧率可能随像素比下降。

## 打开方式
直接双击打开 `works/attic-music-studio/index.html`（无需联网或本地服务器）。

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

- Claude Code 用 MiniMax-M4 Max 复测，26 分 19 秒、6.44M Token，见 [README](../attic-music-studio-claude-code-m4-max/README.md)，场景入口 `works/attic-music-studio-claude-code-m4-max/index.html`。
