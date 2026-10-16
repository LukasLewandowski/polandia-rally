import assert from "node:assert/strict";
import * as THREE from "three";
import { RallyVehicle } from "../src/vehicle.js";
import { terrainHeight } from "../src/track.js";
import { RallyCamera } from "../src/motion.js";
import { normalizeTuning } from "../src/tuning.js";

const dt = 1 / 120;
const stage = (surface) => ({
  obstacles: [],
  startPose: () => ({
    position: new THREE.Vector3(0, terrainHeight(0, 0) + 0.68, 0),
    yaw: 0,
  }),
  nearest: (x, z) => ({ sample: { index: 0 }, distance: Math.abs(x), distanceAlong: z }),
  surfaceAt: () => ({ surface, offroad: false }),
});
function ready(surface = "gravel", tuning = {}) {
  const car = new RallyVehicle(stage(surface));
  car.setTuning(tuning);
  for (let i = 0; i < 240; i++) car.step(dt);
  return car;
}
function rolling(surface, tuning, speed = 20) {
  const car = ready(surface, tuning);
  car.velocity.set(0, 0, speed);
  car.wheels.forEach((w) => (w.omega = speed / car.radius));
  return car;
}

assert.deepEqual(normalizeTuning({ gripAssist: 900, acceleration: -5, abs: "no" }), {
  gripAssist: 100,
  acceleration: 80,
  abs: true,
  esp: true,
});
const bare = rolling("gravel", { gripAssist: 0 });
const assisted = rolling("gravel", { gripAssist: 100 });
bare.step(dt);
assisted.step(dt);
assert.ok(assisted.wheels[0].mu > bare.wheels[0].mu * 1.45);

function launch(acceleration) {
  const car = ready("gravel", { acceleration });
  car.setControls({ throttle: 1 });
  for (let i = 0; i < 240; i++) car.step(dt);
  return car.forwardSpeed;
}
const slowLaunch = launch(80), fastLaunch = launch(140);
assert.ok(fastLaunch > slowLaunch + 1, "power setting changes actual acceleration");

function brake(abs) {
  const car = rolling("gravel", { gripAssist: 0, abs });
  car.setControls({ brake: 1 });
  for (let i = 0; i < 45; i++) car.step(dt);
  return car.wheels.map((w) => w.omega);
}
const withAbs = brake(true), withoutAbs = brake(false);
assert.ok(withAbs.every((omega) => omega > 20), "ABS keeps wheels rolling under full brake");
assert.ok(withoutAbs.some((omega) => omega < 1), "ABS off permits lock-up");

function driftResponse(surface, throttle, esp, direction = 1) {
  const car = rolling(surface, { gripAssist: 45, acceleration: 100, abs: true, esp }, 18);
  const normal = rolling(surface, { gripAssist: 45, acceleration: 100, abs: true, esp }, 18);
  for (let i = 0; i < 48; i++) {
    car.setControls({ steer: direction * 0.65, handbrake: 1 });
    car.step(dt);
    normal.setControls({ steer: direction * 0.65 });
    normal.step(dt);
  }
  assert.ok(car.angularVelocity.y * direction > Math.abs(normal.angularVelocity.y), `${surface}: handbrake adds rotation in the requested direction`);
  assert.ok(car.wheels.slice(2).every((w) => Math.abs(w.omega) < 1), `${surface}: handbrake locks rear wheels`);
  assert.ok(car.wheels.slice(0, 2).every((w) => Math.abs(w.omega) > 10), `${surface}: front wheels keep rolling`);
  for (let i = 0; i < 60; i++) {
    car.setControls({ steer: -direction * 0.3, throttle });
    car.step(dt);
  }
  assert.ok(car.wheels.slice(2).every((w) => Math.abs(w.omega) > 5), `${surface}: rear wheels roll again after release`);
  return {
    slip: Math.abs(Math.atan2(car.lateralSpeed, car.forwardSpeed)),
    speed: car.speed,
  };
}
const recoveries = [];
for (const surface of ["tarmac", "gravel", "snow", "mud"]) {
  for (const esp of [false, true]) {
    for (const direction of [1, -1]) {
      const coasting = driftResponse(surface, 0, esp, direction);
      const powering = driftResponse(surface, 1, esp, direction);
      // Deep mud recovers more slowly: require a material improvement rather
      // than forcing the asphalt recovery rate onto a lower-grip surface.
      const recoveryRatio = surface === "mud" ? 0.8 : 0.7;
      assert.ok(
        powering.slip < coasting.slip * recoveryRatio,
        `${surface}, ESP ${esp}, direction ${direction}: throttle must catch the handbrake slide`,
      );
      assert.ok(powering.speed > coasting.speed, "throttle drives out of the turn");
      recoveries.push({ surface, esp, direction, coasting, powering });
    }
  }
}

function espYaw(esp) {
  const car = rolling("gravel", { gripAssist: 45, esp });
  car.velocity.x = 5;
  for (let i = 0; i < 30; i++) car.step(dt);
  return car.angularVelocity.y;
}
assert.ok(espYaw(true) > espYaw(false) + 0.01, "ESP changes yaw recovery");

// A crest lifts the camera and it settles after landing; a turn shifts the
// chase rig laterally while it keeps looking through the corner.
const camera = new THREE.PerspectiveCamera(61, 16 / 9, 0.1, 1000);
const rig = new RallyCamera(camera, () => 0);
const pose = {
  position: new THREE.Vector3(0, 0.68, 0),
  quaternion: new THREE.Quaternion(),
  velocity: new THREE.Vector3(0, 0, 20),
  angularVelocity: new THREE.Vector3(),
  forwardSpeed: 20,
  lateralSpeed: 0,
  steer: 0,
};
rig.update(1 / 60, pose);
const groundY = camera.position.y;
pose.position.y = 2.3;
pose.angularVelocity.y = 0.8;
for (let i = 0; i < 10; i++) rig.update(1 / 60, pose);
const crestY = camera.position.y;
assert.ok(crestY > groundY + 1, "camera follows a jump vertically");
assert.ok(Math.abs(camera.position.x) > 0.1, "camera shifts through a turn");
pose.position.y = 0.68;
pose.angularVelocity.y = 0;
for (let i = 0; i < 40; i++) rig.update(1 / 60, pose);
assert.ok(camera.position.y < crestY - 0.7, "camera settles after landing");
console.log(JSON.stringify({ slowLaunch, fastLaunch, recoveries, withAbs, withoutAbs }));
