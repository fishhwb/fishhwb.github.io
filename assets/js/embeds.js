// Twitch, YouTube, Spotify and Discord frames load when you get near them.
import { $$ } from './util.js';

export function initEmbeds() {
  const observer = new IntersectionObserver((entries) => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      target.src = target.dataset.src;
      target.removeAttribute('data-src');
    }
  }, { rootMargin: '900px 0px' });

  $$('iframe[data-src]').forEach((frame) => observer.observe(frame));
}
