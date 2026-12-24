// The dive: turns scroll position into a depth in metres.
//
// Elements with data-depth pin a depth to their top edge, everything between two
// pins is interpolated. Fires a 'depth' event on window with
// {depth, zone, bottom, view: [top, middle, bottom of the viewport]}.
import { $, $$ } from './util.js';

export const MAX_DEPTH = 4500;

let pins = [];

function measure() {
  pins = $$('[data-depth]')
    .filter((node) => node.offsetParent !== null)
    .map((node) => [node.getBoundingClientRect().top + scrollY, Number(node.dataset.depth)]);
  pins.push([document.documentElement.scrollHeight, MAX_DEPTH]);
}

function depthAt(y) {
  for (let i = 1; i < pins.length; i++) {
    if (y >= pins[i][0]) continue;
    const [fromY, fromDepth] = pins[i - 1];
    const [toY, toDepth] = pins[i];
    return fromDepth + (toDepth - fromDepth) * Math.max(0, (y - fromY) / (toY - fromY));
  }
  return MAX_DEPTH;
}

function zoneFor(depth) {
  if (depth < 200) return 'sunlight zone';
  if (depth < 1000) return 'twilight zone';
  if (depth < 4000) return 'midnight zone';
  return 'the abyss';
}

export function initDive() {
  const head = $('.site-head');
  const bar = $('.divebar');
  const vignette = $('.vignette');
  const ticker = $('.dev-ticker');
  const lines = ticker ? $$('[data-ticker]', ticker) : [];

  function update() {
    const bottom = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
    const depth = bottom ? MAX_DEPTH : Math.round(depthAt(scrollY + innerHeight * 0.4));
    const zone = zoneFor(depth);
    const ratio = depth / MAX_DEPTH;

    window.fishDepth = depth;
    head.classList.toggle('deep', depth >= 200);
    bar.style.transform = `scaleX(${ratio.toFixed(4)})`;
    vignette.style.opacity = ratio.toFixed(3);

    if (ticker) {
      const key = depth < 50 ? 'surface' : zone.replace(/^the /, '').replace(/ zone$/, '');
      lines.forEach((line) => { line.hidden = line.dataset.ticker !== key; });
      ticker.classList.toggle('surface-mode', depth < 200);
      ticker.classList.toggle('is-away', scrollY + innerHeight > document.documentElement.scrollHeight - 200); // don't sit on the footer
    }

    const view = [0, 0.5, 1].map((part) => depthAt(scrollY + innerHeight * part));
    dispatchEvent(new CustomEvent('depth', { detail: { depth, zone, bottom, view } }));
  }

  let queued = false;
  addEventListener('scroll', () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; update(); });
  }, { passive: true });

  const refresh = () => { measure(); update(); };
  addEventListener('resize', refresh);
  addEventListener('load', refresh);
  new ResizeObserver(refresh).observe(document.body);
  refresh();
}
