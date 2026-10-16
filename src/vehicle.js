import * as THREE from "three";
import { terrainHeight, terrainNormal } from "./track.js";
import { SURFACES } from "./surfaces.js";
import { DEFAULT_TUNING, normalizeTuning } from "./tuning.js";

const G = 9.81;
const UP = new THREE.Vector3(0, 1, 0);
const LOCAL_RIGHT = new THREE.Vector3(1, 0, 0);
const LOCAL_FORWARD = new THREE.Vector3(0, 0, 1);
const MOUNTS = [
  new THREE.Vector3(-0.76, 0.04, 1.23),
  new THREE.Vector3(0.76, 0.04, 1.23),
  new THREE.Vector3(-0.75, 0.04, -1.27),
  new THREE.Vector3(0.75, 0.04, -1.27),
];
const HULL_POINTS = [
  [-0.78, -0.3, 1.9],
  [0.78, -0.3, 1.9],
  [-0.86, -0.33, 0],
  [0.86, -0.33, 0],
  [-0.78, -0.3, -1.9],
  [0.78, -0.3, -1.9],
  [-0.67, 0.79, 0.4],
  [0.67, 0.79, 0.4],
  [-0.67, 0.79, -0.9],
  [0.67, 0.79, -0.9],
];
const RATIOS = [0, 3.08, 2.12, 1.62, 1.28, 1.03, 0.85];

const clamp = THREE.MathUtils.clamp;
function curve(s, slide) {
  const a = Math.abs(s);
  return a < 1
    ? Math.sin(a * Math.PI * 0.5)
    : slide + (1 - slide) * Math.exp(-(a - 1) * 0.65);
}

function wheelState() {
  return {
    onGround: false,
    offroad: false,
    compression: 0,
    load: 0,
    length: 0.36,
    omega: 0,
    spin: 0,
    steer: 0,
    slipRatio: 0,
    slipAngle: 0,
    patchLong: 0,
    patchSide: 0,
    mu: 0,
    gripUsage: 0,
    dirt: [0, 0, 0],
    surface: "gravel",
    contact: new THREE.Vector3(),
    normal: new THREE.Vector3(0, 1, 0),
    forceLong: 0,
    forceLat: 0,
  };
}

export class RallyVehicle {
  constructor(stage) {
    this.stage = stage;
    this.mass = 1230;
    this.inertia = new THREE.Vector3(1800, 2250, 540);
    this.radius = 0.33;
    // About 0.50 m static CoM height; the old ride height unloaded the inside
    // front wheel too early on dry asphalt and made grip break intermittently.
    this.restLength = 0.38;
    this.spring = 18000;
    this.bumpDamper = 2200;
    this.reboundDamper = 3000;
    this.position = new THREE.Vector3();
    this.velocity = new THREE.Vector3();
    this.angularVelocity = new THREE.Vector3();
    this.quaternion = new THREE.Quaternion();
    this.wheels = Array.from({ length: 4 }, wheelState);
    this.controls = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
    this.tuning = { ...DEFAULT_TUNING };
    this.steer = 0;
    this.gear = 1;
    this.rpm = 950;
    this.boost = 0;
    this.shiftCooldown = 0;
    this.speed = 0;
    this.forwardSpeed = 0;
    this.lateralSpeed = 0;
    this.surface = "gravel";
    this.distance = 0;
    this.trackIndex = 0;
    this.damage = 0;
    this.reverseHold = 0;
    this.forwardHold = 0;
    this._force = new THREE.Vector3();
    this._torque = new THREE.Vector3();
    this._tmp = new THREE.Vector3();
    this.reset();
  }

  reset() {
    const start = this.stage.startPose();
    this.position.copy(start.position);
    this.velocity.set(0, 0, 0);
    this.angularVelocity.set(0, 0, 0);
    this.quaternion.setFromAxisAngle(UP, start.yaw);
    this.steer = 0;
    this.gear = 1;
    this.rpm = 950;
    this.boost = 0;
    this.shiftCooldown = 0;
    this.speed = this.forwardSpeed = this.lateralSpeed = 0;
    this.distance = 0;
    this.trackIndex = 0;
    this.damage = 0;
    this.reverseHold = 0;
    this.forwardHold = 0;
    this.controls = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
    for (const w of this.wheels) {
      w.onGround = false;
      w.offroad = false;
      w.compression = w.load = w.omega = w.spin = 0;
      w.length = 0.36;
      w.slipRatio = w.slipAngle = 0;
      w.patchLong = w.patchSide = 0;
      w.mu = w.gripUsage = 0;
      w.dirt.fill(0);
      w.surface = this.stage.config?.surface || "gravel";
    }
    this.surface = this.stage.config?.surface || "gravel";
  }

  setControls(controls) {
    this.controls.throttle = clamp(controls.throttle || 0, 0, 1);
    this.controls.brake = clamp(controls.brake || 0, 0, 1);
    this.controls.steer = clamp(controls.steer || 0, -1, 1);
    this.controls.handbrake = clamp(controls.handbrake || 0, 0, 1);
  }

  setTuning(tuning) {
    this.tuning = normalizeTuning(tuning);
  }

  _apply(force, point) {
    this._force.add(force);
    this._tmp.subVectors(point, this.position).cross(force);
    this._torque.add(this._tmp);
  }

  step(dt) {
    const q = this.quaternion;
    const right = LOCAL_RIGHT.clone().applyQuaternion(q);
    const forward = LOCAL_FORWARD.clone().applyQuaternion(q);
    const bodyUp = UP.clone().applyQuaternion(q);
    this.forwardSpeed = this.velocity.dot(forward);
    this.lateralSpeed = this.velocity.dot(right);
    this.speed = this.velocity.length();
    if (
      this.gear >= 1 &&
      this.controls.brake > 0.35 &&
      this.controls.throttle < 0.1 &&
      this.forwardSpeed < 0.8
    ) {
      this.reverseHold += dt;
      if (this.reverseHold > 0.35) {
        this.gear = -1;
        this.shiftCooldown = 0.25;
        this.reverseHold = 0;
      }
    } else this.reverseHold = 0;
    if (
      this.gear === -1 &&
      this.controls.throttle > 0.35 &&
      this.controls.brake < 0.1 &&
      this.forwardSpeed > -0.8
    ) {
      this.forwardHold += dt;
      if (this.forwardHold > 0.22) {
        this.gear = 1;
        this.shiftCooldown = 0.25;
        this.forwardHold = 0;
      }
    } else this.forwardHold = 0;
    const appliedThrottle =
      this.gear < 0 ? this.controls.brake : this.controls.throttle;
    const appliedBrake =
      this.gear < 0 ? this.controls.throttle : this.controls.brake;

    const nearby = this.stage.nearest(
      this.position.x,
      this.position.z,
      this.trackIndex,
    );
    this.trackIndex = nearby.sample.index;
    this.distance = Math.max(this.distance, nearby.distanceAlong);
    this.surface = this.stage.surfaceAt(
      this.position.x,
      this.position.z,
      this.trackIndex,
    ).surface;

    this._force.set(0, -this.mass * G, 0);
    this._torque.set(0, 0, 0);
    const contactData = [];
    for (let i = 0; i < 4; i++) {
      const w = this.wheels[i];
      const mount = MOUNTS[i].clone().applyQuaternion(q).add(this.position);
      const slope = Math.max(0.55, bodyUp.y);
      const ground = terrainHeight(mount.x, mount.z);
      const length = (mount.y - ground - this.radius) / slope;
      const compression = clamp(this.restLength - length, 0, 0.38);
      const touching = compression > 0 && length > -0.1;
      const springSpeed = (w.length - length) / dt;
      w.length = length;
      w.compression = compression;
      w.onGround = touching;
      if (!touching) {
        w.load = 0;
        w.mu = w.gripUsage = 0;
        w.patchLong = w.patchSide = 0;
        contactData.push(null);
        continue;
      }
      const contact = w.contact.set(
        mount.x - bodyUp.x * Math.max(0, length),
        ground,
        mount.z - bodyUp.z * Math.max(0, length),
      );
      const sample = this.stage.surfaceAt(
        contact.x,
        contact.z,
        this.trackIndex,
      );
      w.surface = sample.surface;
      w.offroad = Boolean(sample.offroad);
      w.normal.copy(terrainNormal(contact.x, contact.z));
      const surf = SURFACES[w.surface];
      const roughness =
        surf.bump *
        (w.offroad ? 1.65 : 1) *
        Math.sin(contact.x * 1.9 + contact.z * 1.3) *
        Math.min(1, this.speed / 5);
      let load =
        this.spring * Math.max(0, compression + roughness) +
        (springSpeed > 0 ? this.bumpDamper : this.reboundDamper) * springSpeed;
      if (compression > 0.31) load += 85000 * (compression - 0.31);
      w.load = clamp(load, 0, 20000);
      contactData.push({
        contact: contact.clone(),
        normal: w.normal.clone(),
        surf,
      });
    }

    // Anti-roll bars exchange load between the left and right wheels.
    for (const [left, right, strength] of [
      [0, 1, 6500],
      [2, 3, 5000],
    ]) {
      const transfer =
        (this.wheels[left].compression - this.wheels[right].compression) *
        strength;
      this.wheels[left].load = clamp(
        this.wheels[left].load + transfer,
        0,
        20000,
      );
      this.wheels[right].load = clamp(
        this.wheels[right].load - transfer,
        0,
        20000,
      );
    }

    // The front wheels obey Ackermann approximately. Steering authority decreases
    // with speed, while countersteering gets extra lock when the car is sliding.
    const speedScale = Math.max(
      0.18,
      1 / (1 + (Math.abs(this.forwardSpeed) / 19) ** 1.65),
    );
    const slide =
      Math.abs(this.lateralSpeed) / Math.max(3, Math.abs(this.forwardSpeed));
    const countersteering = this.controls.steer * this.lateralSpeed > 0;
    const authority = countersteering
      ? Math.max(speedScale, clamp(slide * 1.8, 0, 0.85))
      : speedScale;
    let targetSteer = this.controls.steer * 0.55 * authority;
    // Weight asphalt assistance by the current front contacts, not the surface
    // beneath the body. A road edge must not flip the steering response while
    // the tyres still touch the same material; an unloaded wheel has no vote.
    let frontLoad = 0,
      tarmacLoad = 0;
    for (let i = 0; i < 2; i++) {
      const wheel = this.wheels[i];
      if (!wheel.onGround || wheel.load < 1) continue;
      frontLoad += wheel.load;
      if (wheel.surface === "tarmac") tarmacLoad += wheel.load;
    }
    // On asphalt, feeding full keyboard lock into already saturated front tyres
    // only makes the car plough straight on. Limit the demanded tyre slip using
    // the velocity at the front axle; countersteer/handbrake keep the full lock.
    if (
      tarmacLoad > 0 &&
      this.forwardSpeed > 5 &&
      !countersteering &&
      this.controls.handbrake < 0.1
    ) {
      const frontVelocityAngle = Math.atan2(
        this.lateralSpeed + this.angularVelocity.dot(bodyUp) * 1.23,
        this.forwardSpeed,
      );
      const peak =
        SURFACES.tarmac.slipAngle *
        (0.85 + Math.abs(this.controls.steer) * 0.25);
      const direction = Math.sign(targetSteer);
      const limit = Math.max(0.035, peak + frontVelocityAngle * direction);
      targetSteer = THREE.MathUtils.lerp(
        targetSteer,
        clamp(targetSteer, -limit, limit),
        tarmacLoad / frontLoad,
      );
    }
    const reversing = targetSteer * this.steer < 0;
    const steeringRate = reversing ? 15 : 8.5;
    this.steer +=
      (targetSteer - this.steer) * (1 - Math.exp(-steeringRate * dt));
    const inner = Math.atan2(
      2.5 * Math.tan(Math.abs(this.steer)),
      2.5 - 0.75 * Math.tan(Math.abs(this.steer)),
    );
    const outer = Math.atan2(
      2.5 * Math.tan(Math.abs(this.steer)),
      2.5 + 0.75 * Math.tan(Math.abs(this.steer)),
    );
    if (this.steer >= 0) {
      this.wheels[0].steer = outer;
      this.wheels[1].steer = inner;
    } else {
      this.wheels[0].steer = -inner;
      this.wheels[1].steer = -outer;
    }
    this.wheels[2].steer = this.wheels[3].steer = 0;

    this.shiftCooldown = Math.max(0, this.shiftCooldown - dt);
    const driven =
      this.wheels.reduce((sum, w) => sum + Math.abs(w.omega), 0) / 4;
    const ratio = this.gear < 0 ? -3.3 : RATIOS[this.gear];
    const coupledRpm = (driven * Math.abs(ratio) * 4.1 * 60) / (Math.PI * 2);
    const freeRpm = 950 + appliedThrottle * 3000;
    const rpmTarget = Math.max(freeRpm, coupledRpm);
    this.rpm += (rpmTarget - this.rpm) * (1 - Math.exp(-8 * dt));
    const spinning = this.wheels.some((w) => w.onGround && w.slipRatio > 0.65);
    const roadRpm =
      ((Math.abs(this.forwardSpeed) / this.radius) *
        Math.abs(ratio) *
        4.1 *
        60) /
      (Math.PI * 2);
    if (this.shiftCooldown === 0 && this.gear >= 1) {
      if (this.rpm > 6800 && this.gear < 6 && (!spinning || roadRpm > 6200)) {
        this.gear++;
        this.shiftCooldown = 0.35;
      } else if (this.rpm < 2600 && this.gear > 1) {
        this.gear--;
        this.shiftCooldown = 0.35;
      }
    }
    const rev = clamp((this.rpm - 950) / 6650, 0, 1);
    const boostTarget =
      appliedThrottle * THREE.MathUtils.smoothstep(this.rpm, 2000, 4200);
    const boostTime = boostTarget > this.boost ? 0.7 : 0.42;
    this.boost += (boostTarget - this.boost) * (1 - Math.exp(-dt / boostTime));
    const engineTorque =
      (260 + 170 * Math.sin(rev * Math.PI * 0.9)) *
      (0.76 + 0.3 * this.boost) *
      appliedThrottle *
      (this.tuning.acceleration / 100) *
      clamp((7800 - this.rpm) / 600, 0, 1);
    const torqueCut = this.shiftCooldown > 0.19 ? 0.35 : 1;
    const handbrake = this.controls.handbrake;
    // Hydraulic handbrake disconnects the drivetrain, so AWD cannot drag the front axle to a stop.
    const totalDrive =
      engineTorque * ratio * 4.1 * 0.84 * torqueCut * (1 - handbrake);
    const frontSpeed = (this.wheels[0].omega + this.wheels[1].omega) * 0.5;
    const rearSpeed = (this.wheels[2].omega + this.wheels[3].omega) * 0.5;
    const centerTransfer = clamp(
      (rearSpeed - frontSpeed) * 45 * (1 - handbrake),
      -0.27 * Math.abs(totalDrive) - 90,
      0.27 * Math.abs(totalDrive) + 90,
    );
    // When sliding under power, the front axle pulls the car in the direction
    // selected by the driver. The rear returns to its normal share as the car straightens.
    const catchingSlide = countersteering || Math.abs(this.controls.steer) < 0.05;
    const powerPull =
      appliedThrottle *
      (1 - handbrake) *
      clamp(
        Math.abs(this.lateralSpeed) / Math.max(4, Math.abs(this.forwardSpeed) * 0.26),
        0,
        1,
      ) *
      Number(catchingSlide);
    const frontShare = 0.45 + 0.17 * powerPull;
    const frontTorque = totalDrive * frontShare + centerTransfer;
    const rearTorque = totalDrive * (1 - frontShare) - centerTransfer;
    const frontTransfer = clamp(
      (this.wheels[0].omega - this.wheels[1].omega) * 36,
      -0.18 * Math.abs(frontTorque) - 45,
      0.18 * Math.abs(frontTorque) + 45,
    );
    const rearTransfer = clamp(
      (this.wheels[2].omega - this.wheels[3].omega) * 42,
      -0.25 * Math.abs(rearTorque) - 55,
      0.25 * Math.abs(rearTorque) + 55,
    );
    const driveTorques = [
      frontTorque * 0.5 - frontTransfer,
      frontTorque * 0.5 + frontTransfer,
      rearTorque * 0.5 - rearTransfer,
      rearTorque * 0.5 + rearTransfer,
    ];

    for (let i = 0; i < 4; i++) {
      const w = this.wheels[i];
      const data = contactData[i];
      const driveTorque = driveTorques[i];
      let brakeTorque =
        appliedBrake * (i < 2 ? 1900 : 1250) +
        (i >= 2 ? this.controls.handbrake * 4200 : 0);
      if (!data || w.load < 1) {
        const sign = Math.sign(w.omega);
        w.omega +=
          ((driveTorque -
            sign * Math.min(Math.abs(w.omega) * 50, brakeTorque)) *
            dt) /
          2.8;
        w.omega = clamp(w.omega, -250, 250);
        w.spin += w.omega * dt;
        w.slipRatio = w.slipAngle = w.forceLong = w.forceLat = 0;
        continue;
      }
      const { contact, normal, surf } = data;
      const fwd = forward
        .clone()
        .addScaledVector(right, Math.tan(w.steer))
        .projectOnPlane(normal)
        .normalize();
      const side = new THREE.Vector3().crossVectors(normal, fwd).normalize();
      const arm = contact.clone().sub(this.position);
      const contactVelocity = this.velocity
        .clone()
        .add(new THREE.Vector3().crossVectors(this.angularVelocity, arm));
      const vLong = contactVelocity.dot(fwd);
      const vSide = contactVelocity.dot(side);
      const wheelSpeed = w.omega * this.radius;
      const longSlip = clamp(
        (wheelSpeed - vLong) / Math.max(2.5, Math.abs(vLong)),
        -3,
        3,
      );
      const sideSlip = clamp(
        -Math.atan2(vSide, Math.max(2.5, Math.abs(vLong))),
        -1,
        1,
      );
      // Brush-style contact patch state gives the tire a short response delay.
      const contactSpeed = Math.max(2.5, Math.abs(vLong), Math.abs(wheelSpeed));
      const relaxLong = 0.24,
        relaxSide = 0.34;
      const aLong = Math.exp((-dt * contactSpeed) / relaxLong);
      const aSide = Math.exp((-dt * contactSpeed) / relaxSide);
      w.patchLong =
        w.patchLong * aLong +
        (((wheelSpeed - vLong) * relaxLong) / contactSpeed) * (1 - aLong);
      w.patchSide =
        w.patchSide * aSide -
        ((vSide * relaxSide) / contactSpeed) * (1 - aSide);
      const nLong = clamp(
        w.patchLong / (relaxLong * surf.slipRatio),
        -3.2,
        3.2,
      );
      const nSide = clamp(
        w.patchSide / (relaxSide * surf.slipAngle),
        -3.2,
        3.2,
      );
      const slipMag = Math.hypot(nLong, nSide);
      // ABS releases the service brake when a rolling wheel approaches lock-up.
      if (
        appliedBrake > 0.05 &&
        (i < 2 || handbrake < 0.05) &&
        Math.abs(vLong) > 2 &&
        longSlip < -0.14 &&
        this.tuning.abs
      ) {
        brakeTorque *= 1 - clamp((-longSlip - 0.14) * 2.4, 0, 0.87);
      }
      const offroadGrip = w.offroad ? (w.surface === "snow" ? 0.68 : 0.78) : 1;
      const mu =
        surf.mu *
        (1 + this.tuning.gripAssist * 0.005) *
        offroadGrip *
        clamp(1 - 0.08 * (w.load / 3000 - 1), 0.75, 1.12);
      w.mu = mu;
      w.gripUsage = Math.min(1, slipMag);
      const deposit =
        surf.dirt *
        Math.min(
          2.4,
          (Math.abs(vLong) + Math.abs(wheelSpeed - vLong) * 0.5) / 18,
        ) *
        dt;
      w.dirt[surf.deposit] = Math.min(1, w.dirt[surf.deposit] + deposit);
      const grip = mu * w.load * curve(slipMag, surf.slide);
      let longForce = slipMag > 1e-6 ? (grip * nLong) / slipMag : 0;
      let sideForce = slipMag > 1e-6 ? (grip * nSide) / slipMag : 0;
      // Loose material still generates lateral force at large slip angles.
      if (w.surface !== "tarmac")
        sideForce -=
          Math.sign(vSide) * Math.min(Math.abs(vSide) / 7, 1) * w.load * 0.07;
      const tractionForce = longForce;
      // Deep verges plough material at speed. The smooth zero crossing avoids stick-slip chatter at rest.
      const resistance =
        (surf.rolling +
          (w.offroad ? 0.075 + Math.min(0.085, Math.abs(vLong) * 0.004) : 0)) *
        w.load;
      longForce -= Math.tanh(vLong / 0.65) * resistance;
      if (w.offroad) sideForce -= Math.tanh(vSide / 1.5) * w.load * 0.035;
      const tireForce = fwd
        .clone()
        .multiplyScalar(longForce)
        .addScaledVector(side, sideForce)
        .addScaledVector(normal, w.load);
      this._apply(tireForce, contact);
      w.forceLong = longForce;
      w.forceLat = sideForce;
      w.slipRatio = longSlip;
      w.slipAngle = sideSlip;
      // Rolling/ploughing resistance dissipates energy; feeding it back into wheel
      // rotation would spin the tire up and incorrectly cancel the off-road drag.
      const reaction = -tractionForce * this.radius;
      let nextOmega = w.omega + ((driveTorque + reaction) * dt) / 2.8;
      const stop = (brakeTorque * dt) / 2.8;
      nextOmega =
        Math.abs(nextOmega) <= stop
          ? 0
          : nextOmega - Math.sign(nextOmega) * stop;
      w.omega = clamp(nextOmega, -250, 250);
      w.spin += w.omega * dt;
    }

    // Drag, yaw damping and a modest stabilizer make keyboard driving viable.
    this._force.addScaledVector(this.velocity, -0.5 * 1.2 * 0.8 * this.speed);
    const localOmega = this.angularVelocity
      .clone()
      .applyQuaternion(q.clone().invert());
    // Only catch an actual slide on release/countersteer. Aligning the body to
    // its old travel direction during every powered turn fights the driver.
    const grounded = this.wheels.filter(
      (wheel) => wheel.onGround && wheel.load > 1,
    );
    if (grounded.length >= 2 && this.forwardSpeed > 4 && handbrake < 0.15) {
      const drift = Math.atan2(this.lateralSpeed, this.forwardSpeed);
      const recovery = clamp(Math.abs(drift) / 0.12, 0, 1);
      const desiredRate = clamp(drift * 1.65, -0.9, 0.9);
      const driveAid = appliedThrottle * recovery * 2500 * Number(catchingSlide);
      this._torque.addScaledVector(
        bodyUp,
        (desiredRate - localOmega.y) * driveAid,
      );
      if (this.tuning.esp) {
        const grip =
          grounded.reduce((sum, wheel) => sum + wheel.mu, 0) / grounded.length;
        const rateLimit = grip * G / Math.max(5, this.forwardSpeed);
        const slideCorrection =
          Math.sign(drift) * Math.max(0, Math.abs(drift) - 0.07) * 2.8;
        const requestedRate = clamp(
          this.forwardSpeed * Math.tan(this.steer) / 2.5 + slideCorrection,
          -rateLimit,
          rateLimit,
        );
        this._torque.addScaledVector(
          bodyUp,
          clamp((requestedRate - localOmega.y) * 3500, -2600, 2600),
        );
        const slideForce = clamp(
          -this.lateralSpeed * this.mass * 0.75,
          -this.mass * grip * G * 0.16,
          this.mass * grip * G * 0.16,
        );
        this._force.addScaledVector(right, slideForce);
      }
    }
    this._torque.addScaledVector(
      bodyUp,
      -localOmega.y * Math.min(this.speed, 40) * (38 - handbrake * 27),
    );
    this._torque.addScaledVector(right, -localOmega.x * 260);
    this._torque.addScaledVector(forward, -localOmega.z * 180);

    this.velocity.addScaledVector(this._force, dt / this.mass);
    const bodyTorque = this._torque.clone().applyQuaternion(q.clone().invert());
    bodyTorque.set(
      bodyTorque.x / this.inertia.x,
      bodyTorque.y / this.inertia.y,
      bodyTorque.z / this.inertia.z,
    );
    this.angularVelocity.addScaledVector(bodyTorque.applyQuaternion(q), dt);
    this.angularVelocity.multiplyScalar(1 - 0.035 * dt);
    if (this.angularVelocity.length() > 12) this.angularVelocity.setLength(12);
    if (this.velocity.length() > 85) this.velocity.setLength(85);
    this.position.addScaledVector(this.velocity, dt);

    const ax = this.angularVelocity.x,
      ay = this.angularVelocity.y,
      az = this.angularVelocity.z;
    const qw = q.w,
      qx = q.x,
      qy = q.y,
      qz = q.z;
    q.set(
      qx + 0.5 * dt * (ax * qw + ay * qz - az * qy),
      qy + 0.5 * dt * (ay * qw + az * qx - ax * qz),
      qz + 0.5 * dt * (az * qw + ax * qy - ay * qx),
      qw + 0.5 * dt * (-ax * qx - ay * qy - az * qz),
    ).normalize();

    this._collide();
    if (!Number.isFinite(this.position.x) || !Number.isFinite(this.position.y))
      this.reset();
  }

  _collide() {
    let deepest = 0,
      hit = null;
    for (const point of HULL_POINTS) {
      const p = new THREE.Vector3(...point)
        .applyQuaternion(this.quaternion)
        .add(this.position);
      const depth = terrainHeight(p.x, p.z) - p.y;
      if (depth > deepest) {
        deepest = depth;
        hit = p;
      }
    }
    if (hit && deepest > 0) {
      const normal = terrainNormal(hit.x, hit.z);
      const arm = hit.clone().sub(this.position);
      const contactVelocity = this.velocity
        .clone()
        .add(new THREE.Vector3().crossVectors(this.angularVelocity, arm));
      const inward = contactVelocity.dot(normal);
      this.position.addScaledVector(normal, Math.min(deepest, 0.25) * 0.85);
      if (inward < 0) {
        const cross = new THREE.Vector3().crossVectors(arm, normal);
        const bodyCross = cross
          .clone()
          .applyQuaternion(this.quaternion.clone().invert());
        const effectiveMass =
          1 / this.mass +
          bodyCross.x ** 2 / this.inertia.x +
          bodyCross.y ** 2 / this.inertia.y +
          bodyCross.z ** 2 / this.inertia.z;
        const impulse = Math.min(15000, -(1.12 * inward) / effectiveMass);
        this.velocity.addScaledVector(normal, impulse / this.mass);
        bodyCross.set(
          bodyCross.x / this.inertia.x,
          bodyCross.y / this.inertia.y,
          bodyCross.z / this.inertia.z,
        );
        this.angularVelocity.addScaledVector(
          bodyCross.applyQuaternion(this.quaternion),
          impulse,
        );
        this.velocity.multiplyScalar(0.992);
      }
    }
    for (const tree of this.stage.obstacles) {
      const dx = this.position.x - tree.x,
        dz = this.position.z - tree.z;
      const limit = tree.radius + 0.95;
      const d2 = dx * dx + dz * dz;
      if (d2 >= limit * limit || d2 < 1e-5) continue;
      const d = Math.sqrt(d2),
        nx = dx / d,
        nz = dz / d;
      this.position.x += nx * (limit - d);
      this.position.z += nz * (limit - d);
      const approach = this.velocity.x * nx + this.velocity.z * nz;
      if (approach < 0) {
        this.velocity.x -= 1.3 * approach * nx;
        this.velocity.z -= 1.3 * approach * nz;
        this.velocity.multiplyScalar(0.55);
        this.damage = clamp(this.damage + Math.abs(approach) / 50, 0, 1);
      }
    }
  }
}
