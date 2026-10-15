import assert from 'node:assert/strict';
import * as THREE from 'three';
import { RallyVehicle } from '../src/vehicle.js';
import { STAGE_CONTROL, terrainHeight } from '../src/track.js';

const curve = new THREE.CatmullRomCurve3(STAGE_CONTROL.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal', 0.4);
const samples = [];
let length = 0, prev = curve.getPoint(0);
for (let i = 0; i <= 720; i++) {
  const p = curve.getPoint(i / 720);
  if (i) length += p.distanceTo(prev);
  samples.push({ x: p.x, z: p.z, index: i, distance: length, tangent: curve.getTangent(i / 720) });
  prev = p;
}
const stage = {
  obstacles: [],
  width: 5.1,
  length,
  samples,
  startPose() {
    const s = samples[3];
    return { position: new THREE.Vector3(s.x, terrainHeight(s.x, s.z) + 0.68, s.z), yaw: Math.atan2(s.tangent.x, s.tangent.z) };
  },
  nearest(x, z, hint = -1) {
    let result = null, best = Infinity;
    for (let i = hint < 0 ? 0 : Math.max(0, hint - 28); i < (hint < 0 ? samples.length : Math.min(samples.length, hint + 29)); i++) {
      const s = samples[i], d = Math.hypot(x - s.x, z - s.z);
      if (d < best) { best = d; result = s; }
    }
    return { sample: result, distance: best, distanceAlong: result.distance };
  },
  surfaceAt(x, z, hint = -1) {
    const near = this.nearest(x, z, hint);
    return { ...near, surface: near.distance > 5.1 ? 'grass' : near.distanceAlong > 590 && near.distanceAlong < 830 ? 'tarmac' : 'gravel' };
  },
};

const car = new RallyVehicle(stage);
let maxOffroad = 0, offroadSteps = 0, maxSpeed = 0, elapsed = 0;
const normalizeAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
for (let i = 0; i < 120 * 240; i++) {
  const near = stage.nearest(car.position.x, car.position.z, car.trackIndex);
  const lookahead = 10 + Math.max(0, car.forwardSpeed) * 0.48;
  let index = near.sample.index;
  while (index < samples.length - 1 && samples[index].distance < near.distanceAlong + lookahead) index++;
  const target = samples[index];
  const direction = new THREE.Vector3(0, 0, 1).applyQuaternion(car.quaternion);
  const heading = Math.atan2(direction.x, direction.z);
  const desired = Math.atan2(target.x - car.position.x, target.z - car.position.z);
  const error = normalizeAngle(desired - heading);
  const steer = THREE.MathUtils.clamp(error * 1.9 - car.angularVelocity.y * 0.22, -1, 1);
  const desiredSpeed = Math.abs(error) > 0.3 ? 14 : 21;
  const speed = Math.max(0, car.forwardSpeed);
  const throttle = speed < desiredSpeed ? 0.78 : 0;
  const brake = speed > desiredSpeed + 1.5 ? 0.35 : 0;
  car.setControls({ throttle, brake, steer });
  car.step(1 / 120);
  elapsed += 1 / 120;
  maxSpeed = Math.max(maxSpeed, car.forwardSpeed);
  maxOffroad = Math.max(maxOffroad, near.distance);
  if (near.distance > stage.width) offroadSteps++;
  if (car.distance >= length - 20) break;
}
assert.ok(car.distance >= length - 20, 'stage should be drivable from start to finish');
assert.ok(offroadSteps / (elapsed * 120) < 0.35, 'route should be followable without spending most time off-road');
console.log(JSON.stringify({ stageM: Math.round(length), reachedM: Math.round(car.distance), seconds: +elapsed.toFixed(1), maxKmh: Math.round(maxSpeed * 3.6), offroadFraction: +(offroadSteps / (elapsed * 120)).toFixed(2), maxOffroadM: +maxOffroad.toFixed(1) }));
