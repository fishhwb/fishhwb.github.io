// Builds assets/shop.json from the public Booth and Jinxxy shops.
//
// The same product on both shops becomes one card with two buttons. They're
// matched by name first, then by description, so different titles still pair up.
// If that ever gets one wrong, add the pair to assets/shop-overrides.json.
//
// If a shop can't be read, its last known products are kept instead of vanishing.
import { readFile, writeFile } from 'node:fs/promises';

const BOOTH_SHOP = 'https://fishhwb.booth.pm';
const JINXXY_USER = 'OurFishOverlord';
const JINXXY_SHOP = `https://jinxxy.com/${JINXXY_USER}`;
const OUT = 'assets/shop.json';
const OVERRIDES = 'assets/shop-overrides.json';
const MAX_PAGES = 10;

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function get(url) {
  await pause(700); // no rush, be polite
  const response = await fetch(url, {
    headers: { 'User-Agent': 'FISHHWB-Website/2.4 (+https://fishhwb.github.io/)' },
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw new Error(`${url} returned ${response.status}`);
  return response.text();
}

async function readJSON(path, fallback) {
  try { return JSON.parse(await readFile(path, 'utf8')); } catch { return fallback; }
}

const unescape = (html) => html
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

// "[VRCHAT] Visor" -> "Visor"
const cleanName = (name) => name.replace(/^\s*(\[[^\]]*\]\s*)+/, '').trim() || name.trim();
const nameKey = (name) => cleanName(name).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
const textKey = (text) => String(text || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '').slice(0, 60);

// The first bit of the English description, cut at a sentence or a word.
function summarise(text) {
  const intro = String(text || '')
    .split(/[\u3040-\u30ff\u4e00-\u9fff]/)[0]
    .split(/\n?\s*(?:Key )?Features?\s*:/i)[0]
    .replace(/[#*_`]+/g, '').replace(/\s+/g, ' ').trim();
  if (intro.length <= 150) return intro;
  const sentence = intro.slice(0, 150).match(/^.{50,}[.!?](?=\s)/);
  return sentence ? sentence[0] : intro.slice(0, 145).replace(/\s+\S*$/, '').replace(/[,;:\s]+$/, '') + '…';
}

async function readBooth() {
  const items = new Map();
  for (let page = 1; page <= MAX_PAGES; page++) {
    const html = await get(`${BOOTH_SHOP}/items?page=${page}`);
    const before = items.size;
    for (const [, json] of html.matchAll(/data-item="([^"]+)"/g)) {
      const item = JSON.parse(unescape(json));
      if (!item.is_adult && !item.is_placeholder && !item.is_end_of_sale) items.set(item.id, item);
    }
    if (items.size === before) break;
  }
  const products = [];
  for (const item of items.values()) {
    const detail = JSON.parse(await get(`https://booth.pm/en/items/${item.id}.json`));
    const amount = Number(String(detail.price).replace(/[^\d]/g, ''));
    products.push({
      id: `booth:${item.id}`,
      name: cleanName(item.name),
      description: detail.description,
      date: new Date(detail.published_at).toISOString(),
      image: item.thumbnail_image_urls?.[0] || '',
      url: item.shop_item_url,
      price: (amount ? `¥${amount.toLocaleString('en')}` : 'Free') + (/~/.test(detail.price) ? '+' : ''),
    });
  }
  return products;
}

function* walk(value) {
  if (!value || typeof value !== 'object') return;
  yield value;
  for (const child of Object.values(value)) yield* walk(child);
}

function jinxxyListings(html) {
  const data = html.match(/<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/s);
  if (!data) throw new Error('Jinxxy page layout changed: no page data');
  return [...walk(JSON.parse(data[1]))]
    .filter((node) => node.user_username === JINXXY_USER && node.service === 'jinxxy' && node.url && node.name && !node.seller_nsfw);
}

const dollars = (offer) => {
  const value = (n) => (Number(n) ? `$${Number(n).toFixed(2).replace(/\.00$/, '')}` : 'Free');
  if (offer.price != null) return value(offer.price);
  return value(offer.lowPrice) + (Number(offer.highPrice) > Number(offer.lowPrice) ? '+' : '');
};

async function readJinxxy() {
  const listings = new Map();
  for (let page = 1; page <= MAX_PAGES; page++) {
    const before = listings.size;
    for (const node of jinxxyListings(await get(`${JINXXY_SHOP}/products?page=${page}`))) listings.set(node.id, node);
    if (listings.size === before) break;
  }
  const products = [];
  for (const node of listings.values()) {
    const url = `${JINXXY_SHOP}/${node.url}`;
    const html = await get(url);
    const product = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)]
      .flatMap(([, json]) => [...walk(JSON.parse(json))]).find((entry) => entry['@type'] === 'Product');
    if (!product) throw new Error(`Jinxxy page layout changed: ${url}`);
    products.push({
      id: `jinxxy:${node.url}`,
      name: cleanName(node.name),
      description: product.description,
      date: new Date(node.created_at).toISOString(),
      image: (node.thumbnails?.[0]?.url || '').replace('/image/format=', '/image/width=512,format='),
      url,
      price: dollars([product.offers].flat()[0] || {}),
    });
  }
  return products;
}

// Read a shop, or fall back to what we already had from it.
async function shopOrPrevious(name, read, previous) {
  try {
    const products = await read();
    if (!products.length) throw new Error('no products found');
    console.log(`${name}: ${products.length} products`);
    return products;
  } catch (error) {
    console.log(`::warning::Couldn't read ${name}, keeping the previous products. ${error.message}`);
    return previous.filter((product) => product.shops[name]).map((product) => ({
      ...product, id: product.shops[name].id, description: product.match, ...product.shops[name],
    }));
  }
}

function merge(booth, jinxxy, pairs) {
  const unpaired = new Set(jinxxy);
  const take = (test) => {
    const match = [...unpaired].find(test);
    if (match) unpaired.delete(match);
    return match;
  };
  const forced = new Map(pairs.map((pair) => [`booth:${pair.booth}`, `jinxxy:${pair.jinxxy}`]));
  const partner = new Map();
  for (const item of booth) if (forced.has(item.id)) partner.set(item, take((other) => other.id === forced.get(item.id)));
  for (const item of booth) if (!partner.get(item)) partner.set(item, take((other) => nameKey(other.name) === nameKey(item.name)));
  for (const item of booth) {
    if (!partner.get(item) && textKey(item.description).length >= 30) {
      partner.set(item, take((other) => textKey(other.description) === textKey(item.description)));
    }
  }

  const shopLink = ({ id, url, price, image }) => ({ id, url, price, image });
  const card = (a, b) => {
    const main = a || b;
    const text = main.description || b?.description;
    return {
      name: main.name,
      summary: main.summary ?? summarise(text),
      date: main.date,
      match: textKey(text),
      shops: { ...(a && { booth: shopLink(a) }), ...(b && { jinxxy: shopLink(b) }) },
    };
  };
  return [...booth.map((item) => card(item, partner.get(item))), ...[...unpaired].map((item) => card(null, item))]
    .sort((a, b) => b.date.localeCompare(a.date));
}

const previous = await readJSON(OUT, { products: [] });
const overrides = await readJSON(OVERRIDES, { pairs: [] });
const booth = await shopOrPrevious('booth', readBooth, previous.products);
const jinxxy = await shopOrPrevious('jinxxy', readJinxxy, previous.products);
const products = merge(booth, jinxxy, overrides.pairs || []);

await writeFile(OUT, JSON.stringify({
  _note: 'Generated by .github/scripts/update-shop.mjs. Edits here get overwritten.',
  shops: { booth: `${BOOTH_SHOP}/`, jinxxy: `${JINXXY_SHOP}/products` },
  products,
}, null, 2) + '\n');
for (const p of products) console.log(`${p.name}: ${Object.entries(p.shops).map(([shop, s]) => `${shop} ${s.price}`).join(', ')}`);
