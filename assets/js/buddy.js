// Cube'z: the little head in the corner. Idles, blinks, and pipes up when
// there's a new video or the stream goes live.
import { $, local, reducedMotion, session } from './util.js';
import { findMorphMesh, loadHWB, restingBox } from './model.js';
import { loadProjects } from './projects.js';

const CHANNEL = 'dedzedoffishal';
const YT_ID = 'UCtcFAWZJeiEp_DOKy8U_YYg';
const LIVE_URL = 'https://decapi.me/twitch/uptime/' + CHANNEL;
const VIDEO_URL = 'https://decapi.me/youtube/latest_video?id=' + YT_ID;

const root = $('.buddy');
const head = $('.buddy-head', root);
const bubble = $('.bubble', root);
const msg = $('.bubble-msg', bubble);
const link = $('.bubble-link', bubble);

/* ---------- the head ---------- */

let react = () => {};
// sulk: 1 when he's turned his back on you. cold: 1 in the abyss.
let sulk = 0, cold = 0;

async function startHead() {
  const THREE = await import('three');
  const canvas = $('canvas', head);
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 10);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x223344, 2.2));
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(1, 2, 3);
  scene.add(key);

  const gltf = await loadHWB('assets/cubez-head.hwb', 'assets/cubez-head.hwb-key.txt');
  const model = gltf.scene;
  const mesh = findMorphMesh(model);
  const box = restingBox(THREE, model);
  const size = box.getSize(new THREE.Vector3());
  model.position.sub(box.getCenter(new THREE.Vector3()));
  camera.position.z = Math.max(size.x, size.y, size.z) * 2.8;

  const pivot = new THREE.Group();
  pivot.add(model);
  scene.add(pivot);

  // only the mouth shapes and the blink move anything on this model
  let morph = {};
  if (mesh) {
    mesh.frustumCulled = false;
    morph = Object.fromEntries(Object.entries(mesh.morphTargetDictionary)
      .filter(([name]) => /^Mouth |^Eyes Closed$/.test(name)));
  }

  // morph targets ease toward these values every frame
  const target = {};
  const set = (name, value) => { target[name] = value; };
  const pulse = (name, ms) => { set(name, 1); setTimeout(() => set(name, 0), ms); };

  let hop = 0, turn = 0, mouseX = 0, mouseY = 0, scrollKick = 0, lastY = scrollY;
  addEventListener('pointermove', (e) => {
    mouseX = e.clientX / innerWidth - 0.5;
    mouseY = e.clientY / innerHeight - 0.5;
  }, { passive: true });
  addEventListener('scroll', () => {
    scrollKick = Math.max(-1, Math.min(1, scrollKick + (scrollY - lastY) / 300));
    lastY = scrollY;
  }, { passive: true });

  // blink every few seconds
  (function blink() {
    pulse('Eyes Closed', 140);
    setTimeout(blink, 2500 + Math.random() * 4000);
  })();

  // grin when you hover
  head.addEventListener('pointerenter', () => set('Mouth E', 0.8));
  head.addEventListener('pointerleave', () => set('Mouth E', 0));

  // news: a hop and a bit of chatter
  react = () => {
    hop = 1;
    ['Mouth A', 'Mouth O', 'Mouth E', 'Mouth U', 'Mouth A']
      .forEach((mouth, i) => setTimeout(() => pulse(mouth, 160), 250 + i * 200));
  };

  const resize = () => {
    const width = canvas.clientWidth || 120;
    renderer.setSize(width, width, false);
  };

  const still = reducedMotion ? 0 : 1;
  const clock = new THREE.Clock();
  function frame() {
    const t = clock.getElapsedTime();
    scrollKick *= 0.92;
    hop *= 0.94;
    turn += (sulk * Math.PI - turn) * 0.08;
    const shiver = cold * still * Math.sin(t * 55) * 0.035;
    pivot.rotation.y = (Math.sin(t * 0.7) * 0.25 + mouseX * 0.6) * still * (1 - sulk) + turn;
    pivot.rotation.x = (mouseY * 0.3 + scrollKick * 0.35) * still;
    pivot.rotation.z = Math.sin(t * 0.9) * 0.05 * still + shiver;
    pivot.position.y = (Math.sin(t * 1.6) * 0.008 + Math.sin(hop * Math.PI) * 0.05) * still;
    for (const [name, i] of Object.entries(morph)) {
      const now = mesh.morphTargetInfluences[i];
      mesh.morphTargetInfluences[i] = now + ((target[name] || 0) - now) * 0.35;
    }
    renderer.render(scene, camera);
  }

  root.classList.add('ready');
  resize();
  addEventListener('resize', resize);
  renderer.setAnimationLoop(frame); // the browser pauses this in hidden tabs
}

/* ---------- the bubble ---------- */

let current = null;

function say(note){
  current = note;
  msg.textContent = note.text;
  link.hidden = !note.href;
  msg.style.marginBottom = note.href ? '' : '0';
  link.textContent = note.label || '';
  link.href = note.href || '#';
  if (note.external) { link.target = '_blank'; link.rel = 'noopener'; }
  else { link.removeAttribute('target'); link.removeAttribute('rel'); }
  bubble.hidden = false;
  root.classList.toggle('live', note.kind === 'live');
  react();
}

function hush(){
  if (current && current.seen) current.seen();
  current = null;
  bubble.hidden = true;
  root.classList.remove('live');
}

bubble.querySelector('.bubble-x').addEventListener('click', hush);
link.addEventListener('click', () => setTimeout(hush, 50));

let latest = null, live = false;

let pokes = 0, pokeTimer, dragged = false;

head.addEventListener('click', () => {
  if (dragged) { dragged = false; return; }
  if (root.classList.contains('gone')) return;
  // poke him too much and he gets the hump
  pokes++;
  clearTimeout(pokeTimer);
  pokeTimer = setTimeout(() => { pokes = 0; }, 5000);
  if (pokes === 10) {
    sulk = 1;
    setTimeout(() => { sulk = 0; }, 4000);
    return say({ kind: 'grump', text: 'Stop poking me. I will bite. I have no teeth, but I will.' });
  }
  if (pokes === 20) {
    pokes = 0;
    say({ kind: 'grump', text: "Right. I'm going for a swim." });
    setTimeout(() => { hush(); root.classList.add('gone'); }, 1800);
    setTimeout(() => { root.classList.remove('gone'); say({ kind: 'grump', text: "I'm back. Don't do that again." }); }, 15000);
    return;
  }
  if (pokes > 10) return;
  if (!bubble.hidden) return hush();
  if (live) return say(liveNote());
  if (latest) return say({ kind: 'idle', text: 'Nothing new right now. Latest upload: ' + latest.title, label: 'watch it', href: latest.url, external: true });
  say({ kind: 'idle', text: "Nothing new right now. I'll shout when something drops.", label: 'go to the videos', href: '#videos' });
});

function liveNote(){
  return { kind: 'live', text: "I'm live on Twitch right now!", label: 'watch the stream', href: '#stream',
    seen: () => session.set('fishhwb-live-seen', '1') };
}

/* ---------- checking for news ---------- */

async function text(url){
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error(r.status);
  return (await r.text()).trim();
}

async function checkLive(){
  try {
    const t = await text(LIVE_URL);
    const was = live;
    live = t.length < 80 && !/offline|error|not found|invalid|rate/i.test(t);
    if (live && !was && !session.get('fishhwb-live-seen')) say(liveNote());
    if (!live && current && current.kind === 'live') hush();
  } catch {}
}

async function checkVideo(){
  try {
    const m = (await text(VIDEO_URL)).match(/^(.*) - (https:\/\/youtu\.be\/([\w-]+))$/);
    if (!m) return;
    latest = { title: m[1], url: m[2], id: m[3] };
    if (local.get('fishhwb-seen-video') === latest.id || live || (current && current.kind !== 'joke')) return;
    const id = latest.id;
    say({ kind: 'video', text: 'New video: ' + latest.title, label: 'watch on youtube', href: latest.url, external: true,
      seen: () => local.set('fishhwb-seen-video', id) });
  } catch {}
}

function every(fn, ms){
  fn();
  setInterval(() => { if (!document.hidden) fn(); }, ms);
}

/* ---------- dragging him about ---------- */

(function(){
  let sx, sy, ox, oy, down = false;
  const place = (x, y) => {
    const w = root.offsetWidth, h = root.offsetHeight;
    x = Math.max(4, Math.min(innerWidth - w - 4, x));
    y = Math.max(4, Math.min(innerHeight - h - 4, y));
    Object.assign(root.style, { left: x + 'px', top: y + 'px', right: 'auto', bottom: 'auto' });
    // keep the speech bubble on screen
    root.classList.toggle('below', y < 200);
    root.classList.toggle('lefty', x < 240);
  };
  head.addEventListener('pointerdown', (e) => {
    const r = root.getBoundingClientRect();
    down = true; dragged = false;
    sx = e.clientX; sy = e.clientY; ox = r.left; oy = r.top;
    head.setPointerCapture(e.pointerId);
  });
  head.addEventListener('pointermove', (e) => {
    if (!down) return;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (!dragged && Math.hypot(dx, dy) < 6) return;
    dragged = true;
    root.classList.add('dragging');
    place(ox + dx, oy + dy);
  });
  const up = () => {
    if (!down) return;
    down = false;
    root.classList.remove('dragging');
    if (dragged) {
      const r = root.getBoundingClientRect();
      session.set('fishhwb-buddy', JSON.stringify({ x: r.left, y: r.top }));
    }
  };
  head.addEventListener('pointerup', up);
  head.addEventListener('pointercancel', up);
  try {
    const saved = JSON.parse(session.get('fishhwb-buddy'));
    if (saved) place(saved.x, saved.y);
  } catch {}
  addEventListener('resize', () => {
    if (root.style.left) { const r = root.getBoundingClientRect(); place(r.left, r.top); }
  });
})();

/* ---------- talking about the dive ---------- */

const zoneLines = {
  'twilight zone': ['Getting a bit dim down here.', "Sunlight's gone. I'm not scared. You're scared."],
  'midnight zone': ["Can't see a thing. Good job I'm a cube, I don't need eyes. I do have eyes.", 'Midnight zone. Everything down here is ugly. Apart from me.'],
  'the abyss': ["It's freezing down here. Why did we come down here.", "400 times the pressure. I've had worse Mondays."],
  'sea floor': ['Sea floor. Heard someone buried something round here...', 'Bottom. Now you have to swim all the way back up.'],
  'sunlight zone': ['Air! Lovely.', 'Back at the surface. Missed you, sun.'],
};
let zone = 'sunlight zone', zoneTimer, beenDeep = false;
const spoken = new Set(JSON.parse(session.get('fishhwb-zones') || '[]'));

addEventListener('depth', (e) => {
  const d = e.detail.depth;
  cold = d >= 4000 ? 1 : 0;
  root.classList.toggle('buddy-zone-midnight', d >= 1000 && d < 4000);
  root.classList.toggle('buddy-zone-abyss', d >= 4000);
  const z = e.detail.bottom ? 'sea floor' : e.detail.zone;
  if (z === zone) return;
  zone = z;
  if (z !== 'sunlight zone') beenDeep = true;
  clearTimeout(zoneTimer);
  // only pipe up if they stay in the zone for a second, once per zone per visit
  zoneTimer = setTimeout(() => {
    if (spoken.has(z) || (z === 'sunlight zone' && !beenDeep)) return;
    if (current && current.kind !== 'joke' && current.kind !== 'zone') return;
    spoken.add(z);
    session.set('fishhwb-zones', JSON.stringify([...spoken]));
    const lines = zoneLines[z];
    quick(lines[Math.floor(Math.random() * lines.length)], 'zone');
  }, 1200);
});

// a line that clears itself
let quickTimer;
function quick(text, kind = 'quip', ms = 7000){
  say({ kind, text });
  clearTimeout(quickTimer);
  quickTimer = setTimeout(() => { if (current && current.kind === kind && !bubble.matches(':hover')) hush(); }, ms);
}

// for the rest of the site
export const quip = (text) => quick(text, 'quip', 8000);

/* ---------- new dev log posts ---------- */

function devlogNews(post){
  if (!post || live || (current && current.kind !== 'joke')) return;
  const id = post.date + ' ' + post.title;
  // only shout about recent posts, and only once
  if (local.get('fishhwb-seen-log') === id || Date.now() - new Date(post.date + 'T12:00:00') > 14 * 864e5) return;
  say({ kind: 'devlog', text: 'New dev log: ' + post.title, label: 'read it', href: '#updates',
    seen: () => local.set('fishhwb-seen-log', id) });
}
addEventListener('devlog', (e) => setTimeout(() => devlogNews(e.detail), 9000));

/* ---------- the odd bad joke ---------- */

const jokes = [
  "Why do programmers prefer dark mode? Because light attracts bugs.",
  "There are 10 types of people. Those who understand binary and those who don't.",
  "I'd tell you a UDP joke but you might not get it.",
  "It works on my machine. Ship the machine.",
  "A SQL query walks into a bar, walks up to two tables and asks: can I join you?",
  "99 little bugs in the code. Take one down, patch it around. 127 little bugs in the code.",
  "Why was the JavaScript dev sad? He didn't Node how to Express himself.",
  "I'm not lazy, I'm in energy saving mode.",
  "!false. It's funny because it's true.",
  "Git commit -m \"fixed it\". Narrator: he did not fix it.",
  "How many programmers does it take to change a light bulb? None, that's a hardware problem.",
  "My code doesn't have bugs. It has surprise features.",
  "Why did the fish get bad marks? Because it was below sea level.",
  "What do you call a fish with no eyes? A fsh.",
  "I told my computer I needed a break. It gave me a KitKat and a blue screen.",
  "Semicolons; the reason I have trust issues",
  "Real programmers count from 0.",
  "CSS is easy. It's like riding a bike, except the bike is on fire and so is everything else.",
  "Why did the developer go broke? He used up all his cache.",
  "Knock knock. Race condition. Who's there?",
  "Have you tried turning it off and on again? I have. Twice. I'm still a cube.",
  "I'm a head with no body. Still more put together than your node_modules.",
];
let jokeTimer;
let lastJoke = -1;

function joke(){
  if (!document.hidden && bubble.hidden) {
    let i;
    do { i = Math.floor(Math.random() * jokes.length); } while (i === lastJoke);
    lastJoke = i;
    say({ kind: 'joke', text: jokes[i] });
    clearTimeout(jokeTimer);
    jokeTimer = setTimeout(() => { if (current && current.kind === 'joke' && !bubble.matches(':hover')) hush(); }, 9000);
  }
  // every minute and a half to three minutes, give or take
  setTimeout(joke, 90000 + Math.random() * 90000);
}

/* ---------- the menu ---------- */

function setUpMenu() {
  const tools = $('.buddy-tools', root);
  const menu = $('.buddy-menu', root);
  const toggle = (open) => {
    menu.hidden = !open;
    tools.setAttribute('aria-expanded', String(open));
  };

  tools.addEventListener('click', () => {
    if (menu.hidden && !bubble.hidden) hush(); // they share the same spot
    toggle(menu.hidden);
  });
  document.addEventListener('click', (e) => { if (!tools.contains(e.target)) toggle(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') toggle(false); });

  $('[data-buddy="news"]', menu).addEventListener('click', async () => {
    const repos = await loadProjects().catch(() => []);
    const repo = repos.find((r) => r.release && r.release.tag_name) || repos[0];
    if (!repo) return quip("I haven't got a fresh project update right now.");
    const version = repo.release && repo.release.tag_name ? ': ' + repo.release.tag_name : '';
    quip(`${repo.name} is the latest project update${version}.`);
  });

  $('[data-buddy="dive"]', menu).addEventListener('click', () => {
    const places = ['stream', 'videos', 'music', 'shop', 'projects', 'models', 'updates', 'discord'];
    document.getElementById(places[Math.floor(Math.random() * places.length)])
      .scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
  });
}

export function initBuddy() {
  setUpMenu();
  startHead().catch((error) => {
    // no WebGL or no three.js: the flat mascot picture takes over
    console.warn(error);
    root.classList.add('ready', 'flat');
  });

  new IntersectionObserver(([entry]) => {
    root.classList.toggle('buddy-music', entry.isIntersecting);
  }, { threshold: 0.35 }).observe($('#music'));

  setTimeout(joke, 40000 + Math.random() * 30000);
  // give the page a moment before the head starts talking
  setTimeout(() => {
    every(checkLive, 2 * 60 * 1000);
    setTimeout(() => every(checkVideo, 10 * 60 * 1000), 1500);
  }, 2500);
}
