// VRChat worlds from assets/vrchat-worlds.json, refreshed by a GitHub workflow.
import { $, el, externalLink, formatDate, getJSON, lazyImage } from './util.js';

function copyButton(id) {
  const button = el('button', '', 'Copy world ID');
  button.type = 'button';
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(id);
      button.textContent = 'Copied';
    } catch {
      button.textContent = "Couldn't copy";
    }
    setTimeout(() => { button.textContent = 'Copy world ID'; }, 1500);
  });
  return button;
}

function worldCard(world) {
  const card = el('article', 'world-card');
  const image = world.thumbnailImageUrl || world.imageUrl;
  if (image) card.append(lazyImage(image));

  const facts = [
    world.capacity && `${world.capacity} players`,
    world.platforms && world.platforms.join(' + '),
    world.visits != null && `${Number(world.visits).toLocaleString()} visits`,
    world.favorites != null && `${Number(world.favorites).toLocaleString()} favourites`,
    world.updatedAt && `updated ${formatDate(world.updatedAt)}`,
  ];
  const meta = el('div', 'world-meta');
  meta.append(...facts.filter(Boolean).map((fact) => el('span', '', fact)));

  const url = world.url || 'https://vrchat.com/home/world/' + encodeURIComponent(world.id);
  const actions = el('div', 'world-actions');
  actions.append(externalLink('VRChat page ↗', url), copyButton(world.id));

  const body = el('div', 'world-body');
  body.append(
    el('h4', '', world.name || 'VRChat world'),
    el('p', '', world.description || 'Open this world in VRChat.'),
    meta,
    actions,
  );
  card.append(body);
  return card;
}

export async function initWorlds() {
  const host = $('.world-projects');
  if (!host) return;
  const data = await getJSON('assets/vrchat-worlds.json');
  const worlds = (data.worlds || []).filter((world) => world && world.id);
  if (!worlds.length) return;
  $('.world-grid', host).replaceChildren(...worlds.map(worldCard));
  host.hidden = false;
}
