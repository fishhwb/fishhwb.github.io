// Homepage checks: files line up, effects stay optional, the dive has no seams.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

const index = read('index.html');
const css = read('assets/ocean.css');
const scripts = Object.fromEntries(fs.readdirSync(path.join(root, 'assets/js')).map((file) => [file, read('assets/js/' + file)]));

// Every local file the page and its modules ask for exists.
for (const [, file] of index.matchAll(/(?:href|src)="((?:assets|[\w-]+\/)[^"#?]*)"/g)) {
  assert(fs.existsSync(path.join(root, file)), `index.html links to missing ${file}`);
}
for (const [name, source] of Object.entries(scripts)) {
  for (const [, file] of source.matchAll(/from '(\.[^']+)'/g)) {
    assert(fs.existsSync(path.join(root, 'assets/js', file)), `${name} imports missing ${file}`);
  }
}
const order = ['style.css', 'home.css', 'ocean.css'].map((file) => index.indexOf('assets/' + file));
assert(order[0] > 0 && order[0] < order[1] && order[1] < order[2], 'stylesheets load base, home, ocean');

// Effects respect people's settings and hardware.
assert(css.includes('prefers-reduced-motion:reduce'), 'css honours reduced motion');
assert(/reducedMotion \|\| lowPower/.test(scripts['ocean.js']), 'no WebGL water for reduced motion or low power');
assert(scripts['ocean.js'].includes('visibilitychange'), 'water stops in hidden tabs');
assert(scripts['ocean.js'].includes('webglcontextlost'), 'losing WebGL falls back to css');
assert(scripts['sealife.js'].includes('if (reducedMotion) return'), 'no swimming with reduced motion');
assert(css.includes('.is-resting') && scripts['sealife.js'].includes('is-resting'), 'off-screen sea life pauses');
assert(scripts['effects.js'].includes('MAX_BUBBLES'), 'click bubbles are capped');
assert(scripts['effects.js'].includes('observerWorks'), 'reveal has a force-visible safety net');
assert(index.indexOf('class="ocean"') > index.indexOf('</footer>'), 'canvas comes after the sections it paints over');

// Each band starts on the colour the previous one ended on.
const bands = ['.surface', '#stream', '.zone-1', '#videos', '#music', '#shop', '.zone-2', '#projects', '#updates', '.abyss', '#guestbook'];
let previous = null;
for (const band of bands) {
  const rule = css.match(new RegExp('^' + band.replace('.', '\\.') + '\\{background:linear-gradient\\(180deg in oklab,(.*)\\)\\}$', 'm'));
  assert(rule, `${band} has an oklab dive gradient`);
  const colours = rule[1].match(/#[0-9a-f]{6}/g);
  if (previous) assert.equal(colours[0], previous, `${band} starts where the band above ended`);
  previous = colours.at(-1);
}

// Old deep links keep working.
for (const id of ['projects', 'tools', 'worlds', 'code', 'models', 'updates', 'devlog', 'discord', 'music', 'shop', 'videos', 'stream']) {
  assert(index.includes(`id="${id}"`), `#${id} still exists`);
}

// The shop data is sane, so a broken sync can't publish odd links.
const shop = JSON.parse(read('assets/shop.json'));
assert(shop.products.length > 0, 'shop has products');
for (const { name, shops } of shop.products) {
  assert(name && Object.keys(shops).length, 'every product has a name and a shop');
  if (shops.booth) assert(shops.booth.url.startsWith('https://fishhwb.booth.pm/items/'), `${name} links to the Booth shop`);
  if (shops.jinxxy) assert(shops.jinxxy.url.startsWith('https://jinxxy.com/OurFishOverlord/'), `${name} links to the Jinxxy shop`);
}

console.log('FISH HWB homepage checks passed.');
