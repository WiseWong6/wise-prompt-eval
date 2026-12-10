// 录制时藏掉作品自带的界面：文字、按钮、定位的小面板、带底色或边框的空壳、界面里的小图标与小画布。
// 画面媒体（够大的画布、大块 svg / 图片 / 视频）不动；画布没铺满视口时连同祖先链一起铺满。
const HIDE = `
    const XHTML = 'http://www.w3.org/1999/xhtml';
    const vw = window.innerWidth, vh = window.innerHeight, area = vw * vh;
    const hide = (el) => el.style.setProperty('visibility', 'hidden', 'important');
    const shown = (el) => getComputedStyle(el).visibility !== 'hidden';
    const box = (el) => el.getBoundingClientRect();
    const hasPaint = (el) => {
      const cs = getComputedStyle(el);
      if (cs.backgroundColor && cs.backgroundColor !== 'rgba(0, 0, 0, 0)') return true;
      if (cs.backgroundImage !== 'none') return true;
      for (const side of ['Top', 'Right', 'Bottom', 'Left']) {
        if (parseFloat(cs['border' + side + 'Width']) > 0 && cs['border' + side + 'Style'] !== 'none') return true;
      }
      return false;
    };
    // 画面媒体：够大的画布，或可见的大块 svg / 图片 / 视频
    const bigCanvas = Array.from(document.querySelectorAll('canvas')).filter((c) => { const r = box(c); return r.width * r.height >= area * 0.2; });
    // 画布和它的祖先链一律不碰：画布里可能有回退文字，会被当成界面文字藏掉（发光的潮汐就吃过这个亏）
    const canvasChain = new Set();
    for (const c of bigCanvas) { let n = c; while (n) { canvasChain.add(n); n = n.parentElement; } }
    const sceneMedia = (el) => {
      for (const c of el.querySelectorAll('canvas')) if (bigCanvas.includes(c)) return true;
      for (const m of el.querySelectorAll('svg, img, video, picture, iframe')) { const r = box(m); if (r.width * r.height >= area * 0.3 && shown(m)) return true; }
      return false;
    };
    // 1) 文字叶子（SVG 里的文字属于画面，保留）；文字外套着带底色或边框的小容器时一起藏
    const leafs = new Set();
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const n = walker.currentNode;
      if (!n.nodeValue.trim()) continue;
      const el = n.parentElement;
      if (!el || el.namespaceURI !== XHTML) continue;
      if (canvasChain.has(el)) continue; // 画布里的回退内容不是界面文字
      const r = box(el);
      if (r.width === 0 || r.height === 0) continue;
      leafs.add(el);
    }
    for (const el of leafs) {
      hide(el);
      let cur = el, up = 0;
      while (up < 3 && cur.parentElement && cur.parentElement !== document.body) {
        const parent = cur.parentElement;
        const kids = Array.from(parent.children);
        if (kids.length !== 1 || kids[0] !== cur) break;
        if (parent.namespaceURI !== XHTML || !hasPaint(parent) || canvasChain.has(parent)) break;
        hide(parent);
        cur = parent; up++;
      }
    }
    // 2) 表单控件与按钮
    for (const el of document.querySelectorAll('button, input, select, textarea, a[href], [role=button], [role=slider], [role=switch], [role=tab]')) {
      if (el.namespaceURI === XHTML) hide(el);
    }
    // 3) 界面里的小图标与小配图：有画面画布时，小于画面三成的 svg / 图片 / 视频 / 小画布一律藏掉
    let icons = 0;
    if (bigCanvas.length) {
      for (const el of document.querySelectorAll('svg, img, picture, video, canvas')) {
        const r = box(el);
        if (r.width * r.height === 0 || r.width * r.height >= area * 0.3) continue;
        if (bigCanvas.includes(el)) continue;
        hide(el);
        icons++;
      }
    }
    // 4) 定位的小块 HTML 盒子（面板、按钮条、提示）
    let boxes = 0;
    for (const el of document.body.querySelectorAll('*')) {
      if (el.namespaceURI !== XHTML || canvasChain.has(el)) continue;
      const cs = getComputedStyle(el);
      if (cs.position === 'static' || cs.visibility === 'hidden') continue;
      const r = box(el);
      if (r.width < 1 || r.height < 1 || r.width * r.height > area * 0.5) continue;
      if (sceneMedia(el)) continue;
      hide(el);
      boxes++;
    }
    // 5) 文字和图标都藏掉之后留下的空壳（面板、标签、提示条、分隔线）
    let shells = 0;
    for (const el of document.body.querySelectorAll('*')) {
      if (el.namespaceURI !== XHTML || el === document.body) continue;
      const r = box(el);
      if (r.width === 0 || r.height === 0 || r.width * r.height > area * 0.3) continue;
      if (sceneMedia(el)) continue;
      if (getComputedStyle(el).visibility === 'hidden') continue;
      if (!hasPaint(el)) continue;
      const visibleText = Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.nodeValue.trim() && getComputedStyle(el).visibility !== 'hidden');
      const paintedChild = Array.from(el.children).some((k) => hasPaint(k) && getComputedStyle(k).visibility !== 'hidden');
      if (visibleText || paintedChild) continue;
      hide(el);
      shells++;
    }
`;

// 录制开始前执行一次：藏界面，并把没铺满视口的画布连同祖先链一起铺满
export const ISOLATE = `
  (() => {
${HIDE}
    let forced = 0;
    for (const c of bigCanvas) {
      const r = box(c);
      if (Math.abs(r.width - vw) > 2 || Math.abs(r.height - vh) > 2) {
        let node = c;
        while (node && node !== document.body) {
          node.style.setProperty('position', 'fixed', 'important');
          node.style.setProperty('left', '0', 'important');
          node.style.setProperty('top', '0', 'important');
          node.style.setProperty('width', '100vw', 'important');
          node.style.setProperty('height', '100vh', 'important');
          node.style.setProperty('margin', '0', 'important');
          node.style.setProperty('max-width', 'none', 'important');
          node.style.setProperty('max-height', 'none', 'important');
          node.style.setProperty('transform', 'none', 'important');
          node = node.parentElement;
        }
        forced++;
      }
    }
    window.dispatchEvent(new Event('resize'));
    return { hiddenText: leafs.size, icons, boxes, shells, forced };
  })();
`;

// 录制过程中反复执行：只藏界面（拖拽鼠标时作品可能又弹出控件），不改画布尺寸、不触发 resize
export const ISOLATE_LIGHT = `
  (() => {
${HIDE}
  })();
`;
