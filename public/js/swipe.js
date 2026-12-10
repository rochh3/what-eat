// Mazo de cartas con gestos (Pointer Events: ratón, táctil y lápiz) — sin dependencias.

const MAX_VISIBLE = 3;

export class SwipeDeck {
  /**
   * @param {HTMLElement} container
   * @param {{ renderCard: (item) => HTMLElement, onSwipe: (item, liked: boolean) => void }} opts
   */
  constructor(container, { renderCard, onSwipe, onSettled = () => {} }) {
    this.container = container;
    this.renderCard = renderCard;
    this.onSwipe = onSwipe;
    this.onSettled = onSettled;
    this.items = [];
    this.busy = false;
    this.drag = null;
  }

  setItems(items, { animate = false } = {}) {
    this.items = items.slice();
    this.busy = false;
    this.render(animate);
  }

  get top() {
    return this.items[0] || null;
  }

  render(animate) {
    this.container.replaceChildren();
    const visible = this.items.slice(0, MAX_VISIBLE);
    // Se insertan de atrás hacia delante para que la primera quede encima.
    for (let i = visible.length - 1; i >= 0; i--) {
      const el = this.renderCard(visible[i]);
      el.dataset.depth = String(i);
      if (i === 0) {
        if (animate) el.classList.add('entering');
        this.bind(el);
      }
      this.container.append(el);
    }
  }

  bind(el) {
    el.addEventListener('pointerdown', (e) => {
      if (this.busy || (e.pointerType === 'mouse' && e.button !== 0)) return;
      if (e.target.closest('a, button')) return;
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* algunos navegadores/eventos sintéticos no lo permiten: seguimos sin captura */
      }
      el.classList.add('dragging');
      el.classList.remove('entering');
      this.drag = { el, id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0, t0: performance.now(), lastX: e.clientX, lastT: performance.now(), vx: 0 };
    });
    el.addEventListener('pointermove', (e) => {
      const d = this.drag;
      if (!d || d.id !== e.pointerId) return;
      const now = performance.now();
      d.vx = (e.clientX - d.lastX) / Math.max(1, now - d.lastT);
      d.lastX = e.clientX;
      d.lastT = now;
      d.dx = e.clientX - d.x0;
      d.dy = e.clientY - d.y0;
      this.paint(el, d.dx, d.dy);
    });
    const end = (e) => {
      const d = this.drag;
      if (!d || d.id !== e.pointerId) return;
      this.drag = null;
      el.classList.remove('dragging');
      const threshold = Math.min(140, el.offsetWidth * 0.3);
      const flick = Math.abs(d.vx) > 0.6 && Math.abs(d.dx) > 40;
      if (Math.abs(d.dx) > threshold || flick) {
        this.fly(d.dx > 0, d.dy);
      } else {
        el.style.transform = '';
        this.paint(el, 0, 0, true);
      }
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }

  paint(el, dx, dy, reset = false) {
    if (!reset) el.style.transform = `translate(${dx}px, ${dy * 0.35}px) rotate(${dx * 0.06}deg)`;
    const like = el.querySelector('.stamp-like');
    const nope = el.querySelector('.stamp-nope');
    const p = Math.min(1, Math.abs(dx) / 110);
    if (like) like.style.opacity = dx > 0 ? String(p) : '0';
    if (nope) nope.style.opacity = dx < 0 ? String(p) : '0';
    // La carta de detrás "sube" a medida que arrastras.
    const next = this.container.querySelector('.card[data-depth="1"]');
    if (next) {
      const k = reset ? 0 : Math.min(1, Math.abs(dx) / 160);
      next.style.transform = `translateY(${14 - 14 * k}px) scale(${0.95 + 0.05 * k})`;
    }
  }

  /** Lanza la carta superior (por gesto, botón o teclado). */
  swipe(liked) {
    if (this.busy || !this.top) return false;
    const el = this.container.querySelector('.card[data-depth="0"]');
    if (!el) return false;
    el.classList.remove('entering');
    this.paint(el, liked ? 120 : -120, 0);
    this.fly(liked, 0);
    return true;
  }

  fly(liked, dy) {
    const el = this.container.querySelector('.card[data-depth="0"]');
    const item = this.items[0];
    if (!el || !item) return;
    this.busy = true;
    const w = window.innerWidth;
    el.style.transition = 'transform 0.42s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.42s';
    el.style.transform = `translate(${liked ? w * 1.2 : -w * 1.2}px, ${dy * 0.5 + 40}px) rotate(${liked ? 28 : -28}deg)`;
    el.style.opacity = '0.2';
    this.onSwipe(item, liked);
    setTimeout(() => {
      this.items.shift();
      this.busy = false;
      this.render(false);
      this.onSettled();
    }, 300);
  }
}
