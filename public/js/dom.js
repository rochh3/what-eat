// Utilidades de DOM. Todo el texto entra con textContent / nodos de texto: nada de innerHTML con datos.

const SVG_NS = 'http://www.w3.org/2000/svg';

export function h(tag, props, ...children) {
  const el = document.createElement(tag);
  if (props) {
    for (const [key, value] of Object.entries(props)) {
      if (value == null || value === false) continue;
      if (key === 'class') el.className = value;
      else if (key === 'dataset') Object.assign(el.dataset, value);
      else if (key === 'style') {
        for (const [prop, v] of Object.entries(value)) el.style.setProperty(prop, v);
      } else if (key.startsWith('on') && typeof value === 'function') {
        el.addEventListener(key.slice(2).toLowerCase(), value);
      } else if (key in el && typeof value !== 'string') {
        el[key] = value;
      } else {
        el.setAttribute(key, value === true ? '' : value);
      }
    }
  }
  append(el, children);
  return el;
}

function append(el, children) {
  for (const child of children) {
    if (child == null || child === false) continue;
    if (Array.isArray(child)) append(el, child);
    else el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
}

export function icon(name, cls = '') {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', `icon ${cls}`.trim());
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(SVG_NS, 'use');
  use.setAttribute('href', `#i-${name}`);
  svg.append(use);
  return svg;
}

export function initials(name) {
  const parts = String(name).trim().split(/\s+/);
  const first = (w) => Array.from(w)[0] || '';
  const chars = parts.length > 1 ? first(parts[0]) + first(parts[1]) : first(parts[0]);
  return chars.toUpperCase();
}

export function avatar(player, size = '') {
  return h('span', {
    class: `avatar ${size ? `avatar-${size}` : ''} ${player.connected === false ? 'is-off' : ''}`,
    style: { '--c': player.color },
    title: player.name,
  }, initials(player.name));
}

export function formatKm(km) {
  if (km == null) return null;
  if (km < 1) return `${Math.round((km * 1000) / 10) * 10} m`;
  return `${km.toFixed(km < 10 ? 1 : 0).replace('.', ',')} km`;
}

/** Imagen con plan B: si la foto no carga se ve el emoji de la categoría sobre degradado. */
export function photo(src, emoji, alt = '') {
  const fallback = h('div', { class: 'fallback', hidden: true }, emoji);
  const img = h('img', { src, alt, loading: 'lazy', decoding: 'async', draggable: false });
  img.addEventListener('error', () => {
    img.remove();
    fallback.hidden = false;
  });
  return [img, fallback];
}

export function haptic(pattern = 12) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* no disponible */
  }
}

const toastsEl = () => document.getElementById('toasts');

export function toast(message, { type = 'info', ms = 3200, iconName } = {}) {
  const el = h('div', { class: `toast ${type}`, role: type === 'error' ? 'alert' : 'status' },
    icon(iconName || (type === 'error' ? 'info' : 'sparkles')),
    h('span', null, message));
  toastsEl().append(el);
  setTimeout(() => {
    el.classList.add('out');
    el.addEventListener('animationend', () => el.remove(), { once: true });
  }, ms);
}

export const storage = {
  get(key, fallback = null, area = 'local') {
    try {
      const raw = (area === 'session' ? sessionStorage : localStorage).getItem(key);
      return raw == null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  },
  set(key, value, area = 'local') {
    try {
      (area === 'session' ? sessionStorage : localStorage).setItem(key, JSON.stringify(value));
    } catch {
      /* modo privado o almacenamiento bloqueado */
    }
  },
  remove(key, area = 'local') {
    try {
      (area === 'session' ? sessionStorage : localStorage).removeItem(key);
    } catch {
      /* idem */
    }
  },
};
