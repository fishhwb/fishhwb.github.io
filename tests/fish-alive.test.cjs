// The alive visual layer must stay lightweight and optional: loaded by the
// homepage, guarded for reduced-motion / hidden tabs / low-power devices,
// and never able to strand content invisible behind a failed observer.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'assets/fish-alive.css'), 'utf8');
const js = fs.readFileSync(path.join(root, 'assets/fish-alive.js'), 'utf8');

assert(index.includes('assets/fish-alive.css'), 'index loads fish-alive.css');
assert(index.includes('assets/fish-alive.js'), 'index loads fish-alive.js');
assert(index.indexOf('site-v3.css') < index.indexOf('fish-alive.css'),
  'alive layer loads after v3 so its effects win');

assert(css.includes('prefers-reduced-motion:reduce'), 'css honours reduced motion');
assert(js.includes('prefers-reduced-motion: reduce'), 'js honours reduced motion');
assert(css.includes('alive-hidden') && js.includes('visibilitychange'),
  'ambient motion pauses while hidden');
assert(css.includes('alive-lite') && js.includes('hardwareConcurrency'),
  'low-power devices get the lite layer');
assert(js.includes('pointer: fine'), 'pointer effects are fine-pointer only');
assert(js.includes('MAX_BUBBLES'), 'click bubbles are capped');
assert(js.includes('is-visible') && js.includes('2200'),
  'reveal has a force-visible safety net');
assert(!js.includes('createElement("canvas")') && !js.includes('getContext'),
  'no canvas particle loop');

// The dive gradient is one seamless chain: each band starts where the
// previous band ended, paper → shallows → blue → black.
const chain = [
  ['.surface', '#f3efe6', '#dff0ea'],
  ['#stream', '#dff0ea', '#b9dfdc'],
  ['.zone-1', '#b9dfdc', '#2b7c95'],
  ['#videos', '#2b7c95', '#1d5f7c'],
  ['#music', '#1d5f7c', '#14476a'],
  ['.zone-2', '#14476a', '#0b3151'],
  ['#projects', '#0b3151', '#071b31'],
  ['#devlog', '#071b31', '#051423'],
  ['.abyss', '#051423', '#040d1c'],
  ['#discord', '#040d1c', '#02060e'],
];
for (const [selector, from, to] of chain) {
  const block = css.slice(css.indexOf(selector + '{'), css.indexOf('}', css.indexOf(selector + '{')));
  assert(block.includes(from) && block.includes(to),
    `${selector} gradient runs ${from} → ${to}`);
}

// No visible depth metre — but the depth event stays, because the sea life,
// header theme and alive vignette/dive bar all listen to it.
assert(!index.includes('class="gauge"'), 'depth metre markup removed');
assert(!index.includes('id="depth"'), 'depth readout removed');
assert(index.includes("CustomEvent('depth'"), 'depth event still dispatched');
assert(index.includes('window.fishDepth'), 'fishDepth still published');

console.log('FISH HWB alive-layer checks passed.');
