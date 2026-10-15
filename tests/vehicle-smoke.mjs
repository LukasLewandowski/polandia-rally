import assert from "node:assert/strict";
import * as THREE from "three";
import { RallyVehicle } from "../src/vehicle.js";

const stage = {
  obstacles: [],
  startPose: () => ({ position: new THREE.Vector3(0, 0.68, 0), yaw: 0 }),
  nearest: (x, z) => ({
    sample: { index: 0 },
    distance: Math.abs(x),
    distanceAlong: z,
  }),
  surfaceAt: () => ({ surface: "gravel" }),
};
const car = new RallyVehicle(stage);
const stepFor = (seconds) => {
  for (let i = 0; i < seconds * 120; i++) car.step(1 / 120);
};
stepFor(1);
assert.ok(
  car.wheels.filter((w) => w.onGround).length >= 3,
  "car should settle onto the road",
);
assert.ok(
  Math.abs(car.forwardSpeed) < 0.5,
  "stationary car should not drift appreciably",
);

car.setControls({ throttle: 1 });
stepFor(5);
const driveSpeed = car.forwardSpeed;
assert.ok(driveSpeed > 10, "throttle should accelerate the car");
assert.ok(car.boost > 0.3, "turbo should build boost under throttle");
assert.ok(car.position.z > 20, "car should travel forward");
assert.ok(Number.isFinite(car.position.y), "physics should remain finite");

car.setControls({ brake: 1 });
stepFor(3);
assert.ok(
  Math.abs(car.forwardSpeed) < driveSpeed * 0.5,
  "brakes should substantially reduce speed",
);
stepFor(2);
assert.equal(car.gear, -1, "holding brake at a stop should engage reverse");
stepFor(1);
assert.ok(
  car.forwardSpeed < -0.5,
  "reverse gear should move the car backwards",
);

console.log(
  JSON.stringify({
    afterDriveKmh: +(driveSpeed * 3.6).toFixed(1),
    reverseKmh: +(car.forwardSpeed * 3.6).toFixed(1),
    distanceM: +car.position.z.toFixed(1),
  }),
);
