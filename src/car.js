import * as THREE from 'three';

function sectionMesh(sections, material) {
  const vertices = [], indices = [];
  for (const s of sections) {
    vertices.push(-s.width, s.bottom, s.z, s.width, s.bottom, s.z,
      -s.width, s.top, s.z, s.width, s.top, s.z);
  }
  for (let i = 0; i < sections.length - 1; i++) {
    const a = i * 4, b = (i + 1) * 4;
    indices.push(a, a + 1, b, a + 1, b + 1, b);
    indices.push(a + 2, b + 2, a + 3, a + 3, b + 2, b + 3);
    indices.push(a, b, a + 2, a + 2, b, b + 2);
    indices.push(a + 1, a + 3, b + 1, a + 3, b + 3, b + 1);
  }
  indices.push(0, 2, 1, 1, 2, 3);
  const last = (sections.length - 1) * 4;
  indices.push(last, last + 1, last + 2, last + 1, last + 3, last + 2);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, material);
}

function box(group, w, h, d, x, y, z, material) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  group.add(mesh);
  return mesh;
}

export class RallyCarVisual {
  constructor(scene) {
    this.group = new THREE.Group();
    this.body = new THREE.Group();
    this.group.add(this.body);
    scene.add(this.group);
    const paint = new THREE.MeshStandardMaterial({ color: 0x2f8190, metalness: 0.36, roughness: 0.29, side: THREE.DoubleSide });
    const dark = new THREE.MeshStandardMaterial({ color: 0x14222a, metalness: 0.18, roughness: 0.65 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x192c37, metalness: 0.18, roughness: 0.15, side: THREE.DoubleSide });
    const trim = new THREE.MeshStandardMaterial({ color: 0xdadbd2, metalness: 0.62, roughness: 0.3 });
    const orange = new THREE.MeshStandardMaterial({ color: 0xeb6f3c, metalness: 0.22, roughness: 0.44 });
    const light = new THREE.MeshStandardMaterial({ color: 0xdce8e3, emissive: 0xa5b4a9, emissiveIntensity: 0.65, roughness: 0.18 });
    const rearLight = new THREE.MeshStandardMaterial({ color: 0x961e20, emissive: 0x761719, emissiveIntensity: 0.75 });

    const lower = sectionMesh([
      { z: -2.05, width: 0.72, bottom: -0.25, top: 0.19 },
      { z: -1.72, width: 0.87, bottom: -0.30, top: 0.32 },
      { z: -1.10, width: 0.89, bottom: -0.32, top: 0.30 },
      { z: 0.95, width: 0.89, bottom: -0.32, top: 0.24 },
      { z: 1.74, width: 0.84, bottom: -0.29, top: 0.18 },
      { z: 2.13, width: 0.70, bottom: -0.22, top: 0.09 },
    ], paint);
    lower.castShadow = true; lower.receiveShadow = true; this.body.add(lower);
    const cabin = sectionMesh([
      { z: -1.45, width: 0.68, bottom: 0.28, top: 0.31 },
      { z: -1.12, width: 0.68, bottom: 0.28, top: 0.84 },
      { z: 0.55, width: 0.67, bottom: 0.24, top: 0.83 },
      { z: 1.18, width: 0.78, bottom: 0.22, top: 0.25 },
    ], glass);
    cabin.castShadow = true; this.body.add(cabin);
    box(this.body, 1.38, 0.06, 1.72, 0, 0.85, -0.28, paint);
    // Slim pillars and windshield border define the cabin without a block silhouette.
    for (const x of [-0.69, 0.69]) {
      const a = box(this.body, 0.065, 0.64, 0.065, x, 0.55, 0.66, paint); a.rotation.x = -0.65;
      const b = box(this.body, 0.065, 0.56, 0.065, x, 0.55, -1.16, paint); b.rotation.x = 0.34;
    }
    box(this.body, 0.23, 0.035, 3.8, -0.36, 0.325, 0.03, orange);
    box(this.body, 0.05, 0.035, 3.8, -0.19, 0.328, 0.03, trim);
    box(this.body, 0.62, 0.14, 0.08, 0, -0.08, 2.13, dark);
    box(this.body, 1.25, 0.16, 0.12, 0, -0.22, 2.08, dark);
    box(this.body, 1.38, 0.16, 0.11, 0, -0.23, -2.05, dark);
    box(this.body, 0.48, 0.15, 0.025, 0, 0.04, -2.08, trim);
    box(this.body, 0.18, 0.045, 0.04, -0.44, 0.13, -2.08, rearLight);
    box(this.body, 0.18, 0.045, 0.04, 0.44, 0.13, -2.08, rearLight);
    box(this.body, 1.17, 0.08, 0.25, 0, 0.55, -1.94, dark);
    const antenna = box(this.body, 0.02, 0.54, 0.02, 0.44, 1.10, -0.86, dark);
    antenna.rotation.z = -0.15;
    for (const x of [-0.58, 0.58]) {
      box(this.body, 0.33, 0.13, 0.045, x, 0.04, 2.115, light);
      box(this.body, 0.31, 0.14, 0.04, x, 0.07, -2.075, rearLight);
      box(this.body, 0.22, 0.07, 0.33, x > 0 ? 0.92 : -0.92, 0.34, 0.57, dark);
    }
    this.wheelGroups = [];
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x121619, roughness: 0.96 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xadb2ae, metalness: 0.85, roughness: 0.27 });
    for (let i = 0; i < 4; i++) {
      const pivot = new THREE.Group();
      const wheel = new THREE.Group();
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.245, 16), tireMat);
      tire.rotation.z = Math.PI / 2; tire.castShadow = true; wheel.add(tire);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.255, 12), rimMat);
      rim.rotation.z = Math.PI / 2; wheel.add(rim);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.268, 10), dark);
      hub.rotation.z = Math.PI / 2; wheel.add(hub);
      pivot.add(wheel);
      this.group.add(pivot);
      this.wheelGroups.push({ pivot, wheel });
    }
    this.headlights = [];
    for (const x of [-0.57, 0.57]) {
      const source = new THREE.SpotLight(0xe7eee7, 30, 34, 0.30, 0.8, 1.6);
      source.position.set(x, 0.06, 2.18);
      source.target.position.set(x, -0.6, 15);
      this.group.add(source, source.target);
      this.headlights.push(source);
    }
  }

  update(vehicle) {
    this.group.position.copy(vehicle.position);
    this.group.quaternion.copy(vehicle.quaternion);
    for (let i = 0; i < 4; i++) {
      const w = vehicle.wheels[i];
      const side = i % 2 === 0 ? -1 : 1;
      const item = this.wheelGroups[i];
      item.pivot.position.set(side * (i < 2 ? 0.76 : 0.75), 0.04 - Math.max(0.08, Math.min(0.48, w.length)), i < 2 ? 1.23 : -1.27);
      item.pivot.rotation.y = w.steer;
      item.wheel.rotation.x = w.spin;
    }
  }
}
