import * as THREE from 'three';
import assets from 'virtual:fieldwork-assets';

export const materialInfo = {
  asphalt_01: { label: 'Asphalt 01', category: 'ROAD', tile: 7, roughness: .94, normal: .65, color: '#b4b7b2' },
  asphalt_02: { label: 'Asphalt 02', category: 'ROAD', tile: 6, roughness: .93, normal: .75, color: '#c3c6bd' },
  asphalt_pit_lane: { label: 'Pit lane', category: 'ROAD', tile: 7, roughness: .88, normal: .65, color: '#d3d4c9' },
  brown_mud_dry: { label: 'Dry earth', category: 'GROUND', tile: 2.5, roughness: .98, normal: .8, color: '#d3bca0' },
  concrete_debris: { label: 'Concrete debris', category: 'GROUND', tile: 3, roughness: .96, normal: .75, color: '#e1d7bd' },
  concrete_wall_004: { label: 'Concrete wall', category: 'CONCRETE', tile: 4, roughness: .86, normal: .7, color: '#e2e0d3' },
  metal_grate_rusty: { label: 'Rusty grate', category: 'METAL', tile: 2, roughness: .68, normal: .65, metalness: .64, color: '#e9a67a' },
  pebble_embedded_pavement: { label: 'Pebble pavement', category: 'PAVEMENT', tile: 4, roughness: .92, normal: .75, color: '#d4d3c5' },
  red_brick_03: { label: 'Red brick', category: 'BRICK', tile: 3, roughness: .87, normal: .75, color: '#dbb6a1' },
  roof_07: { label: 'Roof stone', category: 'STONE', tile: 3, roughness: .86, normal: .7, color: '#e0d4b9' },
  rusty_metal_grid: { label: 'Rusty metal grid', category: 'METAL', tile: 2.5, roughness: .7, normal: .7, metalness: .55, color: '#d1c1a0' },
  sparse_grass: { label: 'Sparse grass', category: 'GROUND', tile: 2.5, roughness: .98, normal: .8, color: '#a0a875' },
  weathered_brown_planks: { label: 'Weathered planks', category: 'WOOD', tile: 2.5, roughness: .83, normal: .6, color: '#e2c79e' },
};

const matchers = {
  map: /(?:^|_)(?:diff|diffuse|albedo|basecolor|base_color|color)(?:_|\.)/i,
  normalMap: /(?:^|_)(?:nor_gl|normal_gl|normal)(?:_|\.)/i,
  roughnessMap: /(?:^|_)(?:rough|roughness)(?:_|\.)/i,
  packedRoughness: /(?:^|_)(?:arm|orm)(?:_|\.)/i,
  aoMap: /(?:^|_)(?:ao|occlusion)(?:_|\.)/i,
  displacementMap: /(?:^|_)(?:disp|displacement|height)(?:_|\.)/i,
  metalnessMap: /(?:^|_)(?:metal|metalness)(?:_|\.)/i,
};

export function findMap(set, kind) {
  return set.files.find((file) => matchers[kind].test(file.name));
}

export async function loadMaterials(renderer, progress = () => {}) {
  if (!assets.textures.length) throw new Error('No texture sets found in /public/textures/.');
  const loader = new THREE.TextureLoader();
  const anisotropy = renderer.capabilities.getMaxAnisotropy();
  const total = assets.textures.length;
  let completed = 0;
  const results = await Promise.all(assets.textures.map(async (set) => {
    const info = materialInfo[set.id] || { label: set.id.replaceAll('_', ' '), category: 'MATERIAL', tile: 3, roughness: .85, normal: .7 };
    const textures = {};
    const jobs = [];
    for (const kind of ['map', 'normalMap', 'roughnessMap', 'aoMap', 'displacementMap', 'metalnessMap']) {
      const file = findMap(set, kind) || (kind === 'roughnessMap' ? findMap(set, 'packedRoughness') : null) || (kind === 'metalnessMap' && info.metalness ? findMap(set, 'packedRoughness') : null);
      if (!file) continue;
      jobs.push(loader.loadAsync(file.url).then((texture) => {
        texture.name = `${set.id}:${kind}`;
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.anisotropy = anisotropy;
        texture.colorSpace = kind === 'map' ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        texture.channel = 0;
        textures[kind] = texture;
      }));
    }
    await Promise.all(jobs);
    if (!textures.map) throw new Error(`No diffuse map found for ${set.id}.`);
    const material = new THREE.MeshStandardMaterial({
      name: set.id,
      color: info.color || '#ffffff',
      roughness: info.roughness ?? .85,
      metalness: info.metalness ?? 0,
      normalScale: new THREE.Vector2(info.normal ?? .7, info.normal ?? .7),
      aoMapIntensity: .75,
      displacementScale: .035,
      displacementBias: -.0175,
      envMapIntensity: .85,
      ...textures,
    });
    completed += 1;
    progress(completed / total, set.id);
    return [set.id, { material, textures, info, files: set.files, preview: findMap(set, 'map')?.url }];
  }));
  return Object.fromEntries(results);
}

export function geometryUV(geometry, u = 1, v = 1) {
  const uv = geometry.attributes.uv;
  if (uv) {
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * u, uv.getY(i) * v);
    geometry.setAttribute('uv1', uv.clone());
  }
  return geometry;
}

export function boxGeometry(width, height, depth, tile = 3, subdivisions = 1) {
  const geometry = new THREE.BoxGeometry(width, height, depth, subdivisions, subdivisions, subdivisions);
  const uv = geometry.attributes.uv;
  const dimensions = [[depth, height], [depth, height], [width, depth], [width, depth], [width, height], [width, height]];
  const verticesPerFace = (subdivisions + 1) ** 2;
  for (let face = 0; face < 6; face++) {
    const [u, v] = dimensions[face];
    for (let i = face * verticesPerFace; i < (face + 1) * verticesPerFace; i++) uv.setXY(i, uv.getX(i) * u / tile, uv.getY(i) * v / tile);
  }
  geometry.setAttribute('uv1', uv.clone());
  return geometry;
}

export function planeGeometry(width, depth, tile = 3, segments = 1) {
  return geometryUV(new THREE.PlaneGeometry(width, depth, segments, segments), width / tile, depth / tile);
}

export function getEnvironment() {
  const preferred = assets.environments.find((file) => file.name === 'urban_street_03_2k.hdr');
  if (!preferred && !assets.environments.length) throw new Error('No HDRI found in /public/env/.');
  return preferred || assets.environments[0];
}

export { assets };
