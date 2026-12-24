// Dev log posts, copied from Patreon into assets/devlog.json by a GitHub workflow.
import { $, el, externalLink, formatDate, getJSON } from './util.js';

const PAGE_SIZE = 5;

function readMoreLabel(post) {
  if (!/patreon\.com/.test(post.link)) return 'read more ↗';
  return post.locked ? 'unlock it on patreon ↗' : 'read it on patreon ↗';
}

function postItem(post) {
  const time = el('time', '', formatDate(post.date + 'T12:00:00') || post.date);
  time.dateTime = post.date;
  const meta = el('div', 'post-meta');
  meta.append(time);
  if (post.tag) meta.append(el('span', 'tag', post.tag));
  if (post.locked) meta.append(el('span', 'tag locked', 'patrons only'));

  const item = el('li', 'post');
  item.append(meta, el('h3', '', post.title));
  if (post.text) item.append(el('p', '', post.text));
  if (/^https?:\/\//.test(post.link || '')) item.append(externalLink(readMoreLabel(post), post.link, 'more'));
  return item;
}

export async function initDevlog() {
  const host = $('.devlog');
  if (!host) return;
  const data = await getJSON('assets/devlog.json');

  if (/^https:\/\/(www\.)?patreon\.com\//.test(data.patreon || '')) {
    const join = $('.patreon-link', host);
    join.href = data.patreon;
    join.hidden = false;
    $('.patreon-soon', host).hidden = true;
  }

  const posts = (data.posts || [])
    .filter((post) => post && post.title)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
  if (!posts.length) {
    $('.posts-empty', host).hidden = false;
    return;
  }

  const list = $('.posts', host);
  const more = $('.posts-more', host);
  const tagBar = $('.log-tags', host);
  let tag = 'all';
  let showAll = false;

  function draw() {
    const matching = posts.filter((post) => tag === 'all' || post.tag === tag);
    list.replaceChildren(...matching.slice(0, showAll ? undefined : PAGE_SIZE).map(postItem));
    more.hidden = showAll || matching.length <= PAGE_SIZE;
  }

  const tags = [...new Set(posts.map((post) => post.tag).filter(Boolean))];
  if (tags.length > 1) {
    tagBar.append(...['all', ...tags].map((name) => {
      const button = el('button', '', name);
      button.type = 'button';
      button.setAttribute('aria-pressed', String(name === tag));
      button.addEventListener('click', () => {
        tag = name;
        for (const other of tagBar.children) other.setAttribute('aria-pressed', String(other === button));
        draw();
      });
      return button;
    }));
  }
  more.addEventListener('click', () => { showAll = true; draw(); });

  draw();
  dispatchEvent(new CustomEvent('devlog', { detail: posts[0] }));
}
