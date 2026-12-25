import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { MTLLoader } from 'three/addons/loaders/MTLLoader.js';
import { BVHLoader } from 'three/addons/loaders/BVHLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { assets } from './materials.js';

const draco = new DRACOLoader().setDecoderPath('/draco/');
const actionWords = /idle|walk|run|jog|sprint|jump|dance|wave|sit|crouch|turn|attack|hit|kick|punch|death|die|fall|stand|climb|dodge|dodging|knock|drive|shoot|aim|gesture|action|animation|anim/i;
const characterWords = /james|character|avatar|human|player|mixamo|man|person/i;
const vehicleWords = /car|vehicle|sedan|sports|ferrari|porsche|lambo|truck|race/i;

export function classify(file) {
  const value = `${file.path || ''} ${file.name || ''}`;
  if (/\.bvh$/i.test(file.name || '') || /animations?|actions?/i.test(value) || actionWords.test(file.name || '') && !/^james(?:[._-]?(?:base|model|tpose))?\.(glb|gltf|fbx|obj)$/i.test(file.name || '')) return 'animation';
  if (vehicleWords.test(value)) return 'vehicle';
  if (characterWords.test(value)) return 'character';
  return file.kind === 'animation' ? 'animation' : 'unknown';
}

const actionOrder = ['idle', 'start walking', 'fast run', 'jump', 'fighting idle', 'punching', 'roundhouse kick', 'dodging back', 'hit reaction', 'left turn', 'right turn', 'falling', 'falling to landing', 'climbing up wall', 'climbing down', 'knocked out'];
const actionKey = (name) => name.toLowerCase().replace(/\.[^.]+$/, '').replace(/[_-]/g, ' ').replace(/\s+compressed$/, '').trim();

export function discovered(kind) {
  const entries = assets.models.filter((file) => classify(file) === kind);
  if (kind !== 'animation') return entries;
  return entries.sort((a, b) => { const ai = actionOrder.indexOf(actionKey(a.name)), bi = actionOrder.indexOf(actionKey(b.name)); return (ai < 0 ? 100 : ai) - (bi < 0 ? 100 : bi) || a.name.localeCompare(b.name); });
}

function managerFor(files = []) {
  const manager = new THREE.LoadingManager();
  const blobs = new Map();
  for (const file of files) if (file instanceof File) blobs.set(file.name.toLowerCase(), URL.createObjectURL(file));
  manager.setURLModifier((url) => {
    const name = decodeURIComponent(url.split('/').pop().split('?')[0]).toLowerCase();
    return blobs.get(name) || url;
  });
  return { manager, blobs };
}

export async function loadModel(entry, files = []) {
  const { manager, blobs } = managerFor(files);
  const extension = entry.name.split('.').pop().toLowerCase();
  let url = entry.url || (entry instanceof File ? URL.createObjectURL(entry) : '');
  if (entry instanceof File) blobs.set(entry.name.toLowerCase(), url);
  if (extension === 'glb' || extension === 'gltf') {
    const loader = new GLTFLoader(manager); loader.setDRACOLoader(draco);
    const { MeshoptDecoder } = await import('three/addons/libs/meshopt_decoder.module.js'); loader.setMeshoptDecoder(MeshoptDecoder);
    const gltf = await loader.loadAsync(url);
    return { root: gltf.scene, clips: gltf.animations || [], source: entry.name, blobs };
  }
  if (extension === 'fbx') {
    const root = await new FBXLoader(manager).loadAsync(url);
    return { root, clips: root.animations || [], source: entry.name, blobs };
  }
  if (extension === 'bvh') {
    const data = await new BVHLoader(manager).loadAsync(url);
    return { root: data.skeleton.bones[0], clips: [data.clip], source: entry.name, blobs };
  }
  if (extension === 'obj') {
    const mtl = files.find((file) => /\.mtl$/i.test(file.name));
    const loader = new OBJLoader(manager);
    if (mtl) { const materials = await new MTLLoader(manager).loadAsync(blobs.get(mtl.name.toLowerCase()) || URL.createObjectURL(mtl)); loader.setMaterials(materials); }
    const root = await loader.loadAsync(url);
    return { root, clips: [], source: entry.name, blobs };
  }
  throw new Error(`Unsupported model format: ${entry.name}`);
}

export function normalizeModel(root, kind) {
  const wrapper = new THREE.Group();
  wrapper.name = `${kind}-asset`;
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  if (kind === 'vehicle' && size.x > size.z * 1.3) root.rotation.y += Math.PI / 2;
  root.updateMatrixWorld(true);
  box.setFromObject(root); const dimensions = box.getSize(new THREE.Vector3());
  const scale = kind === 'character' ? 1.82 / Math.max(dimensions.y, .01) : 4.6 / Math.max(dimensions.z, dimensions.x, .01);
  root.scale.multiplyScalar(scale); root.updateMatrixWorld(true);
  box.setFromObject(root); const center = box.getCenter(new THREE.Vector3());
  root.position.x -= center.x; root.position.z -= center.z; root.position.y -= box.min.y;
  root.traverse((object) => {
    if (!object.isMesh) return;
    object.castShadow = true; object.receiveShadow = true;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) if (material?.isMeshStandardMaterial || material?.isMeshPhysicalMaterial) material.envMapIntensity = 1;
  });
  wrapper.add(root); return { wrapper, root };
}

function clipLabel(name, source = '') {
  const generic = !name || /^(?:mixamo[._ -]?com|take[ _-]?\d+|armature\|mixamo[._ -]?com\|layer\d+|animation\s*\d*)$/i.test(name);
  const value = generic ? source : name;
  const clean = value.replace(/\.[^.]+$/, '').replace(/[_-]/g, ' ').replace(/\s+compressed$/i, '').trim();
  return clean || 'Action';
}

function boneKey(name) {
  return name.replace(/^.*[|:]/, '').replace(/^mixamorig\d*/i, '').replace(/[^a-z0-9]/gi, '').toLowerCase();
}

export function cleanClip(clip, root, source = '') {
  const bones = new Map();
  root.traverse((object) => { if (object.name) bones.set(boneKey(object.name), object); });
  const label = clipLabel(clip.name, source);
  const tracks = clip.tracks.map((track) => {
    const dot = track.name.lastIndexOf('.');
    const raw = track.name.slice(0, dot), property = track.name.slice(dot + 1);
    const key = boneKey(raw), bone = bones.get(key), target = bone?.name || raw;
    const name = `${target}.${property}`;
    if (property === 'position' && /hips|root|armature/i.test(key)) {
      const values = track.values.slice();
      if (values.length >= 3) {
        const baseline = bone?.position.y ?? values[1];
        for (let i = 0; i < values.length; i += 3) {
          values[i] = bone?.position.x ?? 0; values[i + 2] = bone?.position.z ?? 0;
          if (Math.abs(baseline - values[1]) < 15) values[i + 1] += baseline - values[1];
        }
      }
      return new THREE.VectorKeyframeTrack(name, track.times.slice(), values);
    }
    const clone = track.clone(); clone.name = name; return clone;
  });
  return new THREE.AnimationClip(label, clip.duration, tracks, clip.blendMode);
}

export async function loadActions(entries, targetRoot, files = []) {
  const results = await Promise.all(entries.map(async (entry) => {
    try { const result = await loadModel(entry, files); return result.clips.map((clip) => cleanClip(clip, targetRoot, entry.name)); }
    catch (error) { console.warn(`Could not load action ${entry.name}:`, error.message); return []; }
  }));
  return results.flat();
}

export function chooseBase(entries, kind) {
  const sorted = [...entries].sort((a, b) => (/\.glb$/i.test(b.name) ? 1 : 0) - (/\.glb$/i.test(a.name) ? 1 : 0));
  return sorted.find((file) => kind === 'character' ? /james/i.test(file.name) : vehicleWords.test(file.name)) || sorted.find((file) => !actionWords.test(file.name)) || sorted[0];
}
