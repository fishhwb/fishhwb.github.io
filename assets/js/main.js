// DedZedoffishal was here, if you are looking here you missed the ID-10-T error
// Homepage entry point. Each feature lives in its own module and starts on its
// own, so one of them breaking never takes the rest of the page down.
import { initDive } from './dive.js';
import { initEmbeds } from './embeds.js';
import { initProjects } from './projects.js';
import { initShop } from './shop.js';
import { initWorlds } from './worlds.js';
import { initGallery } from './gallery.js';
import { initDevlog } from './devlog.js';
import { initGuestbook } from './guestbook.js';
import { initSeaLife } from './sealife.js';
import { initOcean } from './ocean.js';
import { initEffects } from './effects.js';
import { initSound } from './sound.js';
import { initSecrets } from './secrets.js';
import { initBuddy } from './buddy.js';

const features = [
  initEmbeds, initSeaLife, initOcean, initEffects, initSound, initSecrets, initBuddy,
  initShop, initProjects, initWorlds, initGallery, initDevlog, initGuestbook,
  // last, so everything above hears the first depth event
  initDive,
];

for (const init of features) {
  try {
    Promise.resolve(init()).catch((error) => console.warn(init.name, error));
  } catch (error) {
    console.warn(init.name, error);
  }
}
