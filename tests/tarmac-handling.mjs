import assert from "node:assert/strict";
import * as THREE from "three";
import { RallyVehicle } from "../src/vehicle.js";
import { terrainHeight } from "../src/track.js";

const dt = 1 / 120;
const stage = (surface = "tarmac", offroad = false) => ({
  obstacles: [],
  startPose: () => ({
    position: new THREE.Vector3(0, terrainHeight(0, 0) + 0.68, 0),
    yaw: 0,
  }),
  nearest: (x, z) => ({ sample: { index: 0 }, distance: Math.abs(x), distanceAlong: z }),
  surfaceAt: () => ({ surface, offroad }),
});

function corner(speed, steer = 1, surface = "tarmac", offroad = false) {
  const car = new RallyVehicle(stage(surface, offroad));
  for (let i = 0; i < 240; i++) car.step(dt);
  car.velocity.set(0, 0, speed);
  car.forwardSpeed = car.speed = speed;
  car.wheels.forEach((wheel) => (wheel.omega = speed / car.radius));
  let heading = 0, peakSlip = 0;
  for (let i = 0; i < 240; i++) {
    car.setControls({ steer, throttle: 1 });
    car.step(dt);
    heading += car.angularVelocity.y * dt;
    peakSlip = Math.max(peakSlip, Math.abs(Math.atan2(car.lateralSpeed, car.forwardSpeed)));
  }
  const turnDegrees = Math.abs(THREE.MathUtils.radToDeg(heading));
  const trajectoryDegrees = Math.abs(THREE.MathUtils.radToDeg(Math.atan2(car.velocity.x, car.velocity.z)));
  const endSpeedKmh = car.speed * 3.6;
  for (let i = 0; i < 90; i++) {
    car.setControls({ throttle: 0.35 });
    car.step(dt);
  }
  return {
    turnDegrees,
    trajectoryDegrees,
    endSpeedKmh,
    peakSlipDegrees: THREE.MathUtils.radToDeg(peakSlip),
    releasedSlipDegrees: THREE.MathUtils.radToDeg(Math.abs(Math.atan2(car.lateralSpeed, car.forwardSpeed))),
  };
}

// Measured with the publicly served Rally Legends 1.4.3 Group A model, Normal
// assists, the same heightfield, 120 Hz, rolling start and two seconds of input.
// Broad envelopes catch the reported "skating straight on" under power without
// requiring our original vehicle to reproduce every reference force or drift.
const references = [
  { speed: 14, steer: 1, trajectoryDegrees: 75.35, peakSlipDegrees: 17.87 },
  { speed: 22, steer: 1, trajectoryDegrees: 54.05, peakSlipDegrees: 18.90 },
  { speed: 22, steer: 0.5, trajectoryDegrees: 48.54, peakSlipDegrees: 13.47 },
];
const measurements = references.map((reference) => ({
  ...reference,
  measured: corner(reference.speed, reference.steer),
}));
console.log(JSON.stringify({ tarmac: measurements }));
for (const { speed, steer, trajectoryDegrees, peakSlipDegrees, measured } of measurements) {
  // Measure where the car travels, not just where the nose points: rotating
  // the body while continuing straight would give a misleading improvement.
  assert.ok(
    measured.trajectoryDegrees > trajectoryDegrees * 0.8,
    `${speed * 3.6} km/h, steer ${steer}: travel direction ${measured.trajectoryDegrees.toFixed(1)}° must reach 80% of reference ${trajectoryDegrees}°`,
  );
  assert.ok(measured.trajectoryDegrees < trajectoryDegrees * 1.3, "ordinary steering must not spin the car");
  assert.ok(measured.peakSlipDegrees < peakSlipDegrees + 2, "tighter cornering must not add excessive body slip");
  assert.ok(measured.releasedSlipDegrees < 4, "releasing steering must settle the asphalt slide");
}

const left = corner(22, 1), right = corner(22, -1);
assert.ok(Math.abs(left.turnDegrees - right.turnDegrees) < 8, "left/right handling stays balanced");
const gravel = corner(22, 1, "gravel");
const snow = corner(22, 1, "snow"), mud = corner(22, 1, "mud");
assert.ok(gravel.trajectoryDegrees > snow.trajectoryDegrees * 1.1, "gravel changes the travel direction more strongly than snow");
assert.ok(snow.trajectoryDegrees > mud.trajectoryDegrees * 1.1, "snow changes the travel direction more strongly than deep mud");
for (const loose of [gravel, snow, mud]) {
  assert.ok(loose.releasedSlipDegrees < loose.peakSlipDegrees, "releasing steering reduces loose-surface slip");
}
assert.ok(left.turnDegrees > gravel.turnDegrees * 1.12, "asphalt must bite more strongly than gravel");
const grass = corner(22, 1, "grass", true);
assert.ok(left.endSpeedKmh > grass.endSpeedKmh + 12, "leaving asphalt must noticeably scrub speed");
console.log(JSON.stringify({ left, right, gravel, snow, mud, grass }));
