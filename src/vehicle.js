import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { loadModel, normalizeModel } from './asset-loader.js';
import { cityGroundHeight } from './city.js';

const mat = (color, roughness = .6, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const clamp = THREE.MathUtils.clamp;

function mesh(geometry, material, parent, x = 0, y = 0, z = 0) {
  const object = new THREE.Mesh(geometry, material); object.position.set(x, y, z); object.castShadow = true; object.receiveShadow = true; parent.add(object); return object;
}

function plateTexture() {
  const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 64;
  const context = canvas.getContext('2d'); context.fillStyle = '#d8d8bd'; context.fillRect(0, 0, 256, 64); context.fillStyle = '#151c18'; context.font = 'bold 30px monospace'; context.textAlign = 'center'; context.fillText('FIELDWORK', 128, 43);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; return texture;
}

function buildFallbackCar() {
  const group = new THREE.Group(); group.name = 'Fieldwork GT';
  const paint = new THREE.MeshPhysicalMaterial({ color: '#e65a2d', roughness: .27, metalness: .72, clearcoat: 1, clearcoatRoughness: .18 });
  const black = mat('#151b19', .4, .3), rubber = mat('#151815', .97), metal = mat('#8b9288', .25, .9), glass = new THREE.MeshPhysicalMaterial({ color: '#253b3b', roughness: .12, metalness: .35, clearcoat: 1, transparent: true, opacity: .86 });
  const light = new THREE.MeshStandardMaterial({ color: '#f5f0d7', emissive: '#fff0bd', emissiveIntensity: 2.5, roughness: .2 });
  const brake = new THREE.MeshStandardMaterial({ color: '#a81712', emissive: '#ff2418', emissiveIntensity: 1.1, roughness: .25 });
  mesh(new RoundedBoxGeometry(1.95, .48, 4.35, 3, .16), paint, group, 0, .66, 0);
  mesh(new RoundedBoxGeometry(1.85, .2, 1.35, 2, .08), paint, group, 0, .88, -1.37);
  mesh(new RoundedBoxGeometry(1.82, .22, 1.15, 2, .08), paint, group, 0, .88, 1.43);
  const cabin = new THREE.BufferGeometry();
  cabin.setAttribute('position', new THREE.Float32BufferAttribute([
    -.82,.86,-.95, .82,.86,-.95, -.70,1.42,-.52, .70,1.42,-.52,
    -.82,.86,1.0, .82,.86,1.0, -.70,1.42,.62, .70,1.42,.62,
  ], 3));
  cabin.setIndex([0,2,1,1,2,3,4,5,6,5,7,6,0,4,2,2,4,6,1,3,5,3,7,5,2,6,3,3,6,7]); cabin.computeVertexNormals();
  mesh(cabin, glass, group);
  mesh(new RoundedBoxGeometry(1.48, .09, 1.16, 2, .05), paint, group, 0, 1.46, .05);
  mesh(new RoundedBoxGeometry(.08, .68, .12, 1, .03), paint, group, -.78, 1.13, -.68);
  mesh(new RoundedBoxGeometry(.08, .68, .12, 1, .03), paint, group, .78, 1.13, -.68);
  mesh(new RoundedBoxGeometry(.08, .68, .12, 1, .03), paint, group, -.78, 1.13, .92);
  mesh(new RoundedBoxGeometry(.08, .68, .12, 1, .03), paint, group, .78, 1.13, .92);
  mesh(new RoundedBoxGeometry(.08, .1, 1.45, 1, .02), paint, group, -.82, 1.15, .15);
  mesh(new RoundedBoxGeometry(.08, .1, 1.45, 1, .02), paint, group, .82, 1.15, .15);
  mesh(new RoundedBoxGeometry(1.9, .13, .2, 1, .04), black, group, 0, .48, -2.08);
  mesh(new RoundedBoxGeometry(1.9, .14, .2, 1, .04), black, group, 0, .48, 2.08);
  mesh(new RoundedBoxGeometry(1.2, .15, .08, 1, .03), black, group, 0, .72, -2.18);
  for (const side of [-1, 1]) {
    mesh(new RoundedBoxGeometry(.48, .13, .08, 2, .04), light, group, side * .65, .84, -2.18);
    mesh(new RoundedBoxGeometry(.52, .11, .08, 2, .04), brake, group, side * .63, .82, 2.18);
    mesh(new RoundedBoxGeometry(.22, .12, .34, 2, .05), paint, group, side * 1.02, 1.12, -.35);
    mesh(new RoundedBoxGeometry(.12, .08, .27, 1, .03), black, group, side * .87, .68, .3);
    mesh(new THREE.CylinderGeometry(.07, .07, .25, 12), metal, group, side * .65, .44, 2.18).rotation.x = Math.PI / 2;
  }
  mesh(new RoundedBoxGeometry(1.8, .08, .28, 2, .03), black, group, 0, 1.12, 1.88);
  for (const side of [-1, 1]) mesh(new THREE.BoxGeometry(.08, .24, .12), black, group, side * .65, 1.01, 1.88);
  const plate = new THREE.MeshStandardMaterial({ map: plateTexture(), roughness: .7 });
  mesh(new THREE.PlaneGeometry(.62, .16), plate, group, 0, .68, 2.2);
  const wheels = [];
  for (const x of [-1, 1]) for (const z of [-1.36, 1.36]) {
    const pivot = new THREE.Group(); pivot.position.set(x * .97, .42, z); group.add(pivot);
    const wheel = new THREE.Group(); pivot.add(wheel);
    const tire = mesh(new THREE.CylinderGeometry(.42, .42, .28, 28), rubber, wheel); tire.rotation.z = Math.PI / 2;
    const rim = mesh(new THREE.CylinderGeometry(.29, .29, .295, 24), metal, wheel); rim.rotation.z = Math.PI / 2;
    const inner = mesh(new THREE.CylinderGeometry(.22, .22, .305, 20), black, wheel); inner.rotation.z = Math.PI / 2;
    for (let i = 0; i < 6; i++) {
      const spoke = mesh(new THREE.BoxGeometry(.32, .055, .48), metal, wheel); spoke.rotation.x = i * Math.PI / 3; spoke.position.x = x * .16;
    }
    wheels.push({ pivot, wheel, front: z < 0, side: x });
  }
  return { group, wheels, brake, light, paint };
}

function smokeTexture() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 64; const ctx = canvas.getContext('2d'); const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(230,232,220,.7)'); g.addColorStop(.35, 'rgba(205,210,194,.4)'); g.addColorStop(1, 'rgba(180,190,170,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(canvas);
}

export class Vehicle {
  constructor(scene, colliders) {
    this.scene = scene; this.colliders = colliders; this.group = new THREE.Group(); this.group.name = 'Vehicle'; scene.add(this.group);
    this.fallback = buildFallbackCar(); this.group.add(this.fallback.group); this.model = this.fallback.group; this.wheels = this.fallback.wheels; this.group.visible = false;
    this.position = this.group.position; this.yaw = 0; this.velocity = new THREE.Vector3(); this.speed = 0; this.steer = 0; this.driving = false; this.spawned = false; this.source = 'fallback'; this.boost = 1; this.drifting = false; this.headlights = true; this.brakeMaterials = [this.fallback.brake];
    this.skidIndex = 0; this.skidTimer = 0; this.smokeTimer = 0;
    const skidMaterial = new THREE.MeshStandardMaterial({ color: '#111714', transparent: true, opacity: .7, roughness: 1, depthWrite: false });
    this.skids = new THREE.InstancedMesh(new THREE.PlaneGeometry(.19, 1.15), skidMaterial, 360); this.skids.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.skids.frustumCulled = false; scene.add(this.skids);
    const dummy = new THREE.Object3D(); dummy.position.y = -100; dummy.updateMatrix(); for (let i = 0; i < 360; i++) this.skids.setMatrixAt(i, dummy.matrix);
    const count = 100; this.smokePositions = new Float32Array(count * 3); this.smokeSizes = new Float32Array(count); this.smokeAlphas = new Float32Array(count); this.smokeLife = new Float32Array(count); this.smokeVelocity = new Float32Array(count * 3);
    this.smokePositions.fill(-1000); this.smokeIndex = 0;
    const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.BufferAttribute(this.smokePositions, 3)); geometry.setAttribute('aSize', new THREE.BufferAttribute(this.smokeSizes, 1)); geometry.setAttribute('aAlpha', new THREE.BufferAttribute(this.smokeAlphas, 1));
    const material = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: smokeTexture() } }, vertexShader: 'attribute float aSize; attribute float aAlpha; varying float vAlpha; void main(){ vAlpha=aAlpha; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=aSize*(320.0/-mv.z); gl_Position=projectionMatrix*mv; }', fragmentShader: 'uniform sampler2D map; varying float vAlpha; void main(){ vec4 color=texture2D(map,gl_PointCoord); gl_FragColor=vec4(color.rgb,color.a*vAlpha); }' });
    this.smoke = new THREE.Points(geometry, material); this.smoke.frustumCulled = false; scene.add(this.smoke);
  }

  async load(entry, files = []) {
    const result = await loadModel(entry, files);
    result.root.updateMatrixWorld(true);
    const shadows = [];
    result.root.traverse((object) => {
      if (!object.isMesh || !/material_0/i.test(object.material?.name || '') || !/plane.*015/i.test(object.parent?.name || '')) return;
      const size = new THREE.Box3().setFromObject(object).getSize(new THREE.Vector3());
      if (size.y < .05) shadows.push(object.parent);
    });
    for (const shadow of shadows) shadow.removeFromParent();
    const normalized = normalizeModel(result.root, 'vehicle');
    this.group.remove(this.model); this.model = normalized.wrapper; this.group.add(this.model); this.wheels = []; this.brakeMaterials = []; this.source = result.source;
    const wheels = new Set();
    normalized.root.traverse((object) => {
      if (!object.isMesh) return;
      const material = Array.isArray(object.material) ? object.material[0] : object.material;
      if (/wheel|tire|tyre/i.test(`${object.name} ${material?.name || ''}`)) {
        const parent = object.parent;
        const wheel = parent && (/wheel|tire|tyre|circle/i.test(parent.name) || /tire|tyre/i.test(material?.name || '')) ? parent : object;
        if (wheels.has(wheel)) return;
        wheels.add(wheel);
        const world = wheel.getWorldPosition(new THREE.Vector3());
        let pivot = null;
        if (wheel.isGroup) {
          pivot = new THREE.Group(); pivot.name = `${wheel.name}-steering`; pivot.position.copy(wheel.position); wheel.parent.add(pivot); pivot.add(wheel); wheel.position.set(0, 0, 0);
        }
        this.wheels.push({ wheel, pivot, front: world.z < 0, side: world.x < 0 ? -1 : 1 });
      }
      if (/930_lights/i.test(material?.name || '') && !/refraction/i.test(material.name)) {
        const bounds = new THREE.Box3().setFromObject(object); const center = bounds.getCenter(new THREE.Vector3()); const size = bounds.getSize(new THREE.Vector3());
        if (center.z > 1.8 && size.x > 1) { object.material = material.clone(); object.material.emissive.set('#ff2418'); object.material.emissiveIntensity = .15; this.brakeMaterials.push(object.material); }
      }
    });
    return result.source;
  }

  spawn(position, direction) {
    const forward = direction.clone().setY(0).normalize(); if (forward.lengthSq() < .01) forward.set(0, 0, -1);
    this.group.visible = true; this.spawned = true; this.driving = true; this.velocity.set(0, 0, 0); this.speed = 0; this.boost = 1;
    this.position.copy(position).addScaledVector(forward, 5); this.position.y = cityGroundHeight(this.position.x, this.position.z); this.yaw = Math.atan2(-forward.x, -forward.z); this.group.rotation.y = this.yaw;
    if (this.blocked(this.position.x, this.position.z, 1.3)) { this.position.copy(position); this.position.y = cityGroundHeight(this.position.x, this.position.z); }
  }

  blocked(x, z, radius = 1.15) {
    if (Math.abs(x) > 72 || Math.abs(z) > 72) return true;
    for (const collider of this.colliders) {
      if (collider.type === 'circle') { if (Math.hypot(x - collider.x, z - collider.z) < collider.radius + radius) return true; }
      else if (x > collider.minX - radius && x < collider.maxX + radius && z > collider.minZ - radius && z < collider.maxZ + radius) return true;
    }
    return false;
  }

  update(dt, input = {}) {
    if (!this.spawned) return;
    if (this.driving) {
      const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      let longitudinal = this.velocity.dot(forward), lateral = this.velocity.dot(right);
      const throttle = input.forward ? 1 : 0, brake = input.back ? 1 : 0, handbrake = input.handbrake;
      const boosting = input.boost && throttle && this.boost > .02;
      if (throttle) longitudinal += (boosting ? 18 : 11.5) * dt;
      if (brake) longitudinal -= (longitudinal > .6 ? 21 : 7) * dt;
      if (!throttle && !brake) longitudinal *= Math.exp(-.42 * dt);
      longitudinal *= Math.exp(-(.025 + (handbrake ? .7 : 0)) * dt);
      longitudinal = clamp(longitudinal, -8, boosting ? 51 : 43);
      const steering = (input.left ? 1 : 0) - (input.right ? 1 : 0);
      this.steer = THREE.MathUtils.damp(this.steer, steering, 8, dt);
      const steerScale = clamp(Math.abs(longitudinal) / 8, 0, 1) * (handbrake ? 1.65 : 1);
      this.yaw += this.steer * (1.08 - Math.min(Math.abs(longitudinal) / 70, .6)) * steerScale * dt * Math.sign(longitudinal || 1);
      const grip = handbrake ? 1.25 : 8.5;
      lateral *= Math.exp(-grip * dt);
      if (handbrake && Math.abs(this.steer) > .1) lateral += this.steer * Math.abs(longitudinal) * .7 * dt;
      this.velocity.copy(forward).multiplyScalar(longitudinal).addScaledVector(right, lateral);
      const next = this.position.clone().addScaledVector(this.velocity, dt);
      if (!this.blocked(next.x, next.z)) this.position.copy(next); else { this.velocity.multiplyScalar(-.22); longitudinal *= -.22; }
      this.position.y = cityGroundHeight(this.position.x, this.position.z); this.group.rotation.y = this.yaw; this.speed = Math.abs(longitudinal) * 3.6;
      this.drifting = Math.abs(lateral) > 1.4 || (handbrake && Math.abs(this.steer) > .2 && this.speed > 20);
      this.boost = clamp(this.boost + (boosting ? -.2 : .08) * dt, 0, 1);
      this.skidTimer += dt; this.smokeTimer += dt;
      if (this.drifting && this.skidTimer > .045) { this.addSkids(); this.skidTimer = 0; }
      if (this.drifting && this.smokeTimer > .035) { this.addSmoke(); this.smokeTimer = 0; }
      for (const material of this.brakeMaterials) material.emissiveIntensity = brake || handbrake ? 4 : this.source === 'fallback' ? 1.1 : .15;
      for (const wheel of this.wheels) { if (wheel.wheel) wheel.wheel.rotation.x -= longitudinal * dt / .42; if (wheel.front && wheel.pivot) wheel.pivot.rotation.y = this.steer * .35; }
    } else this.drifting = false;
    this.updateSmoke(dt);
  }

  addSkids() {
    const dummy = new THREE.Object3D();
    for (const side of [-1, 1]) {
      const offset = new THREE.Vector3(side * .94, .035, 1.4).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
      dummy.position.copy(this.position).add(offset); dummy.position.y = .035; dummy.rotation.set(-Math.PI / 2, 0, -this.yaw); dummy.updateMatrix(); this.skids.setMatrixAt(this.skidIndex++ % 360, dummy.matrix);
    }
    this.skids.instanceMatrix.needsUpdate = true;
  }

  addSmoke() {
    for (const side of [-1, 1]) {
      const i = this.smokeIndex++ % 100; const offset = new THREE.Vector3(side * .94, .35, 1.5).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
      const point = this.position.clone().add(offset); this.smokePositions.set([point.x, point.y, point.z], i * 3); this.smokeSizes[i] = .6 + Math.random() * .35; this.smokeAlphas[i] = .65; this.smokeLife[i] = 1.3; this.smokeVelocity.set([(Math.random() - .5) * .7, .6 + Math.random() * .6, (Math.random() - .5) * .7], i * 3);
    }
  }

  updateSmoke(dt) {
    for (let i = 0; i < 100; i++) {
      if (this.smokeLife[i] <= 0) continue;
      this.smokeLife[i] -= dt; this.smokeAlphas[i] = Math.max(0, this.smokeLife[i] / 1.3) * .65; this.smokeSizes[i] += dt * 1.5;
      this.smokePositions[i * 3] += this.smokeVelocity[i * 3] * dt; this.smokePositions[i * 3 + 1] += this.smokeVelocity[i * 3 + 1] * dt; this.smokePositions[i * 3 + 2] += this.smokeVelocity[i * 3 + 2] * dt;
      if (this.smokeLife[i] <= 0) this.smokePositions[i * 3 + 1] = -1000;
    }
    for (const attribute of ['position', 'aSize', 'aAlpha']) this.smoke.geometry.attributes[attribute].needsUpdate = true;
  }

  exit() { this.driving = false; this.velocity.set(0, 0, 0); this.speed = 0; }
}
