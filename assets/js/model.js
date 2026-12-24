// Loads encrypted .hwb models. three.js only downloads when something needs it.
import { decryptHWB } from '../hwb.js';

export async function loadHWB(modelUrl, keyUrl) {
  const [model, key] = await Promise.all([fetch(modelUrl), fetch(keyUrl, { cache: 'no-store' })]);
  if (!model.ok || !key.ok) throw new Error('Encrypted model unavailable: ' + modelUrl);
  // key files may carry a label, the key itself is always the last 44 characters
  const glb = await decryptHWB(await model.arrayBuffer(), (await key.text()).trim().slice(-44));
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  return new GLTFLoader().parseAsync(glb, '');
}

export function findMorphMesh(object) {
  let found = null;
  object.traverse((node) => { if (!found && node.morphTargetDictionary) found = node; });
  return found;
}

// Bounds of the resting shape. Shape keys can move a model a long way (the Cube'z
// "Head" key drops it 1.6 units), and three counts them in setFromObject.
export function restingBox(THREE, object) {
  const mesh = findMorphMesh(object);
  if (!mesh) return new THREE.Box3().setFromObject(object);
  object.updateMatrixWorld(true);
  return new THREE.Box3()
    .setFromBufferAttribute(mesh.geometry.attributes.position)
    .applyMatrix4(mesh.matrixWorld);
}
