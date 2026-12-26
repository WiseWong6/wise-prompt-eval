/* 图像分栏只在进入时创建缩略图。默认读取所选作品的预览，放大或下载才取原 PNG。 */
(function () {
  "use strict";
  const works = window.CITY_COLLECTION_IMAGES || [];
  const $ = (selector) => document.querySelector(selector);
  const list = $("#image-list");
  if (!works.length || !list) return;
  const boards = $("#image-boards");
  const zoom = $("#image-zoom");
  const large = zoom.querySelector("img");
  const prompt = $("#image-prompt");
  const lang = $("#image-lang");
  const copy = $("#image-copy");
  const status = $("#image-copy-status");
  const download = $("#image-download");
  const openImage = $("#image-open");
  const compareBody = $("#image-model-table-body");
  const langMenu = $("#image-lang-menu");
  const renderColumns = window.createVersionTable(compareBody, "image-variant", (ids) => {
    selected = ids;
    renderBoards();
  });
  const actions = $("#video-template").content;
  download.append(actions.querySelector('[data-action="download"] svg').cloneNode(true));
  openImage.append(actions.querySelector('[data-action="open"] svg').cloneNode(true));
  copy.replaceChildren(...$("#copy-prompt").cloneNode(true).childNodes);
  lang.append($("#video-prompt-version .model-filter-chevron").cloneNode(true));
  for (const [id, label] of [["original", "英文原文"], ["translation", "中文译文"]]) {
    const option = node("button", "model-option");
    option.type = "button";
    option.setAttribute("role", "option");
    option.dataset.language = id;
    option.append(node("span", "model-option-label", label));
    langMenu.append(option);
  }
  let visible = [];
  let current = null;
  let selected = ["result"];
  let translated = false;
  let timer = 0;
  let entering = true;

  function node(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text) el.textContent = text;
    return el;
  }

  function link(label, url) {
    const a = node("a", "source-link", label);
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    return a;
  }

  function card(item) {
    const button = node("button", "card");
    button.type = "button";
    button.dataset.id = item.id;
    button.title = item.title;
    const thumb = node("span", "card-thumb");
    const img = node("img");
    img.alt = "";
    img.decoding = "async";
    img.dataset.src = item.thumb;
    if (!window.PromptThumbLoader) {
      img.src = item.thumb;
      img.loading = "lazy";
      thumb.dataset.previewState = "ready";
    } else {
      thumb.innerHTML = window.PromptThumbLoader.loadingMarkup;
    }
    thumb.prepend(img);
    thumb.setAttribute("aria-hidden", "true");
    const number = item.id.slice(7);
    thumb.append(node("span", "card-no", number));
    const body = node("span", "card-body");
    body.append(node("span", "card-title", item.title));
    button.setAttribute("aria-label", number + "，" + item.title);
    button.append(thumb, body);
    return button;
  }

  function renderBoards() {
    const showResult = selected.includes("result");
    const label = showResult ? "复测原图" : "来源样张";
    download.href = openImage.href = showResult ? current.original : current.reference;
    download.download = current.id + (showResult ? ".png" : "-reference.webp");
    download.title = download.ariaLabel = "下载" + label;
    openImage.title = openImage.ariaLabel = "打开" + label;
    const sizes = selected.map((key) => key === "result"
      ? current.width / current.height
      : aspectOf(current.referenceSize));
    // 双竖图并排，双横图沿用视频分屏。只取勾选的版本。
    const across = sizes.length === 2 && sizes.every((r) => r < 1);
    boards.classList.toggle("side-by-side", across);
    boards.dataset.count = String(selected.length);
    boards.replaceChildren(...selected.map((type) => {
      const result = type === "result";
      const caption = result ? "复测图" : "来源样张";
      const pane = node("div", "pane");
      const label = node("span", "pane-tag", caption);
      const button = node("button", "image-enlarge");
      button.type = "button";
      button.setAttribute("aria-label", "放大" + caption);
      const image = node("img");
      image.alt = current.title + " · " + caption;
      image.decoding = "async";
      image.fetchPriority = "high";
      image.src = result ? current.preview : current.reference;
      button.append(image);
      button.addEventListener("click", () => {
        large.alt = image.alt;
        large.src = result ? current.original : current.reference;
        zoom.showModal();
      });
      pane.append(label, button);
      return pane;
    }));
  }

  function aspectOf(size) {
    const [width, height] = size.split(" × ").map(Number);
    return width / height;
  }

  function renderPrompt() {
    clearTimeout(timer);
    copy.classList.remove("is-done");
    copy.title = copy.ariaLabel = "复制当前提示词";
    status.textContent = "";
    const useTranslation = translated && current.translation;
    lang.hidden = !current.translation;
    lang.value = useTranslation ? "translation" : "original";
    lang.setAttribute("aria-expanded", "false");
    langMenu.hidden = true;
    for (const option of langMenu.children) {
      const active = option.dataset.language === lang.value;
      option.setAttribute("aria-selected", String(active));
      if (active) {
        lang.querySelector(".model-filter-label").textContent = option.textContent;
        lang.setAttribute("aria-label", "提示词语言，当前" + option.textContent);
      }
    }
    prompt.textContent = useTranslation ? current.translation : current.prompt;
    prompt.lang = !useTranslation && current.translation ? "en" : "zh-CN";
    prompt.scrollTop = 0;
  }

  function renderInfo() {
    const item = current;
    $("#image-title").textContent = item.title;
    const addRow = renderColumns([
      { id: "result", name: "复测图", model: item.model, agent: item.agent,
        time: (item.durationMs / 1000).toFixed(1) + " 秒", size: item.width + " × " + item.height },
      { id: "source", name: "来源样张", size: item.referenceSize }
    ], selected, "图像");
    addRow("模型", (v) => v.model || "—");
    addRow("Agent", (v) => v.agent || "—");
    addRow("耗时", (v) => v.time || "—");
    addRow("Token", (v) => v.id === "result" ? "未披露" : "—");
    addRow("尺寸", (v) => v.size);
    const source = compareBody.insertRow();
    const heading = node("th", "", "来源");
    heading.scope = "row";
    source.append(heading);
    const value = source.insertCell();
    value.colSpan = 2;
    value.append(link(item.sourceLabel, item.sourceUrl), " · ", link(item.license, item.licenseUrl));

    const details = node("details");
    details.id = "image-record";
    details.append(node("summary", "", "复测与用量说明"),
      node("strong", "", item.category + " · " + item.generatedAt.slice(0, 10) + " UTC"),
      "原始提示词独立生成一次，未输入样张。工具用时含等待。目标为 " + item.requestedModel +
      "，元数据仅标明 " + item.model + "。样张只供对照，不计入实测。",
      node("strong", "", "复测原图 SHA-256"), node("code", "", item.sha256));
    if (item.license === "MIT") details.append(node("br"), link("查看 MIT 许可全文", "images/MIT.txt"));
    const cell = compareBody.insertRow().insertCell();
    cell.colSpan = 3;
    cell.append(details);
    $("#image-view .inspector").scrollTop = 0;
    renderPrompt();
  }

  function updateSelection() {
    const index = visible.indexOf(current);
    $("#image-position").textContent = `${index + 1} / ${visible.length}`;
    $("#image-prev").disabled = $("#image-next").disabled = visible.length <= 1;
    for (const button of list.children) button.setAttribute("aria-pressed", String(button.dataset.id === current?.id));
    const selected = list.children[index];
    if (!selected || !list.clientWidth) return;
    const box = selected.getBoundingClientRect();
    const bounds = list.getBoundingClientRect();
    if (box.top < bounds.top) list.scrollTop += box.top - bounds.top;
    else if (box.bottom > bounds.bottom) list.scrollTop += box.bottom - bounds.bottom;
    if (box.left < bounds.left) list.scrollLeft += box.left - bounds.left;
    else if (box.right > bounds.right) list.scrollLeft += box.right - bounds.right;
  }

  function select(item) {
    if (!item) return;
    if (current !== item) {
      current = item;
      renderInfo();
    }
    if (!boards.childElementCount || boards.dataset.id !== item.id) {
      renderBoards();
      boards.dataset.id = item.id;
    }
    updateSelection();
    const hash = "#image/" + item.id;
    const miniature = /^#(video|image)(?:\/|$)/.test(location.hash) ? history.state?.miniature : location.hash;
    try {
      history.replaceState({ ...history.state, miniature, image: item.id }, "", hash);
    } catch {
      if (location.hash !== hash) location.replace(hash);
    }
  }

  function step(offset) {
    if (visible.length > 1) select(visible[(visible.indexOf(current) + visible.length + offset) % visible.length]);
  }

  document.addEventListener("imagefilter", ({ detail }) => {
    visible = detail.visible;
    list.hidden = !visible.length;
    list.replaceChildren(...visible.map(card));
    window.PromptThumbLoader?.observeList(list);
    if (entering) return;
    if (visible.length && !visible.includes(current)) select(visible[0]);
    else updateSelection();
  });

  document.addEventListener("sectionchange", ({ detail }) => {
    entering = detail.section !== "image";
    if (entering) {
      if (zoom.open) zoom.close();
      boards.replaceChildren();
      return;
    }
    const id = location.hash.startsWith("#image/") ? location.hash.slice(7) : history.state?.image;
    const target = works.find((w) => w.id === id) || current || visible[0] || works[0];
    if (location.hash.startsWith("#image/") && !visible.includes(target)) $("#clear-search").click();
    select(target);
  });

  list.addEventListener("click", (e) => {
    const id = e.target.closest(".card")?.dataset.id;
    if (id) select(visible.find((w) => w.id === id));
  });
  $("#image-prev").addEventListener("click", () => step(-1));
  $("#image-next").addEventListener("click", () => step(1));
  document.addEventListener("keydown", (event) => {
    if (entering || zoom.open || event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey ||
        event.target.closest("input,textarea,[contenteditable],.model-filter,.model-menu,.kind-tabs,pre")) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    step(event.key === "ArrowLeft" ? -1 : 1);
  });
  lang.addEventListener("change", () => {
    translated = lang.value === "translation";
    renderPrompt();
  });
  copy.addEventListener("click", async () => {
    const text = prompt.textContent;
    const ok = await window.copyCollectionText(text, copy);
    if (text !== prompt.textContent) return;
    clearTimeout(timer);
    status.textContent = copy.title = copy.ariaLabel = ok ? "已复制" : "请手动复制";
    copy.classList.toggle("is-done", ok);
    if (!ok) {
      prompt.focus({ preventScroll: true });
      window.getSelection()?.selectAllChildren(prompt);
    }
    timer = setTimeout(() => {
      copy.title = copy.ariaLabel = "复制当前提示词";
      copy.classList.remove("is-done");
      status.textContent = "";
    }, 1800);
  });
  $("#image-close").addEventListener("click", () => zoom.close());
  zoom.addEventListener("close", () => {
    large.removeAttribute("src");
    large.classList.remove("full-size");
  });
  zoom.addEventListener("click", (e) => {
    if (e.target === large) large.classList.toggle("full-size");
    else zoom.close();
  });
})();
