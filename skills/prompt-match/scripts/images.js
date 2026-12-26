// Reuse the exact text-to-image input. The reference is not a second test run.
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

export function loadImages(root) {
  const context = { window: {} };
  const file = path.join(root, "collection/images.js");
  vm.runInNewContext(readFileSync(file, "utf8"), context);
  return context.window.CITY_COLLECTION_IMAGES.map((item) => ({
    ...item,
    kind: "image",
    workDir: `images/${item.id}`,
    subtitle: `${item.width} × ${item.height} · ${item.sourceLabel} · ${item.license}`,
    variants: [{
      id: "result",
      agent: item.agent,
      model: item.model,
      modelNote: "工具未披露具体版本",
      date: item.generatedAt.slice(0, 10),
      duration: (item.durationMs / 1000).toFixed(1) + " 秒",
      durationNote: "含等待",
      thumb: item.thumb,
      src: item.original
    }]
  }));
}
