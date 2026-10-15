import assert from "node:assert/strict";
import * as THREE from "three";
import { RallyVehicle } from "../src/vehicle.js";
import { RallyStage, terrainHeight } from "../src/track.js";
import { STAGES } from "../src/stages.js";
import { VehiclePresentation, RallyCamera } from "../src/motion.js";

const dt = 1 / 120;
function vehicleOn(surface, offroad = false) {
  const stage = {
    obstacles: [],
    startPose: () => ({
      position: new THREE.Vector3(0, terrainHeight(0, 0) + 0.68, 0),
      yaw: 0,
    }),
    nearest: (x, z) => ({
      sample: { index: 0 },
      distance: Math.abs(x),
      distanceAlong: z,
    }),
    surfaceAt: () => ({ surface, offroad }),
  };
  const car = new RallyVehicle(stage);
  for (let i = 0; i < 240; i++) car.step(dt);
  car.velocity.set(0, 0, 20);
  car.forwardSpeed = car.speed = 20;
  car.wheels.forEach((w) => (w.omega = 20 / car.radius));
  return car;
}
const surfaces = [];
for (const surface of ["tarmac", "gravel", "snow", "mud"]) {
  const road = vehicleOn(surface),
    verge = vehicleOn(surface === "snow" ? "snow" : "grass", true);
  for (let i = 0; i < 240; i++) {
    road.step(dt);
    verge.step(dt);
  }
  assert.ok(
    road.forwardSpeed - verge.forwardSpeed > 1.5,
    `${surface}: verge must noticeably slow a coasting car`,
  );
  const roadGrip = road.wheels.reduce((a, w) => a + w.mu, 0) / 4,
    vergeGrip = verge.wheels.reduce((a, w) => a + w.mu, 0) / 4;
  assert.ok(vergeGrip < roadGrip * 0.9, `${surface}: lower verge grip`);
  surfaces.push({
    surface,
    roadKmh: road.forwardSpeed * 3.6,
    vergeKmh: verge.forwardSpeed * 3.6,
    roadGrip,
    vergeGrip,
  });
}
const shifting = vehicleOn("gravel");
shifting.velocity.set(0, 0, 0);
shifting.wheels.forEach((w) => (w.omega = 0));
let maxRpm = 0;
shifting.setControls({ throttle: 1 });
for (let i = 0; i < 720; i++) {
  shifting.step(dt);
  maxRpm = Math.max(maxRpm, shifting.rpm);
}
assert.ok(
  shifting.gear >= 2,
  "auto gearbox must upshift even when AWD tires are slipping",
);
assert.ok(maxRpm < 8200, "rev limiter prevents unbounded engine speed");

const normal = vehicleOn("gravel"),
  hand = vehicleOn("gravel");
let normalYaw = 0,
  handYaw = 0;
for (let i = 0; i < 84; i++) {
  normal.setControls({ steer: 0.6, throttle: 0.2 });
  hand.setControls({ steer: 0.6, throttle: 0.2, handbrake: 1 });
  normal.step(dt);
  hand.step(dt);
  normalYaw += Math.abs(normal.angularVelocity.y) * dt;
  handYaw += Math.abs(hand.angularVelocity.y) * dt;
}
assert.ok(
  hand.wheels.slice(2).every((w) => Math.abs(w.omega) < 1),
  "handbrake locks both rear wheels",
);
assert.ok(
  hand.wheels.slice(0, 2).every((w) => Math.abs(w.omega) > 10),
  "front wheels remain rolling with AWD disconnected",
);
assert.ok(handYaw > normalYaw * 1.15, "handbrake must help rotate the car");
hand.setControls({ throttle: 0.7 });
for (let i = 0; i < 120; i++) hand.step(dt);
assert.ok(
  hand.wheels.slice(2).every((w) => Math.abs(w.omega) > 5),
  "releasing handbrake restores rear drive",
);

// Road edge distance must be continuous between path samples, without scalloped holes.
const stage = new RallyStage(null, STAGES[1]);
const a = stage.samples[10],
  b = stage.samples[11];
const tangent = new THREE.Vector2(b.x - a.x, b.z - a.z).normalize();
for (let i = 0; i <= 20; i++) {
  const t = i / 20,
    x = THREE.MathUtils.lerp(a.x, b.x, t),
    z = THREE.MathUtils.lerp(a.z, b.z, t);
  assert.equal(
    stage.surfaceAt(
      x + tangent.y * (stage.width - 0.01),
      z - tangent.x * (stage.width - 0.01),
    ).offroad,
    false,
  );
  assert.equal(
    stage.surfaceAt(
      x + tangent.y * (stage.width + 0.03),
      z - tangent.x * (stage.width + 0.03),
    ).offroad,
    true,
  );
}

// Orientation and wheel phase interpolate through full turns without mutating simulation.
const visualCar = vehicleOn("tarmac");
visualCar.quaternion.identity();
visualCar.wheels[0].spin = 6;
visualCar.wheels[0].length = 0.2;
const visual = new VehiclePresentation(visualCar);
visualCar.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
visualCar.wheels[0].spin = 7;
visualCar.wheels[0].length = 0.4;
const half = visual.sample(0.5);
assert.ok(
  Math.abs(half.quaternion.angleTo(new THREE.Quaternion()) - Math.PI / 4) <
    1e-8,
);
assert.equal(half.wheels[0].spin, 6.5);
assert.ok(Math.abs(half.wheels[0].length - 0.3) < 1e-8);
assert.equal(visualCar.wheels[0].spin, 7);
assert.ok(
  Math.abs(visualCar.quaternion.angleTo(new THREE.Quaternion()) - Math.PI / 2) <
    1e-8,
);

// Uniform motion must stay uniform at displays that do not divide 120 Hz.
const interpolation = [];
for (const hz of [30, 60, 90, 144, 165]) {
  const car = vehicleOn("tarmac");
  car.position.set(0, 1, 0);
  car.quaternion.identity();
  car.velocity.set(0, 0, 20);
  const presenter = new VehiclePresentation(car),
    camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 1000),
    rig = new RallyCamera(camera, () => 0);
  let acc = 0,
    last = null,
    maxError = 0,
    maxDistance = 0;
  for (let i = 0; i < hz * 3; i++) {
    acc += 1 / hz;
    while (acc >= dt - 1e-10) {
      presenter.capture();
      car.position.z += 20 * dt;
      acc -= dt;
    }
    const p = presenter.sample(Math.max(0, acc / dt));
    rig.update(1 / hz, p);
    if (last !== null && i > 2)
      maxError = Math.max(maxError, Math.abs(p.position.z - last - 20 / hz));
    maxDistance = Math.max(maxDistance, camera.position.distanceTo(p.position));
    last = p.position.z;
  }
  assert.ok(
    maxError < 1e-7,
    `${hz}Hz interpolates constant translation without judder`,
  );
  assert.ok(
    maxDistance < 10,
    "camera distance cannot grow with world-space follow lag",
  );
  interpolation.push({ hz, maxError, maxDistance });
  car.position.set(200, 1, 100);
  presenter.reset();
  rig.reset();
  rig.update(1 / hz, presenter.pose);
  assert.ok(
    camera.position.distanceTo(car.position) < 10,
    "recovery snaps camera to the recovered car",
  );
}
console.log(
  JSON.stringify({
    surfaces,
    handbrakeRotationRatio: handYaw / normalYaw,
    interpolation,
  }),
);
