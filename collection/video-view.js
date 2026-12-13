/* 视频分栏：左栏列表、中间播放器、右栏信息与提示词。
   播放器选中时才挂上地址并只取元数据，点播放才真正下载成片，离开分栏即暂停。 */
(function () {
  "use strict";

  const videos = window.CITY_COLLECTION_VIDEOS || [];
  const $ = (selector) => document.querySelector(selector);
  const list = $("#video-list");
  const player = $("#video-player");
  if (!list || !player || !videos.length) return;

  const titleEl = $("#video-title");
  const factSource = $("#video-fact-source");
  const factModel = $("#video-fact-model");
  const factModelNote = $("#video-fact-model-note");
  const factAgent = $("#video-fact-agent");
  const factDuration = $("#video-fact-duration");
  const factDurationNote = $("#video-fact-duration-note");
  const factParallel = $("#video-fact-parallel");
  const factParallelRow = $("#video-fact-parallel-row");
  const factTokens = $("#video-fact-tokens");
  const factTokensNote = $("#video-fact-tokens-note");
  const factChip = $("#video-fact-chip");
  const factChipRow = $("#video-fact-chip-row");
  const factMemory = $("#video-fact-memory");
  const factMemoryRow = $("#video-fact-memory-row");
  const promptText = $("#video-prompt-text");
  const copyButton = $("#video-copy-prompt");
  const referenceSection = $("#video-reference");
  const referenceLink = $("#video-reference-link");
  const referenceImage = $("#video-reference-image");
  const downloadButton = $("#video-download");
  const toast = $("#toast");
  const compareSection = $("#video-compare");
  const compareBody = $("#video-model-table-body");
  const versionsBar = $("#video-versions");
  const toggleButton = $("#vp-toggle");
  const currentTimeEl = $("#vp-current");
  const totalTimeEl = $("#vp-total");
  const seekEl = $("#vp-seek");
  const muteButton = $("#vp-mute");
  const fullButton = $("#vp-full");
  const factModelRow = $("#video-fact-model-row");
  const factAgentRow = $("#video-fact-agent-row");
  const factDurationRow = $("#video-fact-duration-row");
  const factTokensRow = $("#video-fact-tokens-row");

  let currentId = "";
  let currentVariantId = "";
  let copyTimer = 0;

  // 多版本作品：模型名末尾的推理档位单独拆一列，写法和「微缩」分栏的对照表一致。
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
  const activeVariant = (video) => {
    const variants = variantsOf(video);
    if (!variants) return null;
    return variants.find((item) => item.id === currentVariantId) || variants[0];
  };

  const pad = (value) => String(value).padStart(2, "0");
  const escapeHtml = (value) =>
    String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));

  function renderList() {
    const loadingMarkup = window.PromptThumbLoader ? window.PromptThumbLoader.loadingMarkup : "";
    list.innerHTML = videos
      .map((video, index) => {
        const label = [pad(index + 1), video.title, video.subtitle].filter(Boolean).join("，");
        const poster = video.poster || (variantsOf(video) || [])[0]?.poster || "";
        return (
          '<button class="card" type="button" data-id="' + escapeHtml(video.id) + '" aria-pressed="false" aria-label="' + escapeHtml(label) + '">' +
          '<span class="card-thumb" data-preview-state="loading" aria-hidden="true">' +
          '<img data-src="' + escapeHtml(poster) + '" alt="" width="1280" height="720" decoding="async">' +
          loadingMarkup +
          '<span class="card-no">' + pad(index + 1) + "</span>" +
          "</span>" +
          '<span class="card-body"><span class="card-title">' + escapeHtml(video.title) + "</span></span>" +
          "</button>"
        );
      })
      .join("");
    window.PromptThumbLoader?.observeList(list);
  }

  function setNote(el, text) {
    el.textContent = text || "";
    el.hidden = !text;
  }

  // 只在「视频」分栏里挂地址；preload 为 metadata，选中就能拿到时长，
  // 进度条在点播放之前也能拖（成片本身仍然点播放才下载）。
  function attachSource(video) {
    const variant = activeVariant(video);
    const source = variant || video;
    const key = video.id + (variant ? ":" + variant.id : "");
    if (player.dataset.id === key) return;
    player.dataset.id = key;
    player.poster = source.poster || "";
    player.src = source.src || "";
    resetControls();
  }

  // ── 控制条 ────────────────────────────────────────────────
  // 原生控件播放时会自动隐藏，点进度条容易点空，所以自绘一条常驻控制条。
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

  let seekDragging = false;

  function paintProgress() {
    const duration = player.duration;
    const ratio = Number.isFinite(duration) && duration > 0 ? player.currentTime / duration : 0;
    const percent = Math.min(1, Math.max(0, ratio));
    seekEl.style.setProperty("--p", (percent * 100).toFixed(2) + "%");
    if (!seekDragging) seekEl.value = String(Math.round(percent * 1000));
    seekEl.setAttribute("aria-valuetext", formatTime(player.currentTime) + " / " + formatTime(duration));
    currentTimeEl.textContent = formatTime(player.currentTime);
    totalTimeEl.textContent = formatTime(duration);
  }

  function syncToggle() {
    const playing = !player.paused && !player.ended;
    toggleButton.classList.toggle("is-on", playing);
    const label = playing ? "暂停" : "播放";
    toggleButton.setAttribute("aria-label", label);
    toggleButton.title = label;
  }

  function syncMute() {
    const muted = player.muted || player.volume === 0;
    muteButton.classList.toggle("is-on", muted);
    const label = muted ? "取消静音" : "静音";
    muteButton.setAttribute("aria-label", label);
    muteButton.title = label;
  }

  function syncFullscreen() {
    const active = document.fullscreenElement === player.parentElement;
    const label = active ? "退出全屏" : "全屏";
    fullButton.setAttribute("aria-label", label);
    fullButton.title = label;
  }

  function resetControls() {
    seekDragging = false;
    seekEl.value = "0";
    seekEl.style.setProperty("--p", "0%");
    currentTimeEl.textContent = "0:00";
    totalTimeEl.textContent = "0:00";
    syncToggle();
    syncMute();
    syncFullscreen();
  }

  function togglePlay() {
    if (player.paused || player.ended) {
      const playing = player.play();
      if (playing && playing.catch) playing.catch(() => {});
    } else {
      player.pause();
    }
  }

  function toggleMute() {
    player.muted = !player.muted;
  }

  async function toggleFullscreen() {
    const stage = player.parentElement;
    try {
      if (document.fullscreenElement === stage) await document.exitFullscreen();
      else await stage.requestFullscreen();
    } catch (error) {
      /* 浏览器不支持或用户拒绝时保持原状 */
    }
  }

  const inVideoSection = () => document.documentElement.dataset.section === "video";

  // 来源有链接时显示成链接，写法和「微缩」右栏一致。
  function renderSource(video) {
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

    factSource.replaceChildren();
    if (video.sourceUrl) {
      const link = document.createElement("a");
      link.href = video.sourceUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.className = "source-link";
      fill(link);
      factSource.append(link);
      return;
    }
    fill(factSource);
  }

  function select(id) {
    const video = videos.find((item) => item.id === id) || videos[0];
    currentId = video.id;
    const variants = variantsOf(video);
    currentVariantId = variants && variants.some((item) => item.id === currentVariantId) ? currentVariantId : variants ? variants[0].id : "";
    list.querySelectorAll(".card").forEach((card) => {
      card.setAttribute("aria-pressed", String(card.dataset.id === video.id));
    });

    if (inVideoSection()) attachSource(video);

    titleEl.textContent = video.title;
    renderSource(video);

    // 单版本条目沿用逐行事实；多版本条目换成「模型对照」，其余几行跟随当前版本。
    const shown = activeVariant(video) || video;
    factModelRow.hidden = !!variants;
    factAgentRow.hidden = !!variants;
    factDurationRow.hidden = !!variants;
    factTokensRow.hidden = !!variants;
    compareSection.hidden = !variants;
    versionsBar.hidden = !variants;
    if (variants) {
      renderVariantTable(video, shown);
      renderVersionsBar(video, shown);
    } else {
      compareBody.replaceChildren();
      versionsBar.replaceChildren();
    }

    factChip.textContent = shown.chip || "";
    factChipRow.hidden = !shown.chip;
    factMemory.textContent = shown.memory || "";
    factMemoryRow.hidden = !shown.memory;
    factModel.textContent = shown.model || "";
    setNote(factModelNote, shown.modelNote);
    factAgent.textContent = shown.agent || "";
    factDuration.textContent = shown.duration || "";
    setNote(factDurationNote, shown.durationNote);
    // 并行任务：条目记了才显示这一行，只分存在 / 不存在。
    const hasParallel = typeof shown.parallelTasks === "boolean";
    factParallel.textContent = hasParallel ? (shown.parallelTasks ? "存在" : "不存在") : "";
    factParallelRow.hidden = !hasParallel;
    factTokens.textContent = shown.tokens || "";
    setNote(factTokensNote, shown.tokensNote);
    promptText.textContent = video.prompt || "";

    referenceSection.hidden = !video.reference;
    if (video.reference) {
      referenceLink.href = video.reference;
      referenceImage.src = video.reference;
    }

    // 右上角：下载工程只在当前版本给了工程包时出现。
    downloadButton.hidden = !shown.projectZip;
    if (shown.projectZip) {
      downloadButton.dataset.href = shown.projectZip;
      downloadButton.dataset.name = projectFileName(video, shown);
    }
  }

  function renderVariantTable(video, active) {
    compareBody.replaceChildren();
    for (const variant of variantsOf(video) || []) {
      const row = document.createElement("tr");
      row.dataset.variant = variant.id;
      const { name, effort } = splitModelName(variant.model);

      const cellCheck = document.createElement("td");
      cellCheck.className = "cell-check";
      const input = document.createElement("input");
      input.type = "radio";
      input.name = "video-variant";
      input.value = variant.id;
      input.checked = variant.id === active.id;
      input.id = "video-variant-" + variant.id;
      input.setAttribute("aria-label", "播放 " + (variant.model || "未记录") + " 版本");
      cellCheck.append(input);

      const cellModel = document.createElement("td");
      cellModel.className = "cell-model";
      const label = document.createElement("label");
      label.htmlFor = input.id;
      label.className = "model-name";
      label.textContent = name || variant.model || "未记录";
      cellModel.append(label);
      // 模型就是 Agent 本身时不重复显示第二行。
      if (String(variant.agent || "").toLowerCase() !== String(variant.model || "").toLowerCase()) {
        const agent = document.createElement("span");
        agent.className = "model-agent";
        agent.textContent = variant.agent || "未记录";
        cellModel.append(agent);
      }

      const cellEffort = document.createElement("td");
      cellEffort.className = "cell-effort";
      cellEffort.textContent = effort || "—";

      const cellDuration = document.createElement("td");
      cellDuration.className = "cell-num";
      const duration = variant.duration || "未记录";
      cellDuration.textContent = tableValue(duration);
      cellDuration.title = duration;

      const cellTokens = document.createElement("td");
      cellTokens.className = "cell-num";
      const tokens = formatTokens(variant.tokens) || "未记录";
      cellTokens.textContent = tableValue(tokens);
      cellTokens.title = tokens;

      row.classList.toggle("is-active", variant.id === active.id);
      row.append(cellCheck, cellModel, cellEffort, cellDuration, cellTokens);
      compareBody.append(row);
    }
  }

  function renderVersionsBar(video, active) {
    versionsBar.replaceChildren();
    for (const variant of variantsOf(video) || []) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "video-version";
      button.dataset.variant = variant.id;
      button.setAttribute("aria-pressed", String(variant.id === active.id));
      const name = document.createElement("span");
      name.className = "video-version-model";
      name.textContent = variant.model || "未记录";
      button.append(name);
      // 只展示模型和 Agent，不显示作品标题，和「微缩」的模型对照表一致；
      // Agent 与模型相同（模型本身就是 Agent）时不重复。
      const agent = String(variant.agent || "").trim();
      if (agent && agent.toLowerCase() !== String(variant.model || "").trim().toLowerCase()) {
        const tag = document.createElement("span");
        tag.className = "video-version-agent";
        tag.textContent = agent;
        button.append(tag);
      }
      // 标题仍保留在悬停提示里，需要时能看到完整信息。
      button.title = [variant.model, agent, variant.label].filter(Boolean).join(" · ");
      versionsBar.append(button);
    }
  }

  // 切换版本：整套信息按新版本重画，播放器换源。
  function selectVariant(variantId) {
    const video = videos.find((item) => item.id === currentId);
    if (!video) return;
    const variants = variantsOf(video);
    if (!variants || !variants.some((item) => item.id === variantId)) return;
    currentVariantId = variantId;
    select(currentId);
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

  function showCopyResult(copied) {
    window.clearTimeout(copyTimer);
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
      copyTimer = window.setTimeout(() => {
        copyButton.title = "复制提示词";
        copyButton.setAttribute("aria-label", "复制提示词");
      }, 2200);
      return;
    }

    copyButton.classList.add("is-done");
    copyButton.title = "已复制";
    copyButton.setAttribute("aria-label", "已复制");
    copyTimer = window.setTimeout(() => {
      copyButton.classList.remove("is-done");
      copyButton.title = "复制提示词";
      copyButton.setAttribute("aria-label", "复制提示词");
    }, 1700);
  }

  async function copyPrompt() {
    const video = videos.find((item) => item.id === currentId);
    if (!video) return;
    const text = video.prompt || "";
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

    if (!copied) copied = fallbackCopy(text);
    showCopyResult(copied);
  }

  // ── 下载工程 ──────────────────────────────────────────────
  // 工程包是 .zip，浏览器不会内联打开，直接用原生 <a download> 即可：
  // 无论是双击 file:// 打开还是部署到网站，都不需要弹出文件夹授权框，也不会把几十 MB 的压缩包读进内存。
  // （file:// 下浏览器出于安全策略会沿用原文件名 project.zip，http/https 下会用整理后的作品名。）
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
    const parts = [video.title, shown.model || video.id].filter(Boolean);
    return `${parts.join("-")}.zip`.replace(/[\\/:*?"<>|]/g, "-");
  }

  function downloadProject() {
    const href = downloadButton.dataset.href;
    const name = downloadButton.dataset.name;
    if (!href || !name) return;
    const link = document.createElement("a");
    link.href = href;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    showToast(location.protocol === "file:" ? "已开始下载工程包（project.zip）" : `已开始下载 ${name}`);
  }
  list.addEventListener("click", (event) => {
    const card = event.target.closest(".card");
    if (card) select(card.dataset.id);
  });

  copyButton.addEventListener("click", copyPrompt);
  downloadButton.addEventListener("click", downloadProject);

  compareBody.addEventListener("change", (event) => {
    const input = event.target.closest("input[type=radio]");
    if (input) selectVariant(input.value);
  });
  compareBody.addEventListener("click", (event) => {
    const row = event.target.closest("tr[data-variant]");
    if (row && !event.target.closest("input,label")) selectVariant(row.dataset.variant);
  });
  versionsBar.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-variant]");
    if (button) selectVariant(button.dataset.variant);
  });

  // 自绘控制条：点画面切换播放/暂停，点进度条跳转，按钮各管一件事。
  player.addEventListener("click", togglePlay);
  toggleButton.addEventListener("click", togglePlay);
  muteButton.addEventListener("click", toggleMute);
  fullButton.addEventListener("click", toggleFullscreen);

  seekEl.addEventListener("pointerdown", () => {
    seekDragging = true;
  });
  const endSeek = () => {
    seekDragging = false;
    paintProgress();
  };
  seekEl.addEventListener("pointerup", endSeek);
  seekEl.addEventListener("pointercancel", endSeek);
  seekEl.addEventListener("change", endSeek);
  // 拖动后在进度条外松手时，pointerup 不会回到元素上，这里兜一次。
  window.addEventListener("pointerup", () => {
    if (seekDragging) endSeek();
  });
  seekEl.addEventListener("input", () => {
    const duration = player.duration;
    if (!Number.isFinite(duration) || duration <= 0) return;
    const ratio = Number(seekEl.value) / 1000;
    seekEl.style.setProperty("--p", (ratio * 100).toFixed(2) + "%");
    currentTimeEl.textContent = formatTime(ratio * duration);
    player.currentTime = ratio * duration;
  });

  player.addEventListener("timeupdate", paintProgress);
  player.addEventListener("durationchange", paintProgress);
  player.addEventListener("loadedmetadata", paintProgress);
  player.addEventListener("play", syncToggle);
  player.addEventListener("pause", syncToggle);
  player.addEventListener("ended", syncToggle);
  player.addEventListener("volumechange", syncMute);
  document.addEventListener("fullscreenchange", syncFullscreen);

  // 切到「视频」才挂地址；切回「微缩」即暂停，视频不占带宽也不出声。
  document.addEventListener("sectionchange", (event) => {
    const section = event.detail && event.detail.section;
    const video = videos.find((item) => item.id === currentId);
    if (section === "video") {
      if (video) attachSource(video);
      window.PromptThumbLoader?.observeList(list);
    } else {
      player.pause();
    }
  });

  renderList();
  select(videos[0].id);
  resetControls();
})();
