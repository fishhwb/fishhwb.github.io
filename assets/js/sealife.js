// Jellyfish and lanternfish: the artwork and where they swim.
import { $, el, rand, reducedMotion, lowPower } from './util.js';

// Gradients both creatures share, added to the page once.
const DEFS = `<svg width="0" height="0" aria-hidden="true" style="position:absolute">
  <defs>
  <radialGradient id="sea-jelly" cx=".42" cy=".24" r=".85"><stop offset="0" stop-color="#fff0f8" stop-opacity=".95"/><stop offset=".32" stop-color="#ffb9e2" stop-opacity=".8"/><stop offset=".62" stop-color="#ff6fc0" stop-opacity=".58"/><stop offset=".86" stop-color="#b45cff" stop-opacity=".42"/><stop offset="1" stop-color="#6d3df0" stop-opacity=".3"/></radialGradient>
  <radialGradient id="sea-jelly-core" cx=".5" cy=".42" r=".5"><stop offset="0" stop-color="#fff7ad" stop-opacity=".9"/><stop offset=".55" stop-color="#ff9ad5" stop-opacity=".55"/><stop offset="1" stop-color="#ff5fb4" stop-opacity="0"/></radialGradient>
  <linearGradient id="sea-lantern" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3d6b96"/><stop offset=".34" stop-color="#234a6e"/><stop offset=".68" stop-color="#142f4c"/><stop offset="1" stop-color="#081627"/></linearGradient>
  <linearGradient id="sea-belly" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe8ff" stop-opacity="0"/><stop offset="1" stop-color="#9fd8ff" stop-opacity=".34"/></linearGradient>
  <linearGradient id="sea-sheen" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9fd8ff" stop-opacity="0"/><stop offset=".5" stop-color="#bfe8ff" stop-opacity=".45"/><stop offset="1" stop-color="#9fd8ff" stop-opacity="0"/></linearGradient>
  </defs>
</svg>`;

const JELLY = `
  <svg viewBox="0 0 100 160">
  <g class="tentacles" fill="none" stroke-linecap="round">
  <path d="M18 56c-6 20 8 34 0 56s6 30 2 44" stroke="#ffc6e6" stroke-width="1.3" opacity=".7"/>
  <path d="M82 56c6 20-8 34 0 56s-6 30-2 44" stroke="#ffc6e6" stroke-width="1.3" opacity=".7"/>
  <path d="M30 60c-4 18 6 30 0 50s4 26 0 40" stroke="#ffc6e6" stroke-width="1.2" opacity=".6"/>
  <path d="M70 60c4 18-6 30 0 50s-4 26 0 40" stroke="#ffc6e6" stroke-width="1.2" opacity=".6"/>
  <path d="M42 58c-8 12 6 18-2 30s8 18 0 30 4 14 0 22" stroke="#ff8fce" stroke-width="5" opacity=".55"/>
  <path d="M58 58c8 12-6 18 2 30s-8 18 0 30-4 14 0 22" stroke="#ff8fce" stroke-width="5" opacity=".55"/>
  <path d="M50 58c-6 16 6 26 0 44s4 20 0 30" stroke="#ffd6ef" stroke-width="3" opacity=".6"/>
  </g>
  <g class="bell">
  <path d="M8 54C8 20 28 6 50 6s42 14 42 48c-6 4-12 0-18 4-6 3-12-2-18 2-6-4-12 1-18-2-6-4-12 0-18-4-6 4-10 0-12 0z" fill="url(#sea-jelly)" stroke="#ffb3dd" stroke-width="2" stroke-linejoin="round"/>
  <ellipse cx="50" cy="36" rx="25" ry="21" fill="url(#sea-jelly-core)"/>
  <path d="M34 34c0-8 6-12 10-8s0 12-4 14-6 0-6-6zM56 26c4-6 12-4 12 2s-6 10-10 8-4-6-2-10z" fill="#ff5fb4" opacity=".55"/>
  <path d="M14 50c10 7 22 3 36 3s26 4 36-3" fill="none" stroke="#ffe3f4" stroke-width="2.4" stroke-linecap="round" opacity=".75"/>
  <path d="M28 16c-7 8-10 18-9 30M72 16c7 8 10 18 9 30M50 10c-3 12-3 26 0 42" fill="none" stroke="#ffd6ef" stroke-width="1.3" opacity=".45"/>
  <path d="M22 30c4-12 14-18 24-18" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".55"/>
  <circle cx="66" cy="18" r="2" fill="#fff" opacity=".6"/><circle cx="74" cy="28" r="1.4" fill="#fff" opacity=".5"/><circle cx="28" cy="44" r="1.6" fill="#fff" opacity=".45"/>
  </g></svg>`;

export const LANTERN = `
  <svg viewBox="0 0 110 50">
  <g class="tail"><path d="M24 25L5 9c5 10 5 22 0 32z" fill="url(#sea-lantern)" stroke="#5f7d9c" stroke-width="1.5" stroke-linejoin="round"/></g>
  <path d="M50 13l8-10c2 4 8 7 14 8z" fill="#132741" stroke="#5f7d9c" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M22 25C30 10 70 6 94 14c10 4 14 8 14 12-2 6-10 10-20 12-24 6-56 2-66-13z" fill="url(#sea-lantern)" stroke="#5f7d9c" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M30 20c16-8 44-10 62-4" fill="none" stroke="url(#sea-sheen)" stroke-width="4" stroke-linecap="round"/>
  <path d="M24 27c18 10 58 12 82 1-8 8-24 13-42 12S30 35 24 27z" fill="url(#sea-belly)"/>
  <g fill="none" stroke="#8fb0cc" stroke-width="1" opacity=".38"><path d="M42 16c4 6 4 13 0 20M54 14c4 7 4 15 0 23M66 14c4 7 4 15 0 23M78 16c3 6 3 12 0 18"/></g>
  <path d="M86 15c5 6 5 14 0 21" fill="none" stroke="#bfe8ff" stroke-width="1.6" opacity=".65"/>
  <path class="fin" d="M74 28c-4 6-10 8-14 6 3-4 8-7 14-6z" fill="#1d3550" stroke="#5f7d9c" stroke-width="1.2"/>
  <g class="lights" fill="#7ff6ff"><circle cx="36" cy="32" r="1.8"/><circle cx="44" cy="34" r="1.8"/><circle cx="52" cy="35" r="1.8"/><circle cx="60" cy="35.5" r="1.8"/><circle cx="68" cy="35" r="1.8"/><circle cx="76" cy="34" r="1.8"/><circle cx="84" cy="32.5" r="1.8"/><circle cx="46" cy="27" r="1.2" opacity=".7"/><circle cx="58" cy="27.5" r="1.2" opacity=".7"/><circle cx="70" cy="27" r="1.2" opacity=".7"/></g>
  <circle cx="95" cy="21" r="6.5" fill="#0a1320" stroke="#8fb0cc" stroke-width="1.5"/><circle cx="96" cy="21" r="3.6" fill="#1b3a57"/><circle cx="97.5" cy="19.5" r="1.4" fill="#bff8ff"/>
  <path d="M104 28c-2 1-4 1-6 0" fill="none" stroke="#8fb0cc" stroke-width="1.2" stroke-linecap="round"/>
  </svg>`;

// who lives where: [selector, jellyfish, schools of lanternfish]
const TANKS = [
  ['#videos', 3, 0],
  ['#music', 4, 0],
  ['#shop', 1, 2],
  ['#projects', 0, 4],
  ['#updates', 1, 2],
  ['.abyss', 3, 1],
];

// distance: 0 is right up against the glass, 1 is far off in the murk
function place(node, distance, top) {
  node.style.top = `${top}%`;
  node.style.setProperty('--fade', (1 - distance * 0.65).toFixed(2));
  if (distance > 0.55) node.classList.add('far');
}

function jelly(slot) {
  const node = el('div', 'critter jelly');
  const distance = Math.random();
  place(node, distance, slot + rand(0, 14));
  node.innerHTML = JELLY;
  node.style.setProperty('--size', `${Math.round(135 - distance * 85)}px`);
  node.style.setProperty('--beat', `${rand(3.4, 5.2).toFixed(2)}s`);
  node.style.setProperty('--climb', `${Math.round(rand(-160, -40))}px`);
  node.style.animationDuration = `${Math.round(60 + distance * 60)}s`;
  node.style.animationDelay = `${Math.round(rand(-120, 0))}s`;
  if (Math.random() < 0.5) node.classList.add('back');
  return node;
}

function lanternfish(size) {
  const fish = el('div', 'lantern');
  fish.innerHTML = LANTERN;
  fish.style.setProperty('--size', `${Math.round(size)}px`);
  fish.style.setProperty('--beat', `${rand(0.7, 1.1).toFixed(2)}s`);
  return fish;
}

function school(slot) {
  const node = el('div', 'critter school');
  const distance = Math.random();
  place(node, distance, slot + rand(0, 10));
  const count = lowPower ? 3 : Math.round(rand(4, 7));
  for (let i = 0; i < count; i++) {
    const fish = lanternfish((78 - distance * 44) * rand(0.8, 1.15));
    // loose arrow, leader at the front
    fish.style.left = `${Math.round(-i * rand(26, 40))}px`;
    fish.style.top = `${Math.round((i % 2 ? 1 : -1) * i * rand(9, 17))}px`;
    fish.style.animationDelay = `${rand(-4, 0).toFixed(2)}s`;
    node.append(fish);
  }
  node.style.setProperty('--climb', `${Math.round(rand(-70, 70))}px`);
  node.style.animationDuration = `${Math.round(30 + distance * 30)}s`;
  node.style.animationDelay = `${Math.round(rand(-60, 0))}s`;
  if (Math.random() < 0.5) node.classList.add('back');
  return node;
}

// A one-off rush of fish across the whole screen (see secrets.js).
export function swarm() {
  const layer = el('div', 'swarm');
  layer.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 24; i++) {
    const fish = el('div', 'critter');
    fish.append(lanternfish(rand(42, 78)));
    fish.style.top = `${rand(0, 92)}%`;
    fish.style.animationDuration = `${rand(2.5, 4.5)}s`;
    fish.style.animationDelay = `${rand(0, 1.5)}s`;
    layer.append(fish);
  }
  document.body.append(layer);
  setTimeout(() => layer.remove(), 6500);
}

export function initSeaLife() {
  document.body.insertAdjacentHTML('beforeend', DEFS);
  if (reducedMotion) return;

  // tanks you can't see stop animating
  const observer = new IntersectionObserver((entries) => {
    for (const { isIntersecting, target } of entries) target.classList.toggle('is-resting', !isIntersecting);
  }, { rootMargin: '120px' });

  for (const [selector, jellies, schools] of TANKS) {
    const home = $(selector);
    if (!home) continue;
    const tank = el('div', 'critters is-resting');
    tank.setAttribute('aria-hidden', 'true');
    const total = jellies + schools;
    // spread them down the section so they don't all bunch up
    for (let i = 0; i < total; i++) {
      const slot = 6 + (i / total) * 80;
      tank.append(i < jellies ? jelly(slot) : school(slot));
    }
    home.prepend(tank);
    observer.observe(tank);
  }
}
