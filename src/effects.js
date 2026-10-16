import * as THREE from "three";
import { SURFACES, skidIntensity } from "./surfaces.js";
import { terrainHeight } from "./track.js";

export class RallyEffects {
  constructor(scene) {
    this.count = 800;
    this.cursor = 0;
    this.timer = 0;
    this.positions = new Float32Array(this.count * 3).fill(-1000);
    this.colors = new Float32Array(this.count * 3);
    this.ages = new Float32Array(this.count);
    this.velocities = Array.from(
      { length: this.count },
      () => new THREE.Vector3(),
    );
    this.gravity = new Float32Array(this.count);
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute(
      "position",
      new THREE.BufferAttribute(this.positions, 3),
    );
    this.geo.setAttribute("color", new THREE.BufferAttribute(this.colors, 3));
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 32;
    const ctx = canvas.getContext("2d");
    const gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    gradient.addColorStop(0, "rgba(255,255,255,0.75)");
    gradient.addColorStop(0.45, "rgba(255,255,255,0.45)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 32, 32);
    const map = new THREE.CanvasTexture(canvas);
    this.particles = new THREE.Points(
      this.geo,
      new THREE.PointsMaterial({
        map,
        vertexColors: true,
        size: 0.8,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      }),
    );
    this.particles.frustumCulled = false;
    scene.add(this.particles);
    this.markCount = 2600;
    this.markCursor = 0;
    this.markTimer = 0;
    this.marks = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(0.24, 1),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
      this.markCount,
    );
    this.marks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.marks.frustumCulled = false;
    this.dummy = new THREE.Object3D();
    this.previousMarks = Array(4).fill(null);
    scene.add(this.marks);
    this.weatherGeo = new THREE.BufferGeometry();
    this.weatherPositions = new Float32Array(360 * 3);
    this.weatherGeo.setAttribute(
      "position",
      new THREE.BufferAttribute(this.weatherPositions, 3),
    );
    this.weather = new THREE.Points(
      this.weatherGeo,
      new THREE.PointsMaterial({
        color: 0xe0efff,
        size: 0.055,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      }),
    );
    this.weather.frustumCulled = false;
    scene.add(this.weather);
    this.reset();
  }
  reset() {
    this.weather.visible = false;
    this.ages.fill(0);
    this.positions.fill(-1000);
    this.geo.attributes.position.needsUpdate = true;
    this.cursor = this.markCursor = this.timer = this.markTimer = 0;
    this.previousMarks.fill(null);
    this.dummy.position.set(0, -1000, 0);
    this.dummy.scale.setScalar(1);
    this.dummy.updateMatrix();
    for (let i = 0; i < this.markCount; i++)
      this.marks.setMatrixAt(i, this.dummy.matrix);
    this.marks.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 360; i++) {
      this.weatherPositions[i * 3] = (Math.random() - 0.5) * 44;
      this.weatherPositions[i * 3 + 1] = Math.random() * 20;
      this.weatherPositions[i * 3 + 2] = (Math.random() - 0.5) * 44;
    }
  }
  update(dt, car, config) {
    for (let i = 0; i < this.count; i++) {
      if (this.ages[i] <= 0) continue;
      this.ages[i] -= dt;
      if (this.ages[i] <= 0) {
        this.positions[i * 3 + 1] = -1000;
        continue;
      }
      const v = this.velocities[i];
      v.y -= this.gravity[i] * dt;
      v.multiplyScalar(1 - dt * 0.4);
      this.positions[i * 3] += v.x * dt;
      this.positions[i * 3 + 1] += v.y * dt;
      this.positions[i * 3 + 2] += v.z * dt;
    }
    this.timer += dt;
    this.markTimer += dt;
    if (this.timer > 0.032 && car.speed > 2) {
      this.timer = 0;
      for (const wheel of car.wheels) {
        if (!wheel.onGround) continue;
        const asphalt = wheel.surface === "tarmac";
        if (asphalt && skidIntensity(wheel) < 0.2) continue;
        const def = SURFACES[wheel.surface],
          i = this.cursor++ % this.count;
        wheel.contact.toArray(this.positions, i * 3);
        this.positions[i * 3 + 1] += 0.12;
        new THREE.Color(def.particle).toArray(this.colors, i * 3);
        this.velocities[i]
          .copy(car.velocity)
          .multiplyScalar(-0.12)
          .add(
            new THREE.Vector3(
              (Math.random() - 0.5) * 2,
              1 + Math.random() * 2,
              (Math.random() - 0.5) * 2,
            ),
          );
        this.gravity[i] =
          wheel.surface === "mud" ? 7 : wheel.surface === "snow" ? 1.2 : -0.15;
        this.ages[i] = asphalt
          ? 0.55
          : wheel.surface === "mud" ? 0.6 : 1.4 + Math.random();
      }
    }
    if (this.markTimer > 0.04 && car.speed > 2) {
      this.markTimer = 0;
      for (const [wheelIndex, w] of car.wheels.entries()) {
        if (
          !w.onGround ||
          (w.surface === "tarmac" && skidIntensity(w) < 0.08)
        ) {
          this.previousMarks[wheelIndex] = null;
          continue;
        }
        const previous = this.previousMarks[wheelIndex];
        this.previousMarks[wheelIndex] = w.contact.clone();
        if (!previous) continue;
        const delta = w.contact.clone().sub(previous);
        const length = delta.length();
        if (length < 0.025 || length > 3) continue;
        // Join actual contact positions, including lateral sliding. A short
        // overlap avoids gaps; the contact normal keeps strips on sloped roads.
        const tangent = delta.projectOnPlane(w.normal);
        if (tangent.lengthSq() < 1e-8) continue;
        tangent.normalize();
        const across = new THREE.Vector3()
          .crossVectors(w.normal, tangent)
          .normalize();
        this.dummy.quaternion.setFromRotationMatrix(
          new THREE.Matrix4().makeBasis(across, tangent.negate(), w.normal),
        );
        this.dummy.position.copy(previous).add(w.contact).multiplyScalar(0.5);
        this.dummy.position.y =
          terrainHeight(this.dummy.position.x, this.dummy.position.z) + 0.064;
        this.dummy.scale.set(1, length + 0.045, 1);
        this.dummy.updateMatrix();
        const i = this.markCursor++ % this.markCount;
        this.marks.setMatrixAt(i, this.dummy.matrix);
        this.marks.setColorAt(
          i,
          new THREE.Color(
            w.surface === "snow"
              ? 0x7f98aa
              : w.surface === "tarmac"
                ? 0x111a20
                : 0x342c21,
          ),
        );
      }
      this.marks.instanceMatrix.needsUpdate = true;
      if (this.marks.instanceColor) this.marks.instanceColor.needsUpdate = true;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
    this.weather.visible =
      config.surface === "snow" || config.surface === "mud";
    if (this.weather.visible) {
      this.weather.position.copy(car.position);
      this.weather.material.size = config.surface === "snow" ? 0.07 : 0.035;
      for (let i = 0; i < 360; i++) {
        this.weatherPositions[i * 3 + 1] -=
          dt * (config.surface === "snow" ? 1.5 : 18);
        if (this.weatherPositions[i * 3 + 1] < 0)
          this.weatherPositions[i * 3 + 1] = 20;
      }
      this.weatherGeo.attributes.position.needsUpdate = true;
    }
  }
}
