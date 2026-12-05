import { CARTS, CartSpec } from './config';

export interface OrderRecord {
  cartId: string;
  cartName: string;
  no: number;
  itemIndex: number;
  itemName: string;
  price: number;
  unit: string;
}

export interface HudHooks {
  onOrder: (cart: CartSpec, itemIndex: number) => void;
  onMenuClose: (cartId: string) => void;
}

const money = (n: number): string => `¥${n}`;

function el<T extends HTMLElement>(selector: string): T {
  const node = document.querySelector(selector);
  if (!node) throw new Error(`missing UI element: ${selector}`);
  return node as T;
}

export class GameHUD {
  private hooks: HudHooks;
  private currentCart: CartSpec | null = null;
  private menuClose: HTMLButtonElement;
  private menu: HTMLElement;
  private menuNo: HTMLElement;
  private menuName: HTMLElement;
  private menuEn: HTMLElement;
  private menuSignature: HTMLElement;
  private menuTag: HTMLElement;
  private menuItems: HTMLElement;
  private menuFoot: HTMLElement;
  private receiptToggle: HTMLButtonElement;
  private receiptCount: HTMLElement;
  private receiptPanel: HTMLElement;
  private receiptList: HTMLElement;
  private receiptTotal: HTMLElement;
  private receiptEmpty: HTMLElement;
  private receiptClose: HTMLButtonElement;
  private receiptThanks: HTMLElement;
  private stampCount: HTMLElement;
  private stampProgress: HTMLElement;
  private toast: HTMLElement;
  private startHint: HTMLElement;
  private loading: HTMLElement;
  private orders: OrderRecord[] = [];
  private stamps = new Set<string>();
  private toastTimer = 0;
  private hintHidden = false;

  constructor(hooks: HudHooks) {
    this.hooks = hooks;
    this.menu = el('#stall-menu');
    this.menuNo = el('#menu-no');
    this.menuName = el('#menu-name');
    this.menuEn = el('#menu-en');
    this.menuSignature = el('#menu-signature');
    this.menuTag = el('#menu-tag');
    this.menuItems = el('#menu-items');
    this.menuFoot = el('#menu-foot');
    this.menuClose = el('#menu-close');
    this.receiptToggle = el('#receipt-toggle');
    this.receiptCount = el('#receipt-count');
    this.receiptPanel = el('#receipt-panel');
    this.receiptList = el('#receipt-list');
    this.receiptTotal = el('#receipt-total');
    this.receiptEmpty = el('#receipt-empty');
    this.receiptClose = el('#receipt-close');
    this.receiptThanks = el('.receipt-thanks');
    this.stampCount = el('#stamp-count');
    this.stampProgress = el('#stamp-progress');
    this.toast = el('#toast');
    this.startHint = el('#start-hint');
    this.loading = el('#loading');

    this.menuClose.addEventListener('click', () => this.closeStall(true));
    this.receiptToggle.addEventListener('click', () => this.toggleReceipt());
    this.receiptClose.addEventListener('click', () => this.setReceiptOpen(false));
    window.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (!this.receiptPanel.hidden) this.setReceiptOpen(false);
      else if (this.currentCart) this.closeStall(true);
    });
    this.renderStampProgress();
    this.renderReceipt();
  }

  get orderCount(): number {
    return this.orders.length;
  }

  get stampTotal(): number {
    return this.stamps.size;
  }

  showReady(): void {
    this.loading.classList.add('is-done');
    window.setTimeout(() => {
      this.loading.hidden = true;
    }, 900);
  }

  hideStartHint(): void {
    if (this.hintHidden) return;
    this.hintHidden = true;
    this.startHint.classList.add('is-hidden');
  }

  openStall(cart: CartSpec): void {
    if (this.currentCart && this.currentCart.id === cart.id && !this.menu.hidden) return;
    this.currentCart = cart;
    this.menuNo.textContent = String(cart.no).padStart(2, '0');
    this.menuName.textContent = cart.name;
    this.menuEn.textContent = cart.en;
    this.menuSignature.textContent = cart.signature;
    this.menuTag.textContent = cart.tag;
    this.menuItems.replaceChildren();
    cart.items.forEach((item, index) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'menu-item';
      b.dataset.index = String(index);
      const label = document.createElement('span');
      label.className = 'menu-item-label';
      const name = document.createElement('span');
      name.className = 'menu-item-name';
      name.textContent = item.name;
      const note = document.createElement('small');
      note.textContent = item.note;
      label.append(name, note);
      const price = document.createElement('span');
      price.className = 'menu-item-price';
      price.textContent = money(item.price);
      const unit = document.createElement('small');
      unit.textContent = `/ ${item.unit}`;
      price.append(unit);
      const add = document.createElement('span');
      add.className = 'menu-item-add';
      add.textContent = '+';
      b.append(label, price, add);
      b.setAttribute('aria-label', `${item.name}，${item.price} 元，点一份`);
      b.addEventListener('click', () => {
        this.hooks.onOrder(cart, index);
      });
      this.menuItems.append(b);
    });
    const stamped = this.stamps.has(cart.id);
    this.menuFoot.textContent = stamped
      ? '这一家的章已经盖过了 · 再吃一份也很好'
      : '点一份，盖一枚本摊印章';
    this.menuFoot.classList.toggle('is-stamped', stamped);
    this.setReceiptOpen(false);
    this.menu.hidden = false;
    requestAnimationFrame(() => {
      this.menu.classList.add('is-visible');
      const first = this.menuItems.querySelector<HTMLButtonElement>('.menu-item');
      first?.focus({ preventScroll: true });
    });
    this.receiptToggle.classList.remove('is-highlight');
  }

  closeStall(notify = false): void {
    if (!this.currentCart) return;
    const cartId = this.currentCart.id;
    this.menu.classList.remove('is-visible');
    this.menu.hidden = true;
    this.currentCart = null;
    if (notify) this.hooks.onMenuClose(cartId);
    const canvas = document.querySelector<HTMLElement>('#app canvas');
    canvas?.focus({ preventScroll: true });
  }

  addOrder(record: OrderRecord): void {
    this.orders.push(record);
    const isNewStamp = !this.stamps.has(record.cartId);
    this.stamps.add(record.cartId);
    this.renderReceipt();
    this.renderStampProgress();
    this.receiptCount.textContent = String(this.orders.length);
    if (this.stamps.size === CARTS.length) {
      this.receiptThanks.textContent = '十盏灯都亮过了 · 今夜圆满';
    }
    this.receiptToggle.classList.add('is-highlight');
    window.setTimeout(() => this.receiptToggle.classList.remove('is-highlight'), 1800);
    this.toastMessage(
      isNewStamp
        ? `第 ${this.stamps.size} 枚印章 · ${record.cartName}的「${record.itemName}」`
        : `再加一份「${record.itemName}」 · 慢慢吃`
    );
    if (this.currentCart && this.currentCart.id === record.cartId) {
      this.menuFoot.textContent = '这一家的章已经盖过了 · 再吃一份也很好';
      this.menuFoot.classList.add('is-stamped');
    }
    if (this.stamps.size === CARTS.length) {
      window.setTimeout(() => {
        this.closeStall(false);
        this.toastMessage('十盏灯都亮过了。今夜，算圆满。', 5600);
        this.setReceiptOpen(true);
        this.receiptPanel.classList.add('is-complete');
        this.receiptThanks.textContent = '十盏灯都亮过了 · 今夜圆满';
        const kicker = this.receiptPanel.querySelector('.receipt-kicker');
        if (kicker) kicker.textContent = 'TEN STALLS · ALL LANTERNS LIT';
      }, 900);
    }
  }

  toastMessage(text: string, duration = 3200): void {
    this.toast.textContent = text;
    this.toast.classList.add('is-visible');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toast.classList.remove('is-visible');
    }, duration);
  }

  setReceiptOpen(open: boolean): void {
    this.receiptPanel.hidden = !open;
    this.receiptToggle.setAttribute('aria-expanded', String(open));
    this.receiptPanel.classList.toggle('is-open', open);
  }

  toggleReceipt(): void {
    this.setReceiptOpen(this.receiptPanel.hidden);
  }

  private renderStampProgress(): void {
    this.stampCount.textContent = `${this.stamps.size} / ${CARTS.length}`;
    this.stampProgress.replaceChildren();
    for (const cart of CARTS) {
      const dot = document.createElement('span');
      dot.className = 'stamp-dot';
      dot.classList.toggle('is-on', this.stamps.has(cart.id));
      dot.title = cart.name;
      dot.setAttribute('role', 'listitem');
      dot.setAttribute('aria-label', `${cart.name}${this.stamps.has(cart.id) ? '已盖章' : '未盖章'}`);
      dot.textContent = String(cart.no).padStart(2, '0');
      this.stampProgress.append(dot);
    }
  }

  private renderReceipt(): void {
    this.receiptList.replaceChildren();
    this.receiptCount.textContent = String(this.orders.length);
    if (!this.orders.length) {
      this.receiptEmpty.hidden = false;
      this.receiptTotal.textContent = '¥0';
      this.receiptPanel.classList.remove('is-complete');
      return;
    }
    this.receiptEmpty.hidden = true;
    const grouped = new Map<string, { record: OrderRecord; qty: number }[]>();
    for (const r of this.orders) {
      const list = grouped.get(r.cartId) ?? [];
      const found = list.find((x) => x.record.itemIndex === r.itemIndex);
      if (found) found.qty += 1;
      else list.push({ record: r, qty: 1 });
      grouped.set(r.cartId, list);
    }
    for (const [, list] of grouped) {
      const group = document.createElement('li');
      group.className = 'receipt-group';
      const header = document.createElement('div');
      header.className = 'receipt-group-head';
      const name = document.createElement('span');
      name.textContent = list[0].record.cartName;
      const no = document.createElement('span');
      no.className = 'receipt-no';
      no.textContent = `NO.${String(list[0].record.no).padStart(2, '0')}`;
      header.append(name, no);
      group.append(header);
      for (const { record, qty } of list) {
        const row = document.createElement('div');
        row.className = 'receipt-row';
        const label = document.createElement('span');
        label.textContent = `${record.itemName}${qty > 1 ? ` × ${qty}` : ''}`;
        const price = document.createElement('span');
        price.textContent = money(record.price * qty);
        row.append(label, price);
        group.append(row);
      }
      this.receiptList.append(group);
    }
    const total = this.orders.reduce((sum, o) => sum + o.price, 0);
    this.receiptTotal.textContent = money(total);
  }
}
