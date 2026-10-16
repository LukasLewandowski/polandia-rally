import * as THREE from "three";

// Rendering owns a separate pose: never write interpolated values into physics.
export class VehiclePresentation {
  constructor(vehicle) {
    this.vehicle = vehicle;
    this.previousPosition = new THREE.Vector3();
    this.previousQuaternion = new THREE.Quaternion();
    this.previousVelocity = new THREE.Vector3();
    this.previousAngularVelocity = new THREE.Vector3();
    this.previousWheels = Array.from({ length: 4 }, () => ({}));
    this.pose = {
      position: new THREE.Vector3(),
      quaternion: new THREE.Quaternion(),
      velocity: new THREE.Vector3(),
      angularVelocity: new THREE.Vector3(),
      wheels: Array.from({ length: 4 }, () => ({})),
    };
    this.reset();
  }
  capture() {
    const v = this.vehicle;
    this.previousPosition.copy(v.position);
    this.previousQuaternion.copy(v.quaternion);
    this.previousVelocity.copy(v.velocity);
    this.previousAngularVelocity.copy(v.angularVelocity);
    v.wheels.forEach((w, i) => {
      const old = this.previousWheels[i];
      old.length = w.length;
      old.steer = w.steer;
      old.spin = w.spin;
    });
  }
  reset() {
    this.capture();
    this.sample(1);
  }
  sample(alpha) {
    const v = this.vehicle,
      p = this.pose;
    const t = THREE.MathUtils.clamp(alpha, 0, 1);
    p.position.lerpVectors(this.previousPosition, v.position, t);
    p.quaternion.slerpQuaternions(this.previousQuaternion, v.quaternion, t);
    p.velocity.lerpVectors(this.previousVelocity, v.velocity, t);
    p.angularVelocity.lerpVectors(this.previousAngularVelocity, v.angularVelocity, t);
    p.controls = v.controls;
    p.speed = p.velocity.length();
    p.forwardSpeed = v.forwardSpeed;
    p.lateralSpeed = v.lateralSpeed;
    p.steer = v.steer;
    v.wheels.forEach((w, i) => {
      const old = this.previousWheels[i],
        wheel = p.wheels[i];
      Object.assign(wheel, w);
      for (const key of ["length", "steer", "spin"])
        wheel[key] = THREE.MathUtils.lerp(old[key], w[key], t);
    });
    return p;
  }
}

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const damp = (a, b, rate, dt) =>
  THREE.MathUtils.lerp(a, b, 1 - Math.exp(-rate * dt));

// A car-relative rig avoids speed-dependent world-space follow lag. Yaw and
// look-ahead share a damped heading, while the suspension is filtered separately.
export class RallyCamera {
  constructor(camera, heightAt) {
    this.camera = camera;
    this.heightAt = heightAt;
    this.forward = new THREE.Vector3();
    this.target = new THREE.Vector3();
    this.lookOffset = new THREE.Vector3();
    this.hoodQ = new THREE.Quaternion();
    this.lastVelocity = new THREE.Vector3();
    this.ready = false;
    this.mode = -1;
    this.yaw = 0;
    this.height = 0;
    this.roll = 0;
    this.acceleration = 0;
    this.sway = 0;
    this.jump = 0;
  }
  reset() {
    this.ready = false;
  }
  update(dt, pose, mode = 0) {
    dt = Math.min(0.1, Math.max(0, dt));
    const cam = this.camera,
      p = pose.position,
      velocity = pose.velocity;
    const f = this.forward.set(0, 0, 1).applyQuaternion(pose.quaternion);
    const bodyYaw = Math.atan2(f.x, f.z);
    const speed = Math.hypot(velocity.x, velocity.z);
    const yawRate = pose.angularVelocity?.y || 0;
    const lift = Math.max(0, Math.min(3, p.y - this.heightAt(p.x, p.z) - 0.68));
    const slip =
      pose.forwardSpeed > 3
        ? wrap(Math.atan2(velocity.x, velocity.z) - bodyYaw)
        : 0;
    const desiredYaw =
      bodyYaw +
      THREE.MathUtils.clamp(slip, -1.1, 1.1) * 0.38 * Math.min(1, speed / 14);
    const snap = !this.ready || this.mode !== mode;
    if (snap) {
      this.yaw = desiredYaw;
      this.height = p.y;
      this.roll = this.acceleration = this.sway = this.jump = 0;
      this.hoodQ.copy(pose.quaternion);
      this.lastVelocity.copy(velocity);
      this.lookOffset.set(Math.sin(this.yaw) * 3, 0.85, Math.cos(this.yaw) * 3);
    }
    const a = dt > 0 ? velocity.clone().sub(this.lastVelocity).dot(f) / dt : 0;
    this.acceleration = damp(
      this.acceleration,
      THREE.MathUtils.clamp(a, -12, 12),
      4,
      dt,
    );
    this.lastVelocity.copy(velocity);
    this.yaw += wrap(desiredYaw - this.yaw) * (1 - Math.exp(-4.2 * dt));
    this.height = damp(this.height, p.y, p.y > this.height ? 11 : 6, dt);
    this.jump = damp(this.jump, lift, lift > this.jump ? 10 : 5, dt);
    this.sway = damp(
      this.sway,
      THREE.MathUtils.clamp(yawRate * speed * 0.012, -0.48, 0.48),
      5,
      dt,
    );
    cam.up.set(0, 1, 0);
    if (mode === 0) {
      const portrait = Math.max(0, Math.min(1, 1 / cam.aspect - 1));
      const dist =
        6.8 +
        Math.min(1.25, speed * 0.025) +
        portrait * 1.2 +
        this.acceleration * 0.018;
      const h =
        2.45 + portrait * 0.9 + Math.min(0.45, speed * 0.009) + this.jump * 0.16;
      cam.position.set(
        p.x - Math.sin(this.yaw) * dist + Math.cos(this.yaw) * this.sway,
        this.height + h,
        p.z - Math.cos(this.yaw) * dist - Math.sin(this.yaw) * this.sway,
      );
      const turnFocus = THREE.MathUtils.clamp(yawRate * speed * 0.025, -1.1, 1.1);
      this.target.set(
        Math.sin(this.yaw) * (3 + speed * 0.055) +
          Math.cos(this.yaw) * turnFocus,
        0.8 - this.acceleration * 0.012 + this.jump * 0.18,
        Math.cos(this.yaw) * (3 + speed * 0.055) -
          Math.sin(this.yaw) * turnFocus,
      );
      this.lookOffset.lerp(this.target, snap ? 1 : 1 - Math.exp(-7 * dt));
      this.target.copy(p).add(this.lookOffset);
      this.target.y += this.height - p.y;
      this.roll = damp(
        this.roll,
        THREE.MathUtils.clamp(-pose.lateralSpeed * 0.0018, -0.025, 0.025),
        5,
        dt,
      );
    } else {
      this.hoodQ.slerp(pose.quaternion, 1 - Math.exp(-16 * dt));
      // Hood mount follows translation exactly; lagging it would put the camera inside the cabin.
      cam.position.set(0, 0.72, 0.65).applyQuaternion(pose.quaternion).add(p);
      this.target
        .set(pose.steer * 2, -0.3, 25)
        .applyQuaternion(this.hoodQ)
        .add(cam.position);
      this.roll = damp(this.roll, 0, 8, dt);
    }
    cam.position.y = Math.max(
      cam.position.y,
      this.heightAt(cam.position.x, cam.position.z) + 0.55,
    );
    cam.lookAt(this.target);
    cam.rotateZ(this.roll);
    const fov =
      (mode === 0 ? 61 : 72) +
      Math.min(11, speed * 0.24) +
      Math.max(0, Math.min(1.5, this.acceleration * 0.1));
    cam.fov = snap ? fov : damp(cam.fov, fov, 3, dt);
    cam.updateProjectionMatrix();
    this.ready = true;
    this.mode = mode;
  }
}
