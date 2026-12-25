import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { boxGeometry, planeGeometry, geometryUV } from './materials.js';

const standard = (color, roughness = .75, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const Y = new THREE.Vector3(0, 1, 0);
function random(seed = 91) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }

function signTexture(text, subtitle = '', color = '#eee9d5') {
  const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 256; const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 1024, 256); ctx.fillStyle = '#17201b'; ctx.fillRect(0, 0, 1024, 256); ctx.fillStyle = color; ctx.font = '700 110px Arial'; ctx.textBaseline = 'middle'; ctx.fillText(text, 35, subtitle ? 100 : 132);
  if (subtitle) { ctx.fillStyle = '#ff713b'; ctx.fillRect(38, 178, 48, 5); ctx.fillStyle = '#b8c4ae'; ctx.font = '400 26px monospace'; ctx.fillText(subtitle, 105, 184); }
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; return texture;
}

export function buildCity(scene, library, renderer) {
  const group = new THREE.Group(); group.name = 'The Foundry City'; scene.add(group);
  const colliders = [], buildings = [], anchors = {}, rng = random(221);
  const m = Object.fromEntries(Object.entries(library).map(([id, data]) => [id, data.material]));
  const dark = standard('#202a24', .52, .55), trim = standard('#697263', .38, .75), paint = standard('#e0ddc6', .9), black = standard('#101713', .8, .15), wood = m.weathered_brown_planks;
  const glass = new THREE.MeshPhysicalMaterial({ color: '#304843', roughness: .17, metalness: .35, clearcoat: .7, clearcoatRoughness: .15, envMapIntensity: 1.3 });
  const glow = new THREE.MeshStandardMaterial({ color: '#fff0bd', emissive: '#ffb75e', emissiveIntensity: 2.8, roughness: .3 });
  const red = new THREE.MeshStandardMaterial({ color: '#7f251b', emissive: '#ff3a22', emissiveIntensity: 2, roughness: .3 });
  const green = new THREE.MeshStandardMaterial({ color: '#315b34', emissive: '#73e18a', emissiveIntensity: 2, roughness: .3 });
  const extras = Object.keys(m).filter((id) => !['asphalt_01', 'asphalt_02', 'asphalt_pit_lane', 'brown_mud_dry', 'concrete_debris', 'concrete_wall_004', 'metal_grate_rusty', 'pebble_embedded_pavement', 'red_brick_03', 'roof_07', 'rusty_metal_grid', 'sparse_grass', 'weathered_brown_planks'].includes(id));

  function add(geometry, material, x = 0, y = 0, z = 0) { const mesh = new THREE.Mesh(geometry, material); mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh); return mesh; }
  function box(material, x, y, z, w, h, d, options = {}) {
    const actual = typeof material === 'string' ? m[material] : material; const tile = typeof material === 'string' ? library[material].info.tile : 3;
    const mesh = add(boxGeometry(w, h, d, tile, options.segments ?? (Math.max(w, h, d) > 7 ? 3 : 1)), actual, x, y, z); if (options.rotation) mesh.rotation.y = options.rotation;
    if (options.collider !== false && h > .35) colliders.push({ type: 'box', minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, top: y + h / 2, bottom: y - h / 2 });
    return mesh;
  }
  function plane(material, x, y, z, w, d, segments = 1) { const actual = typeof material === 'string' ? m[material] : material; const tile = typeof material === 'string' ? library[material].info.tile : 3; const mesh = add(planeGeometry(w, d, tile, segments), actual, x, y, z); mesh.rotation.x = -Math.PI / 2; mesh.castShadow = false; return mesh; }
  function cylinder(material, x, y, z, top, bottom, height, segments = 16) { return add(geometryUV(new THREE.CylinderGeometry(top, bottom, height, segments, 2), (top + bottom) * Math.PI / 3, height / 3), material, x, y, z); }
  function beam(a, b, radius, material) { const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b), direction = end.clone().sub(start); const mesh = add(new THREE.CylinderGeometry(radius, radius, direction.length(), 8), material); mesh.position.copy(start.add(end).multiplyScalar(.5)); mesh.quaternion.setFromUnitVectors(Y, direction.normalize()); return mesh; }
  function sign(text, subtitle, x, y, z, w, h, rotation = 0) { const texture = signTexture(text, subtitle); const material = new THREE.MeshStandardMaterial({ map: texture, roughness: .75, emissiveMap: texture, emissive: '#ffffff', emissiveIntensity: .08 }); const mesh = add(new THREE.PlaneGeometry(w, h), material, x, y, z); mesh.rotation.y = rotation; mesh.castShadow = false; return mesh; }

  // A connected street grid, with broad sidewalks and a central avenue.
  plane('asphalt_02', 0, -.03, 0, 170, 170, 90);
  plane('asphalt_pit_lane', 0, .005, 0, 12, 150, 32);
  for (const x of [-28, 28]) plane('asphalt_01', x, .008, 0, 10, 150, 28);
  for (const z of [-56, -28, 0, 28, 56]) plane('asphalt_01', 0, .012, z, 150, 10, 28);
  for (const x of [-7.2, 7.2]) box(paint, x, .025, 0, .11, .02, 140, { collider: false });
  const dashes = new THREE.InstancedMesh(new THREE.BoxGeometry(.12, .02, 2.3), paint, 64); const dummy = new THREE.Object3D();
  for (let i = 0; i < 64; i++) { dummy.position.set(i < 32 ? -.13 : .13, .03, -70 + (i % 32) * 4.5); dummy.updateMatrix(); dashes.setMatrixAt(i, dummy.matrix); } dashes.receiveShadow = true; group.add(dashes);
  for (const z of [-56, -28, 0, 28, 56]) {
    for (const side of [-1, 1]) for (let i = 0; i < 8; i++) box(paint, -4.5 + i * 1.3, .035, z + side * 6.5, .7, .025, 2.8, { collider: false });
    box(paint, 0, .03, z + 4.5, 11.5, .02, .12, { collider: false }); box(paint, 0, .03, z - 4.5, 11.5, .02, .12, { collider: false });
  }
  for (const x of [-28, 28]) for (let i = 0; i < 28; i++) box(paint, x, .03, -66 + i * 5, .12, .02, 2.4, { collider: false });

  // Sidewalk blocks and curbs.
  for (const x of [-16, 16, -42, 42]) for (const z of [-14, 14, -42, 42]) {
    plane('pebble_embedded_pavement', x, .13, z, 18, 18, 6);
    for (const side of [-1, 1]) { box('concrete_wall_004', x + side * 9, .09, z, .22, .18, 18, { collider: false }); box('concrete_wall_004', x, .09, z + side * 9, 18, .18, .22, { collider: false }); }
  }
  for (const x of [-7.5, 7.5]) for (const z of [-42, -14, 14, 42]) box('roof_07', x, .12, z, 1.4, .18, 18, { collider: false });

  function building(x, z, w, d, h, style = 0, name = '') {
    const wall = ['concrete_wall_004', 'red_brick_03', 'concrete_debris', 'weathered_brown_planks', 'rusty_metal_grid'][style % 5];
    const wallMaterial = extras.length && style > 4 ? extras[(style - 5) % extras.length] : wall;
    box(wallMaterial, x, h / 2, z, w, h, d, { segments: 3 });
    box('concrete_wall_004', x, .35, z, w + .3, .7, d + .3, { collider: false });
    box('roof_07', x, h + .12, z, w + .3, .24, d + .3, { collider: false });
    box(trim, x, h + .3, z, w + .5, .08, d + .5, { collider: false });
    for (const side of [-1, 1]) { box('concrete_wall_004', x + side * (w / 2 - .13), h + .55, z, .22, .65, d + .2, { collider: false }); box('concrete_wall_004', x, h + .55, z + side * (d / 2 - .13), w + .2, .65, .22, { collider: false }); }
    const floors = Math.max(2, Math.floor((h - 2.8) / 3));
    for (let floor = 0; floor < floors; floor++) {
      const y = 3.5 + floor * 3;
      for (let i = 0; i < 4; i++) {
        const wx = x - w * .34 + i * (w * .68 / 3);
        box(dark, wx, y, z + d / 2 + .035, 1.45, 1.75, .15, { collider: false }); box(glass, wx, y, z + d / 2 + .12, 1.22, 1.5, .08, { collider: false }); box(trim, wx, y, z + d / 2 + .18, .045, 1.5, .08, { collider: false }); box(trim, wx, y - .72, z + d / 2 + .18, 1.3, .06, .18, { collider: false });
        box(dark, wx, y, z - d / 2 - .035, 1.45, 1.75, .15, { collider: false }); box(glass, wx, y, z - d / 2 - .12, 1.22, 1.5, .08, { collider: false });
      }
      for (const side of [-1, 1]) for (let i = 0; i < 3; i++) { const wz = z - d * .3 + i * d * .3; box(dark, x + side * (w / 2 + .035), y, wz, .15, 1.75, 1.35, { collider: false }); box(glass, x + side * (w / 2 + .12), y, wz, .08, 1.5, 1.12, { collider: false }); }
      box(trim, x, y - 1.02, z + d / 2 + .08, w, .08, .18, { collider: false });
    }
    box(glass, x, 1.55, z + d / 2 + .12, w * .72, 2.3, .12, { collider: false });
    box(dark, x, .2, z + d / 2 + .2, w * .8, .18, .4, { collider: false });
    for (const side of [-1, 1]) box(dark, x + side * w * .32, 1.55, z + d / 2 + .19, .12, 2.5, .2, { collider: false });
    if (name) sign(name, 'THE FOUNDRY / DISTRICT 01', x, 2.95, z + d / 2 + .18, w * .82, .8);
    box(dark, x - w * .2, h + .65, z, 1.8, .8, 1.3, { collider: false }); box(trim, x - w * .2, h + 1.08, z, 1.85, .08, 1.35, { collider: false });
    buildings.push({ x, z, w, d, h, name });
  }

  building(16, -14, 11, 11, 15, 0, 'FOUNDRY');
  building(16, 14, 11, 11, 11, 1, 'MARKET');
  building(-16, 14, 11, 11, 13, 2, 'STUDIO 04');
  building(-42, -14, 13, 12, 19, 1, 'NORTH BLOCK');
  building(42, -14, 13, 12, 17, 0, 'WORKS');
  building(-42, 14, 13, 12, 12, 3, 'TIMBER');
  building(42, 14, 13, 12, 15, 4, 'GARAGE');
  building(-16, -42, 11, 11, 10, 3, 'CAFE');
  building(16, -42, 11, 11, 13, 1, 'ARCHIVE');
  building(-42, -42, 13, 12, 22, 0, 'TOWER 02');
  building(42, -42, 13, 12, 20, 2, 'TOWER 01');
  building(-16, 42, 11, 11, 9, 1, 'DEPOT');
  building(16, 42, 11, 11, 10, 0, 'LOFTS');
  building(-42, 42, 13, 12, 14, 4, 'IRONWORKS');
  building(42, 42, 13, 12, 12, 3, 'SUPPLY');

  // The Foundry plaza is an open landmark, not another building block.
  plane('roof_07', -16, .14, -14, 18, 18, 7);
  cylinder(m.concrete_debris, -16, .3, -14, 3.4, 3.6, .32, 64);
  colliders.push({ type: 'circle', x: -16, z: -14, radius: 3.6, top: .46, bottom: 0 });
  const ringMaterial = new THREE.MeshPhysicalMaterial({ color: '#bd7446', map: m.metal_grate_rusty.map, normalMap: m.metal_grate_rusty.normalMap, roughness: .48, metalness: .75, clearcoat: .3, envMapIntensity: 1.1 });
  const ring = add(geometryUV(new THREE.TorusGeometry(2.25, .26, 18, 96), 6, 2), ringMaterial, -16, 3.1, -14); ring.rotation.y = -.18;
  box(dark, -17.5, .95, -14, .3, 1.1, .55); box(dark, -14.5, .95, -14, .3, 1.1, .55);
  for (const [x, z] of [[-19, -12], [-13, -12], [-19, -16], [-13, -16]]) { cylinder(dark, x, .3, z, .13, .16, .18, 12); cylinder(glow, x, .4, z, .08, .08, .025, 12); }
  anchors.plaza = { position: [-12, 4, -7], target: [-16, 2, -14] };

  function bench(x, z, rotation = 0) {
    const parent = new THREE.Group(); parent.position.set(x, 0, z); parent.rotation.y = rotation; group.add(parent);
    const localBox = (material, lx, ly, lz, w, h, d) => { const mesh = new THREE.Mesh(boxGeometry(w, h, d, 2, 1), material); mesh.position.set(lx, ly, lz); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); };
    for (const side of [-1, 1]) { localBox(dark, side * 1.2, .35, 0, .15, .7, .6); localBox(dark, side * 1.2, .8, .3, .1, 1.1, .12); }
    for (let i = 0; i < 4; i++) localBox(wood, 0, .7, -.3 + i * .2, 3.3, .12, .17);
    for (let i = 0; i < 3; i++) localBox(wood, 0, 1 + i * .2, .35, 3.3, .15, .12);
    colliders.push({ type: 'box', minX: x - 1.8, maxX: x + 1.8, minZ: z - .6, maxZ: z + .6, top: 1.4, bottom: 0 });
  }
  bench(-20, -9); bench(-12, -19, Math.PI); bench(11, 8); bench(-11, 8);

  // Planters, grates and lamp posts add scale and material variety.
  for (const [x, z] of [[-10, 9], [10, 9], [-21, -19], [21, -19], [-10, 34], [10, 34]]) {
    box('red_brick_03', x, .42, z, 3.5, .65, 1.8); box('concrete_wall_004', x, .8, z, 3.7, .14, 2, { collider: false }); box('brown_mud_dry', x, .89, z, 3.3, .08, 1.6, { collider: false }); box('sparse_grass', x, .95, z, 3.1, .05, 1.4, { collider: false });
  }
  for (const x of [-6.7, 6.7]) for (const z of [-42, -14, 14, 42]) {
    cylinder(dark, x, 2.6, z, .065, .12, 5.2, 12); cylinder(trim, x, .2, z, .18, .24, .4, 12); beam([x, 5.1, z], [x + (x < 0 ? 1 : -1) * 1.2, 5.35, z], .05, dark); box(dark, x + (x < 0 ? 1 : -1) * 1.3, 5.32, z, .7, .14, .28, { collider: false }); box(glow, x + (x < 0 ? 1 : -1) * 1.3, 5.24, z, .6, .025, .22, { collider: false }); colliders.push({ type: 'circle', x, z, radius: .2, top: 5.3, bottom: 0 });
  }
  for (const x of [-6.7, 6.7]) for (const z of [-28, 0, 28]) {
    cylinder(dark, x, 2.3, z, .08, .14, 4.6, 12); box(dark, x, 3.8, z, .32, .95, .28, { collider: false });
    for (let i = 0; i < 3; i++) { const lamp = i === 2 ? green : i === 0 ? red : black; const light = cylinder(lamp, x, 4.05 - i * .26, z + .17, .075, .075, .06, 12); light.rotation.x = Math.PI / 2; }
    colliders.push({ type: 'circle', x, z, radius: .2, top: 4.6, bottom: 0 });
  }
  for (const x of [-8.2, 8.2]) for (const z of [-20, -8, 8, 20, 36]) { box(dark, x, .15, z, .55, .04, 1.1, { collider: false }); box('metal_grate_rusty', x, .18, z, .5, .025, 1.02, { collider: false }); }

  // Instanced foliage keeps the city detailed without hundreds of draw calls.
  const leafCanvas = document.createElement('canvas'); leafCanvas.width = 64; leafCanvas.height = 128; const ctx = leafCanvas.getContext('2d'); const gradient = ctx.createLinearGradient(0, 0, 64, 128); gradient.addColorStop(0, '#a5b879'); gradient.addColorStop(.5, '#6e854a'); gradient.addColorStop(1, '#344d2b'); ctx.fillStyle = gradient; ctx.beginPath(); ctx.moveTo(32, 2); ctx.bezierCurveTo(62, 30, 62, 80, 32, 126); ctx.bezierCurveTo(2, 80, 2, 30, 32, 2); ctx.fill();
  const leafTexture = new THREE.CanvasTexture(leafCanvas); leafTexture.colorSpace = THREE.SRGBColorSpace; leafTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const leafMaterial = new THREE.MeshStandardMaterial({ map: leafTexture, alphaTest: .4, side: THREE.DoubleSide, roughness: .92, color: '#e6edce' });
  const treePositions = [[-21, -9], [-11, -19], [21, -9], [11, -19], [-21, 19], [21, 19], [-10, -34], [10, -34], [-10, 34], [10, 34], [-35, 8], [35, 8]];
  const leaves = new THREE.InstancedMesh(new THREE.PlaneGeometry(.4, .58), leafMaterial, treePositions.length * 650); leaves.castShadow = true; leaves.receiveShadow = true; group.add(leaves); let leafIndex = 0; const color = new THREE.Color();
  for (const [x, z] of treePositions) {
    cylinder(wood, x, 1.8, z, .12, .2, 3.6, 10); for (let i = 0; i < 6; i++) { const angle = i * Math.PI / 3; beam([x, 2.5, z], [x + Math.cos(angle) * 1.1, 4 + rng() * .5, z + Math.sin(angle) * 1.1], .045, wood); }
    colliders.push({ type: 'circle', x, z, radius: .28, top: 4, bottom: 0 });
    for (let i = 0; i < 650; i++) { const theta = rng() * Math.PI * 2, phi = Math.acos(2 * rng() - 1), radius = Math.cbrt(.18 + rng() * .82); dummy.position.set(x + Math.sin(phi) * Math.cos(theta) * radius * 1.8, 4.3 + Math.cos(phi) * radius * 1.4, z + Math.sin(phi) * Math.sin(theta) * radius * 1.7); dummy.rotation.set(rng() * Math.PI, rng() * Math.PI * 2, rng() * Math.PI); dummy.scale.setScalar(.65 + rng() * .7); dummy.updateMatrix(); leaves.setMatrixAt(leafIndex, dummy.matrix); color.setHSL(.23 + rng() * .04, .2 + rng() * .15, .35 + rng() * .22); leaves.setColorAt(leafIndex++, color); }
  }

  // Distant blocks make the city feel continuous beyond the playable streets.
  for (let i = 0; i < 18; i++) { const angle = i / 18 * Math.PI * 2; const x = Math.cos(angle) * 70, z = Math.sin(angle) * 70; const h = 14 + rng() * 20; box('concrete_wall_004', x, h / 2, z, 9 + rng() * 6, h, 9 + rng() * 6, { collider: false, segments: 1 }); }

  group.updateMatrixWorld(true);
  const batches = new Map(); group.traverse((object) => { if (!object.isMesh || object.isInstancedMesh || object.material.transparent || Array.isArray(object.material)) return; if (!object.geometry.attributes.uv1 && object.geometry.attributes.uv) object.geometry.setAttribute('uv1', object.geometry.attributes.uv.clone()); const key = `${object.material.uuid}:${Object.keys(object.geometry.attributes).sort().join(',')}`; if (!batches.has(key)) batches.set(key, []); batches.get(key).push(object); });
  for (const meshes of batches.values()) { if (meshes.length < 2) continue; const geometries = meshes.map((mesh) => mesh.geometry.clone().applyMatrix4(mesh.matrixWorld)); const merged = mergeGeometries(geometries, false); geometries.forEach((geometry) => geometry.dispose()); if (!merged) continue; const mesh = new THREE.Mesh(merged, meshes[0].material); mesh.castShadow = meshes.some((item) => item.castShadow); mesh.receiveShadow = meshes.some((item) => item.receiveShadow); mesh.name = `${meshes[0].material.name || 'city'}:batch`; group.add(mesh); meshes.forEach((item) => item.removeFromParent()); }

  return { group, colliders, buildings, anchors, ring, leaves };
}

export function cityGroundHeight(x, z) {
  if (Math.hypot(x + 16, z + 14) < 3.4) return .46;
  if (Math.abs(x) < 6 || Math.abs(x - 28) < 5 || Math.abs(x + 28) < 5 || [-56, -28, 0, 28, 56].some((road) => Math.abs(z - road) < 5)) return .03;
  if (Math.abs(x) < 9 || Math.abs(x - 28) < 8 || Math.abs(x + 28) < 8) return .13;
  return .13;
}
