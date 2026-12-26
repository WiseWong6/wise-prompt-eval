# 许可与来源说明

本仓库以 MIT 许可发布（见 [LICENSE](LICENSE)）。

## MIT 许可覆盖范围

以下由本工作室原创与独立产出的部分归本工作室所有，按 [LICENSE](LICENSE)（MIT 许可）开源：

- **评测本体**：展台与目录页面（`目录.html`、`collection/`、`src/`、`scripts/`、`skills/`）、规范文档（`接入规范.md`、`复测规范.md`），以及全部实测记录与元数据。
- **本工作室原创题与对应作品**：在目录与作品信息中标注为「本工作室原创」「本人原创」或源自 `GitHub @WiseWong6/wise-motion` 等本工作室自有来源的提示词，以及由本工作室在 `works/` 与 `videos/`（含对应工程包）下独立跑测、制作并整理的产物（内嵌的第三方开源库、字体、音频与外部素材仍保留各自原许可）。

## 海报图像

[图像目录](collection/images.js) 中的 54 份 Poster.sh 提示词和来源样张按归档的 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 标注，保留署名和每题链接。第 08 至 13 题来自 [awesome-gpt-image-prompts-zh](https://github.com/cccyyywqq/awesome-gpt-image-prompts-zh/tree/a1af7c790056945b0e3a09a772800b7cb77ee221)，随附[原 MIT 许可和版权声明](images/MIT.txt)。来源许可对应原始材料。`result.png` 是本次工具生成的原图，`thumb.webp` 和 `preview.webp` 是其显示版本，`reference.webp` 仅用作来源对照。复测图仅按现状提供评测与学习参考。

## 公开收集提示词、复测产物与第三方素材

- **公开收集的提示词**：除原创题和单独标有 CC0 或 MIT 许可的海报题外，其他提示词均收集自公开社区与开源仓库（linux.do、X / Twitter、GitHub、社群及公开提示词页等），版权归各自原作者所有，不在 MIT 许可范围内。每条题目的出处与链接均记在本地目录（`目录.html`）及在线展示页的作品信息里；来源页仅标注转载者、原作者未核实的，按转载者记录，不冒充原作者署名。
- **公开提示词的复测产物**（`works/` 与 `videos/` 下对应的网页、成片、预览图与工程包）：均由本工作室使用自有模型额度、在独立隔离环境中运行、录制与整理生成（非搬运他人成品）。但因上游提示词版权归原作者所有，部分题目涉及第三方角色、作品或品牌 IP，且 AI 生成物在不同法域的可版权性存在差异，此类复测产物**不纳入本仓库的 MIT 授权范围，仅按现状（AS IS）提供用于评测对比与学习参考，不作第三方权利担保**。
- **第三方开源库、字体、音频与素材**：Three.js、GSAP、思源黑体、OFL 字体、CC BY 配乐/音效及公开垫图等按各自许可使用；内联进单文件作品或打包进工程包的第三方资源随作品分发，许可以对应原项目或 `CREDITS.md` 为准。

本仓库用于模型实测记录、效果对照与提示词研究。如认为某条内容不应收录或署名有误，请提 Issue，我们会及时更正或移除。

---

In English: this repository is a prompt-evaluation archive. The MIT license ([LICENSE](LICENSE)) covers the evaluation harness, documentation, scripts, skills, and metadata written by this studio, as well as prompts and corresponding outputs under `works/` and `videos/` marked as original works of this studio (excluding any bundled third-party libraries, fonts, audio, or assets, which remain under their own licenses). For posters, see the individual source links and CC0 or MIT notices in `collection/images.js` and `images/MIT.txt`. Other prompts collected from public sources belong to their respective original authors and are not licensed under MIT. The evaluation outputs under `works/` and `videos/` generated from those third-party prompts were independently produced by this studio using its own model quotas; however, because they are based on third-party prompts, may reference third-party IP, and sit in an evolving legal area for AI-generated content, they are provided strictly "AS IS" for benchmarking and educational reference without MIT sublicensing or third-party rights warranties.
