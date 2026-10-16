import assert from "node:assert/strict";
import * as THREE from "three";
import { RallyVehicle } from "../src/vehicle.js";
import { RallyStage } from "../src/track.js";
import { STAGES } from "../src/stages.js";
const normalizeAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
for (const config of STAGES) {
  const stage = new RallyStage(null, config),
    car = new RallyVehicle(stage),
    samples = stage.samples;
  let maxOffroad = 0,
    offroadSteps = 0,
    crestAirborneSteps = 0,
    maxSpeed = 0,
    elapsed = 0;
  for (let i = 0; i < 120 * 300; i++) {
    const near = stage.nearest(car.position.x, car.position.z, car.trackIndex);
    const lookahead = 10 + Math.max(0, car.forwardSpeed) * 0.48;
    let index = near.sample.index;
    while (
      index < samples.length - 1 &&
      samples[index].distance < near.distanceAlong + lookahead
    )
      index++;
    const target = samples[index],
      direction = new THREE.Vector3(0, 0, 1).applyQuaternion(car.quaternion);
    const error = normalizeAngle(
      Math.atan2(target.x - car.position.x, target.z - car.position.z) -
        Math.atan2(direction.x, direction.z),
    );
    const steer = THREE.MathUtils.clamp(
      error * 1.9 - car.angularVelocity.y * 0.22,
      -1,
      1,
    );
    const slow = config.surface === "snow" || config.surface === "mud";
    const desiredSpeed =
      Math.abs(error) > 0.3 ? (slow ? 10 : 14) : slow ? 16 : 21;
    const speed = Math.max(0, car.forwardSpeed);
    car.setControls({
      throttle: speed < desiredSpeed ? 0.78 : 0,
      brake: speed > desiredSpeed + 1.5 ? 0.35 : 0,
      steer,
    });
    car.step(1 / 120);
    if (
      config.id === "finland" &&
      car.distance > 275 &&
      car.distance < 310 &&
      car.wheels.every((wheel) => !wheel.onGround)
    )
      crestAirborneSteps++;
    elapsed += 1 / 120;
    maxSpeed = Math.max(maxSpeed, car.forwardSpeed);
    maxOffroad = Math.max(maxOffroad, near.distance);
    if (near.distance > stage.width) offroadSteps++;
    if (car.distance >= stage.length - 20) break;
  }
  assert.ok(
    car.distance >= stage.length - 20,
    config.id + " must be drivable from start to finish",
  );
  assert.ok(
    offroadSteps / (elapsed * 120) < 0.35,
    config.id + " route must be followable",
  );
  if (config.id === "finland")
    assert.ok(crestAirborneSteps > 8, "forest crest should produce a real jump");
  console.log(
    JSON.stringify({
      stage: config.id,
      length: Math.round(stage.length),
      seconds: +elapsed.toFixed(1),
      maxKmh: Math.round(maxSpeed * 3.6),
      offroadFraction: +(offroadSteps / (elapsed * 120)).toFixed(3),
      maxOffroad: +maxOffroad.toFixed(1),
      ...(config.id === "finland" ? { crestAirborneSteps } : {}),
    }),
  );
}
