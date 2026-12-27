/* 目录共用一条选中底。非首屏分栏的数据脚本在切入或直链访问时再按需加载。 */
(function () {
  "use strict";

  const root = document.documentElement;
  const tabs = document.querySelector(".kind-tabs");
  const sections = {
    miniature: { list: document.getElementById("collection-list") },
    video: { list: document.getElementById("video-list"), data: () => window.CITY_COLLECTION_VIDEOS },
    image: { list: document.getElementById("image-list"), data: () => window.CITY_COLLECTION_IMAGES }
  };
  if (!tabs) return;
  const buttons = [...tabs.querySelectorAll(":scope > button[data-kind]")];
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  const lazyMap = new Map();
  const lazyTpl = document.getElementById("lazy-scripts");
  if (lazyTpl) {
    for (const node of lazyTpl.content.querySelectorAll("script[data-section][data-src]")) {
      const key = node.dataset.section;
      if (!lazyMap.has(key)) lazyMap.set(key, []);
      lazyMap.get(key).push(node.dataset.src);
    }
  }
  const loadedSections = new Map();
  const loadedUrls = new Set();
  let desiredKind = "";

  function loadScript(src) {
    if (loadedUrls.has(src)) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const el = document.createElement("script");
      el.src = src;
      el.async = false;
      el.onload = () => {
        loadedUrls.add(src);
        resolve();
      };
      el.onerror = () => reject(new Error("Failed to load " + src));
      document.body.append(el);
    });
  }

  function refreshCounts() {
    for (const button of buttons) {
      const { list, data } = sections[button.dataset.kind];
      const live = data?.()?.length;
      const total = list.dataset.total || live || 0;
      button.hidden = !Number(total);
      button.querySelector(".pill-count").textContent = total;
    }
    tabs.hidden = buttons.filter((button) => !button.hidden).length < 2;
  }
  refreshCounts();

  function ensureSection(kind) {
    const scripts = lazyMap.get(kind);
    if (!scripts?.length) return Promise.resolve(false);
    if (loadedSections.has(kind)) return loadedSections.get(kind);
    const task = (async () => {
      for (const src of scripts) await loadScript(src);
      if (kind === "miniature") {
        window.__hydrateMiniatureWorks?.();
      } else if (kind === "video" && Array.isArray(window.CITY_COLLECTION_VIDEOS)) {
        sections.video.list.dataset.total = String(window.CITY_COLLECTION_VIDEOS.length);
      }
      refreshCounts();
      return true;
    })().catch((err) => {
      loadedSections.delete(kind);
      throw err;
    });
    loadedSections.set(kind, task);
    return task;
  }

  function showSection(kind, force = false) {
    for (const button of buttons) {
      const key = button.dataset.kind;
      const active = kind === key;
      button.setAttribute("aria-pressed", String(active));
      const view = document.getElementById(key + "-view");
      if (view) view.hidden = !active;
      if (key !== "miniature" && !active) sections[key].list.hidden = true;
    }
    root.dataset.section = kind;
    document.dispatchEvent(new CustomEvent("sectionchange", { detail: { section: kind, force } }));
    if (kind === "miniature") requestAnimationFrame(() => {
      const list = sections.miniature.list;
      const card = list.querySelector('[aria-pressed="true"]');
      if (!card || !list.clientWidth) return;
      const box = card.getBoundingClientRect();
      const bounds = list.getBoundingClientRect();
      if (box.top < bounds.top || box.bottom > bounds.bottom) list.scrollTop += box.top - bounds.top;
      if (box.left < bounds.left || box.right > bounds.right) list.scrollLeft += box.left - bounds.left;
    });
  }

  function apply(kind) {
    desiredKind = kind;
    const needsLoad = lazyMap.has(kind) && !loadedSections.has(kind);
    if (!needsLoad) {
      showSection(kind, false);
      return;
    }
    // 立即切换标签高亮与视图容器，加载完分栏数据后强制刷新列表与首项。
    for (const button of buttons) {
      const key = button.dataset.kind;
      const active = kind === key;
      button.setAttribute("aria-pressed", String(active));
      const view = document.getElementById(key + "-view");
      if (view) view.hidden = !active;
      if (key !== "miniature" && !active) sections[key].list.hidden = true;
    }
    root.dataset.section = kind;
    ensureSection(kind).then(() => {
      if (desiredKind === kind) showSection(kind, true);
    }).catch(() => {});
  }

  tabs.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-kind]");
    if (button && button.dataset.kind !== root.dataset.section) apply(button.dataset.kind);
  });

  function restoreSection() {
    const section = location.hash.slice(1).split("/", 1)[0];
    const target = buttons.find((b) => !b.hidden && b.dataset.kind === section);
    // 空链接按实际标签顺序启动。原来的场景链接直接用作品名作锚点。
    const first = buttons.find((button) => !button.hidden);
    apply(target?.dataset.kind || (!section && first ? first.dataset.kind : "miniature"));
  }

  document.querySelector(".skip-link")?.addEventListener("click", (event) => {
    event.preventDefault();
    const { list } = sections[root.dataset.section];
    (list.querySelector('[aria-pressed="true"]') || list.querySelector(".card") || document.getElementById("search")).focus();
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
