// 3D gallery from assets/gallery.json, generated from the assets/3d folder.
// Images show as they are, .hwb models get an interactive viewer.
import { $, el, getJSON, lazyImage, reducedMotion } from './util.js';
import { loadHWB, restingBox } from './model.js';

const FALLBACK_MODEL = ['assets/cubez-head.hwb', 'assets/cubez-head.hwb-key.txt'];

async function loadModel(item) {
  try {
    return await loadHWB(item.path, item.key);
  } catch (error) {
    // CubeZ.hwb shipped without its key file. Show the Cube'z head instead of a blank card.
    console.warn(error.message);
    return loadHWB(...FALLBACK_MODEL);
  }
}

function addAnimationButton(host, mixer) {
  let playing = true;
  const button = el('button', 'hwb-animation', 'Pause animation');
  button.type = 'button';
  button.addEventListener('click', () => {
    playing = !playing;
    button.textContent = playing ? 'Pause animation' : 'Play animation';
  });
  host.append(button);
  return (delta) => { if (playing) mixer.update(delta); };
}

async function startViewer(host, item) {
  const status = $('.model-loading', host);
  status.textContent = 'loading model…';
  try {
    const [THREE, { OrbitControls }, gltf] = await Promise.all([
      import('three'),
      import('three/addons/controls/OrbitControls.js'),
      loadModel(item),
    ]);

    const canvas = el('canvas');
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));

    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xe8f8ff, 0x08203a, 2.2));
    const sun = new THREE.DirectionalLight(0xffffff, 2);
    sun.position.set(2, 3, 4);
    scene.add(sun);

    const model = gltf.scene;
    const box = restingBox(THREE, model);
    const size = box.getSize(new THREE.Vector3());
    const span = Math.max(size.x, size.y, size.z) || 1;
    model.position.sub(box.getCenter(new THREE.Vector3()));
    model.traverse((node) => { node.frustumCulled = false; });
    scene.add(model);

    const camera = new THREE.PerspectiveCamera(36, 1, Math.max(span / 1000, 0.001), span * 100);
    camera.position.set(span * 0.9, span * 0.5, span * 2);

    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.minDistance = span * 0.35;
    controls.maxDistance = span * 8;
    controls.autoRotate = !reducedMotion;
    controls.autoRotateSpeed = 1.2;
    controls.addEventListener('start', () => { controls.autoRotate = false; });

    new ResizeObserver(() => {
      const width = host.clientWidth || 300;
      const height = host.clientHeight || 300;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }).observe(host);

    let animate = null;
    if (gltf.animations.length) {
      const mixer = new THREE.AnimationMixer(model);
      gltf.animations.forEach((clip) => mixer.clipAction(clip).play());
      animate = addAnimationButton(host, mixer);
    }

    host.prepend(canvas);
    status.remove();
    $('.hwb-loader', host).remove();
    $('.model-thumb', host)?.remove();

    // setAnimationLoop(null) stops it completely while it's off screen
    const clock = new THREE.Clock();
    const frame = () => {
      const delta = Math.min(clock.getDelta(), 0.1);
      if (animate) animate(delta);
      controls.update();
      renderer.render(scene, camera);
    };
    new IntersectionObserver(([entry]) => {
      renderer.setAnimationLoop(entry.isIntersecting ? frame : null);
    }).observe(host);
  } catch (error) {
    console.warn(error);
    status.textContent = '3D preview unavailable in this browser.';
    $('.hwb-loader', host)?.remove();
  }
}

function modelPreview(preview, item, observer) {
  if (item.preview) preview.append(lazyImage(item.preview, 'model-thumb'));
  const loader = el('span', 'hwb-loader');
  loader.append(lazyImage('assets/fishhwb-mascot.webp'));

  const fullscreen = el('button', 'hwb-fullscreen', 'Fullscreen');
  fullscreen.type = 'button';
  fullscreen.setAttribute('aria-label', 'Toggle fullscreen model view');
  fullscreen.addEventListener('click', () => {
    if (document.fullscreenElement === preview) document.exitFullscreen();
    else preview.requestFullscreen?.();
  });

  preview.append(
    loader,
    el('span', 'model-loading', '3D preview loads when visible'),
    el('span', 'model-hint', matchMedia('(pointer: coarse)').matches ? 'swipe to spin · pinch to zoom' : 'drag to orbit · wheel to zoom'),
    fullscreen,
  );
  observer.observe(preview);
}

export async function initGallery() {
  const grid = $('#models .gallery');
  if (!grid) return;

  let items;
  try {
    items = (await getJSON('assets/gallery.json')).items || [];
  } catch {
    grid.replaceChildren(el('div', 'gallery-empty', '3D gallery metadata is unavailable.'));
    return;
  }
  items = items.filter((item) => item.type === 'image' || (item.type === 'model' && item.ext === 'hwb'));
  if (!items.length) return; // the placeholder in index.html already explains it

  const models = new Map();
  const observer = new IntersectionObserver((entries) => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      startViewer(target, models.get(target));
    }
  }, { rootMargin: '500px' });

  grid.replaceChildren(...items.map((item) => {
    const card = el('article', 'gallery-item');
    const preview = el('div', 'preview');
    if (item.type === 'image') {
      preview.append(lazyImage(item.preview || item.path, '', item.title || '3D render'));
    } else {
      models.set(preview, item);
      modelPreview(preview, item, observer);
    }
    const body = el('div', 'gallery-body');
    body.append(el('b', '', item.title || 'Untitled'), el('small', '', item.label || (item.ext || 'file').toUpperCase()));
    card.append(preview, body);
    return card;
  }));
}
