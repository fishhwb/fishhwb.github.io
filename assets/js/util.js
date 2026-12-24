// Small helpers shared by the homepage modules.

export const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Phones on data saver and small machines keep the CSS effects but skip WebGL
// and the pointer extras.
const connection = navigator.connection;
export const lowPower = Boolean(
  (connection && connection.saveData) ||
  (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) ||
  (navigator.deviceMemory && navigator.deviceMemory <= 4)
);

export const $ = (selector, scope = document) => scope.querySelector(selector);
export const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
export const rand = (min, max) => min + Math.random() * (max - min);

export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

export function link(text, href, className) {
  const a = el('a', className, text);
  a.href = href;
  return a;
}

export function externalLink(text, href, className) {
  const a = link(text, href, className);
  a.target = '_blank';
  a.rel = 'noopener';
  return a;
}

export function lazyImage(src, className, alt = '') {
  const img = el('img', className);
  img.loading = 'lazy';
  img.alt = alt;
  img.src = src;
  return img;
}

export async function getJSON(url) {
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response.json();
}

const dateFormat = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
export function formatDate(value) {
  const date = value ? new Date(value) : NaN;
  return isNaN(date) ? '' : dateFormat.format(date);
}

// localStorage / sessionStorage throw in some private modes.
function safeStore(name) {
  return {
    get(key) { try { return window[name].getItem(key); } catch { return null; } },
    set(key, value) { try { window[name].setItem(key, value); } catch {} },
  };
}
export const local = safeStore('localStorage');
export const session = safeStore('sessionStorage');
