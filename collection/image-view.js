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
  const modes = [...document.querySelectorAll(".image-modes button")];
  copy.replaceChildren(...$("#copy-prompt").cloneNode(true).childNodes);
  let visible = [];
  let current = null;
  let mode = "result";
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
    const a = node("a", "", label);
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
    button.append(thumb, node("span", "card-title", item.title));
    return button;
  }

  function renderBoards() {
    boards.replaceChildren();
    for (const button of modes) button.setAttribute("aria-pressed", String(button.dataset.mode === mode));
    for (const type of mode === "compare" ? ["result", "source"] : [mode]) {
      const result = type === "result";
      const caption = result ? "复测图" : "来源样张";
      const figure = node("figure");
      const button = node("button");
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
      figure.append(button);
      if (mode === "compare") figure.append(node("figcaption", "", caption));
      boards.append(figure);
    }
  }

  function renderPrompt() {
    clearTimeout(timer);
    copy.classList.remove("is-done");
    copy.title = copy.ariaLabel = "复制当前提示词";
    status.textContent = "";
    const useTranslation = translated && current.translation;
    lang.hidden = !current.translation;
    lang.textContent = useTranslation ? "看英文原文" : "看中文译文";
    $("#image-prompt-title").textContent = useTranslation ? "中文译文" : "原始提示词";
    prompt.textContent = useTranslation ? current.translation : current.prompt;
    prompt.lang = !useTranslation && current.translation ? "en" : "zh-CN";
    prompt.scrollTop = 0;
  }

  function renderInfo() {
    const item = current;
    $("#image-title").textContent = item.title;
    const source = link(item.sourceLabel, item.sourceUrl);
    const license = link(item.license, item.licenseUrl);
    $("#image-meta").replaceChildren(
      node("div", "", `${item.category} · ${item.width} × ${item.height} · ${(item.durationMs / 1000).toFixed(1)} 秒`),
      node("div", "", item.agent + " · " + item.model), source, " · ", license
    );
    const details = $("#image-details");
    details.replaceChildren(
      node("p", "", "使用原始提示词独立生成一次，未输入来源样张。耗时为工具调用用时，含等待。"),
      node("p", "", `目标为 ${item.requestedModel}。原图只标明 ${item.model}，工具未披露具体版本及 Token 用量。`),
      node("p", "", item.generatedAt.slice(0, 10) + " UTC · 原图 SHA-256"),
      node("code", "", item.sha256)
    );
    if (item.license === "MIT") details.append(link("查看 MIT 许可全文", "images/MIT.txt"));
    download.href = item.original;
    download.download = item.id + ".png";
    $(".image-inspector").scrollTop = 0;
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
  for (const button of modes) button.addEventListener("click", () => {
    if (mode === button.dataset.mode) return;
    mode = button.dataset.mode;
    renderBoards();
  });
  lang.addEventListener("click", () => {
    translated = !translated;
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
