// Shop cards from assets/shop.json, which a GitHub workflow builds from the
// Booth and Jinxxy shops. One card per product, one button per shop.
import { $, el, externalLink, getJSON, lazyImage } from './util.js';

const SHOPS = { jinxxy: 'Jinxxy', booth: 'Booth' };

// If one shop's picture won't load, try the other shop's.
function productImage(images) {
  const img = lazyImage(images[0], 'shop-image');
  img.referrerPolicy = 'no-referrer';
  let next = 1;
  img.addEventListener('error', () => {
    if (next < images.length) img.src = images[next++];
    else img.remove();
  });
  return img;
}

function productCard(product) {
  const links = Object.keys(SHOPS).filter((shop) => product.shops[shop]);
  const buttons = el('div', 'shop-buttons');
  for (const shop of links) {
    const { url, price } = product.shops[shop];
    const button = externalLink('', url, shop);
    button.setAttribute('aria-label', `${product.name} on ${SHOPS[shop]}, ${price}`);
    button.append(el('span', '', SHOPS[shop]), el('b', '', price));
    buttons.append(button);
  }

  const body = el('div', 'shop-body');
  body.append(el('h3', '', product.name), el('p', '', product.summary), buttons);

  const media = el('div', 'shop-media');
  const images = links.map((shop) => product.shops[shop].image).filter(Boolean);
  if (images.length) media.append(productImage(images));

  const card = el('article', 'shop-card');
  card.append(media, body);
  return card;
}

export async function initShop() {
  const grid = $('#shop .shop-grid');
  if (!grid) return;
  const { products } = await getJSON('assets/shop.json');
  // if this fails, the links to both shops in the section heading still work
  if (products.length) grid.replaceChildren(...products.map(productCard));
}
