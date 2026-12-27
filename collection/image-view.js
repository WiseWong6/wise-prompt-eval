/* 图像分栏只在进入时创建缩略图。实测原图仅在放大或下载时读取。 */
(function () {
  "use strict";
  const groups = window.CITY_IMAGE_GROUPS || [];
  const $ = (selector) => document.querySelector(selector);
  const list = $("#image-list");
  if (!groups.length || !list) return;
  list.dataset.total = groups.length;
  const members = $("#image-members");
  const sourceOnly = $("#image-source-only");
  const byId = new Map();
  const owner = new Map();
  for (const group of groups) {
    byId.set(group.id, group.members[0]);
    for (const item of group.members) {
      byId.set(item.id, item);
      owner.set(item, group);
    }
  }
  const boards = $("#image-boards");
  const zoom = $("#image-zoom");
  const zoomScroll = zoom.querySelector(".image-zoom-scroll");
  const large = zoom.querySelector("img");
  const prompt = $("#image-prompt");
  const lang = $("#image-lang");
  const copy = $("#image-copy");
  const status = $("#image-copy-status");
  const download = $("#image-download");
  const openImage = $("#image-open");
  const compare = $("#image-compare");
  const langMenu = $("#image-lang-menu");
  const modelSlot = $("#image-model");
  const actions = $("#video-template").content;
  const downloadSvg = actions.querySelector('[data-action="download"] svg');
  const openSvg = actions.querySelector('[data-action="open"] svg');
  download.append(downloadSvg.cloneNode(true));
  openImage.append(openSvg.cloneNode(true));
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
  let active = null;
  let query = "";
  let selected = ["result"];
  let translated = false;
  let timer = 0;
  let entering = true;
  let membersFrame = 0;
  let preloadHandle = 0;
  let zoomedBoardKey = "";
  const preloadedUrls = new Set();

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

  function itemVariants(item) {
    return Array.isArray(item?.variants) && item.variants.length > 1 ? item.variants : null;
  }

  function formatModel(name) {
    return name === "gpt-image" ? "GPT Image" : (name || "");
  }

  function defaultSelection(item) {
    const variants = itemVariants(item);
    return variants ? variants.map((v) => v.id) : ["result"];
  }

  function activeModelKeys(ids) {
    return ids.filter((key) => key !== "source");
  }

  function syncSelection(nextItem, changedGroup) {
    const defaults = defaultSelection(nextItem);
    if (changedGroup) return defaults;
    const valid = new Set(defaults);
    if (nextItem.reference) valid.add("source");
    const kept = selected.filter((key) => valid.has(key));
    return kept.length ? kept : defaults;
  }

  sourceOnly.addEventListener("click", () => {
    const hasModel = activeModelKeys(selected).length > 0;
    selectBoards(hasModel ? ["source"] : [...defaultSelection(current), "source"]);
  });
  compare.addEventListener("click", () => {
    if (!current?.reference) return;
    if (selected.includes("source")) {
      const models = activeModelKeys(selected);
      selectBoards(models.length ? models : defaultSelection(current));
    } else {
      selectBoards([...selected, "source"]);
    }
  });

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
    const count = item.members.length;
    if (count > 1) thumb.append(node("span", "card-no", count + " 张"));
    const body = node("span", "card-body");
    body.append(node("span", "card-title", item.title));
    button.setAttribute("aria-label", item.title + "，" + count + " 张");
    button.append(thumb, body);
    return button;
  }

  function renderModelControls() {
    const variants = itemVariants(current);
    if (!variants) {
      $("#image-method").textContent = current.method ? "制作" : "模型";
      modelSlot.textContent = current.method || formatModel(current.model);
      return;
    }
    $("#image-method").textContent = "模型";
    const group = node("span", "image-model-toggles");
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", "同题模型切换");
    for (const variant of variants) {
      const checked = selected.includes(variant.id);
      const chip = node("label", "image-model-chip" + (checked ? " is-checked" : ""));
      const labelText = formatModel(variant.model);
      chip.title = variant.method || labelText;
      const input = document.createElement("input");
      input.type = "checkbox";
      input.value = variant.id;
      input.checked = checked;
      input.addEventListener("change", () => {
        const currentOrder = variants.map((v) => v.id);
        let nextModels = activeModelKeys(selected);
        if (input.checked) {
          nextModels = currentOrder.filter((id) => id === variant.id || nextModels.includes(id));
        } else {
          nextModels = nextModels.filter((id) => id !== variant.id);
        }
        const hasSource = selected.includes("source");
        if (!nextModels.length && !hasSource) {
          input.checked = true;
          return;
        }
        selectBoards(hasSource ? [...nextModels, "source"] : nextModels);
      });
      chip.append(input, node("span", "", labelText));
      group.append(chip);
    }
    modelSlot.replaceChildren(group);
  }

  function selectBoards(ids) {
    selected = ids;
    renderModelControls();
    renderBoards();
  }

  function describeBoard(key) {
    const isInput = current.referenceRole === "input";
    const referenceLabel = isInput ? "输入照片" : "来源样张";
    if (key === "source") {
      return {
        key,
        caption: referenceLabel,
        actionLabel: referenceLabel,
        preview: current.reference,
        full: current.reference,
        downloadName: current.id + "-reference.webp",
        aspect: aspectOf(current.referenceSize),
        showTag: true
      };
    }
    const variants = itemVariants(current);
    if (variants) {
      const variant = variants.find((v) => v.id === key) || variants[0];
      const caption = variant.method || formatModel(variant.model);
      const full = variant.original || variant.preview;
      return {
        key: variant.id,
        caption,
        actionLabel: formatModel(variant.model) + " 原图",
        preview: variant.preview,
        full,
        downloadName: current.id + "-" + variant.id + "." + full.split(".").pop(),
        aspect: variant.width / variant.height,
        showTag: true
      };
    }
    const resultName = current.sample ? "作品" : "复测原图";
    const full = current.original || current.preview;
    return {
      key: "result",
      caption: current.sample ? "作品" : "复测图",
      actionLabel: resultName,
      preview: current.preview,
      full,
      downloadName: current.id + "." + full.split(".").pop(),
      aspect: current.width / current.height,
      showTag: !current.sample || selected.length > 1
    };
  }

  function renderBoards() {
    if (!current.reference) selected = activeModelKeys(selected);
    if (!selected.length) selected = defaultSelection(current);
    const entries = selected.map(describeBoard);
    const hasSource = selected.includes("source");
    const hasModel = activeModelKeys(selected).length > 0;
    const isInput = current.referenceRole === "input";
    const referenceLabel = isInput ? "输入照片" : "来源样张";
    compare.hidden = !current.reference;
    compare.setAttribute("aria-pressed", String(hasSource));
    sourceOnly.hidden = !hasSource;
    sourceOnly.textContent = hasModel ? "只看" + referenceLabel : "并排对照";
    compare.title = hasSource ? "隐藏" + referenceLabel : "对照" + referenceLabel;
    compare.setAttribute("aria-label", compare.title);

    const primary = entries[0];
    download.href = openImage.href = primary.full;
    download.download = primary.downloadName;
    download.title = download.ariaLabel = "下载" + primary.actionLabel;
    openImage.title = openImage.ariaLabel = "打开" + primary.actionLabel;

    // 多竖图并排，横图沿用上下分屏。
    const across = entries.length >= 2 && entries.every((entry) => entry.aspect < 1);
    boards.classList.toggle("side-by-side", across);
    boards.dataset.count = String(entries.length);
    boards.replaceChildren(...entries.map((entry) => {
      const pane = node("div", "pane");
      pane.dataset.board = entry.key;
      const tag = node("span", "pane-tag", entry.caption);
      const button = node("button", "image-enlarge");
      button.type = "button";
      button.setAttribute("aria-label", "放大" + entry.caption);
      const image = node("img");
      image.alt = current.title + " · " + entry.caption;
      image.decoding = "async";
      image.fetchPriority = "high";
      image.src = entry.preview;
      button.append(image);
      button.addEventListener("click", () => openZoom(entry));
      if (entry.showTag) pane.append(tag);
      if (entries.length > 1) {
        const tools = node("div", "image-pane-tools");
        const dl = node("a", "image-pane-tool");
        dl.href = entry.full;
        dl.download = entry.downloadName;
        dl.title = dl.ariaLabel = "下载" + entry.actionLabel;
        dl.append(downloadSvg.cloneNode(true));
        const op = node("a", "image-pane-tool");
        op.href = entry.full;
        op.target = "_blank";
        op.rel = "noopener noreferrer";
        op.title = op.ariaLabel = "打开" + entry.actionLabel;
        op.append(openSvg.cloneNode(true));
        tools.append(dl, op);
        pane.append(tools);
      }
      pane.append(button);
      return pane;
    }));
    if (zoom.open && entries.length) {
      openZoom(entries.find((entry) => entry.key === zoomedBoardKey) || entries[0]);
    }
    schedulePreload();
  }

  function openZoom(entry) {
    zoomedBoardKey = entry.key;
    large.classList.remove("full-size");
    large.alt = current.title + " · " + entry.caption;
    large.dataset.fullSrc = entry.full;
    large.src = entry.preview;
    if (zoomScroll) {
      zoomScroll.scrollTop = 0;
      zoomScroll.scrollLeft = 0;
    }
    if (!zoom.open) zoom.showModal();
  }

  function warmUrl(url) {
    if (!url || preloadedUrls.has(url)) return;
    preloadedUrls.add(url);
    const probe = new Image();
    probe.decoding = "async";
    probe.fetchPriority = "low";
    probe.src = url;
  }

  function adjacentItem(offset) {
    if (!active || !current) return null;
    const items = active.members;
    const nextIndex = items.indexOf(current) + offset;
    if (nextIndex >= 0 && nextIndex < items.length) {
      return items[nextIndex];
    }
    if (!visible.length) return null;
    const groupIndex = visible.indexOf(active);
    if (groupIndex < 0) return firstMatch(visible[0]);
    if (visible.length === 1) {
      return items.length > 1 ? items[(nextIndex + items.length) % items.length] : null;
    }
    const nextGroup = visible[(groupIndex + offset + visible.length) % visible.length];
    if (!nextGroup?.members.length) return null;
    return offset > 0 ? nextGroup.members[0] : nextGroup.members[nextGroup.members.length - 1];
  }

  function nextTargetItem() {
    return adjacentItem(1);
  }

  function schedulePreload() {
    if (preloadHandle) {
      if (typeof cancelIdleCallback === "function") cancelIdleCallback(preloadHandle);
      else clearTimeout(preloadHandle);
      preloadHandle = 0;
    }
    const target = nextTargetItem();
    if (!target || target === current) return;
    const run = () => {
      preloadHandle = 0;
      if (entering) return;
      const variants = itemVariants(target);
      if (variants) {
        for (const variant of variants) warmUrl(variant.preview);
      } else {
        warmUrl(target.preview);
      }
    };
    if (typeof requestIdleCallback === "function") {
      preloadHandle = requestIdleCallback(run, { timeout: 1200 });
    } else {
      preloadHandle = setTimeout(run, 450);
    }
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
    const hidden = active.workflow || !current.prompt;
    prompt.closest(".prompt").hidden = hidden;
    if (hidden) {
      langMenu.hidden = true;
      lang.setAttribute("aria-expanded", "false");
      prompt.textContent = "";
      return;
    }
    const useTranslation = translated && current.translation;
    lang.hidden = !current.translation;
    lang.value = useTranslation ? "translation" : "original";
    lang.setAttribute("aria-expanded", "false");
    langMenu.hidden = true;
    for (const option of langMenu.children) {
      const isActive = option.dataset.language === lang.value;
      option.setAttribute("aria-selected", String(isActive));
      if (isActive) {
        lang.querySelector(".model-filter-label").textContent = option.textContent;
        lang.setAttribute("aria-label", "提示词语言，当前" + option.textContent);
      }
    }
    prompt.textContent = useTranslation ? current.translation : current.prompt;
    prompt.lang = !useTranslation && current.translation ? "en" : "zh-CN";
    prompt.scrollTop = 0;
  }

  function renderMembers() {
    cancelAnimationFrame(membersFrame);
    membersFrame = 0;
    members.hidden = active.members.length === 1;
    members.replaceChildren();
    if (members.hidden) return;
    members.setAttribute("aria-label", active.title + "，同组作品");
    const pendingImgs = [];
    for (const [i, item] of active.members.entries()) {
      const button = node("button");
      button.type = "button";
      button.dataset.id = item.id;
      button.title = item.title;
      button.setAttribute("aria-label", "第 " + (i + 1) + " 张，" + item.title);
      const img = node("img");
      img.alt = "";
      img.loading = "lazy";
      img.decoding = "async";
      img.fetchPriority = "low";
      pendingImgs.push([img, item.thumb]);
      button.append(img);
      members.append(button);
    }
    // 延后一帧挂上同组缩略图，让主展台预览图优先抢占首屏带宽。
    membersFrame = requestAnimationFrame(() => {
      membersFrame = 0;
      for (const [img, src] of pendingImgs) {
        if (img.isConnected) img.src = src;
      }
    });
  }

  function renderInfo(changedGroup) {
    $("#image-title").textContent = current.title;
    const source = $("#image-source");
    const name = active.sourceLabel || current.sourceLabel.replace(/^Skill · /, "");
    source.replaceChildren(link(name, active.sourceUrl || current.sourceUrl));
    renderModelControls();
    if (changedGroup) {
      $("#image-view .inspector").scrollTop = 0;
      renderMembers();
    }
    if (changedGroup || !active.workflow) renderPrompt();
  }

  function updateSelection(focusState) {
    const index = visible.indexOf(active);
    const multi = active?.members.length > 1;
    const memberIndex = multi ? active.members.indexOf(current) : -1;
    const position = $("#image-position");
    position.classList.toggle("sr-only", !multi);
    position.textContent = multi
      ? (memberIndex + 1) + " / " + active.members.length
      : (index + 1) + " / " + visible.length;
    $("#image-prev").disabled = $("#image-next").disabled = !multi && visible.length <= 1;
    for (const button of members.children) button.setAttribute("aria-pressed", String(button.dataset.id === current.id));
    for (const button of list.children) button.setAttribute("aria-pressed", String(button.dataset.id === active?.id));
    const chosen = list.children[index];
    if (focusState?.focusInMembers) {
      const targetMember = !members.hidden && members.children[memberIndex];
      const nextFocus = targetMember || chosen;
      if (nextFocus && document.activeElement !== nextFocus) nextFocus.focus({ preventScroll: true });
    } else if (focusState?.focusInList && chosen && document.activeElement !== chosen) {
      chosen.focus({ preventScroll: true });
    }
    if (!chosen || !list.clientWidth) return;
    const box = chosen.getBoundingClientRect();
    const bounds = list.getBoundingClientRect();
    if (box.top < bounds.top) list.scrollTop += box.top - bounds.top;
    else if (box.bottom > bounds.bottom) list.scrollTop += box.bottom - bounds.bottom;
    if (box.left < bounds.left) list.scrollLeft += box.left - bounds.left;
    else if (box.right > bounds.right) list.scrollLeft += box.right - bounds.right;
  }

  function select(item) {
    if (!item) return;
    const focusState = {
      focusInList: list.contains(document.activeElement),
      focusInMembers: members.contains(document.activeElement)
    };
    if (current !== item) {
      const nextGroup = owner.get(item);
      const changedGroup = nextGroup !== active;
      selected = syncSelection(item, changedGroup);
      active = nextGroup;
      current = item;
      renderInfo(changedGroup);
    }
    if (!boards.childElementCount || boards.dataset.id !== item.id) {
      renderBoards();
      boards.dataset.id = item.id;
    }
    updateSelection(focusState);
    const hash = "#image/" + item.id;
    const miniature = /^#(video|image)(?:\/|$)/.test(location.hash) ? history.state?.miniature : location.hash;
    try {
      history.replaceState({ ...history.state, miniature, image: item.id }, "", hash);
    } catch {
      if (location.hash !== hash) location.replace(hash);
    }
  }

  function firstMatch(group) {
    return group?.match(query) || group?.members[0];
  }

  function step(offset) {
    const next = adjacentItem(offset);
    if (next && next !== current) select(next);
  }

  function isTextEntry(target) {
    if (!target || typeof target.closest !== "function") return false;
    const field = target.closest("input,textarea,[contenteditable]");
    if (!field) return false;
    const tag = field.tagName?.toUpperCase();
    if (tag === "INPUT") {
      return !["checkbox", "radio", "button", "submit", "reset"].includes(String(field.type || "").toLowerCase());
    }
    if (tag === "TEXTAREA") return true;
    const ce = field.getAttribute?.("contenteditable");
    return ce !== null && ce !== "false";
  }

  document.addEventListener("imagefilter", ({ detail }) => {
    visible = detail.visible;
    query = detail.query;
    list.hidden = !visible.length;
    list.replaceChildren(...visible.map(card));
    window.PromptThumbLoader?.observeList(list);
    if (entering || !visible.length) return;
    if (!visible.includes(active)) select(firstMatch(visible[0]));
    else if (query) select(firstMatch(active));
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
    const target = byId.get(id) || current || firstMatch(visible[0] || groups[0]);
    if (location.hash.startsWith("#image/") && !visible.includes(owner.get(target))) $("#clear-search").click();
    select(target);
  });

  list.addEventListener("click", (e) => {
    const id = e.target.closest(".card")?.dataset.id;
    if (id) select(firstMatch(visible.find(group => group.id === id)));
  });
  members.addEventListener("click", (event) => {
    select(byId.get(event.target.closest("button")?.dataset.id));
  });

  let start;
  boards.addEventListener("touchstart", (event) => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  boards.addEventListener("touchcancel", () => { start = null; });
  boards.addEventListener("touchend", (event) => {
    if (!start || event.touches.length) return;
    const end = event.changedTouches[0];
    const dx = end.clientX - start.clientX;
    const dy = end.clientY - start.clientY;
    start = null;
    if (Math.abs(dx) >= 44 && Math.abs(dx) > 1.5 * Math.abs(dy)) step(dx > 0 ? -1 : 1);
  });
  $("#image-prev").addEventListener("click", () => step(-1));
  $("#image-next").addEventListener("click", () => step(1));
  document.addEventListener("keydown", (event) => {
    if (entering || event.defaultPrevented || event.isComposing ||
        event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    if (isTextEntry(event.target) ||
        event.target?.closest?.('.model-menu,.model-filter[aria-expanded="true"]')) return;
    if (zoom.open && large.classList.contains("full-size") &&
        zoomScroll && zoomScroll.scrollWidth > zoomScroll.clientWidth) return;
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
    zoomedBoardKey = "";
    large.removeAttribute("src");
    delete large.dataset.fullSrc;
    large.classList.remove("full-size");
  });
  zoom.addEventListener("click", (e) => {
    if (e.target === large) {
      const fullSize = large.classList.toggle("full-size");
      if (fullSize && large.dataset.fullSrc && large.getAttribute("src") !== large.dataset.fullSrc) {
        large.src = large.dataset.fullSrc;
      }
    } else zoom.close();
  });
})();
