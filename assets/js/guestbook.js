// giscus guestbook. Stays hidden until data-repo-id and data-category-id are
// filled in on #guestbook in index.html.
import { $, el } from './util.js';

export function initGuestbook() {
  const host = $('#guestbook');
  if (!host || !host.dataset.repoId || !host.dataset.categoryId) return;

  const script = el('script');
  Object.assign(script.dataset, {
    repo: host.dataset.repo, repoId: host.dataset.repoId,
    category: host.dataset.category, categoryId: host.dataset.categoryId,
    mapping: 'specific', term: 'Guestbook', strict: '1',
    reactionsEnabled: '1', emitMetadata: '0', inputPosition: 'top',
    theme: 'transparent_dark', lang: 'en', loading: 'lazy',
  });
  script.async = true;
  script.crossOrigin = 'anonymous';
  script.src = 'https://giscus.app/client.js';
  $('.book', host).append(script);
  host.hidden = false;
}
