import * as THREE from 'three';
import { OrbitControls, PointerLockControls } from 'three-stdlib';
import { cityGroundHeight } from './city.js';

const WALK_START = new THREE.Vector3(0, .04, 17);
const EYE = 1.65;
const forwardVector = (yaw) => new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
const rightVector = (yaw) => new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));

export class CityControls {
  constructor(camera, canvas, character, vehicle, colliders, callbacks = {}) {
    this.camera = camera; this.canvas = canvas; this.character = character; this.vehicle = vehicle; this.colliders = colliders; this.callbacks = callbacks;
    this.mode = 'walk'; this.firstPerson = false; this.keys = new Set(); this.velocity = new THREE.Vector3(); this.verticalVelocity = 0; this.grounded = true; this.yaw = 0; this.pitch = .15; this.dragging = false; this.lastPointer = { x: 0, y: 0 }; this.actionTimer = 0; this.locked = false;
    this.orbit = new OrbitControls(camera, canvas); this.orbit.enabled = false; this.orbit.enableDamping = true; this.orbit.dampingFactor = .08; this.orbit.minDistance = 5; this.orbit.maxDistance = 110; this.orbit.maxPolarAngle = Math.PI / 2 - .035; this.orbit.target.set(0, 2, -4);
    this.pointer = new PointerLockControls(camera, canvas); this.pointer.pointerSpeed = .8;
    this.pointer.addEventListener('lock', () => { this.locked = true; this.callbacks.lock?.(true); });
    this.pointer.addEventListener('unlock', () => { this.locked = false; this.keys.clear(); this.callbacks.lock?.(false); });
    document.addEventListener('pointerlockerror', () => { if (this.firstPerson) this.callbacks.fallback?.(); });
    window.addEventListener('keydown', (event) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
      const code = event.code || ({ w: 'KeyW', a: 'KeyA', s: 'KeyS', d: 'KeyD', ' ': 'Space' }[event.key?.toLowerCase()] || '');
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'Space'].includes(code)) { if (this.mode !== 'orbit') event.preventDefault(); this.keys.add(code); if (code === 'Space' && this.mode === 'walk' && this.grounded && !event.repeat) this.jump(); }
      if (event.repeat) return;
      if (code === 'KeyV') this.callbacks.spawn?.();
      if (code === 'KeyE') this.callbacks.enter?.();
      if (code === 'KeyC') this.toggleView();
      if (code === 'KeyR') this.reset();
      if (code === 'KeyH') this.callbacks.help?.();
      if (code === 'KeyF') this.callbacks.fullscreen?.();
      if (/^Digit[1-9]$/.test(code)) this.callbacks.action?.(Number(code.slice(-1)) - 1);
    });
    window.addEventListener('keyup', (event) => this.keys.delete(event.code || ''));
    window.addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('pointerdown', (event) => {
      if (this.mode === 'orbit') return;
      this.dragging = true; this.lastPointer = { x: event.clientX, y: event.clientY }; canvas.setPointerCapture?.(event.pointerId);
      if (this.firstPerson && event.pointerType !== 'touch') this.requestLock();
    });
    canvas.addEventListener('pointermove', (event) => {
      if (!this.dragging || this.mode === 'orbit' || this.locked) return;
      const dx = event.clientX - this.lastPointer.x, dy = event.clientY - this.lastPointer.y; this.lastPointer = { x: event.clientX, y: event.clientY };
      if (this.mode === 'walk') { this.yaw -= dx * .003; this.pitch = THREE.MathUtils.clamp(this.pitch + dy * .002, -.15, .7); }
      else if (this.mode === 'drive') this.driveOrbit = (this.driveOrbit || 0) - dx * .003;
    });
    for (const event of ['pointerup', 'pointercancel']) canvas.addEventListener(event, () => { this.dragging = false; });
    this.reset();
  }

  requestLock() {
    if (!this.firstPerson || this.locked) return;
    try { const result = this.canvas.requestPointerLock?.(); result?.catch?.(() => this.callbacks.fallback?.()); } catch { this.callbacks.fallback?.(); }
  }

  setMode(mode) {
    if (mode === this.mode) return;
    if (mode === 'walk' && this.mode === 'drive') this.exitVehicle();
    this.mode = mode; this.keys.clear(); this.velocity.set(0, 0, 0); this.orbit.enabled = mode === 'orbit';
    if (mode === 'orbit') { if (document.pointerLockElement === this.canvas) document.exitPointerLock(); this.orbit.target.set(0, 2, -4); this.camera.position.set(48, 38, 58); this.camera.lookAt(this.orbit.target); this.orbit.update(); }
    if (mode === 'walk') { this.character.group.visible = true; this.firstPerson = false; }
    this.callbacks.mode?.(mode);
  }

  toggleView() {
    if (this.mode !== 'walk') return;
    this.firstPerson = !this.firstPerson;
    if (this.firstPerson) this.requestLock(); else if (document.pointerLockElement === this.canvas) document.exitPointerLock();
    this.callbacks.view?.(this.firstPerson);
  }

  spawnVehicle() {
    const direction = this.mode === 'drive' ? forwardVector(this.vehicle.yaw) : forwardVector(this.yaw); const origin = this.mode === 'drive' ? this.vehicle.position : this.character.group.position; this.vehicle.spawn(origin, direction); this.character.group.visible = false; this.mode = 'drive'; this.orbit.enabled = false; this.firstPerson = false; this.keys.clear(); this.velocity.set(0, 0, 0); this.driveOrbit = 0;
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
    this.callbacks.mode?.('drive');
  }

  exitVehicle() {
    if (!this.vehicle.spawned) return;
    this.vehicle.exit(); this.character.group.visible = true; this.character.group.position.copy(this.vehicle.position).addScaledVector(rightVector(this.vehicle.yaw), 2.3); this.character.group.position.y = cityGroundHeight(this.character.group.position.x, this.character.group.position.z); this.yaw = this.vehicle.yaw; this.mode = 'walk'; this.firstPerson = false; this.keys.clear(); this.callbacks.mode?.('walk');
  }

  enterVehicle() {
    if (this.mode === 'drive') { this.exitVehicle(); return; }
    if (this.vehicle.spawned && this.character.group.position.distanceTo(this.vehicle.position) < 6) { this.vehicle.driving = true; this.character.group.visible = false; this.mode = 'drive'; this.orbit.enabled = false; this.driveOrbit = 0; this.callbacks.mode?.('drive'); }
    else this.callbacks.spawn?.();
  }

  jump() { if (this.grounded && this.mode === 'walk') { this.verticalVelocity = 5.4; this.grounded = false; this.actionTimer = .8; this.character.play('Jump'); } }

  action(name) { this.character.play(name); const clip = this.character.findClip(name); this.actionTimer = clip?.duration ? clip.duration + .3 : 2.5; }

  inside(collider, x, z, radius = 0) { if (collider.type === 'circle') return Math.hypot(x - collider.x, z - collider.z) < collider.radius + radius; return x > collider.minX - radius && x < collider.maxX + radius && z > collider.minZ - radius && z < collider.maxZ + radius; }
  collides(x, z, feet = 0) { if (Math.abs(x) > 68 || Math.abs(z) > 68) return true; return this.colliders.some((collider) => feet < collider.top - .1 && feet + EYE > collider.bottom && this.inside(collider, x, z, .32)); }

  reset() {
    this.character.group.position.copy(WALK_START); this.character.group.rotation.y = 0; this.character.group.visible = true; this.character.play('Idle'); this.yaw = 0; this.pitch = .15; this.velocity.set(0, 0, 0); this.verticalVelocity = 0; this.grounded = true; this.mode = 'walk'; this.firstPerson = false; this.orbit.enabled = false; this.keys.clear(); this.driveOrbit = 0;
    if (this.vehicle.spawned) { this.vehicle.exit(); this.vehicle.group.visible = false; this.vehicle.spawned = false; }
    this.camera.position.set(0, 3.4, 23); this.camera.lookAt(0, 1.4, 13); this.callbacks.mode?.('walk'); this.callbacks.reset?.();
  }

  locate(anchor) { if (!anchor) return; this.setMode('orbit'); this.camera.position.fromArray(anchor.position); this.orbit.target.fromArray(anchor.target); this.camera.lookAt(this.orbit.target); this.orbit.update(); }

  update(dt) {
    if (this.mode === 'orbit') { this.orbit.update(); return; }
    if (this.mode === 'drive') {
      this.vehicle.update(dt, { forward: this.keys.has('KeyW') || this.keys.has('ArrowUp'), back: this.keys.has('KeyS') || this.keys.has('ArrowDown'), left: this.keys.has('KeyA') || this.keys.has('ArrowLeft'), right: this.keys.has('KeyD') || this.keys.has('ArrowRight'), handbrake: this.keys.has('Space'), boost: this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') });
      const yaw = this.vehicle.yaw + (this.driveOrbit || 0); const forward = forwardVector(yaw); const desired = this.vehicle.position.clone().addScaledVector(forward, -7.8 - this.vehicle.speed * .012); desired.y += 3.5 + this.vehicle.speed * .006;
      this.camera.position.lerp(desired, 1 - Math.exp(-5 * dt)); this.camera.lookAt(this.vehicle.position.clone().addScaledVector(forward, 4).add(new THREE.Vector3(0, 1.1, 0))); this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 55 + this.vehicle.speed * .045, 3, dt); this.camera.updateProjectionMatrix(); return;
    }
    const position = this.character.group.position;
    if (this.firstPerson) { const direction = this.camera.getWorldDirection(new THREE.Vector3()); this.yaw = Math.atan2(-direction.x, -direction.z); }
    const forward = forwardVector(this.yaw), right = rightVector(this.yaw); let x = 0, z = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) z += 1; if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) z -= 1; if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1; if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    const direction = forward.multiplyScalar(z).addScaledVector(right, x); const moving = direction.lengthSq() > 0; if (moving) direction.normalize();
    const sprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'); const speed = sprint ? 7.2 : 3.6; direction.multiplyScalar(speed); const damping = 1 - Math.exp(-11 * dt);
    this.velocity.x = THREE.MathUtils.lerp(this.velocity.x, direction.x, damping); this.velocity.z = THREE.MathUtils.lerp(this.velocity.z, direction.z, damping);
    const nx = position.x + this.velocity.x * dt, nz = position.z + this.velocity.z * dt;
    if (!this.collides(nx, position.z, position.y)) position.x = nx; else this.velocity.x = 0;
    if (!this.collides(position.x, nz, position.y)) position.z = nz; else this.velocity.z = 0;
    if (moving) { const target = Math.atan2(-this.velocity.x, -this.velocity.z); let delta = THREE.MathUtils.euclideanModulo(target - this.character.group.rotation.y + Math.PI, Math.PI * 2) - Math.PI; this.character.group.rotation.y += delta * (1 - Math.exp(-12 * dt)); }
    this.verticalVelocity -= 15 * dt; position.y += this.verticalVelocity * dt; const ground = cityGroundHeight(position.x, position.z);
    if (position.y <= ground) { position.y = ground; this.verticalVelocity = 0; this.grounded = true; } else this.grounded = false;
    if (this.actionTimer > 0) this.actionTimer -= dt; else this.character.play(moving ? (sprint ? 'Run' : 'Walk') : 'Idle');
    this.character.update(dt, { moving, sprint, airborne: !this.grounded });
    if (this.firstPerson) { this.camera.position.copy(position).add(new THREE.Vector3(0, EYE, 0)); }
    else { const desired = position.clone().addScaledVector(forwardVector(this.yaw), -5.8); desired.y += 3.1 + this.pitch * 2; this.camera.position.lerp(desired, 1 - Math.exp(-7 * dt)); const target = position.clone().addScaledVector(forwardVector(this.yaw), 2.2); target.y += 1.35; this.camera.lookAt(target); }
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 55, 4, dt); this.camera.updateProjectionMatrix();
  }

  get heading() { const direction = this.camera.getWorldDirection(new THREE.Vector3()); return (THREE.MathUtils.radToDeg(Math.atan2(direction.x, -direction.z)) + 360) % 360; }
}
