import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { cleanClip, loadActions, loadModel, normalizeModel } from './asset-loader.js';

const standard = (color, roughness = .8, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const fallbackActions = ['Idle', 'Walk', 'Run', 'Jump', 'Wave', 'Crouch', 'Dance'];

function mesh(geometry, material, parent, x = 0, y = 0, z = 0) {
  const object = new THREE.Mesh(geometry, material); object.position.set(x, y, z); object.castShadow = true; object.receiveShadow = true; parent.add(object); return object;
}

function buildFallback() {
  const group = new THREE.Group(); group.name = 'James fallback';
  const skin = standard('#b98562', .72); const jacket = standard('#303b37', .82); const shirt = standard('#b5a78b', .9); const jeans = standard('#26343b', .88); const shoes = standard('#171d1b', .65); const hair = standard('#2c241e', .92); const trim = standard('#c6b99a', .55, .15);
  const hips = new THREE.Group(); hips.position.y = .88; group.add(hips);
  mesh(new THREE.CapsuleGeometry(.24, .25, 6, 12), jeans, hips, 0, .05, 0);
  const torso = new THREE.Group(); torso.position.y = .18; hips.add(torso);
  mesh(new THREE.CapsuleGeometry(.29, .42, 8, 16), jacket, torso, 0, .3, 0);
  mesh(new THREE.BoxGeometry(.21, .38, .035), shirt, torso, 0, .3, -.285);
  mesh(new THREE.BoxGeometry(.025, .42, .04), trim, torso, -.12, .3, -.31);
  mesh(new THREE.BoxGeometry(.025, .42, .04), trim, torso, .12, .3, -.31);
  mesh(new THREE.BoxGeometry(.42, .06, .12), jacket, torso, 0, -.02, -.2);
  const backpack = standard('#4b5543', .9); const packTrim = standard('#c66b3d', .65);
  mesh(new RoundedBoxGeometry(.39, .48, .18, 2, .08), backpack, torso, 0, .28, .29);
  mesh(new RoundedBoxGeometry(.25, .19, .08, 2, .04), backpack, torso, 0, .15, .4);
  mesh(new THREE.BoxGeometry(.08, .08, .025), packTrim, torso, 0, .33, .4);
  mesh(new THREE.BoxGeometry(.06, .48, .05), backpack, torso, -.19, .3, -.24);
  mesh(new THREE.BoxGeometry(.06, .48, .05), backpack, torso, .19, .3, -.24);
  const head = new THREE.Group(); head.position.set(0, .78, 0); torso.add(head);
  mesh(new THREE.SphereGeometry(.19, 20, 16), skin, head, 0, .1, 0);
  mesh(new THREE.SphereGeometry(.195, 20, 12, 0, Math.PI * 2, 0, Math.PI * .58), hair, head, 0, .13, .01);
  mesh(new THREE.BoxGeometry(.07, .08, .07), skin, head, 0, .08, -.18);
  const arms = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(side * .34, .48, 0); torso.add(arm);
    mesh(new THREE.CapsuleGeometry(.09, .24, 5, 10), jacket, arm, 0, -.14, 0);
    const forearm = new THREE.Group(); forearm.position.y = -.3; arm.add(forearm);
    mesh(new THREE.CapsuleGeometry(.075, .22, 5, 10), jacket, forearm, 0, -.12, 0);
    mesh(new THREE.SphereGeometry(.075, 10, 8), skin, forearm, 0, -.28, 0);
    arms.push({ arm, forearm });
  }
  const legs = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Group(); leg.position.set(side * .14, -.08, 0); hips.add(leg);
    mesh(new THREE.CapsuleGeometry(.105, .3, 5, 10), jeans, leg, 0, -.2, 0);
    const shin = new THREE.Group(); shin.position.y = -.42; leg.add(shin);
    mesh(new THREE.CapsuleGeometry(.085, .28, 5, 10), jeans, shin, 0, -.16, 0);
    mesh(new THREE.BoxGeometry(.18, .13, .32), shoes, shin, 0, -.36, -.08);
    mesh(new THREE.BoxGeometry(.18, .035, .33), trim, shin, 0, -.42, -.08);
    legs.push({ leg, shin });
  }
  return { group, hips, torso, head, arms, legs };
}

export class Character {
  constructor(scene) {
    this.scene = scene; this.group = new THREE.Group(); this.group.name = 'Player'; scene.add(this.group);
    this.fallback = buildFallback(); this.group.add(this.fallback.group);
    this.root = this.fallback.group; this.mixer = null; this.clips = new Map(); this.current = 'Idle'; this.action = null; this.time = 0; this.source = 'fallback'; this.visible = true;
    this.group.position.set(0, .04, 17); this.group.rotation.y = 0;
  }

  async load(entry, actions = [], files = []) {
    const result = await loadModel(entry, files);
    const normalized = normalizeModel(result.root, 'character');
    if (/james/i.test(result.source)) normalized.root.rotation.y += Math.PI;
    this.group.remove(this.fallback.group); if (this.model) this.group.remove(this.model);
    this.model = normalized.wrapper; this.root = normalized.root; this.group.add(this.model);
    this.mixer = new THREE.AnimationMixer(this.root); this.clips.clear(); this.action = null;
    for (const clip of result.clips) if (clip.duration > .1) this.addClip(cleanClip(clip, this.root, result.source));
    for (const clip of await loadActions(actions, this.root, files)) this.addClip(clip);
    this.source = result.source; this.play('Idle');
    return this.availableActions();
  }

  addClip(clip) { this.clips.set(clip.name.toLowerCase(), clip); }

  availableActions() { return this.clips.size ? [...this.clips.values()].map((clip) => clip.name) : this.source === 'fallback' ? fallbackActions : []; }

  findClip(name) {
    const key = name.toLowerCase();
    if (this.clips.has(key)) return this.clips.get(key);
    const aliases = { idle: /idle|stand|breath/i, walk: /walk|walking/i, run: /run|jog|sprint/i, jump: /jump|leap/i, wave: /wave|hello|greet/i, crouch: /crouch|squat/i, dance: /dance|samba/i };
    return [...this.clips.values()].find((clip) => (aliases[key] || new RegExp(key, 'i')).test(clip.name));
  }

  play(name) {
    if (this.current === name && this.action) return;
    this.current = name;
    if (!this.mixer) return;
    const clip = this.findClip(name) || this.findClip('Idle');
    if (!clip) return;
    const loop = /^(?:idle|walk|start walking|run|fast run|fighting idle|wave|dance|crouch)$/i.test(name);
    const next = this.mixer.clipAction(clip); next.reset(); next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1); next.clampWhenFinished = !loop;
    if (this.action && this.action !== next) this.action.fadeOut(.22);
    next.fadeIn(.22).play(); this.action = next;
  }

  update(dt, state = {}) {
    this.time += dt;
    if (this.mixer) this.mixer.update(dt);
    if (this.source !== 'fallback') return;
    const parts = this.fallback;
    const moving = state.moving || false, sprint = state.sprint || false, airborne = state.airborne || false;
    const action = this.current.toLowerCase();
    const speed = sprint ? 13 : 8;
    const swing = moving ? Math.sin(this.time * speed) * (sprint ? .75 : .48) : Math.sin(this.time * 2) * .025;
    parts.hips.position.y = .88 + (moving ? Math.abs(Math.sin(this.time * speed)) * .035 : Math.sin(this.time * 2) * .012);
    parts.torso.rotation.z = moving ? Math.sin(this.time * speed) * .035 : 0;
    parts.head.rotation.y = Math.sin(this.time * .8) * .06;
    parts.legs[0].leg.rotation.x = swing; parts.legs[1].leg.rotation.x = -swing;
    parts.legs[0].shin.rotation.x = Math.max(0, -swing) * .55; parts.legs[1].shin.rotation.x = Math.max(0, swing) * .55;
    parts.arms[0].arm.rotation.x = -swing * .8; parts.arms[1].arm.rotation.x = swing * .8;
    parts.arms[0].forearm.rotation.x = -.12; parts.arms[1].forearm.rotation.x = -.12;
    if (airborne || action === 'jump') { parts.legs[0].leg.rotation.x = -.45; parts.legs[1].leg.rotation.x = .35; parts.arms[0].arm.rotation.x = -.6; parts.arms[1].arm.rotation.x = -.6; }
    if (action === 'wave') { parts.arms[1].arm.rotation.z = -2.3; parts.arms[1].forearm.rotation.x = -.25 + Math.sin(this.time * 8) * .25; }
    else { parts.arms[1].arm.rotation.z = 0; }
    if (action === 'crouch') { parts.hips.position.y = .55; parts.legs[0].leg.rotation.x = -.7; parts.legs[1].leg.rotation.x = -.7; parts.legs[0].shin.rotation.x = 1.2; parts.legs[1].shin.rotation.x = 1.2; }
    if (action === 'dance') { parts.hips.rotation.z = Math.sin(this.time * 4) * .12; parts.arms[0].arm.rotation.z = Math.sin(this.time * 4) * .7; parts.arms[1].arm.rotation.z = -Math.sin(this.time * 4) * .7; }
    else parts.hips.rotation.z = 0;
  }
}
