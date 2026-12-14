/* 目录左上角的分栏：微缩 / 视频。
   胶囊轨道与弹簧滑动的选中底沿用 Wise Motion 目录页的 kind-tabs。 */
(function () {
  "use strict";

  /* 视频分栏的开关。开关关着时，左上角的「微缩 / 视频」切换和视频分栏整块不渲染，
     收藏页只显示微缩列表；条目数据仍留在 collection/videos.js。 */
  const VIDEO_TAB_ENABLED = true;

  const root = document.documentElement;
  const tabs = document.querySelector(".kind-tabs");
  const videoView = document.getElementById("video-view");
  const videoList = document.getElementById("video-list");
  if (!tabs || !videoView) return;

  if (!VIDEO_TAB_ENABLED) {
    tabs.remove();
    if (videoList) videoList.remove();
    videoView.remove();
    return;
  }

  // 这两块在 HTML 里默认带 hidden，免得脚本执行前闪一下；开关打开后才显示。
  tabs.hidden = false;
  if (videoList) videoList.hidden = false;

  const buttons = Array.from(tabs.querySelectorAll(":scope > button[data-kind]"));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  function apply(kind) {
    buttons.forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.kind === kind));
    });
    root.dataset.section = kind;
    videoView.hidden = kind !== "video";
    document.dispatchEvent(new CustomEvent("sectionchange", { detail: { section: kind } }));
    // 视频分区由 video-view 在恢复作品后定位。
    if (kind === "miniature") requestAnimationFrame(() => {
      document.querySelector('#collection-list [aria-pressed="true"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
    });
  }

  tabs.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-kind]");
    if (button) apply(button.dataset.kind);
  });

  // 两个计数都取数据：「微缩」是目录总数，「视频」是条目数。
  const miniatureCount = tabs.querySelector('[data-kind="miniature"] .pill-count');
  const total = document.getElementById("collection-list")?.dataset.total;
  if (miniatureCount && total) miniatureCount.textContent = total;
  const videoCount = tabs.querySelector('[data-kind="video"] .pill-count');
  const videoTotal = (window.CITY_COLLECTION_VIDEOS || []).length;
  if (videoCount) videoCount.textContent = String(videoTotal);

  function restoreSection() {
    apply(location.hash.startsWith("#video/") ? "video" : "miniature");
  }

  // 跳转到列表只移动键盘焦点，不覆盖作品地址。
  document.querySelector(".skip-link")?.addEventListener("click", (event) => {
    event.preventDefault();
    const list = root.dataset.section === "video" ? videoList : document.getElementById("collection-list");
    (list?.querySelector('[aria-pressed="true"]') || list?.querySelector(".card") || document.getElementById("search"))?.focus();
  });
  window.addEventListener("hashchange", restoreSection);
  restoreSection();

  // 选中底共用一块，按弹簧滑到新分栏。颜色来自样式里的芯片色，不另取强调色。
  const pill = document.createElement("span");
  pill.className = "tab-pill";
  pill.setAttribute("aria-hidden", "true");
  tabs.prepend(pill);

  const state = { x: 0, y: 0, w: 0, h: 0 };
  const velocity = { x: 0, y: 0, w: 0, h: 0 };
  const keys = ["x", "y", "w", "h"];
  let goal = null;
  let ready = false;
  let frame = 0;
  let last = 0;

  function measure() {
    const button = tabs.querySelector(':scope > button[aria-pressed="true"]');
    if (!button) return null;
    const host = tabs.getBoundingClientRect();
    const box = button.getBoundingClientRect();
    return { x: box.left - host.left, y: box.top - host.top, w: box.width, h: box.height };
  }

  function paint() {
    pill.style.width = state.w + "px";
    pill.style.height = state.h + "px";
    pill.style.transform = `translate3d(${state.x}px, ${state.y}px, 0)`;
  }

  function tick(now) {
    const dt = Math.min(0.034, (now - last) / 1000 || 0.016);
    last = now;
    let moving = false;
    for (const key of keys) {
      const error = goal[key] - state[key];
      velocity[key] += (200 * error - 28 * velocity[key]) * dt;
      state[key] += velocity[key] * dt;
      if (Math.abs(error) > 0.35 || Math.abs(velocity[key]) > 12) moving = true;
    }
    paint();
    if (moving) {
      frame = requestAnimationFrame(tick);
    } else {
      frame = 0;
      Object.assign(state, goal);
      for (const key of keys) velocity[key] = 0;
      paint();
    }
  }

  function sync(animate) {
    const next = measure();
    if (!next) return;
    goal = next;
    if (!ready || !animate || reduceMotion.matches) {
      cancelAnimationFrame(frame);
      frame = 0;
      Object.assign(state, next);
      for (const key of keys) velocity[key] = 0;
      ready = true;
      paint();
      return;
    }
    if (!frame) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }

  const observer = new MutationObserver(() => sync(true));
  buttons.forEach((button) => {
    observer.observe(button, { attributes: true, attributeFilter: ["aria-pressed"] });
  });
  new ResizeObserver(() => sync(false)).observe(tabs);
  sync(false);
})();
