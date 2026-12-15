/* 视频分栏：左栏列表、中间播放器、右栏信息与提示词。
   播放器选中时才挂上地址并只取元数据，点播放才真正下载成片，离开分栏即暂停。 */
(function () {
  "use strict";

  const videos = window.CITY_COLLECTION_VIDEOS || [];
  const $ = (selector) => document.querySelector(selector);
  const list = $("#video-list");
  const stack = $("#video-stack");
  const template = $("#video-template");
  if (!list || !stack || !template || !videos.length) return;
  const local = location.protocol === "file:";

  const titleEl = $("#video-title");
  const facts = $(".video-view .facts");
  const factSource = $("#video-fact-source");
  const factModel = $("#video-fact-model");
  const factModelNote = $("#video-fact-model-note");
  const factAgent = $("#video-fact-agent");
  const factEffort = $("#video-fact-effort");
  const factDuration = $("#video-fact-duration");
  const factDurationNote = $("#video-fact-duration-note");
  const factParallel = $("#video-fact-parallel");
  const factTokens = $("#video-fact-tokens");
  const factTokensNote = $("#video-fact-tokens-note");
  const factChip = $("#video-fact-chip");
  const factMemory = $("#video-fact-memory");
  const promptText = $("#video-prompt-text");
  const promptVersion = $("#video-prompt-version");
  const promptMenu = $("#video-prompt-menu");
  const copyButton = $("#video-copy-prompt");
  const referenceSection = $("#video-reference");
  const referenceLink = $("#video-reference-link");
  const referenceImage = $("#video-reference-image");
  const credits = $("#video-credits");
  const toast = $("#toast");
  const compareSection = $("#video-compare");
  const compareBody = $("#video-model-table-body");

  let current = null;
  let searchQuery = "";
  let selected = [];
  let panes = [];
  let copyTimer = 0;

  // 片源比例要等视频元数据到达才知道；先用已经加载的封面按原比例占位，
  // 避免方形等非 16:9 视频在切换后突然改变画面尺寸。实测比例按片源记住，回到同一条目时直接复用。
  const measuredRatios = new Map();
  const posterRatios = new Map();
  const ratioKey = (value) => {
    if (!value) return "";
    try {
      return new URL(value, document.baseURI).href;
    } catch {
      return String(value);
    }
  };
  function loadedThumbRatio(url) {
    if (!url) return 0;
    for (const img of list.querySelectorAll(".card-thumb img")) {
      if (!img.complete || !img.naturalWidth || !img.naturalHeight) continue;
      const key = ratioKey(img.dataset.src || img.currentSrc || img.getAttribute("src"));
      if (key === url) return img.naturalWidth / img.naturalHeight;
    }
    return 0;
  }

  // 多版本作品：推理档位和模型名称分别显示。
  const EFFORT_WORDS = new Set(["Minimal", "Low", "Medium", "High", "Extra", "Ultra", "Max", "Fast", "Pro"]);
  const splitModelName = (value) => {
    const words = String(value || "").trim().split(/\s+/).filter(Boolean);
    const effort = [];
    while (words.length > 1 && EFFORT_WORDS.has(words[words.length - 1])) effort.unshift(words.pop());
    return { name: words.join(" "), effort: effort.join(" ") };
  };
  // 表格里去掉空格和括号说明，完整值放在 title 里。
  const tableValue = (value) =>
    String(value || "")
      .replace(/\s+/g, "")
      .replace(/[（(].*?[）)]/g, "");
  const formatTokens = (value) => {
    const raw = String(value ?? "").trim();
    const match = raw.match(/^(\d[\d,\s]*(?:\.\d+)?)\s*([KMB]?)$/i);
    if (!match) return raw;
    const unit = { "": 1, K: 1e3, M: 1e6, B: 1e9 }[match[2].toUpperCase()];
    return ((Number(match[1].replace(/[,\s]/g, "")) * unit) / 1e6).toFixed(2) + "M";
  };
  const variantsOf = (video) => (Array.isArray(video.variants) && video.variants.length ? video.variants : null);
  const pad = (value) => String(value).padStart(2, "0");
  const escapeHtml = (value) =>
    String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));

  // 只影响列表。切换模型筛选和勾选版本都不更换封面。
  function listPoster(video) {
    const variants = variantsOf(video) || [];
    const pinned = variants.find((item) => item.id === video.coverVariant && item.poster);
    const gpt = variants.find((item) => /^GPT(?:[-\s]|$)/i.test(item.model) && item.poster);
    return pinned?.poster || gpt?.poster || video.poster || variants.find((item) => item.poster)?.poster || "";
  }

  // 每次加载按分区和卡片的展示顺序连续编号，筛选只隐藏卡片。
  const groups = new Map();
  for (const video of videos) {
    if (!groups.has(video.category)) groups.set(video.category, []);
    groups.get(video.category).push(video);
  }
  const numbers = new Map([...groups.values()].flat().map((video, index) => [video.id, pad(index + 1)]));
  const collapsed = new Set();

  function videoCard(video) {
    const number = numbers.get(video.id);
    const label = [number, video.title, video.subtitle].filter(Boolean).join("，");
    return `
      <button class="card" type="button" data-id="${escapeHtml(video.id)}" aria-pressed="${current === video}" aria-label="${escapeHtml(label)}">
        <span class="card-thumb" data-preview-state="loading" aria-hidden="true">
          <img data-src="${escapeHtml(listPoster(video))}" alt="" width="1280" height="720" decoding="async">
          ${window.PromptThumbLoader?.loadingMarkup || ""}
          <span class="card-no">${number}</span>
        </span>
        <span class="card-body"><span class="card-title">${escapeHtml(video.title)}</span></span>
      </button>`;
  }

  function renderList(visible) {
    list.hidden = !visible.length;
    const matches = new Set(visible);
    list.innerHTML = [...groups].map(([category, group], index) => {
      const items = group.filter((video) => matches.has(video));
      if (!items.length) return "";
      const open = Boolean(searchQuery) || !collapsed.has(category);
      return `
        <section class="video-group" aria-labelledby="video-group-${index}">
          <button type="button" class="video-group-head" id="video-group-${index}" data-group="${escapeHtml(category)}"
            aria-expanded="${open}" aria-controls="video-cards-${index}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>
            <span class="group-name">${escapeHtml(category)}</span>
            <span class="pill-count">${items.length}</span>
          </button>
          <div class="video-cards" id="video-cards-${index}">${items.map(videoCard).join("")}</div>
        </section>`;
    }).join("");
    window.PromptThumbLoader?.observeList(list);
  }

  function setGroupOpen(button, open) {
    button.setAttribute("aria-expanded", String(open));
    if (open) collapsed.delete(button.dataset.group);
    else collapsed.add(button.dataset.group);
  }

  function setNote(el, text) {
    el.textContent = text || "";
    el.hidden = !text;
  }

  const inVideoSection = () => document.documentElement.dataset.section === "video";
  const formatTime = (value) => {
    if (!Number.isFinite(value) || value <= 0) return "0:00";
    const total = Math.floor(value);
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;
    return hours
      ? hours + ":" + pad(minutes) + ":" + pad(seconds)
      : minutes + ":" + pad(seconds);
  };

  function buttonLabel(button, label) {
    button.setAttribute("aria-label", label);
    button.title = label;
  }

  // 播放和拖动按同一秒数联动。影片时长不同时，短片在片尾等待长片。
  const isPlaying = () => panes.some(({ player }) => !player.paused && !player.ended);
  const position = () => Math.max(0, ...panes.map(({ player }) => player.currentTime));

  function pauseAll() {
    for (const { player } of panes) player.pause();
  }

  function playFrom(time) {
    for (const { player } of panes) {
      if (time >= player.duration) continue;
      if (Math.abs(player.currentTime - time) > 0.08) player.currentTime = time;
      player.play().catch((error) => {
        if (error.name !== "AbortError" && player.isConnected) showToast("视频无法播放，请检查本地文件");
      });
    }
  }

  function togglePlay() {
    if (isPlaying()) pauseAll();
    else playFrom(panes.every(({ player }) => player.ended) ? 0 : position());
  }

  function syncToggle() {
    const playing = isPlaying();
    for (const { toggle } of panes) {
      toggle.classList.toggle("is-on", playing);
      buttonLabel(toggle, playing ? "暂停" : "播放");
    }
  }

  function seekAll(time) {
    const playing = isPlaying();
    for (const { player } of panes) {
      player.currentTime = Number.isFinite(player.duration) ? Math.min(time, player.duration) : time;
    }
    if (playing) playFrom(time);
  }

  function syncMute({ player, mute, silent }) {
    const muted = player.muted || player.volume === 0;
    mute.classList.toggle("is-on", muted);
    buttonLabel(mute, silent ? "无音轨" : muted ? "取消静音" : "静音");
  }

  // 先关闭其他音轨，再打开目标。再次点击当前扬声器允许全部静音。
  function setSound(target) {
    for (const pane of panes) {
      if (pane !== target || pane.silent) pane.player.muted = true;
    }
    if (target && !target.silent) {
      if (!target.player.volume) target.player.volume = 1;
      target.player.muted = false;
    }
    panes.forEach(syncMute);
  }

  function syncFullscreen() {
    for (const { element, full } of panes) {
      buttonLabel(full, document.fullscreenElement === element ? "退出全屏" : "全屏");
    }
  }

  function createPane(source) {
    const element = template.content.firstElementChild.cloneNode(true);
    const get = (id) => element.querySelector("#" + id);
    const player = get("video-player");
    const toggle = get("vp-toggle");
    const mute = get("vp-mute");
    const full = get("vp-full");
    const seek = get("vp-seek");
    const currentTime = get("vp-current");
    const totalTime = get("vp-total");
    const download = get("video-download");
    const open = element.querySelector('[data-action="open"]');
    const silent = source.silent ?? current.silent ?? false;
    const pane = { element, source, player, toggle, mute, full, silent };
    const srcKey = ratioKey(source.src);
    const posterKey = ratioKey(source.poster);
    let measuredRatio = 0;
    const applyRatio = (ratio) => {
      if (ratio > 0) element.style.setProperty("--film-ratio", String(ratio));
    };
    const knownRatio = measuredRatios.get(srcKey) || posterRatios.get(posterKey) || loadedThumbRatio(posterKey);
    if (knownRatio) {
      if (posterKey) posterRatios.set(posterKey, knownRatio);
      applyRatio(knownRatio);
    } else if (source.poster) {
      const probe = new Image();
      probe.addEventListener("load", () => {
        if (!probe.naturalWidth || !probe.naturalHeight) return;
        const ratio = probe.naturalWidth / probe.naturalHeight;
        posterRatios.set(posterKey, ratio);
        // 元数据到达后以成片尺寸为准，封面只负责加载前占位。
        if (!measuredRatio) applyRatio(ratio);
      }, { once: true });
      probe.src = posterKey;
    }
    element.dataset.variant = source.id;
    element.setAttribute("aria-label", [current.title, source.model, source.label].filter(Boolean).join(" · "));
    element.querySelector(".pane-tag-model").textContent = source.model || "未记录";
    const agent = source.agent === source.model ? "" : source.agent;
    element.querySelector(".pane-tag-agent").textContent = [agent, source.edition].filter(Boolean).join(" · ");
    player.muted = true;
    mute.disabled = silent;
    player.addEventListener("loadedmetadata", () => {
      if (player.videoWidth && player.videoHeight) {
        measuredRatio = player.videoWidth / player.videoHeight;
        measuredRatios.set(srcKey, measuredRatio);
        applyRatio(measuredRatio);
      }
    });
    player.poster = source.poster || "";
    if (source.poster) {
      const poster = new URL(source.poster, document.baseURI).href;
      element.style.setProperty("--film-poster", "url(" + JSON.stringify(poster) + ")");
      player.classList.add("showing-poster");
      player.addEventListener("play", () => player.classList.remove("showing-poster"), { once: true });
    }
    player.src = source.src;

    // 未发布的工程和原片仅在本地目录可用。线上已发布的工程继续使用原链接。
    download.hidden = !source.projectZip || (!local && !/^https?:/.test(source.projectZip));
    if (!download.hidden) {
      download.href = download.dataset.href = source.projectZip;
      download.download = projectFileName(current, source);
    }
    open.href = local && source.original ? source.original : source.src;
    buttonLabel(open, local && source.openLabel ? source.openLabel : "在新窗口打开视频");
    open.addEventListener("click", pauseAll);

    function paintProgress() {
      const duration = player.duration;
      const ratio = Number.isFinite(duration) && duration > 0 ? player.currentTime / duration : 0;
      seek.style.setProperty("--p", (ratio * 100).toFixed(2) + "%");
      seek.value = String(Math.round(ratio * 1000));
      currentTime.textContent = formatTime(player.currentTime);
      totalTime.textContent = formatTime(duration);
      seek.setAttribute("aria-valuetext", currentTime.textContent + " / " + totalTime.textContent);
    }
    seek.addEventListener("input", () => {
      if (Number.isFinite(player.duration)) seekAll(Number(seek.value) / 1000 * player.duration);
      paintProgress();
    });
    for (const type of ["timeupdate", "durationchange", "loadedmetadata"]) {
      player.addEventListener(type, paintProgress);
    }
    for (const type of ["play", "pause", "ended"]) player.addEventListener(type, syncToggle);
    player.addEventListener("click", togglePlay);
    toggle.addEventListener("click", togglePlay);
    mute.addEventListener("click", () => {
      setSound(player.muted || !player.volume ? pane : null);
    });
    player.addEventListener("volumechange", () => {
      if (!panes.includes(pane)) return;
      if (!player.muted && player.volume) setSound(pane);
      else syncMute(pane);
    });
    full.addEventListener("click", async () => {
      try {
        if (document.fullscreenElement === element) await document.exitFullscreen();
        else if (element.requestFullscreen) await element.requestFullscreen();
        else player.webkitEnterFullscreen?.();
      } catch {
        showToast("当前浏览器无法进入全屏");
      }
    });
    return pane;
  }

  // 只挂载选中版本。保留仍在看的播放器、进度与声音，移出展台的立即停播并释放文件。
  function renderPanes() {
    if (!inVideoSection()) return;
    const initial = !panes.some(({ source }) => selected.includes(source));
    const time = initial ? 0 : position();
    const playing = isPlaying();
    const audible = panes.find(({ player }) => !player.muted);
    const defaultSound = initial || panes.every((pane) => pane.silent);
    for (const { element, source, player } of panes) {
      if (selected.includes(source)) continue;
      player.pause();
      player.muted = true;
      player.removeAttribute("src");
      player.load();
      element.remove();
    }
    panes = selected.map((source) => panes.find((pane) => pane.source === source) || createPane(source));
    stack.dataset.count = String(panes.length);
    panes.forEach(({ element, player }, index) => {
      // 第一格仍沿用原播放器 ID，供单片脚本和快捷操作使用。
      for (const node of element.querySelectorAll("[id]")) {
        node.id = node.id.replace(/-\d+$/, "") + (index ? "-" + index : "");
      }
      if (!element.isConnected) {
        stack.insertBefore(element, stack.children[index] || null);
        if (time) player.currentTime = time;
      }
    });
    setSound(defaultSound || (audible && !panes.includes(audible)) ? panes.find((pane) => !pane.silent) : audible);
    if (playing) playFrom(time);
    syncToggle();
    syncFullscreen();
  }

  // 来源有链接时显示成链接，写法和「微缩」右栏一致。
  function renderSource(video, target = factSource) {
    const label = video.sourceLabel || video.source || "未标明";
    // 折行时别把「，参考改良」这类后缀拆成两半。
    const cut = label.lastIndexOf("，");
    const head = cut > 0 ? label.slice(0, cut + 1) : label;
    const tail = cut > 0 ? label.slice(cut + 1) : "";
    const fill = (node) => {
      node.append(head);
      if (!tail) return;
      const keep = document.createElement("span");
      keep.className = "keep-together";
      keep.textContent = tail;
      node.append(keep);
    };

    target.replaceChildren();
    if (video.sourceUrl) {
      const link = document.createElement("a");
      link.href = video.sourceUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.className = "source-link";
      fill(link);
      target.append(link);
      return;
    }
    fill(target);
  }

  function saveVideoRoute() {
    if (!inVideoSection() || !current) return;
    const hash = "#video/" + current.id;
    const video = { id: current.id, variants: selected.map((item) => item.id), prompt: promptVersion.value };
    const miniature = location.hash.startsWith("#video/") ? history.state?.miniature : location.hash;
    try {
      history.replaceState({ ...history.state, miniature, video }, "", hash);
    } catch {
      if (location.hash !== hash) location.replace(hash);
    }
  }

  // 只滚动目录，避免在手机上把整页连同筛选栏一起推走。
  function revealSelection() {
    const card = list.querySelector('[aria-pressed="true"]');
    if (!card || !list.clientWidth) return;
    const group = card.closest(".video-group");
    const heading = group.querySelector(".video-group-head");
    if (heading.getAttribute("aria-expanded") === "false") setGroupOpen(heading, true);
    const item = card.getBoundingClientRect();
    const bounds = list.getBoundingClientRect();
    if (list.scrollWidth > list.clientWidth) {
      if (item.left < bounds.left || item.right > bounds.right) {
        list.scrollLeft += item.left - bounds.left;
      }
    } else {
      if (item.top < bounds.top + heading.offsetHeight || item.bottom > bounds.bottom) {
        const start = group.getBoundingClientRect().top;
        const target = item.bottom - start + 8 <= list.clientHeight ? start - 8 : item.top - 8;
        list.scrollTop += target - bounds.top;
      }
    }
  }

  function restoreVideo() {
    const saved = history.state?.video;
    const id = location.hash.startsWith("#video/") ? location.hash.slice(7) : current?.id || saved?.id;
    const video = videos.find((item) => item.id === id) || videos[0];
    if (video !== current) {
      select(video, saved?.id === video.id ? saved : null);
    } else {
      renderPanes();
      saveVideoRoute();
    }
    requestAnimationFrame(revealSelection);
  }

  function select(video, saved = null) {
    if (current === video) return;
    pauseAll();
    stack.scrollTop = 0;
    current = video;
    const variants = variantsOf(video);
    const restored = variants?.filter((item) => saved?.variants?.includes(item.id));
    selected = restored?.length ? restored : variants ? variants.slice(0, 4) : [video];
    list.querySelectorAll(".card").forEach((card) => {
      card.setAttribute("aria-pressed", String(card.dataset.id === video.id));
    });
    titleEl.textContent = video.title;
    facts.hidden = !!variants;
    compareSection.hidden = !variants;
    renderVariantTable(video);
    promptVersion.value = saved?.prompt || "";
    renderSelection();
  }

  // 只在原文上标记差异。复制、搜索和来源核对始终使用完整原题。
  function highlightPrompt(text, highlights = []) {
    promptText.replaceChildren();
    const ranges = highlights.map((phrase) => [text.indexOf(phrase), phrase.length])
      .filter(([start, length]) => start >= 0 && length)
      .sort(([a], [b]) => a - b);
    let offset = 0;
    for (const [start, length] of ranges) {
      if (start < offset) continue;
      const mark = document.createElement("mark");
      mark.textContent = text.slice(start, start + length);
      promptText.append(text.slice(offset, start), mark);
      offset = start + length;
    }
    promptText.append(text.slice(offset));
  }

  function renderPromptMenu(shown) {
    promptMenu.hidden = true;
    promptVersion.setAttribute("aria-expanded", "false");
    promptVersion.hidden = !current.variants?.some((item) => item.prompt);
    promptVersion.value = promptVersion.hidden ? "" : shown.id;
    if (promptVersion.hidden) {
      promptMenu.replaceChildren();
      return;
    }
    promptVersion.disabled = selected.length === 1;
    const labelFor = (item) => {
      const sameEdition = item.edition && current.variants.some((other) => other !== item && other.edition === item.edition);
      return sameEdition ? item.edition + " · " + item.model : item.edition || item.model;
    };
    const label = labelFor(shown);
    promptVersion.querySelector(".model-filter-label").textContent = label;
    promptVersion.title = label;
    promptVersion.setAttribute("aria-label", "提示词和来源，当前版本 " + label);
    promptMenu.innerHTML = selected.map((item) => `
      <button class="model-option" type="button" role="option" data-version="${escapeHtml(item.id)}" aria-selected="${item === shown}">
        <span class="model-option-label">${escapeHtml(labelFor(item))}</span>
        <svg class="model-option-check" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m3.6 8.4 2.9 2.9 6-6.4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </button>`).join("");
  }

  // 同组变种可以有独立的原题、出处与垫图。换题不影响分屏播放或声音。
  function renderPrompt() {
    const shown = selected.find((item) => item.id === promptVersion.value) || selected[0];
    renderPromptMenu(shown);
    const data = { ...current, ...shown };
    renderSource(data);
    const silent = selected.every((item) => item.silent ?? current.silent);
    setNote($("#video-notice"), data.notice || (silent ? "无声影片" : ""));
    if (promptText.textContent !== data.prompt) resetCopyButton();
    highlightPrompt(data.prompt || "", shown.prompt ? shown.promptHighlights : current.promptHighlights);
    promptText.scrollTop = 0;
    referenceSection.hidden = !data.reference;
    if (data.reference) {
      referenceLink.href = data.reference;
      referenceImage.src = data.reference;
    } else {
      referenceLink.removeAttribute("href");
      referenceImage.removeAttribute("src");
    }
    credits.hidden = !shown.credits;
    if (shown.credits) {
      credits.href = shown.credits;
      credits.textContent = shown.music;
    }
    saveVideoRoute();
  }

  const parallelText = (value) => typeof value !== "boolean" ? "未记录" : value ? "存在" : "不存在";

  function renderSelection() {
    if (!variantsOf(current)) {
      const { name, effort } = splitModelName(current.model);
      factModel.textContent = name || "未记录";
      factEffort.textContent = effort || "未记录";
      setNote(factModelNote, current.modelNote);
      factAgent.textContent = current.agent || "未记录";
      factDuration.textContent = current.duration || "未记录";
      setNote(factDurationNote, current.durationNote);
      factParallel.textContent = parallelText(current.parallelTasks);
      factTokens.textContent = formatTokens(current.tokens) || "未记录";
      factTokens.title = current.tokens || "";
      setNote(factTokensNote, current.tokensNote);
      factChip.textContent = current.chip || "未记录";
      factMemory.textContent = current.memory || "未记录";
    }
    renderPrompt();
    renderPanes();
  }

  // 版本按播放器顺序横排。字段跟随版本，取消勾选也保留整列供比较。
  function renderVariantTable(video) {
    compareBody.replaceChildren();
    const variants = variantsOf(video);
    if (!variants) return;
    const columns = variants.map((variant) => ({ ...video, ...variant, ...splitModelName(variant.model) }));

    function addRow(label, value, header = false) {
      const row = compareBody.insertRow();
      const heading = document.createElement("th");
      heading.scope = "row";
      heading.textContent = label;
      row.append(heading);
      for (const item of columns) {
        const cell = document.createElement(header ? "th" : "td");
        if (header) cell.scope = "col";
        cell.dataset.variant = item.id;
        const content = value(item);
        cell.append(content || "未记录");
        row.append(cell);
      }
      return row;
    }

    addRow("模型", (item) => {
      const label = document.createElement("label");
      const input = document.createElement("input");
      input.type = "checkbox";
      input.name = "video-variant";
      input.value = item.id;
      input.checked = selected.some((variant) => variant.id === item.id);
      input.setAttribute("aria-label", ["在展台中显示", item.edition, item.model].filter(Boolean).join(" "));
      label.title = item.label || item.model;
      label.append(input, item.edition || item.name);
      if (item.edition) {
        const model = document.createElement("span");
        model.textContent = item.name;
        label.append(model);
      }
      return label;
    }, true);
    addRow("Agent", (item) => item.agent);
    addRow("推理强度", (item) => item.effort);
    addRow("耗时", (item) => tableValue(item.duration));
    addRow("并行任务", (item) => parallelText(item.parallelTasks));
    addRow("Token", (item) => formatTokens(item.tokens));
    addRow("渲染芯片", (item) => item.chip);
    addRow("内存", (item) => item.memory);

    const sources = addRow("来源", (item) => {
      const source = document.createElement("span");
      renderSource(item, source);
      return source;
    });
    // 来源链接只做跳转，不触发勾选。相邻的同题版本共用一格。
    for (let i = columns.length - 1; i >= 0; i--) {
      const cell = sources.cells[i + 1];
      cell.removeAttribute("data-variant");
      const previous = columns[i - 1];
      if (previous && previous.source === columns[i].source && previous.sourceUrl === columns[i].sourceUrl) {
        sources.cells[i].colSpan += cell.colSpan;
        cell.remove();
      }
    }
    const details = document.createElement("details");
    const summary = document.createElement("summary");
    summary.textContent = "制作与用量说明";
    details.append(summary);
    for (const item of columns) {
      const notes = [item.date, item.modelNote, item.durationNote, item.tokensNote].filter(Boolean);
      if (item.tokens && item.tokens !== formatTokens(item.tokens)) notes.push(item.tokens + " Token");
      if (!notes.length) continue;
      const title = document.createElement("strong");
      title.textContent = [item.edition, item.model].filter(Boolean).join(" · ");
      details.append(title, notes.join(" · "));
    }
    if (details.childElementCount > 1) {
      const cell = compareBody.insertRow().insertCell();
      cell.colSpan = variants.length + 1;
      cell.append(details);
    }
    syncColumns();
  }

  function syncColumns() {
    for (const cell of compareBody.querySelectorAll("[data-variant]")) {
      cell.classList.toggle("is-active", selected.some((item) => item.id === cell.dataset.variant));
    }
  }

  function fallbackCopy(text) {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.top = "-1000px";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();

    let copied = false;
    try {
      copied = document.execCommand("copy");
    } catch (error) {
      copied = false;
    }

    area.remove();
    copyButton.focus({ preventScroll: true });
    return copied;
  }

  function resetCopyButton() {
    window.clearTimeout(copyTimer);
    copyButton.classList.remove("is-done");
    buttonLabel(copyButton, "复制提示词");
  }

  function showCopyResult(copied) {
    resetCopyButton();
    if (!copied) {
      copyButton.title = "请手动复制";
      copyButton.setAttribute("aria-label", "复制失败，请手动选择提示词");
      const range = document.createRange();
      range.selectNodeContents(promptText);
      const selection = window.getSelection();
      if (selection) {
        selection.removeAllRanges();
        selection.addRange(range);
      }
      promptText.focus({ preventScroll: true });
      copyTimer = window.setTimeout(resetCopyButton, 2200);
      return;
    }

    copyButton.classList.add("is-done");
    copyButton.title = "已复制";
    copyButton.setAttribute("aria-label", "已复制");
    copyTimer = window.setTimeout(resetCopyButton, 1700);
  }

  async function copyPrompt() {
    const text = promptText.textContent;
    let copied = false;

    if (navigator.clipboard && window.isSecureContext) {
      copied = await Promise.race([
        navigator.clipboard.writeText(text).then(
          () => true,
          () => false
        ),
        new Promise((resolve) => window.setTimeout(() => resolve(false), 600))
      ]);
    }

    if (text !== promptText.textContent) return;
    if (!copied) copied = fallbackCopy(text);
    showCopyResult(copied);
  }

  let toastTimer = 0;

  function showToast(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.hidden = false;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toast.hidden = true;
    }, 4200);
  }

  function projectFileName(video, variant) {
    const shown = variant || video;
    const parts = [video.title, shown.edition, shown.model || video.id].filter(Boolean);
    return `${parts.join("-")}.zip`.replace(/[\\/:*?"<>|]/g, "-");
  }

  function selectResult(video) {
    select(video);
    if (!searchQuery || promptVersion.hidden) return;
    const match = selected.find((item) =>
      [item.id, item.label, item.edition, item.subtitle, item.source, item.model, item.agent, ...(item.promptHighlights || [])]
        .some((field) => field?.toLowerCase().includes(searchQuery))
    );
    if (match && match.id !== promptVersion.value) {
      promptVersion.value = match.id;
      renderPrompt();
    }
  }

  document.addEventListener("videofilter", ({ detail }) => {
    searchQuery = detail.query;
    renderList(detail.visible);
    if (detail.followFilter && detail.visible.length) {
      if (!detail.visible.includes(current)) {
        const first = list.querySelector(".card").dataset.id;
        selectResult(videos.find((video) => video.id === first));
      }
      requestAnimationFrame(revealSelection);
    }
  });

  list.addEventListener("click", (event) => {
    const heading = event.target.closest(".video-group-head");
    if (heading) {
      const horizontal = list.scrollWidth > list.clientWidth;
      setGroupOpen(heading, heading.getAttribute("aria-expanded") !== "true");
      if (horizontal) {
        list.scrollLeft += heading.getBoundingClientRect().left - list.getBoundingClientRect().left - 12;
      }
      return;
    }
    const card = event.target.closest(".card");
    if (card) selectResult(videos.find((video) => video.id === card.dataset.id));
  });

  copyButton.addEventListener("click", copyPrompt);
  promptVersion.addEventListener("change", renderPrompt);
  compareBody.addEventListener("change", (event) => {
    const input = event.target.closest('input[type="checkbox"]');
    if (!input) return;
    const checked = Array.from(compareBody.querySelectorAll("input:checked"), (node) => node.value);
    if (!checked.length) {
      input.checked = true;
      showToast("至少保留一个版本用于预览");
      return;
    }
    selected = current.variants.filter((item) => checked.includes(item.id));
    syncColumns();
    renderSelection();
  });
  compareBody.addEventListener("click", (event) => {
    const cell = event.target.closest("[data-variant]");
    if (!cell || event.target.closest("input,label,a")) return;
    compareBody.rows[0].cells[cell.cellIndex].querySelector("input").click();
  });
  document.addEventListener("fullscreenchange", syncFullscreen);
  document.addEventListener("sectionchange", (event) => {
    if (event.detail.section === "video") {
      restoreVideo();
      window.PromptThumbLoader?.observeList(list);
    } else {
      pauseAll();
    }
  });

  renderList(videos);
  if (inVideoSection()) restoreVideo();
})();
