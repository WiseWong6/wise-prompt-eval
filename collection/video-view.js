/* 视频分栏：左栏列表、中间播放器、右栏信息与提示词。
   播放器选中时才挂上地址、点播放才加载，离开分栏即暂停，页面不会因为视频变卡。 */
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

  let currentId = "";
  let copyTimer = 0;

  const pad = (value) => String(value).padStart(2, "0");
  const escapeHtml = (value) =>
    String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));

  function renderList() {
    const loadingMarkup = window.PromptThumbLoader ? window.PromptThumbLoader.loadingMarkup : "";
    list.innerHTML = videos
      .map((video, index) => {
        const label = [pad(index + 1), video.title, video.subtitle].filter(Boolean).join("，");
        return (
          '<button class="card" type="button" data-id="' + escapeHtml(video.id) + '" aria-pressed="false" aria-label="' + escapeHtml(label) + '">' +
          '<span class="card-thumb" data-preview-state="loading" aria-hidden="true">' +
          '<img data-src="' + escapeHtml(video.poster) + '" alt="" width="1280" height="720" decoding="async">' +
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

  // 只在「视频」分栏里挂地址；preload 为 none，点播放前不会下载成片。
  function attachSource(video) {
    if (player.dataset.id === video.id) return;
    player.dataset.id = video.id;
    player.poster = video.poster;
    player.src = video.src;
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
    list.querySelectorAll(".card").forEach((card) => {
      card.setAttribute("aria-pressed", String(card.dataset.id === video.id));
    });

    if (inVideoSection()) attachSource(video);

    titleEl.textContent = video.title;
    renderSource(video);
    factChip.textContent = video.chip || "";
    factChipRow.hidden = !video.chip;
    factMemory.textContent = video.memory || "";
    factMemoryRow.hidden = !video.memory;
    factModel.textContent = video.model || "";
    setNote(factModelNote, video.modelNote);
    factAgent.textContent = video.agent || "";
    factDuration.textContent = video.duration || "";
    setNote(factDurationNote, video.durationNote);
    // 并行任务：条目记了才显示这一行，只分存在 / 不存在。
    const hasParallel = typeof video.parallelTasks === "boolean";
    factParallel.textContent = hasParallel ? (video.parallelTasks ? "存在" : "不存在") : "";
    factParallelRow.hidden = !hasParallel;
    factTokens.textContent = video.tokens || "";
    setNote(factTokensNote, video.tokensNote);
    promptText.textContent = video.prompt || "";

    referenceSection.hidden = !video.reference;
    if (video.reference) {
      referenceLink.href = video.reference;
      referenceImage.src = video.reference;
    }

    // 右上角：下载工程只在条目给了工程包时出现。
    downloadButton.hidden = !video.projectZip;
    if (video.projectZip) {
      downloadButton.dataset.href = video.projectZip;
      downloadButton.dataset.name = projectFileName(video);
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

  function projectFileName(video) {
    const parts = [video.title, video.model || video.id].filter(Boolean);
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

  // 成片还没加载时（preload 为 none），Chrome 点画面不会开始播放，这里补一次。
  // 加载之后交给原生控件处理，点在原生控件上的也不动。
  player.addEventListener("click", (event) => {
    if (player.readyState !== 0 || event.composedPath()[0] !== player) return;
    const playing = player.play();
    if (playing && playing.catch) playing.catch(() => {});
  });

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
})();
