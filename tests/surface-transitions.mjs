import assert from "node:assert/strict";
import * as THREE from "three";
import { RallyVehicle } from "../src/vehicle.js";
import { terrainHeight } from "../src/track.js";

const dt = 1 / 120;
function rolling(surfaceAt, speed = 22) {
  const car = new RallyVehicle({
    obstacles: [],
    startPose: () => ({
      position: new THREE.Vector3(0, terrainHeight(0, 0) + 0.68, 0),
      yaw: 0,
    }),
    nearest: (x, z) => ({ sample: { index: 0 }, distance: Math.abs(x), distanceAlong: z }),
    surfaceAt: (x, z) => ({ surface: surfaceAt(x, z), offroad: false }),
  });
  for (let i = 0; i < 240; i++) car.step(dt);
  car.velocity.set(0, 0, speed);
  car.forwardSpeed = car.speed = speed;
  car.wheels.forEach((wheel) => (wheel.omega = speed / car.radius));
  return car;
}

// A narrow loose strip lies between the tyre tracks. The HUD sample under the
// body changes, but neither front tyre touches it, so steering must not change.
const asphalt = rolling(() => "tarmac");
const centerStrip = rolling((x) => Math.abs(x) < 0.25 ? "gravel" : "tarmac");
for (let i = 0; i < 18; i++) {
  for (const car of [asphalt, centerStrip]) {
    car.setControls({ steer: 1, throttle: 1 });
    car.step(dt);
    assert.ok(car.wheels.every((wheel) => wheel.onGround && wheel.surface === "tarmac"));
  }
}
assert.notEqual(asphalt.surface, centerStrip.surface, "fixture changes only the body surface sample");
console.log(JSON.stringify({ asphaltSteer: asphalt.steer, centerStripSteer: centerStrip.steer }));
assert.ok(
  Math.abs(asphalt.steer - centerStrip.steer) < 1e-9,
  "a loose strip between the wheels must not switch off asphalt steering assistance",
);
assert.ok(asphalt.velocity.distanceTo(centerStrip.velocity) < 1e-9, "identical tyre contacts give identical handling");

function contactTransition(layout, handbrake = 0) {
  const car = rolling(() => "tarmac");
  for (let i = 0; i < 18; i++) {
    car.setControls({ steer: 1, throttle: 1 });
    car.step(dt);
  }
  const { x: centerX, z: centerZ } = car.position;
  car.stage.surfaceAt = (x, z) => ({ surface: layout(x - centerX, z - centerZ), offroad: false });
  car.setControls({ steer: 1, throttle: 1, handbrake });
  car.step(dt);
  return car;
}
const layouts = {
  asphalt: () => "tarmac",
  frontAsphalt: (x, z) => z > 0.3 ? "tarmac" : "gravel",
  frontGravel: (x, z) => z > 0.3 ? "gravel" : "tarmac",
  split: (x) => x < 0 ? "tarmac" : "gravel",
};
const transitions = Object.fromEntries(Object.entries(layouts).map(([name, layout]) => [name, contactTransition(layout)]));
assert.ok(transitions.frontAsphalt.wheels.slice(0, 2).every((wheel) => wheel.surface === "tarmac"));
assert.ok(transitions.frontGravel.wheels.slice(0, 2).every((wheel) => wheel.surface === "gravel"));
assert.deepEqual(transitions.split.wheels.slice(0, 2).map((wheel) => wheel.surface), ["tarmac", "gravel"]);
assert.ok(Math.abs(transitions.frontAsphalt.steer - transitions.asphalt.steer) < 1e-9, "rear/body surface must not disable front asphalt assistance");
assert.ok(transitions.frontGravel.steer > transitions.asphalt.steer + 0.005, "front contacts must change steering in the same physics step, before the body crosses");
assert.ok(
  transitions.split.steer > transitions.asphalt.steer && transitions.split.steer < transitions.frontGravel.steer,
  "one front tyre on gravel gives an intermediate steering response",
);
const handbrakeSteering = Object.values(layouts).map((layout) => contactTransition(layout, 1).steer);
assert.ok(Math.max(...handbrakeSteering) - Math.min(...handbrakeSteering) < 1e-9, "Space preserves full steering authority across the transition");

// A controlled sequence motivated by the footage, not an exact input replay:
// brake from ~80 to 35 km/h, handbrake across a loose patch, then power out.
function hairpin(direction, esp) {
  const car = rolling((x, z) => z > 16 && z < 24 ? "gravel" : "tarmac");
  car.setTuning({ esp });
  let mixed = false, loose = false, returned = false, elapsed = 0;
  const tick = () => {
    car.step(dt);
    const materials = new Set(car.wheels.filter((wheel) => wheel.onGround).map((wheel) => wheel.surface));
    mixed ||= materials.size > 1;
    loose ||= materials.has("gravel");
    returned ||= loose && materials.size === 1 && materials.has("tarmac");
    assert.ok(Number.isFinite(car.speed) && Number.isFinite(car.angularVelocity.y));
  };
  car.setControls({ brake: 1 });
  while (car.forwardSpeed > 35 / 3.6 && elapsed < 2) {
    tick();
    elapsed += dt;
  }
  assert.ok(car.speed * 3.6 > 33 && car.speed * 3.6 < 37, "service brake slows the approach before Space");
  for (let i = 0; i < 60; i++) {
    car.setControls({ steer: direction, handbrake: 1 });
    tick();
  }
  const handbrakeYaw = car.angularVelocity.y * direction;
  assert.ok(handbrakeYaw > 0.7, "Space rotates the slowed car on the loose patch");
  assert.ok(car.wheels.slice(2).every((wheel) => Math.abs(wheel.omega) < 1), "only the rear axle locks");
  assert.ok(car.wheels.slice(0, 2).every((wheel) => Math.abs(wheel.omega) > 5), "front wheels remain rolling");
  for (let i = 0; i < 60; i++) {
    car.setControls({ steer: direction, throttle: 1 });
    tick();
  }
  for (let i = 0; i < 24; i++) {
    car.setControls({ steer: -direction * 0.3, throttle: 1 });
    tick();
  }
  for (let i = 0; i < 156; i++) {
    car.setControls({ throttle: 1 });
    tick();
  }
  const slipDegrees = THREE.MathUtils.radToDeg(Math.atan2(car.lateralSpeed, car.forwardSpeed));
  assert.ok(mixed && loose && returned, "manoeuvre must include individual wheel transitions and a return to asphalt");
  assert.ok(car.wheels.every((wheel) => wheel.onGround && wheel.surface === "tarmac"), "exit ends with all tyres back on asphalt");
  assert.ok(car.speed * 3.6 > 55, "throttle drives out of the turn");
  assert.ok(Math.abs(slipDegrees) < 4, "rear grip recovers after release and countersteer");
  assert.ok(Math.abs(car.angularVelocity.y) < 0.15, "exit settles without continued rotation");
  assert.ok(car.wheels.slice(2).every((wheel) => wheel.omega > 5), "rear drive returns after Space is released");
  return { direction, esp, handbrakeYaw, exitKmh: car.speed * 3.6, slipDegrees };
}
const hairpins = [true, false].flatMap((esp) => [1, -1].map((direction) => hairpin(direction, esp)));
console.log(JSON.stringify({ transitions: Object.fromEntries(Object.entries(transitions).map(([name, car]) => [name, car.steer])), hairpins }));
