/* 微缩提示词评测 · 白天 / 黑夜外观切换
   与 Wise Motion 目录页同一套按钮行为：默认黑夜，选择写入本地，刷新后保留。 */
(function () {
  const STORAGE_KEY = "city-collection-theme";
  const root = document.documentElement;
  const button = document.getElementById("theme-toggle");
  if (!button) return;

  function readMode() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "light" || saved === "dark") return saved;
    } catch (error) {
      /* 隐私模式无法读取时沿用默认黑夜。 */
    }
    return "dark";
  }

  function applyMode(mode, persist) {
    const light = mode === "light";
    root.dataset.theme = light ? "light" : "dark";
    const label = light ? "浅色" : "深色";
    button.setAttribute("aria-label", `外观：${label}`);
    button.title = label;
    if (persist) {
      try {
        localStorage.setItem(STORAGE_KEY, light ? "light" : "dark");
      } catch (error) {
        /* 写不进去时本次会话仍然生效。 */
      }
    }
  }

  applyMode(readMode(), false);

  button.addEventListener("click", () => {
    applyMode(root.dataset.theme === "light" ? "dark" : "light", true);
  });
})();
