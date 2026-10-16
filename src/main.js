import * as THREE from "three";
import { RallyStage, terrainHeight } from "./track.js";
import { VehiclePresentation, RallyCamera } from "./motion.js";
import { RallyVehicle } from "./vehicle.js";
import { RallyCarVisual } from "./car.js";
import { STAGES } from "./stages.js";
import { SURFACES } from "./surfaces.js";
import { RallyEffects } from "./effects.js";
import { RallyAudio } from "./audio.js";
import { DEFAULT_TUNING, normalizeTuning } from "./tuning.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import "./style.css";

const $ = (id) => document.getElementById(id);
const viewport = $("viewport");
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xaabfc5);
scene.fog = new THREE.FogExp2(0xaabfc5, 0.0047);
let renderer;
try {
  renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: "high-performance",
  });
} catch (error) {
  $("loading").classList.add("hidden");
  $("webgl-error").classList.remove("hidden");
  throw error;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.outputColorSpace = THREE.SRGBColorSpace;
viewport.appendChild(renderer.domElement);

const camera = new THREE.PerspectiveCamera(
  66,
  window.innerWidth / window.innerHeight,
  0.08,
  900,
);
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

const pmrem = new THREE.PMREMGenerator(renderer);
const room = new RoomEnvironment();
const environment = pmrem.fromScene(room, 0.04);
scene.environment = environment.texture;
scene.environmentIntensity = 0.45;
room.dispose();
pmrem.dispose();
let selectedStage = 0;
let stage = new RallyStage(scene, STAGES[selectedStage]);
const vehicle = new RallyVehicle(stage);
let tuning = { ...DEFAULT_TUNING };
try {
  tuning = normalizeTuning(JSON.parse(localStorage.getItem("rally-one-tuning") || "{}"));
} catch {
  tuning = { ...DEFAULT_TUNING };
}
vehicle.setTuning(tuning);
const presentation = new VehiclePresentation(vehicle);
const cameraRig = new RallyCamera(camera, terrainHeight);
const car = new RallyCarVisual(scene);
car.update(vehicle);

const effects = new RallyEffects(scene);
const audio = new RallyAudio();
const skyUniforms = {
  top: { value: new THREE.Color(0x7fa6b8) },
  bottom: { value: new THREE.Color(STAGES[0].sky) },
};
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(800, 24, 12),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: skyUniforms,
    vertexShader:
      "varying vec3 vSky; void main(){vSky=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}",
    fragmentShader: `varying vec3 vSky;uniform vec3 top;uniform vec3 bottom;
    void main(){vec3 p=normalize(vSky);float h=max(0.0,p.y);vec3 color=mix(bottom,top,pow(h,0.6));
    float cloud=sin(p.x*18.0+p.z*11.0)*sin(p.z*22.0-p.x*13.0)*0.5+sin(p.x*43.0)*0.16;
    float c=smoothstep(0.15,0.65,cloud)*smoothstep(0.03,0.2,h)*(1.0-smoothstep(0.5,0.9,h));
    gl_FragColor=vec4(mix(color,vec3(0.9,0.93,0.91),c*0.12),1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }`,
  }),
);
scene.add(sky);
let countdown = 0,
  pausedFrom = "racing",
  hudTimer = 0,
  noticeTimer = 0;
let mapBounds = null,
  paceNote = { title: "PROSTO", distance: 100 };
let bestTimes = {};
try {
  bestTimes =
    JSON.parse(localStorage.getItem("rally-one-records") || "{}") || {};
} catch {
  bestTimes = {};
}
function setAtmosphere() {
  const config = stage.config;
  scene.fog.color.setHex(config.sky);
  scene.fog.density = config.fog;
  skyUniforms.bottom.value.setHex(config.sky);
  skyUniforms.top.value.setHex(config.sky).multiplyScalar(0.78);
  sun.color.setHex(config.sun);
  sun.intensity = config.surface === "mud" ? 1.6 : 3;
  hemi.intensity = config.surface === "snow" ? 2.1 : 1.7;
  document.documentElement.style.setProperty("--accent", config.accent);
}
setAtmosphere();

let mode = "menu";
let settingsReturn = "menu";
let elapsed = 0;
let cameraMode = 0;
let checkpoint = 0;
let checkpoints = [];
function setCheckpoints() {
  checkpoints = [];
  for (let d = 140; d < stage.length - 60; d += 140) checkpoints.push(d);
}
setCheckpoints();
const keys = new Set();
const touch = new Set();
const camTarget = new THREE.Vector3();
const smoothCamera = new THREE.Vector3();
const STEP = 1 / 120;
let accumulator = 0,
  lastFrame = performance.now(),
  externalClock = false;
let currentControls = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };

function keyDown(...names) {
  return names.some((name) => keys.has(name));
}
function getControls() {
  let throttle = keyDown("KeyW", "ArrowUp") || touch.has("throttle") ? 1 : 0;
  let brake = keyDown("KeyS", "ArrowDown") || touch.has("brake") ? 1 : 0;
  // The chase camera faces +z, so screen-right is local -x.
  let steer =
    (keyDown("KeyA", "ArrowLeft") || touch.has("left") ? 1 : 0) -
    (keyDown("KeyD", "ArrowRight") || touch.has("right") ? 1 : 0);
  let handbrake = keyDown("Space") || touch.has("handbrake") ? 1 : 0;
  const pad = Array.from(navigator.getGamepads?.() || []).find(
    (p) => p?.connected,
  );
  if (pad) {
    const axis =
      Math.abs(pad.axes[0] || 0) < 0.1
        ? 0
        : (Math.sign(pad.axes[0]) * (Math.abs(pad.axes[0]) - 0.1)) / 0.9;
    if (Math.abs(axis) > Math.abs(steer))
      steer = -Math.sign(axis) * Math.abs(axis) ** 1.35;
    throttle = Math.max(throttle, pad.buttons[7]?.value || 0);
    brake = Math.max(brake, pad.buttons[6]?.value || 0);
    handbrake = Math.max(handbrake, pad.buttons[0]?.value || 0);
  }
  // A released digital steering key gently catches the slide.
  if (Math.abs(steer) < 0.01 && vehicle.forwardSpeed > 5) {
    steer = THREE.MathUtils.clamp(
      Math.atan2(vehicle.lateralSpeed, vehicle.forwardSpeed) * 1.5,
      -0.5,
      0.5,
    );
  }
  return { throttle, brake, steer, handbrake };
}

function formatTime(seconds) {
  const min = Math.floor(seconds / 60);
  const sec = Math.floor(seconds % 60);
  const hund = Math.floor((seconds % 1) * 100);
  return `${String(min).padStart(2, "0")}:${String(sec).padStart(2, "0")}.${String(hund).padStart(2, "0")}`;
}

function showMode(next) {
  const keepInput = mode === "countdown" && next === "racing";
  mode = next;
  if (!keepInput) {
    keys.clear();
    touch.clear();
  }
  document
    .querySelectorAll("[data-control]")
    .forEach((b) => b.classList.remove("pressed"));
  $("menu").classList.toggle("hidden", next !== "menu" && !(next === "settings" && settingsReturn === "menu"));
  $("pause").classList.toggle("hidden", next !== "paused");
  $("settings").classList.toggle("hidden", next !== "settings");
  $("finish").classList.toggle("hidden", next !== "finished");
  $("hud").classList.toggle("hidden", next === "menu" || (next === "settings" && settingsReturn === "menu"));
  $("countdown").classList.toggle("hidden", next !== "countdown");
  $("touch-controls").classList.toggle(
    "hidden",
    !["racing", "countdown"].includes(next) ||
      !window.matchMedia("(pointer: coarse)").matches,
  );
  if (!["racing", "countdown"].includes(next)) audio.stopVoice();
  audio.update(vehicle, next === "racing");
}

function resetRace() {
  vehicle.reset();
  presentation.reset();
  cameraRig.reset();
  car.update(presentation.pose);
  cameraMode = 0;
  elapsed = 0;
  checkpoint = 0;
  accumulator = 0;
  currentControls = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
  effects.reset();
  noticeTimer = 0;
  $("notice").classList.add("hidden");
  audio.lastCall = "";
  smoothCamera.copy(vehicle.position).add(new THREE.Vector3(0, 3.35, -8.8));
  updateHud();
}
function startRace() {
  audio.start();
  resetRace();
  countdown = 3;
  $("countdown").textContent = "3";
  showMode("countdown");
  render();
}
function pauseRace() {
  if (mode === "settings") {
    closeSettings();
    return;
  }
  if (mode === "racing" || mode === "countdown") {
    pausedFrom = mode;
    showMode("paused");
  } else if (mode === "paused") showMode(pausedFrom);
}
function syncSettings() {
  $("grip-assist").value = tuning.gripAssist;
  $("grip-value").textContent = `${tuning.gripAssist}%`;
  $("acceleration").value = tuning.acceleration;
  $("accel-value").textContent = `${tuning.acceleration}%`;
  $("setting-abs").checked = tuning.abs;
  $("setting-esp").checked = tuning.esp;
}
function applySettings() {
  tuning = normalizeTuning({
    gripAssist: $("grip-assist").value,
    acceleration: $("acceleration").value,
    abs: $("setting-abs").checked,
    esp: $("setting-esp").checked,
  });
  vehicle.setTuning(tuning);
  syncSettings();
  try {
    localStorage.setItem("rally-one-tuning", JSON.stringify(tuning));
  } catch {}
}
function openSettings() {
  if (mode === "settings") return;
  settingsReturn = mode;
  $("settings-back-btn").textContent =
    settingsReturn === "menu" ? "WRÓĆ DO WYBORU ODCINKA" : "WRÓĆ DO PAUZY";
  showMode("settings");
  syncSettings();
  $("grip-assist").focus();
}
function closeSettings() {
  if (mode !== "settings") return;
  showMode(settingsReturn);
  (settingsReturn === "menu" ? $("menu-settings-btn") : $("pause-settings-btn")).focus();
}
function returnToMenu() {
  showMode("menu");
  resetRace();
  updateMenu();
  render();
}
function recover() {
  const distance = checkpoint ? checkpoints[checkpoint - 1] : 5;
  const s =
    stage.samples.find((p) => p.distance >= distance) || stage.samples[3];
  vehicle.position.set(s.x, terrainHeight(s.x, s.z) + 0.68, s.z);
  vehicle.velocity.set(0, 0, 0);
  vehicle.angularVelocity.set(0, 0, 0);
  vehicle.quaternion.setFromAxisAngle(
    new THREE.Vector3(0, 1, 0),
    Math.atan2(s.tangent.x, s.tangent.z),
  );
  vehicle.trackIndex = s.index;
  vehicle.distance = s.distance;
  vehicle.gear = 1;
  vehicle.forwardSpeed = vehicle.speed = vehicle.lateralSpeed = 0;
  for (const w of vehicle.wheels) {
    w.omega = 0;
    w.patchLong = w.patchSide = 0;
    w.length = 0.36;
  }
  elapsed += 5;
  presentation.reset();
  cameraRig.reset();
  car.update(presentation.pose);
  smoothCamera.copy(vehicle.position).add(new THREE.Vector3(0, 3.35, -8.8));
  $("notice").textContent = "Powrót na drogę · +5 sekund";
  noticeTimer = 3;
  $("notice").classList.remove("hidden");
  showMode("racing");
  updateHud();
}
function selectStage(index) {
  selectedStage = index;
  stage.dispose();
  stage = new RallyStage(scene, STAGES[index]);
  vehicle.stage = stage;
  setCheckpoints();
  setAtmosphere();
  resetRace();
  updateMenu();
  render();
}
function mapPoint(x, z) {
  return {
    x: 10 + ((x - mapBounds.x) / mapBounds.w) * 80,
    y: 150 - ((z - mapBounds.z) / mapBounds.h) * 140,
  };
}
function updateMenu() {
  const c = stage.config;
  $("selected-name").textContent = c.name;
  $("stage-description").textContent = c.description;
  $("stage-weather").textContent = c.weather;
  $("stage-length").textContent = `${(stage.length / 1000).toFixed(2)} km`;
  $("best-time").textContent =
    `REKORD ${Number.isFinite(bestTimes[c.id]) ? formatTime(bestTimes[c.id]) : "—"}`;
  $("hud-stage").textContent = c.name.toUpperCase();
  $("pause-stage").textContent = `${c.country} / ${c.name}`;
  document
    .querySelectorAll("[data-stage]")
    .forEach((b) =>
      b.setAttribute(
        "aria-pressed",
        String(Number(b.dataset.stage) === selectedStage),
      ),
    );
  const xs = stage.samples.map((s) => s.x),
    zs = stage.samples.map((s) => s.z);
  mapBounds = {
    x: Math.min(...xs),
    z: Math.min(...zs),
    w: Math.max(...xs) - Math.min(...xs),
    h: Math.max(...zs) - Math.min(...zs),
  };
  $("map-road").setAttribute(
    "d",
    stage.samples
      .filter((_, i) => i % 4 === 0)
      .map((s, i) => {
        const p = mapPoint(s.x, s.z);
        return `${i ? "L" : "M"}${p.x.toFixed(1)},${p.y.toFixed(1)}`;
      })
      .join(" "),
  );
}
function updatePacenote() {
  const start = vehicle.trackIndex;
  let index = start;
  while (
    index < stage.samples.length - 1 &&
    stage.samples[index].distance < vehicle.distance + 65
  )
    index++;
  const a = stage.samples[index],
    b = stage.samples[Math.min(index + 23, stage.samples.length - 1)];
  const angle = Math.atan2(
    a.tangent.z * b.tangent.x - a.tangent.x * b.tangent.z,
    a.tangent.dot(b.tangent),
  );
  const remaining = stage.length - vehicle.distance;
  let title = "PROSTO",
    arrow = "M24 40V8m-10 10L24 8l10 10",
    speech = "Prosto";
  if (remaining < 100) {
    title = "META";
    speech = "Meta, sto";
  } else if (Math.abs(angle) > 0.1) {
    const left = angle > 0;
    const grade = Math.abs(angle) > 0.55 ? 2 : Math.abs(angle) > 0.3 ? 3 : 5;
    title = `${left ? "LEWY" : "PRAWY"} ${grade}`;
    speech = `${left ? "Lewy" : "Prawy"} ${grade}`;
    arrow = left
      ? "M34 40V24Q34 14 23 14H8m10-10L8 14l10 10"
      : "M14 40V24Q14 14 25 14H40m-10-10 10 10-10 10";
  }
  const distance = Math.max(
    0,
    Math.round((a.distance - vehicle.distance) / 10) * 10,
  );
  paceNote = { title, distance };
  $("pace-title").textContent = title;
  $("pace-distance").textContent = `${distance} m`;
  $("pace-arrow").setAttribute("d", arrow);
  if (mode === "racing")
    audio.call(speech, `${title}-${Math.floor(vehicle.distance / 130)}`);
}
function updateHud() {
  $("speed").textContent = String(
    Math.round(Math.abs(vehicle.forwardSpeed) * 3.6),
  ).padStart(3, "0");
  $("gear").textContent = vehicle.gear < 0 ? "R" : String(vehicle.gear);
  $("timer").textContent = formatTime(elapsed);
  $("surface").textContent = SURFACES[vehicle.surface].name;
  $("stage-progress").textContent =
    `${(Math.max(0, stage.length - vehicle.distance) / 1000).toFixed(2)} KM DO METY`;
  $("progress-fill").style.width =
    `${Math.min(100, (vehicle.distance / stage.length) * 100)}%`;
  $("rpm-fill").style.width = `${Math.min(100, (vehicle.rpm / 7600) * 100)}%`;
  $("rpm-fill").style.background =
    vehicle.rpm > 6500 ? "#ff624f" : "var(--accent)";
  if (mapBounds) {
    const p = mapPoint(vehicle.position.x, vehicle.position.z);
    $("map-car").setAttribute("cx", p.x);
    $("map-car").setAttribute("cy", p.y);
  }
  let dirty = 0;
  vehicle.wheels.forEach((w, i) => {
    dirty += w.dirt.reduce((a, b) => a + b, 0);
    $("wheel-" + i).innerHTML =
      `<small>${["PP", "PL", "TP", "TL"][i]} · ${w.onGround ? Math.round(w.load) + " N" : "W POWIETRZU"}</small><strong>μ ${w.mu.toFixed(2)}</strong><i style="width:${Math.max(3, w.gripUsage * 100)}%;background:${w.gripUsage > 0.95 ? "#f98b69" : "#a9d7c6"}"></i><span>${SURFACES[w.surface].name}</span>`;
  });
  $("dirt-label").textContent =
    `KAROSERIA ${Math.min(100, Math.round((dirty / 4) * 100))}% ZABRUDZENIA`;
  updatePacenote();
}
function finishRace() {
  $("final-time").textContent = formatTime(elapsed);
  $("finish-stage").textContent =
    `${stage.config.country} / ${stage.config.name}`;
  const prev = bestTimes[stage.config.id];
  const record = !Number.isFinite(prev) || elapsed < prev;
  if (record) {
    bestTimes[stage.config.id] = elapsed;
    try {
      localStorage.setItem("rally-one-records", JSON.stringify(bestTimes));
    } catch {}
  }
  $("result-caption").textContent = record
    ? "Twój nowy rekord odcinka."
    : `Rekord: ${formatTime(prev)} · różnica +${(elapsed - prev).toFixed(2)} s`;
  showMode("finished");
}

function update(dt) {
  if (mode === "countdown") {
    countdown -= dt;
    vehicle.gear = 1;
    vehicle.reverseHold = 0;
    vehicle.setControls({ brake: 1 });
    presentation.capture();
    vehicle.step(dt);
    $("countdown").textContent = String(Math.max(1, Math.ceil(countdown)));
    if (countdown <= 0) {
      vehicle.gear = 1;
      showMode("racing");
      audio.call("Start", "start");
    }
    return;
  }
  if (mode !== "racing") return;
  elapsed += dt;
  if (noticeTimer > 0) {
    noticeTimer -= dt;
    if (noticeTimer <= 0) $("notice").classList.add("hidden");
  }
  currentControls = getControls();
  vehicle.setControls(currentControls);
  presentation.capture();
  vehicle.step(dt);
  effects.update(dt, vehicle, stage.config);
  if (
    checkpoint < checkpoints.length &&
    vehicle.distance >= checkpoints[checkpoint] &&
    stage.nearest(vehicle.position.x, vehicle.position.z, vehicle.trackIndex)
      .distance <
      stage.width + 3
  )
    checkpoint++;
  if (
    checkpoint >= checkpoints.length &&
    vehicle.distance >= stage.length - 18 &&
    stage.nearest(vehicle.position.x, vehicle.position.z, vehicle.trackIndex)
      .distance <
      stage.width + 4
  ) {
    finishRace();
  }
  hudTimer += dt;
  if (hudTimer >= 0.08) {
    hudTimer = 0;
    updateHud();
  }
}

function updateCamera(dt) {
  const p = presentation.pose.position;
  if (mode === "menu" || (mode === "settings" && settingsReturn === "menu")) {
    const t = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? 0
      : performance.now() * 0.00008;
    smoothCamera.set(p.x + 5.2 + Math.sin(t) * 0.5, p.y + 2.0, p.z + 6.5);
    camTarget.set(p.x, p.y + 0.15, p.z);
    if (window.innerWidth > 700)
      camera.setViewOffset(
        window.innerWidth,
        window.innerHeight,
        -window.innerWidth * 0.2,
        -window.innerHeight * 0.025,
        window.innerWidth,
        window.innerHeight,
      );
    else camera.clearViewOffset();
    camera.position.copy(smoothCamera);
    camera.lookAt(camTarget);
    camera.fov += (43 - camera.fov) * (1 - Math.exp(-5 * dt));
    camera.updateProjectionMatrix();
    cameraRig.reset();
  } else {
    camera.clearViewOffset();
    cameraRig.update(dt, presentation.pose, cameraMode);
  }
  sky.position.copy(p);
  sun.position.copy(p).add(new THREE.Vector3(-60, 95, -45));
  sun.target.position.copy(p);
  sun.target.updateMatrixWorld();
}

function prepareVisuals(dt) {
  car.update(
    ["racing", "countdown"].includes(mode)
      ? presentation.sample(accumulator / STEP)
      : presentation.pose,
  );
  updateCamera(dt);
}

function render(dt = 1 / 60) {
  prepareVisuals(dt);
  audio.update(vehicle, mode === "racing");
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
  render(Math.min(0.1, Math.max(0, ms / 1000)));
}

function frame(now) {
  const elapsedMs = Math.min(100, Math.max(0, now - lastFrame));
  lastFrame = now;
  if (!externalClock) advance(elapsedMs);
  requestAnimationFrame(frame);
}

window.advanceTime = (ms) => {
  externalClock = true;
  // Follow the same visual clock as live play, without submitting hundreds of GPU frames.
  let remaining = Math.max(0, Math.min(ms, 120000)) / 1000;
  while (remaining > 1e-8) {
    const dt = Math.min(1 / 60, remaining);
    accumulator += dt;
    while (accumulator >= STEP) {
      update(STEP);
      accumulator -= STEP;
    }
    prepareVisuals(dt);
    remaining -= dt;
  }
  updateHud();
  audio.update(vehicle, mode === "racing");
  renderer.render(scene, camera);
};
window.render_game_to_text = () =>
  JSON.stringify({
    coordinateSystem: "+z along stage; +x screen-left at stage start; metres",
    mode,
    stage: stage.config.id,
    countdown: Number(Math.max(0, countdown).toFixed(2)),
    paceNote,
    muted: audio.muted,
    audio: audio.ctx?.state || "uninitialized",
    time: Number(elapsed.toFixed(2)),
    position: {
      x: Number(vehicle.position.x.toFixed(2)),
      y: Number(vehicle.position.y.toFixed(2)),
      z: Number(vehicle.position.z.toFixed(2)),
    },
    speedKmh: Number((Math.abs(vehicle.forwardSpeed) * 3.6).toFixed(1)),
    lateralSpeed: Number(vehicle.lateralSpeed.toFixed(2)),
    handling: {
      slipAngleDegrees: Number(
        THREE.MathUtils.radToDeg(
          Math.atan2(vehicle.lateralSpeed, Math.max(1, Math.abs(vehicle.forwardSpeed))),
        ).toFixed(2),
      ),
      yawRate: Number(vehicle.angularVelocity.y.toFixed(3)),
      steerAngle: Number(vehicle.steer.toFixed(3)),
    },
    gear: vehicle.gear,
    rpm: Math.round(vehicle.rpm),
    boost: Number(vehicle.boost.toFixed(2)),
    surface: vehicle.surface,
    progress: {
      distance: Math.round(vehicle.distance),
      length: Math.round(stage.length),
      checkpoint,
      totalCheckpoints: checkpoints.length,
    },
    controls: currentControls,
    tuning,
    wheels: vehicle.wheels.map((w) => ({
      grounded: w.onGround,
      load: Math.round(w.load),
      slip: Number(w.slipRatio.toFixed(2)),
      slipAngle: Number(w.slipAngle.toFixed(3)),
      surface: w.surface,
      mu: Number(w.mu.toFixed(3)),
      offroad: w.offroad,
      omega: Number(w.omega.toFixed(2)),
      gripUsage: Number(w.gripUsage.toFixed(2)),
      dirt: w.dirt.map((v) => Number(v.toFixed(3))),
    })),
    renderPosition: presentation.pose.position.toArray(),
    cameraPosition: camera.position.toArray(),
    cameraFov: camera.fov,
    camera: cameraMode === 0 ? "chase" : "hood",
  });
if (import.meta.env.DEV) {
  window.__rallyTest = {
    effects: () => ({ marks: effects.markCursor }),
    motion: () => ({
      position: vehicle.position.toArray(),
      rendered: presentation.pose.position.toArray(),
      camera: camera.position.toArray(),
      alpha: accumulator / STEP,
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
    }),
    setPose(distance, offset = 0, speed = 0) {
      const s =
        stage.samples.find((p) => p.distance >= distance) ||
        stage.samples.at(-1);
      vehicle.position.set(
        s.x + s.tangent.z * offset,
        terrainHeight(s.x, s.z) + 0.68,
        s.z - s.tangent.x * offset,
      );
      vehicle.quaternion.setFromAxisAngle(
        new THREE.Vector3(0, 1, 0),
        Math.atan2(s.tangent.x, s.tangent.z),
      );
      vehicle.velocity.set(s.tangent.x * speed, 0, s.tangent.z * speed);
      vehicle.angularVelocity.set(0, 0, 0);
      vehicle.trackIndex = s.index;
      vehicle.forwardSpeed = vehicle.speed = Math.abs(speed);
      vehicle.lateralSpeed = 0;
      for (const wheel of vehicle.wheels) {
        wheel.omega = speed / vehicle.radius;
        wheel.patchLong = wheel.patchSide = 0;
        wheel.length = 0.36;
      }
      effects.reset();
      noticeTimer = 0;
      $("notice").classList.add("hidden");
      presentation.reset();
      cameraRig.reset();
      car.update(presentation.pose);
    },
    approachFinish() {
      const s = stage.samples[stage.samples.length - 3];
      vehicle.position.set(s.x, terrainHeight(s.x, s.z) + 0.68, s.z);
      vehicle.velocity.set(0, 0, 0);
      vehicle.angularVelocity.set(0, 0, 0);
      vehicle.quaternion.setFromAxisAngle(
        new THREE.Vector3(0, 1, 0),
        Math.atan2(s.tangent.x, s.tangent.z),
      );
      vehicle.trackIndex = s.index;
      vehicle.distance = stage.length - 5;
      checkpoint = checkpoints.length;
      presentation.reset();
      cameraRig.reset();
      car.update(presentation.pose);
    },
  };
}

$("start-btn").addEventListener("click", startRace);
$("resume-btn").addEventListener("click", pauseRace);
$("pause-btn").addEventListener("click", pauseRace);
$("menu-settings-btn").addEventListener("click", openSettings);
$("pause-settings-btn").addEventListener("click", openSettings);
$("settings-back-btn").addEventListener("click", closeSettings);
$("settings-reset-btn").addEventListener("click", () => {
  tuning = { ...DEFAULT_TUNING };
  syncSettings();
  applySettings();
});
for (const id of ["grip-assist", "acceleration", "setting-abs", "setting-esp"])
  $(id).addEventListener("input", applySettings);
$("recover-btn").addEventListener("click", recover);
document
  .querySelectorAll("[data-menu]")
  .forEach((b) => b.addEventListener("click", returnToMenu));
$("next-stage-btn").addEventListener("click", () => {
  selectStage((selectedStage + 1) % STAGES.length);
  startRace();
});
function toggleSound() {
  audio.muted = !audio.muted;
  audio.stopVoice();
  $("sound-btn").textContent = audio.muted ? "DŹWIĘK WYŁ." : "DŹWIĘK WŁ.";
  $("sound-btn").setAttribute("aria-pressed", String(audio.muted));
}
$("sound-btn").addEventListener("click", toggleSound);
function fullscreen() {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else document.documentElement.requestFullscreen?.().catch(() => {});
}
$("fullscreen-btn").addEventListener("click", fullscreen);
$("stage-select").innerHTML = STAGES.map(
  (s, i) =>
    `<button class="stage-option" data-stage="${i}" aria-pressed="${i === 0}"><span class="stage-number">0${i + 1}</span><span><strong>${s.name}</strong><small>${s.country}</small></span><span class="surface-tag">${SURFACES[s.surface].name}</span></button>`,
).join("");
document
  .querySelectorAll("[data-stage]")
  .forEach((b) =>
    b.addEventListener("click", () => selectStage(Number(b.dataset.stage))),
  );
$("wheel-grid").innerHTML = Array.from(
  { length: 4 },
  (_, i) => `<div class="wheel-reading" id="wheel-${i}"></div>`,
).join("");
$("restart-pause-btn").addEventListener("click", startRace);
$("restart-finish-btn").addEventListener("click", startRace);
window.addEventListener("keydown", (event) => {
  if (mode === "settings") {
    if (event.code === "Escape") {
      event.preventDefault();
      closeSettings();
    }
    return;
  }
  if (
    ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(
      event.code,
    )
  )
    event.preventDefault();
  keys.add(event.code);
  if (event.repeat) return;
  if (
    event.code === "Enter" &&
    mode === "menu" &&
    event.target.tagName !== "BUTTON"
  )
    startRace();
  if (event.code === "KeyP" || event.code === "Escape") pauseRace();
  if (event.code === "KeyR" && mode !== "menu") startRace();
  if (event.code === "KeyC") cameraMode = 1 - cameraMode;
  if (event.code === "KeyF") fullscreen();
  if (event.code === "KeyM") toggleSound();
  if (event.code === "KeyT") $("telemetry").classList.toggle("hidden");
  if (event.code === "KeyQ" && mode === "racing") recover();
});
window.addEventListener("keyup", (event) => keys.delete(event.code));
window.addEventListener("blur", () => {
  keys.clear();
  touch.clear();
  if (mode === "racing" || mode === "countdown") pauseRace();
});
for (const button of document.querySelectorAll("[data-control]")) {
  const name = button.dataset.control;
  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    touch.add(name);
    button.classList.add("pressed");
  });
  const release = () => {
    touch.delete(name);
    button.classList.remove("pressed");
  };
  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("lostpointercapture", release);
}
window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

renderer.domElement.addEventListener("webglcontextlost", (event) => {
  event.preventDefault();
  if (mode === "racing" || mode === "countdown") pauseRace();
  $("webgl-error").classList.remove("hidden");
});
updateMenu();
updateHud();
showMode("menu");
smoothCamera.copy(vehicle.position).add(new THREE.Vector3(9, 4.5, 10));
render();
$("loading").classList.add("hidden");
requestAnimationFrame(frame);
