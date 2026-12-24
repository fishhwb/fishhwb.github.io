// Things you only find by typing.
import { quip } from './buddy.js';
import { swarm } from './sealife.js';

const KONAMI = 'ArrowUp ArrowUp ArrowDown ArrowDown ArrowLeft ArrowRight ArrowLeft ArrowRight b a';

function idiot() {
  document.body.classList.remove('glitch');
  void document.body.offsetWidth; // restart the animation
  document.body.classList.add('glitch');
  setTimeout(() => document.body.classList.remove('glitch'), 700);
  quip("ID-10-T error detected. I checked the logs. It's you.");
}

export function initSecrets() {
  let keys = [];
  let typed = '';

  addEventListener('keydown', ({ key, target }) => {
    if (target.closest?.('input, textarea, select, [contenteditable]')) return;
    const single = key.length === 1;
    keys = [...keys, single ? key.toLowerCase() : key].slice(-10);
    if (keys.join(' ') === KONAMI) {
      keys = [];
      swarm();
      quip('+24 lanternfish. Cheat codes still work in 2026.');
    }
    if (!single) return;
    typed = (typed + key.toLowerCase()).slice(-8);
    if (/id-?10-?t$/.test(typed)) {
      typed = '';
      idiot();
    }
  });
}
