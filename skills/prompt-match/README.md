# prompt-match

按风格匹配已实测的微缩 3D 提示词风格库，返回各版本缩略图与实测数据（模型、Agent、耗时、Token），支持原样获取完整提示词与按需导出单文件 HTML 源码。

## 目录结构

- `SKILL.md`：技能主流程与触发说明
- `scripts/catalog.js`：目录检索、指标展示、提示词提取与按需源码/缩略图下载脚本（仅依赖 Node.js 标准库）
- `assets/catalog.json`：已实测作品目录元数据与完整提示词
- `LICENSE.txt` / `NOTICE.txt`：MIT 许可与第三方提示词/模型输出归属说明

## 常用命令

```sh
node scripts/catalog.js index
node scripts/catalog.js grep 蒸汽朋克 夜景
node scripts/catalog.js show steampunk-clock-tower --fetch-thumbs
node scripts/catalog.js prompt steampunk-clock-tower
node scripts/catalog.js code steampunk-clock-tower --out-dir ./demo
```

## 离线与权限说明

- 离线即可使用 `index`、`grep`、`show`（元数据表）与 `prompt`。
- 缩略图（`show --fetch-thumbs`）与单文件 HTML 源码（`code`）优先使用本地仓库文件，独立安装时按需通过只读 HTTPS 自动按序从 `cdn.jsdelivr.net` → `fastly.jsdelivr.net` → `raw.githubusercontent.com` 拉取（亦可用 `--base` 指定镜像）。
- 本技能不要求任何账号登录、API Key、Cookie 或本地隐私数据访问。
