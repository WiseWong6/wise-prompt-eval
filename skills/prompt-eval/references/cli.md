# 命令行评测

创建一份 UTF-8 JSON。将业务计划和运行数据存放在技能外。必填项为原仓库的绝对路径、一项共同的相对入口、至少一道原题和至少一组配置。下列为结构示意，模型和档位要换成本机相应供应商可用的实际值。

```json
{
  "title": "一题三组",
  "repository": "/absolute/path/to/source-project",
  "entry": "index.html",
  "conditions": "交付可离线直接打开的单个 index.html，只使用当前目录、题面和系统内置能力。",
  "prompts": [
    {"id": "case-01", "title": "题目名称", "prompt": "逐字粘贴存档题面全文"}
  ],
  "lanes": [
    {"id": "claude-high", "agent": "claude", "model": "本机路由名", "effort": "high"},
    {"id": "codex-high", "agent": "codex", "model": "本机可用模型", "effort": "high"},
    {"id": "dsh-high", "agent": "dsh", "provider": "已配置供应商", "model": "已配置模型", "effort": "high"}
  ]
}
```

- 每组在启动前给出模型和推理强度。供应商使用别名时，已确认的实际模型可写入组的 `expected_model` 供审计。Claude 组可用 `provider_host` 固定预期供应商主机；Codex 组可用 `executable` 指定原生二进制文件。
- 原题保持原语言和换行。将需要统一的文件名、离线要求、依赖许可单列在 `conditions`。出处、来源链接和其他总控资料可作为题目元数据保留。
- 随附命令行脚本在 macOS 上运行，需要 Python 3.9+、原生 CLI、可用的供应商登录和 zstd。Claude 使用本机配置的兼容接口，Codex 使用文件登录凭据，DeepSeek Harness 使用 headless 配置中已经登记的 provider、模型及档位。
- 批次根目录位于原仓库之外。主控给每次尝试创建临时用户目录，运行前验证本组能读写作品目录，且不能读取证据、列出原仓库和批次目录。原生权限控制和工具的联网条件见每组记录；支持代码执行的工具仍需要模型服务网络。有效隔离范围按实测记录。
- Claude 和 DeepSeek Harness 只提供本地文件工具；Codex 使用自身的编辑与命令工具。Agent 工具集、系统指令以及不同模型的 High 实现可能各异。总控用相同的离线浏览器条件验收各组作品。

## 命令行批次的运行、复核与交付

从项目的 `skills/prompt-eval/` 目录执行，路径替换为实际值。每个提示词与每个配置组合运行一次，按顺序计时。默认每组上限 3600 秒，可在开跑前通过 `--timeout 秒数` 为本批统一设置。超时后保留已生成的文件和已结算响应小计，缺少结束回执时最终总量未知。

```bash
python3 -B scripts/run.py /path/to/plan.json --root /path/to/private/runs
python3 -B scripts/audit.py /path/to/private/runs/BATCH
```

程序会输出批次绝对路径。它记录实际发送文本、原题及发送全文的 SHA-256 校验值、开始/结束时间、整个 CLI 制作用时、会话、实际工作目录、作品校验值、进程输出和原生计量摘录。用量中输入包含缓存，缓存命中单列。缺数保留为空。中断或启动失败后，保留首次记录并用同一计划补跑；已交付的组合自动跳过。单独复测已成功组合需开启新批次。

```bash
python3 -B scripts/run.py /path/to/plan.json --root /path/to/private/runs --batch /path/to/private/runs/BATCH
```

查看 `audit.json` 中每一项的核对结果。对于有界面的作品，打开本轮实际入口，检查原题要求和交互。将实拍图放在该组的 `evidence/preview.png`，具体检查写入 `evidence/verification.json`，以 `summary` 提供中文结论，`outcome` 可写 `passed-core-interactions` 或 `failed`，分别表示核心交互通过或实测失败。浏览器验收在制作计时之外。在首次结果存在缺陷时保留原作，报告复现条件及影响。最后刷新报告并用本地文件方式打开。

```bash
python3 -B scripts/report.py /path/to/private/runs/BATCH
open /path/to/private/runs/BATCH/report.html
```

交付报告链接、逐组结果、已验证项和证据不足项。报告可从截图直达作品，同时提供发送题面、运行记录、原始日志和计量数据。原始输出仅供本地复核。涉及项目目录入库、覆盖旧版本或对外发布时，按用户本次要求的范围操作。
