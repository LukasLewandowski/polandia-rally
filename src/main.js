import * as THREE from 'three';
import { RallyStage, terrainHeight } from './track.js';
import { RallyVehicle } from './vehicle.js';
import { RallyCarVisual } from './car.js';
import './style.css';

const $ = (id) => document.getElementById(id);
const viewport = $('viewport');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xaabfc5);
scene.fog = new THREE.FogExp2(0xaabfc5, 0.0047);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.outputColorSpace = THREE.SRGBColorSpace;
viewport.appendChild(renderer.domElement);

const camera = new THREE.PerspectiveCamera(66, window.innerWidth / window.innerHeight, 0.08, 500);
const hemi = new THREE.HemisphereLight(0xeaf5f0, 0x758c78, 1.5);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffedc9, 2.4);
sun.position.set(-60, 95, -45);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -78;
sun.shadow.camera.right = 78;
sun.shadow.camera.top = 78;
sun.shadow.camera.bottom = -78;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 270;
sun.shadow.bias = -0.0003;
scene.add(sun, sun.target);

const stage = new RallyStage(scene);
const vehicle = new RallyVehicle(stage);
const car = new RallyCarVisual(scene);
car.update(vehicle);

const dustMax = 220;
const dustPositions = new Float32Array(dustMax * 3);
const dustAge = new Float32Array(dustMax);
const dustVelocity = Array.from({ length: dustMax }, () => new THREE.Vector3());
for (let i = 0; i < dustMax; i++) dustPositions[i * 3 + 1] = -1000;
const dustGeo = new THREE.BufferGeometry();
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xb8a991, size: 0.46, transparent: true, opacity: 0.42, depthWrite: false, sizeAttenuation: true }));
dust.frustumCulled = false;
scene.add(dust);
let dustCursor = 0, dustTimer = 0;

let mode = 'menu';
let elapsed = 0;
let cameraMode = 0;
let checkpoint = 0;
const checkpoints = [];
for (let d = 140; d < stage.length - 60; d += 140) checkpoints.push(d);
const keys = new Set();
const touch = new Set();
const camTarget = new THREE.Vector3();
const smoothCamera = new THREE.Vector3();
const STEP = 1 / 120;
let accumulator = 0, lastFrame = performance.now(), externalClock = false;
let currentControls = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };

function keyDown(...names) { return names.some((name) => keys.has(name)); }
function getControls() {
  let throttle = keyDown('KeyW', 'ArrowUp') || touch.has('throttle') ? 1 : 0;
  let brake = keyDown('KeyS', 'ArrowDown') || touch.has('brake') ? 1 : 0;
  // The chase camera faces +z, so screen-right is local -x.
  let steer = (keyDown('KeyA', 'ArrowLeft') || touch.has('left') ? 1 : 0)
    - (keyDown('KeyD', 'ArrowRight') || touch.has('right') ? 1 : 0);
  let handbrake = keyDown('Space') || touch.has('handbrake') ? 1 : 0;
  const pad = Array.from(navigator.getGamepads?.() || []).find((p) => p?.connected);
  if (pad) {
    const axis = Math.abs(pad.axes[0] || 0) < 0.10 ? 0 : Math.sign(pad.axes[0]) * (Math.abs(pad.axes[0]) - 0.10) / 0.90;
    if (Math.abs(axis) > Math.abs(steer)) steer = -Math.sign(axis) * Math.abs(axis) ** 1.35;
    throttle = Math.max(throttle, pad.buttons[7]?.value || 0);
    brake = Math.max(brake, pad.buttons[6]?.value || 0);
    handbrake = Math.max(handbrake, pad.buttons[0]?.value || 0);
  }
  // A released digital steering key gently catches the slide.
  if (Math.abs(steer) < 0.01 && vehicle.forwardSpeed > 5) {
    steer = THREE.MathUtils.clamp(Math.atan2(vehicle.lateralSpeed, vehicle.forwardSpeed) * 0.48, -0.20, 0.20);
  }
  return { throttle, brake, steer, handbrake };
}

function formatTime(seconds) {
  const min = Math.floor(seconds / 60);
  const sec = Math.floor(seconds % 60);
  const hund = Math.floor((seconds % 1) * 100);
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${String(hund).padStart(2, '0')}`;
}

function showMode(next) {
  mode = next;
  $('menu').classList.toggle('hidden', next !== 'menu');
  $('pause').classList.toggle('hidden', next !== 'paused');
  $('finish').classList.toggle('hidden', next !== 'finished');
  $('hud').classList.toggle('hidden', next === 'menu');
  $('touch-controls').classList.toggle('hidden', next !== 'racing' || !window.matchMedia('(pointer: coarse)').matches);
}

function resetRace() {
  vehicle.reset();
  car.update(vehicle);
  cameraMode = 0;
  elapsed = 0;
  checkpoint = 0;
  accumulator = 0;
  dustAge.fill(0);
  for (let i = 0; i < dustMax; i++) dustPositions[i * 3 + 1] = -1000;
  dustGeo.attributes.position.needsUpdate = true;
  smoothCamera.copy(vehicle.position).add(new THREE.Vector3(0, 5, -11));
  updateHud();
}

function startRace() { resetRace(); showMode('racing'); render(); }
function pauseRace() { if (mode === 'racing') showMode('paused'); else if (mode === 'paused') showMode('racing'); }

function updateHud() {
  $('speed').textContent = String(Math.round(Math.abs(vehicle.forwardSpeed) * 3.6)).padStart(3, '0');
  $('gear').textContent = vehicle.gear < 0 ? 'R' : String(vehicle.gear);
  $('timer').textContent = formatTime(elapsed);
  $('surface').textContent = ({ gravel: 'SZUTER', tarmac: 'ASFALT', grass: 'POBOCZE' })[vehicle.surface];
  $('stage-progress').textContent = `${Math.round(vehicle.distance)} / ${Math.round(stage.length)} m`;
  $('progress-fill').style.width = `${Math.min(100, vehicle.distance / stage.length * 100)}%`;
}

function updateDust(dt) {
  for (let i = 0; i < dustMax; i++) {
    if (dustAge[i] <= 0) continue;
    dustAge[i] -= dt;
    if (dustAge[i] <= 0) { dustPositions[i * 3 + 1] = -1000; continue; }
    dustPositions[i * 3] += dustVelocity[i].x * dt;
    dustPositions[i * 3 + 1] += dustVelocity[i].y * dt;
    dustPositions[i * 3 + 2] += dustVelocity[i].z * dt;
    dustVelocity[i].multiplyScalar(1 - dt * 0.65);
  }
  const onLoose = vehicle.wheels.some((w) => w.onGround && w.surface !== 'tarmac');
  if (onLoose && vehicle.speed > 5) {
    dustTimer += dt;
    const interval = vehicle.surface === 'grass' ? 0.025 : 0.018;
    while (dustTimer >= interval) {
      dustTimer -= interval;
      const i = dustCursor++ % dustMax;
      const back = new THREE.Vector3(0, -0.28, -1.75).applyQuaternion(vehicle.quaternion).add(vehicle.position);
      dustPositions[i * 3] = back.x + (Math.random() - 0.5) * 0.7;
      dustPositions[i * 3 + 1] = terrainHeight(back.x, back.z) + 0.25;
      dustPositions[i * 3 + 2] = back.z + (Math.random() - 0.5) * 0.7;
      dustVelocity[i].copy(vehicle.velocity).multiplyScalar(0.18).add(new THREE.Vector3((Math.random() - 0.5) * 1.3, 0.5 + Math.random(), (Math.random() - 0.5) * 1.3));
      dustAge[i] = 0.7 + Math.random() * 0.6;
    }
  } else dustTimer = 0;
  dustGeo.attributes.position.needsUpdate = true;
}

function update(dt) {
  if (mode !== 'racing') return;
  elapsed += dt;
  currentControls = getControls();
  vehicle.setControls(currentControls);
  vehicle.step(dt);
  car.update(vehicle);
  updateDust(dt);
  if (checkpoint < checkpoints.length && vehicle.distance >= checkpoints[checkpoint]
      && stage.nearest(vehicle.position.x, vehicle.position.z, vehicle.trackIndex).distance < stage.width + 3) checkpoint++;
  if (checkpoint >= checkpoints.length && vehicle.distance >= stage.length - 18
      && stage.nearest(vehicle.position.x, vehicle.position.z, vehicle.trackIndex).distance < stage.width + 4) {
    $('final-time').textContent = formatTime(elapsed);
    showMode('finished');
  }
  updateHud();
}

function updateCamera(dt) {
  const direction = new THREE.Vector3(0, 0, 1).applyQuaternion(vehicle.quaternion);
  direction.y = 0; direction.normalize();
  const p = vehicle.position;
  if (mode === 'menu') {
    const t = performance.now() * 0.00012;
    smoothCamera.set(p.x + 9 + Math.sin(t) * 1.5, p.y + 4.5, p.z + 10);
    camTarget.set(p.x, p.y + 0.8, p.z);
  } else if (cameraMode === 0) {
    const desired = p.clone().addScaledVector(direction, -8.8).add(new THREE.Vector3(0, 3.35, 0));
    smoothCamera.lerp(desired, 1 - Math.exp(-5 * dt));
    camTarget.copy(p).addScaledVector(direction, 5.5).add(new THREE.Vector3(0, 1.1, 0));
  } else {
    const desired = p.clone().addScaledVector(direction, 1.2).add(new THREE.Vector3(0, 0.85, 0));
    smoothCamera.lerp(desired, 1 - Math.exp(-12 * dt));
    camTarget.copy(p).addScaledVector(direction, 22).add(new THREE.Vector3(0, 0.35, 0));
  }
  camera.position.copy(smoothCamera);
  camera.lookAt(camTarget);
  sun.position.copy(p).add(new THREE.Vector3(-60, 95, -45));
  sun.target.position.copy(p);
  sun.target.updateMatrixWorld();
}

function render(dt = 1 / 60) {
  updateCamera(dt);
  renderer.render(scene, camera);
}

function advance(ms) {
  accumulator += Math.min(ms / 1000, 0.2);
  let steps = 0;
  while (accumulator >= STEP && steps < 24) {
    update(STEP);
    accumulator -= STEP;
    steps++;
  }
  render(Math.max(STEP, ms / 1000));
}

function frame(now) {
  const elapsedMs = Math.min(100, Math.max(0, now - lastFrame));
  lastFrame = now;
  if (!externalClock) advance(elapsedMs);
  requestAnimationFrame(frame);
}

window.advanceTime = (ms) => { externalClock = true; advance(ms); };
window.render_game_to_text = () => JSON.stringify({
  coordinateSystem: '+z along stage; +x screen-left at stage start; metres',
  mode,
  time: Number(elapsed.toFixed(2)),
  position: { x: Number(vehicle.position.x.toFixed(2)), y: Number(vehicle.position.y.toFixed(2)), z: Number(vehicle.position.z.toFixed(2)) },
  speedKmh: Number((Math.abs(vehicle.forwardSpeed) * 3.6).toFixed(1)),
  lateralSpeed: Number(vehicle.lateralSpeed.toFixed(2)),
  gear: vehicle.gear,
  rpm: Math.round(vehicle.rpm),
  boost: Number(vehicle.boost.toFixed(2)),
  surface: vehicle.surface,
  progress: { distance: Math.round(vehicle.distance), length: Math.round(stage.length), checkpoint, totalCheckpoints: checkpoints.length },
  controls: currentControls,
  wheels: vehicle.wheels.map((w) => ({ grounded: w.onGround, load: Math.round(w.load), slip: Number(w.slipRatio.toFixed(2)), surface: w.surface })),
  camera: cameraMode === 0 ? 'chase' : 'hood',
});
if (import.meta.env.DEV) {
  window.__rallyTest = {
    approachFinish() {
      const s = stage.samples[stage.samples.length - 3];
      vehicle.position.set(s.x, terrainHeight(s.x, s.z) + 0.68, s.z);
      vehicle.velocity.set(0, 0, 0);
      vehicle.angularVelocity.set(0, 0, 0);
      vehicle.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(s.tangent.x, s.tangent.z));
      vehicle.trackIndex = s.index;
      vehicle.distance = stage.length - 5;
      checkpoint = checkpoints.length;
      car.update(vehicle);
    },
  };
}

$('start-btn').addEventListener('click', startRace);
$('resume-btn').addEventListener('click', () => showMode('racing'));
$('restart-pause-btn').addEventListener('click', startRace);
$('restart-finish-btn').addEventListener('click', startRace);
window.addEventListener('keydown', (event) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
  keys.add(event.code);
  if (event.repeat) return;
  if (event.code === 'Enter' && mode === 'menu') startRace();
  if (event.code === 'KeyP' || event.code === 'Escape') pauseRace();
  if (event.code === 'KeyR' && mode !== 'menu') startRace();
  if (event.code === 'KeyC') cameraMode = 1 - cameraMode;
  if (event.code === 'KeyF') {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.();
  }
});
window.addEventListener('keyup', (event) => keys.delete(event.code));
window.addEventListener('blur', () => { keys.clear(); if (mode === 'racing') showMode('paused'); });
for (const button of document.querySelectorAll('[data-control]')) {
  const name = button.dataset.control;
  button.addEventListener('pointerdown', (event) => { event.preventDefault(); button.setPointerCapture(event.pointerId); touch.add(name); button.classList.add('pressed'); });
  const release = () => { touch.delete(name); button.classList.remove('pressed'); };
  button.addEventListener('pointerup', release);
  button.addEventListener('pointercancel', release);
  button.addEventListener('lostpointercapture', release);
}
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

showMode('menu');
smoothCamera.copy(vehicle.position).add(new THREE.Vector3(9, 4.5, 10));
render();
$('loading').classList.add('hidden');
requestAnimationFrame(frame);
