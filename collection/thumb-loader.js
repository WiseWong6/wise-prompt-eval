/* 缩略图按需加载器（沿用 Wise Motion 目录页体验）：
 * 1. 每张缩略图未就绪前显示三点脉冲（apple-pulse-dots），避免空灰块或裂图。
 * 2. 以侧栏列表为滚动根，仅在可视区及上下 320px 缓冲区内排队加载；快速滚走会撤销未开始的任务。
 * 3. 按列表视觉顺序、限并发出队，加载并异步解码后再渐显，不与主展台 3D 场景争抢带宽。
 */
(function (global) {
  "use strict";

  const CONCURRENCY = 4;
  const ROOT_MARGIN = "320px 0px";
  const loadedUrls = new Set();
  const listStates = new WeakMap();

  function createLoadingOverlay() {
    const overlay = document.createElement("span");
    overlay.className = "thumb-loading";
    overlay.setAttribute("aria-hidden", "true");
    const dots = document.createElement("span");
    dots.className = "apple-pulse-dots";
    for (let i = 0; i < 3; i += 1) {
      const dot = document.createElement("span");
      dot.className = "apple-pulse-dot";
      dot.style.setProperty("--dot-index", String(i));
      dots.append(dot);
    }
    overlay.append(dots);
    return overlay;
  }

  function showLoading(host) {
    host.dataset.previewState = "loading";
    host.querySelector(".thumb-error")?.remove();
    if (!host.querySelector(".thumb-loading")) {
      host.append(createLoadingOverlay());
    }
  }

  function markReady(host, url) {
    if (url) loadedUrls.add(url);
    host.dataset.previewState = "ready";
    host.querySelector(".thumb-error")?.remove();
    host.querySelector(".thumb-loading")?.remove();
  }

  function markError(host) {
    host.dataset.previewState = "error";
    host.querySelector(".thumb-loading")?.remove();
    if (!host.querySelector(".thumb-error")) {
      const note = document.createElement("span");
      note.className = "thumb-error";
      note.textContent = "预览暂不可用";
      host.append(note);
    }
  }

  function getListState(listEl) {
    let state = listStates.get(listEl);
    if (state) return state;

    const queue = new Map();
    const inFlight = new Set();
    let activeCount = 0;

    function pump() {
      while (activeCount < CONCURRENCY && queue.size > 0) {
        // 单趟 O(N) 选出 DOM 视觉顺序最靠前的可见项，避免每次出队 O(N log N) 排序拷贝
        let earliest = null;
        for (const candidate of queue.values()) {
          if (!earliest) {
            earliest = candidate;
            continue;
          }
          const pos = candidate.host.compareDocumentPosition(earliest.host);
          if (pos & 4) earliest = candidate;
        }
        const job = earliest;
        queue.delete(job.host);
        if (!job.host.isConnected) continue;
        startJob(job.host, job.img, job.url);
      }
    }

    function startJob(host, img, url) {
      if (!url || !host.isConnected) return;
      inFlight.add(host);
      activeCount += 1;

      const token = String((Number(host.dataset.loadToken) || 0) + 1);
      host.dataset.loadToken = token;

      const isCurrent = () => host.isConnected && host.dataset.loadToken === token;
      const finish = () => {
        if (inFlight.delete(host)) {
          activeCount = Math.max(0, activeCount - 1);
          pump();
        }
      };

      const onSuccess = () => {
        const settle = () => {
          if (isCurrent()) markReady(host, url);
          finish();
        };
        if (typeof img.decode === "function") {
          img.decode().then(settle, settle);
        } else {
          settle();
        }
      };

      const onFail = () => {
        if (isCurrent()) markError(host);
        finish();
      };

      img.addEventListener("load", onSuccess, { once: true });
      img.addEventListener("error", onFail, { once: true });

      if (img.getAttribute("src") !== url) {
        img.src = url;
      }
      if (img.complete) {
        if (img.naturalWidth > 0) {
          img.removeEventListener("load", onSuccess);
          img.removeEventListener("error", onFail);
          onSuccess();
        } else if (img.getAttribute("src") === url) {
          img.removeEventListener("load", onSuccess);
          img.removeEventListener("error", onFail);
          onFail();
        }
      }
    }

    const observer =
      typeof IntersectionObserver === "function"
        ? new IntersectionObserver(
            (entries) => {
              for (const entry of entries) {
                const host = entry.target;
                if (!entry.isIntersecting) {
                  queue.delete(host);
                  continue;
                }
                if (host.dataset.previewState === "ready" || inFlight.has(host)) {
                  observer.unobserve(host);
                  continue;
                }
                const img = host.querySelector("img");
                const url = img?.dataset.src || img?.getAttribute("src") || "";
                if (!img || !url) {
                  observer.unobserve(host);
                  continue;
                }
                observer.unobserve(host);
                queue.set(host, { host, img, url });
              }
              pump();
            },
            { root: listEl, rootMargin: ROOT_MARGIN }
          )
        : null;

    state = {
      observer,
      queue,
      inFlight,
      enqueueImmediate(host, img, url) {
        queue.set(host, { host, img, url });
        pump();
      },
      clear() {
        observer?.disconnect();
        queue.clear();
        inFlight.clear();
        activeCount = 0;
      }
    };
    listStates.set(listEl, state);
    return state;
  }

  function observeList(listEl) {
    if (!listEl) return;
    const state = getListState(listEl);
    state.clear();

    const hosts = listEl.querySelectorAll(".card-thumb:not(.is-placeholder)");
    for (const host of hosts) {
      const img = host.querySelector("img");
      if (!img) continue;
      const url = img.dataset.src || img.getAttribute("src") || "";
      if (!url) continue;

      if (loadedUrls.has(url)) {
        img.src = url;
        if (img.complete && img.naturalWidth > 0) {
          markReady(host, url);
          continue;
        }
      }

      showLoading(host);
      if (state.observer) {
        state.observer.observe(host);
      } else {
        state.enqueueImmediate(host, img, url);
      }
    }
  }

  function update(host, nextUrl) {
    if (!host || !nextUrl) return;
    const img = host.querySelector("img");
    if (!img) return;
    const prevUrl = img.dataset.src || img.getAttribute("src") || "";
    if (prevUrl === nextUrl && host.dataset.previewState === "ready") return;

    img.dataset.src = nextUrl;
    const listEl = host.closest(".collection-list");

    if (loadedUrls.has(nextUrl)) {
      img.src = nextUrl;
      if (img.complete && img.naturalWidth > 0) {
        markReady(host, nextUrl);
        return;
      }
    }

    showLoading(host);
    if (listEl) {
      const state = getListState(listEl);
      state.observer?.unobserve(host);
      state.enqueueImmediate(host, img, nextUrl);
    } else {
      img.addEventListener("load", () => markReady(host, nextUrl), { once: true });
      img.addEventListener("error", () => markError(host), { once: true });
      img.src = nextUrl;
    }
  }

  global.PromptThumbLoader = {
    observeList,
    update,
    loadingMarkup:
      '<span class="thumb-loading" aria-hidden="true"><span class="apple-pulse-dots"><span class="apple-pulse-dot" style="--dot-index:0"></span><span class="apple-pulse-dot" style="--dot-index:1"></span><span class="apple-pulse-dot" style="--dot-index:2"></span></span></span>'
  };
})(globalThis);
