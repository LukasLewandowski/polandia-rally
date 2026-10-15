import assert from "node:assert/strict";
import * as THREE from "three";
import { RallyVehicle } from "../src/vehicle.js";
import { RallyStage } from "../src/track.js";
import { STAGES } from "../src/stages.js";
import { SURFACES } from "../src/surfaces.js";
const measurements = [];
for (const config of STAGES) {
  const stage = new RallyStage(null, config),
    car = new RallyVehicle(stage);
  for (let i = 0; i < 120; i++) car.step(1 / 120);
  car.setControls({ throttle: 1 });
  for (let i = 0; i < 240; i++) car.step(1 / 120);
  assert.ok(car.forwardSpeed > 3, config.id + " accelerates");
  assert.ok(
    car.wheels.every((w) => w.surface === config.surface),
    config.id + " tire sampling",
  );
  assert.ok(
    car.wheels.every((w) => Number.isFinite(w.load) && Number.isFinite(w.mu)),
    config.id + " finite contact forces",
  );
  measurements.push({
    stage: config.id,
    kmh: +(car.forwardSpeed * 3.6).toFixed(1),
    dirt: car.wheels[0].dirt,
  });
  if (config.surface !== "tarmac")
    assert.ok(
      car.wheels.some((w) => w.dirt[SURFACES[config.surface].deposit] > 0.001),
      config.id + " accumulates appropriate dirt",
    );
  stage.dispose();
}
assert.ok(
  measurements[1].kmh > measurements[2].kmh,
  "asphalt must accelerate faster than snow",
);
assert.ok(
  measurements[0].kmh > measurements[3].kmh,
  "gravel must accelerate faster than mud",
);
// Same axle straddles the road edge: independent surface and grip per contact.
const stage = new RallyStage(null, STAGES[1]);
const car = new RallyVehicle(stage);
car.position.x = stage.width;
for (let i = 0; i < 120; i++) car.step(1 / 120);
const surfaces = new Set(car.wheels.map((w) => w.surface));
assert.ok(
  surfaces.has("tarmac") && surfaces.has("grass"),
  "two surfaces at the same time",
);
const asphalt = car.wheels.find((w) => w.surface === "tarmac"),
  grass = car.wheels.find((w) => w.surface === "grass");
assert.ok(asphalt.mu > grass.mu * 1.6, "independent friction per wheel");
car.reset();
assert.ok(
  car.wheels.every((w) => w.dirt.every((v) => v === 0)),
  "restart cleans car",
);
console.log(
  JSON.stringify({ surfaces: measurements, mixedContact: [...surfaces] }),
);
