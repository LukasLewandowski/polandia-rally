import * as THREE from 'three';

const ROAD_HALF_WIDTH = 5.1;
export const STAGE_CONTROL = [
  [0, 0], [0, 70], [18, 150], [43, 235], [15, 325], [-33, 415],
  [-54, 505], [-14, 600], [42, 700], [64, 790], [23, 885],
  [-43, 980], [-67, 1070], [-27, 1170], [30, 1260], [52, 1360], [14, 1470], [0, 1540],
];

function randFactory(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    return (seed >>> 0) / 4294967296;
  };
}

function roadTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const pixels = ctx.createImageData(128, 128);
  const rng = randFactory(881);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const grain = Math.floor(204 + rng() * 47);
    pixels.data[i] = grain;
    pixels.data[i + 1] = grain;
    pixels.data[i + 2] = grain;
    pixels.data[i + 3] = 255;
  }
  ctx.putImageData(pixels, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function grassTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const pixels = ctx.createImageData(128, 128);
  const rng = randFactory(584);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const grain = Math.floor(185 + rng() * 68);
    pixels.data[i] = grain * 0.92;
    pixels.data[i + 1] = grain;
    pixels.data[i + 2] = grain * 0.83;
    pixels.data[i + 3] = 255;
  }
  ctx.putImageData(pixels, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export function terrainHeight(x, z) {
  return 0.55 * Math.sin(x * 0.018 + z * 0.011)
    + 0.72 * Math.sin(z * 0.009 - x * 0.006)
    + 0.24 * Math.sin(x * 0.052 + z * 0.034)
    + 0.13 * Math.sin(x * 0.10 - z * 0.08);
}

export function terrainNormal(x, z) {
  const e = 0.25;
  return new THREE.Vector3(
    terrainHeight(x - e, z) - terrainHeight(x + e, z),
    2 * e,
    terrainHeight(x, z - e) - terrainHeight(x, z + e),
  ).normalize();
}

function makeStrip(samples, width, yOffset, colors) {
  const vertices = [], normals = [], uv = [], color = [], indices = [];
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    const across = new THREE.Vector3(s.tangent.z, 0, -s.tangent.x);
    for (const side of [-1, 1]) {
      const x = s.x + across.x * width * side;
      const z = s.z + across.z * width * side;
      vertices.push(x, terrainHeight(x, z) + yOffset, z);
      normals.push(0, 1, 0);
      uv.push(side < 0 ? 0 : 1, s.distance / 10);
      const c = colors(s, side);
      color.push(c.r, c.g, c.b);
    }
    if (i < samples.length - 1) {
      const a = i * 2;
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export class RallyStage {
  constructor(scene) {
    this.scene = scene;
    this.width = ROAD_HALF_WIDTH;
    this.curve = new THREE.CatmullRomCurve3(
      STAGE_CONTROL.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal', 0.4,
    );
    this.samples = [];
    const n = 720;
    let distance = 0;
    let prev = this.curve.getPoint(0);
    for (let i = 0; i <= n; i++) {
      const p = this.curve.getPoint(i / n);
      if (i > 0) distance += p.distanceTo(prev);
      const tangent = this.curve.getTangent(i / n).normalize();
      this.samples.push({ x: p.x, z: p.z, tangent, distance, index: i });
      prev = p;
    }
    this.length = distance;
    this._buildTerrain();
    this._buildRoad();
    this._buildScenery();
  }

  nearest(x, z, hint = -1) {
    let best = Infinity;
    let closest = this.samples[0];
    const first = hint < 0 ? 0 : Math.max(0, hint - 28);
    const last = hint < 0 ? this.samples.length : Math.min(this.samples.length, hint + 29);
    for (let i = first; i < last; i++) {
      const s = this.samples[i];
      const d = (x - s.x) ** 2 + (z - s.z) ** 2;
      if (d < best) { best = d; closest = s; }
    }
    return { sample: closest, distance: Math.sqrt(best), distanceAlong: closest.distance };
  }

  surfaceAt(x, z, hint = -1) {
    const near = this.nearest(x, z, hint);
    const offroad = near.distance > this.width;
    const tarmac = near.sample.distance > 590 && near.sample.distance < 830;
    const surface = offroad ? 'grass' : tarmac ? 'tarmac' : 'gravel';
    return { ...near, surface, offroad };
  }

  startPose() {
    const s = this.samples[3];
    return {
      position: new THREE.Vector3(s.x, terrainHeight(s.x, s.z) + 0.68, s.z),
      yaw: Math.atan2(s.tangent.x, s.tangent.z),
    };
  }

  _buildTerrain() {
    const step = 10;
    const x0 = -220, x1 = 220, z0 = -230, z1 = 1770;
    const nx = Math.round((x1 - x0) / step), nz = Math.round((z1 - z0) / step);
    const vertices = [], colors = [], uvs = [], indices = [];
    const rng = randFactory(42);
    for (let iz = 0; iz <= nz; iz++) {
      const z = z0 + iz * step;
      for (let ix = 0; ix <= nx; ix++) {
        const x = x0 + ix * step;
        const y = terrainHeight(x, z) - 0.035;
        vertices.push(x, y, z);
        uvs.push(x / 9, z / 9);
        const jitter = rng() * 0.08;
        const shade = 0.8 + y * 0.04 + jitter;
        colors.push(0.21 * shade, 0.35 * shade, 0.17 * shade);
        if (ix < nx && iz < nz) {
          const a = iz * (nx + 1) + ix;
          indices.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, map: grassTexture(), roughness: 1, side: THREE.DoubleSide }));
    ground.receiveShadow = true;
    this.scene.add(ground);
  }

  _buildRoad() {
    const shoulder = new THREE.Mesh(
      makeStrip(this.samples, this.width + 1.25, 0.025, () => new THREE.Color(0x766b55)),
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }),
    );
    shoulder.receiveShadow = true;
    this.scene.add(shoulder);
    const road = new THREE.Mesh(
      makeStrip(this.samples, this.width, 0.05, (s, side) => {
        const paved = s.distance > 590 && s.distance < 830;
        const variation = 0.88 + 0.075 * Math.sin(s.distance * 0.43 + side * 2) + 0.035 * Math.sin(s.distance * 1.77);
        return new THREE.Color(paved ? 0x3d4547 : 0x8f897c).multiplyScalar(variation);
      }),
      new THREE.MeshStandardMaterial({ vertexColors: true, map: roadTexture(), roughness: 0.95, side: THREE.DoubleSide }),
    );
    road.receiveShadow = true;
    this.scene.add(road);
    const postLocations = [];
    for (let i = 10; i < this.samples.length - 8; i += 11) {
      const s = this.samples[i];
      const across = new THREE.Vector3(s.tangent.z, 0, -s.tangent.x);
      for (const sign of [-1, 1]) postLocations.push({
        x: s.x + across.x * (this.width + 1.8) * sign,
        z: s.z + across.z * (this.width + 1.8) * sign,
      });
    }
    const poles = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.055, 0.065, 1.1, 6),
      new THREE.MeshStandardMaterial({ color: 0xe4e3d8, roughness: 0.85 }),
      postLocations.length,
    );
    const stripes = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.15, 0.22, 0.15),
      new THREE.MeshStandardMaterial({ color: 0xe85b35, roughness: 0.6 }),
      postLocations.length,
    );
    const postObject = new THREE.Object3D();
    postLocations.forEach(({ x, z }, i) => {
      const y = terrainHeight(x, z);
      postObject.position.set(x, y + 0.55, z);
      postObject.updateMatrix(); poles.setMatrixAt(i, postObject.matrix);
      postObject.position.y = y + 0.825;
      postObject.updateMatrix(); stripes.setMatrixAt(i, postObject.matrix);
    });
    poles.castShadow = true;
    this.scene.add(poles, stripes);
    const start = this.samples[0];
    this._buildGate({
      x: start.x - start.tangent.x * 15,
      z: start.z - start.tangent.z * 15,
      tangent: start.tangent,
    }, 'START');
    this._buildGate(this.samples[this.samples.length - 7], 'META');
  }

  _buildGate(s, label) {
    const group = new THREE.Group();
    group.position.set(s.x, terrainHeight(s.x, s.z), s.z);
    group.rotation.y = Math.atan2(s.tangent.x, s.tangent.z);
    const mat = new THREE.MeshStandardMaterial({ color: label === 'META' ? 0xece7d8 : 0xf0703e, metalness: 0.25, roughness: 0.5 });
    for (const x of [-6, 6]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 5.5, 0.28), mat);
      post.position.set(x, 2.75, 0); post.castShadow = true; group.add(post);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(12.4, 0.75, 0.36), mat);
    beam.position.y = 5.25; beam.castShadow = true; group.add(beam);
    this.scene.add(group);
  }

  _buildScenery() {
    const rng = randFactory(20261015);
    const treeCount = 900;
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x594a37, roughness: 1 });
    const pineMat = new THREE.MeshStandardMaterial({ color: 0x315b46, roughness: 1 });
    const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.2, 0.3, 1, 5), trunkMat, treeCount);
    const crown = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 10), pineMat, treeCount);
    const midCrown = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 10), pineMat, treeCount);
    const topCrown = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 10), pineMat, treeCount);
    trunk.castShadow = true; crown.castShadow = true; midCrown.castShadow = true; topCrown.castShadow = true;
    const dummy = new THREE.Object3D();
    this.obstacles = [];
    let made = 0;
    while (made < treeCount) {
      const z = -130 + rng() * 1770;
      const x = (rng() - 0.5) * 410;
      const near = this.nearest(x, z);
      if (near.distance < 14 || near.distance > 175) continue;
      const scale = 0.68 + rng() * 0.9;
      const h = 6 + rng() * 8;
      const y = terrainHeight(x, z);
      dummy.position.set(x, y + h * 0.14, z);
      dummy.scale.set(scale, h * 0.38, scale);
      dummy.updateMatrix(); trunk.setMatrixAt(made, dummy.matrix);
      dummy.position.set(x, y + h * 0.53, z);
      dummy.scale.set(h * 0.25 * scale, h * 0.5, h * 0.25 * scale);
      dummy.updateMatrix(); crown.setMatrixAt(made, dummy.matrix);
      dummy.position.set(x, y + h * 0.72, z);
      dummy.scale.set(h * 0.19 * scale, h * 0.51, h * 0.19 * scale);
      dummy.updateMatrix(); midCrown.setMatrixAt(made, dummy.matrix);
      dummy.position.set(x, y + h * 0.90, z);
      dummy.scale.set(h * 0.13 * scale, h * 0.33, h * 0.13 * scale);
      dummy.updateMatrix(); topCrown.setMatrixAt(made, dummy.matrix);
      const tint = new THREE.Color().setHSL(0.36 + rng() * 0.045, 0.16 + rng() * 0.10, 0.40 + rng() * 0.12);
      crown.setColorAt(made, tint); midCrown.setColorAt(made, tint); topCrown.setColorAt(made, tint);
      if (near.distance < 36) this.obstacles.push({ x, z, radius: 0.5 * scale });
      made++;
    }
    trunk.instanceMatrix.needsUpdate = true;
    this.scene.add(trunk, crown, midCrown, topCrown);
    const rockGeo = new THREE.DodecahedronGeometry(1, 0);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x777a73, roughness: 1, flatShading: true });
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, 150);
    rocks.castShadow = true;
    for (let i = 0; i < 150; i++) {
      const z = -100 + rng() * 1700;
      const x = (rng() - 0.5) * 350;
      const size = 0.4 + rng() * 1.4;
      dummy.position.set(x, terrainHeight(x, z) + size * 0.2, z);
      dummy.rotation.set(rng() * 2, rng() * 6, rng() * 2);
      dummy.scale.set(size, size * 0.55, size * 1.2);
      dummy.updateMatrix(); rocks.setMatrixAt(i, dummy.matrix);
    }
    this.scene.add(rocks);
    const bushMat = new THREE.MeshStandardMaterial({ color: 0x365d39, roughness: 1, flatShading: true });
    const bushes = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), bushMat, 480);
    for (let i = 0; i < 480; i++) {
      let x, z;
      do {
        z = -100 + rng() * 1700;
        x = (rng() - 0.5) * 360;
      } while (this.nearest(x, z).distance < 10);
      const size = 0.5 + rng() * 1.1;
      dummy.position.set(x, terrainHeight(x, z) + size * 0.25, z);
      dummy.rotation.set(0, rng() * 6, 0);
      dummy.scale.set(size, size * 0.62, size);
      dummy.updateMatrix(); bushes.setMatrixAt(i, dummy.matrix);
    }
    bushes.castShadow = true;
    this.scene.add(bushes);
  }
}
