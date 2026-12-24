// Page effects made from ordinary elements: scroll reveal, card light and tilt,
// and bubbles where you click. The water itself is in ocean.js.
import { $$, el, lowPower, rand, reducedMotion } from './util.js';

const REVEAL = '.sec-head, .discipline, .project-card, .world-card, .shop-card, .gallery-item, ' +
  '.artist, .patreon, .post, .crew > div, .facts div, .zone span';
const LIT = '.discipline, .project-card, .world-card, .shop-card, .gallery-item, .artist, .patreon';
const MAX_BUBBLES = 26;

function pauseWhenHidden() {
  const sync = () => document.body.classList.toggle('is-hidden-tab', document.hidden);
  document.addEventListener('visibilitychange', sync);
  sync();
}

function revealOnScroll() {
  let observerWorks = false;
  const observer = new IntersectionObserver((entries) => {
    observerWorks = true;
    // things that arrive together come in one after another
    entries.filter((entry) => entry.isIntersecting).forEach(({ target }, i) => {
      target.style.setProperty('--reveal-delay', `${Math.min(i, 6) * 70}ms`);
      target.classList.add('is-visible');
      observer.unobserve(target);
      // hand the element back to its own transitions once it has landed
      setTimeout(() => target.classList.remove('reveal', 'is-visible'), 1500);
    });
  }, { threshold: 0.1, rootMargin: '0px 0px -6% 0px' });

  const watch = (scope) => {
    const nodes = $$(REVEAL, scope);
    if (scope.matches?.(REVEAL)) nodes.push(scope);
    nodes.forEach((node) => {
      node.classList.add('reveal');
      observer.observe(node);
    });
  };
  watch(document);

  // project, world, gallery and dev log cards turn up after their data loads
  new MutationObserver((mutations) => {
    for (const { addedNodes } of mutations) {
      for (const node of addedNodes) if (node.nodeType === 1) watch(node);
    }
  }).observe(document.querySelector('main'), { childList: true, subtree: true });

  // nothing may stay hidden behind an observer that never fires
  setTimeout(() => {
    if (!observerWorks) $$('.reveal').forEach((node) => node.classList.add('is-visible'));
  }, 2200);
}

function lightCards() {
  let card = null;
  let pointer = null;
  let queued = false;

  function paint() {
    queued = false;
    if (!card) return;
    const box = card.getBoundingClientRect();
    const x = (pointer.clientX - box.left) / box.width;
    const y = (pointer.clientY - box.top) / box.height;
    card.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
    card.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
    if (card.classList.contains('discipline')) {
      card.style.setProperty('--ry', `${((x - 0.5) * 10).toFixed(2)}deg`);
      card.style.setProperty('--rx', `${((0.5 - y) * 10).toFixed(2)}deg`);
    }
  }

  document.addEventListener('pointermove', (event) => {
    const next = event.target.closest?.(LIT) || null;
    if (card && card !== next) {
      card.style.removeProperty('--rx');
      card.style.removeProperty('--ry');
    }
    card = next;
    pointer = event;
    if (!card || queued) return;
    queued = true;
    requestAnimationFrame(paint);
  }, { passive: true });
}

function bubbles() {
  let alive = 0;

  function temporary(className, x, y) {
    const node = el('span', className);
    node.setAttribute('aria-hidden', 'true');
    node.style.left = `${x}px`;
    node.style.top = `${y}px`;
    node.addEventListener('animationend', () => node.remove());
    return node;
  }

  function bubble(x, y, size) {
    if (alive >= MAX_BUBBLES) return;
    alive++;
    const node = temporary('click-bubble', x + rand(-18, 18), y + rand(-10, 10));
    node.style.setProperty('--size', `${size.toFixed(0)}px`);
    node.style.setProperty('--sway', `${rand(-34, 34).toFixed(0)}px`);
    node.style.setProperty('--climb', `${rand(110, 260).toFixed(0)}px`);
    node.style.setProperty('--rise', `${rand(1.3, 2.3).toFixed(2)}s`);
    node.addEventListener('animationend', () => { alive--; });
    document.body.append(node);
  }

  document.addEventListener('pointerdown', ({ clientX, clientY, target }) => {
    if (target.closest('input, textarea, select, canvas')) return;
    document.body.append(temporary('click-ripple', clientX, clientY));
    for (let i = 0; i < 8; i++) bubble(clientX, clientY, rand(7, 30));
  }, { passive: true });
}

export function initEffects() {
  pauseWhenHidden();
  if (reducedMotion) return;
  document.documentElement.classList.add('can-reveal');
  revealOnScroll();
  if (lowPower) return;
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) lightCards();
  bubbles();
}
