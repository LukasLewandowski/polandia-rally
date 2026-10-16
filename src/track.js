import * as THREE from "three";

import { STAGES, STAGE_CONTROL, stageControl } from "./stages.js";
import { SURFACES } from "./surfaces.js";
export { STAGE_CONTROL };

function randFactory(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    return (seed >>> 0) / 4294967296;
  };
}

function roadTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d");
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

function pineFoliage() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d"),
    rng = randFactory(916);
  // Branch silhouettes with many needle clusters, shared by all instanced trees.
  for (let branch = 0; branch < 56; branch++) {
    const y = 12 + branch * 4.1,
      width = (y / 256) * 119;
    for (const side of [-1, 1]) {
      const endX = 128 + side * width * (0.65 + rng() * 0.35),
        endY = y + 10 + rng() * 15;
      ctx.strokeStyle = "#9ea995";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(128, y - 5);
      ctx.lineTo(endX, endY);
      ctx.stroke();
      for (let needle = 0; needle < 24; needle++) {
        const t = rng(),
          x = 128 + (endX - 128) * t,
          yy = y + (endY - y) * t;
        const shade = 105 + Math.floor(rng() * 130);
        ctx.strokeStyle = `rgb(${shade},${Math.min(255, shade + 12)},${shade})`;
        ctx.lineWidth = 1 + rng() * 2;
        ctx.beginPath();
        ctx.moveTo(x, yy);
        ctx.lineTo(x + side * (2 + rng() * 12), yy - 5 - rng() * 11);
        ctx.stroke();
      }
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const vertices = [],
    uv = [],
    indices = [];
  for (let i = 0; i < 3; i++) {
    const angle = (i * Math.PI) / 3,
      x = Math.cos(angle),
      z = Math.sin(angle),
      start = i * 4;
    vertices.push(-x, -0.5, -z, x, -0.5, z, -x, 0.5, -z, x, 0.5, z);
    uv.push(0, 0, 1, 0, 0, 1, 1, 1);
    indices.push(start, start + 1, start + 2, start + 1, start + 3, start + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(vertices, 3),
  );
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return { map, geometry };
}

function grassTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d");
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
  // A compact rally crest on the early forest/mountain route gives the
  // suspension an actual rise and landing for the chase camera to follow.
  const crest =
    1.1 *
    Math.exp(-(((x - 30) / 30) ** 2) - (((z - 278) / 8) ** 2));
  return (
    0.55 * Math.sin(x * 0.018 + z * 0.011) +
    0.72 * Math.sin(z * 0.009 - x * 0.006) +
    0.24 * Math.sin(x * 0.052 + z * 0.034) +
    0.13 * Math.sin(x * 0.1 - z * 0.08) +
    crest
  );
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
  const vertices = [],
    normals = [],
    uv = [],
    color = [],
    indices = [];
  const acrossSteps = 4;
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    const across = new THREE.Vector3(s.tangent.z, 0, -s.tangent.x);
    for (let j = 0; j <= acrossSteps; j++) {
      const side = (j / acrossSteps) * 2 - 1;
      const x = s.x + across.x * width * side;
      const z = s.z + across.z * width * side;
      vertices.push(x, terrainHeight(x, z) + yOffset, z);
      normals.push(0, 1, 0);
      uv.push(j / acrossSteps, s.distance / 10);
      const c = colors(s, side);
      color.push(c.r, c.g, c.b);
    }
    if (i < samples.length - 1) {
      for (let j = 0; j < acrossSteps; j++) {
        const a = i * (acrossSteps + 1) + j;
        indices.push(
          a,
          a + acrossSteps + 1,
          a + 1,
          a + 1,
          a + acrossSteps + 1,
          a + acrossSteps + 2,
        );
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(vertices, 3),
  );
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export class RallyStage {
  constructor(scene, config = STAGES[0]) {
    this.config = config;
    this.root = new THREE.Group();
    this.scene = this.root;
    scene?.add(this.root);
    this.width = config.width;
    this.curve = new THREE.CatmullRomCurve3(
      stageControl(config).map(([x, z]) => new THREE.Vector3(x, 0, z)),
      false,
      "centripetal",
      0.4,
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
    this.obstacles = [];
    if (scene) {
      this._buildTerrain();
      this._buildRoad();
      this._buildScenery();
      this._buildDetails();
    }
  }

  nearest(x, z, hint = -1) {
    let best = Infinity;
    let closest = this.samples[0],
      distanceAlong = 0;
    const first = hint < 0 ? 0 : Math.max(0, hint - 28);
    const last =
      hint < 0
        ? this.samples.length - 1
        : Math.min(this.samples.length - 1, hint + 29);
    // Project onto the continuous centreline. Point sampling made road edges
    // scalloped and alternated tire surfaces as the car travelled forward.
    for (let i = first; i < last; i++) {
      const a = this.samples[i],
        b = this.samples[i + 1];
      const dx = b.x - a.x,
        dz = b.z - a.z;
      const t = THREE.MathUtils.clamp(
        ((x - a.x) * dx + (z - a.z) * dz) / Math.max(1e-8, dx * dx + dz * dz),
        0,
        1,
      );
      const d = (x - a.x - dx * t) ** 2 + (z - a.z - dz * t) ** 2;
      if (d < best) {
        best = d;
        closest = t < 0.5 ? a : b;
        distanceAlong = a.distance + (b.distance - a.distance) * t;
      }
    }
    return { sample: closest, distance: Math.sqrt(best), distanceAlong };
  }

  surfaceAt(x, z, hint = -1) {
    const near = this.nearest(x, z, hint);
    const offroad = near.distance > this.width;
    const surface = offroad
      ? this.config.surface === "snow"
        ? "snow"
        : "grass"
      : this.config.surface;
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
    const x0 = -220,
      x1 = 220,
      z0 = -230,
      z1 = 1770;
    const nx = Math.round((x1 - x0) / step),
      zRows = [];
    for (let z = z0; z <= z1; z += step) {
      zRows.push(z);
      // Match the road's denser sampling around the short crest, preventing
      // the terrain's coarse triangles from visibly cutting through the road.
      if (z >= 250 && z < 310)
        for (let j = 1; j < 5; j++) zRows.push(z + (j * step) / 5);
    }
    const nz = zRows.length - 1;
    const vertices = [],
      colors = [],
      uvs = [],
      indices = [];
    const rng = randFactory(this.config.seed);
    const groundColor = new THREE.Color(this.config.ground);
    for (let iz = 0; iz <= nz; iz++) {
      const z = zRows[iz];
      for (let ix = 0; ix <= nx; ix++) {
        const x = x0 + ix * step;
        const y = terrainHeight(x, z) - 0.035;
        vertices.push(x, y, z);
        uvs.push(x / 9, z / 9);
        const jitter = rng() * 0.08;
        const shade = 0.8 + y * 0.04 + jitter;
        colors.push(
          groundColor.r * shade,
          groundColor.g * shade,
          groundColor.b * shade,
        );
        if (ix < nx && iz < nz) {
          const a = iz * (nx + 1) + ix;
          indices.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const ground = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: grassTexture(),
        roughness: 1,
        side: THREE.DoubleSide,
      }),
    );
    ground.receiveShadow = true;
    this.scene.add(ground);
  }

  _buildRoad() {
    const shoulder = new THREE.Mesh(
      makeStrip(
        this.samples,
        this.width + 1.25,
        0.025,
        () =>
          new THREE.Color(this.config.surface === "snow" ? 0xbacdd5 : 0x766b55),
      ),
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 1,
        side: THREE.DoubleSide,
      }),
    );
    shoulder.receiveShadow = true;
    this.scene.add(shoulder);
    const road = new THREE.Mesh(
      makeStrip(this.samples, this.width, 0.05, (s, side) => {
        const variation =
          0.88 +
          0.075 * Math.sin(s.distance * 0.43 + side * 2) +
          0.035 * Math.sin(s.distance * 1.77);
        return new THREE.Color(
          SURFACES[this.config.surface].color,
        ).multiplyScalar(variation);
      }),
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: roadTexture(),
        roughness: this.config.surface === "mud" ? 0.36 : 0.9,
        side: THREE.DoubleSide,
      }),
    );
    road.receiveShadow = true;
    this.scene.add(road);
    const postLocations = [];
    for (let i = 10; i < this.samples.length - 8; i += 11) {
      const s = this.samples[i];
      const across = new THREE.Vector3(s.tangent.z, 0, -s.tangent.x);
      for (const sign of [-1, 1])
        postLocations.push({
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
      postObject.updateMatrix();
      poles.setMatrixAt(i, postObject.matrix);
      postObject.position.y = y + 0.825;
      postObject.updateMatrix();
      stripes.setMatrixAt(i, postObject.matrix);
    });
    poles.castShadow = true;
    this.scene.add(poles, stripes);
    const start = this.samples[0];
    this._buildGate(
      {
        x: start.x - start.tangent.x * 15,
        z: start.z - start.tangent.z * 15,
        tangent: start.tangent,
      },
      "START",
    );
    this._buildGate(this.samples[this.samples.length - 7], "META");
  }

  _buildGate(s, label) {
    const group = new THREE.Group();
    group.position.set(s.x, terrainHeight(s.x, s.z), s.z);
    group.rotation.y = Math.atan2(s.tangent.x, s.tangent.z);
    const mat = new THREE.MeshStandardMaterial({
      color: label === "META" ? 0xece7d8 : 0xf0703e,
      metalness: 0.25,
      roughness: 0.5,
    });
    for (const x of [-6, 6]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 5.5, 0.28), mat);
      post.position.set(x, 2.75, 0);
      post.castShadow = true;
      group.add(post);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(12.4, 0.75, 0.36), mat);
    beam.position.y = 5.25;
    beam.castShadow = true;
    group.add(beam);
    this.scene.add(group);
  }

  _buildScenery() {
    const rng = randFactory(this.config.seed * 981);
    const treeCount = 900;
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x594a37,
      roughness: 1,
    });
    const foliage = pineFoliage();
    const pineMat = new THREE.MeshStandardMaterial({
      color: this.config.surface === "snow" ? 0xc2d5d2 : 0x82977d,
      map: foliage.map,
      alphaTest: 0.4,
      side: THREE.DoubleSide,
      roughness: 1,
    });
    const trunk = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.2, 0.3, 1, 5),
      trunkMat,
      treeCount,
    );
    const crown = new THREE.InstancedMesh(foliage.geometry, pineMat, treeCount);
    const midCrown = new THREE.InstancedMesh(
      foliage.geometry,
      pineMat,
      treeCount,
    );
    const topCrown = new THREE.InstancedMesh(
      foliage.geometry,
      pineMat,
      treeCount,
    );
    trunk.castShadow = true;
    crown.castShadow = true;
    midCrown.castShadow = true;
    topCrown.castShadow = true;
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
      dummy.updateMatrix();
      trunk.setMatrixAt(made, dummy.matrix);
      dummy.position.set(x, y + h * 0.53, z);
      dummy.scale.set(h * 0.25 * scale, h * 0.5, h * 0.25 * scale);
      dummy.updateMatrix();
      crown.setMatrixAt(made, dummy.matrix);
      dummy.position.set(x, y + h * 0.72, z);
      dummy.scale.set(h * 0.19 * scale, h * 0.51, h * 0.19 * scale);
      dummy.updateMatrix();
      midCrown.setMatrixAt(made, dummy.matrix);
      dummy.position.set(x, y + h * 0.9, z);
      dummy.scale.set(h * 0.13 * scale, h * 0.33, h * 0.13 * scale);
      dummy.updateMatrix();
      topCrown.setMatrixAt(made, dummy.matrix);
      const tint = new THREE.Color().setHSL(
        0.36 + rng() * 0.045,
        0.16 + rng() * 0.1,
        0.4 + rng() * 0.12,
      );
      crown.setColorAt(made, tint);
      midCrown.setColorAt(made, tint);
      topCrown.setColorAt(made, tint);
      if (near.distance < 36)
        this.obstacles.push({ x, z, radius: 0.5 * scale });
      made++;
    }
    for (const tree of [crown, midCrown, topCrown])
      tree.customDepthMaterial = new THREE.MeshDepthMaterial({
        depthPacking: THREE.RGBADepthPacking,
        map: foliage.map,
        alphaTest: 0.4,
        side: THREE.DoubleSide,
      });
    trunk.instanceMatrix.needsUpdate = true;
    this.scene.add(trunk, crown, midCrown, topCrown);
    const rockGeo = new THREE.DodecahedronGeometry(1, 0);
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x777a73,
      roughness: 1,
      flatShading: true,
    });
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, 150);
    rocks.castShadow = true;
    for (let i = 0; i < 150; i++) {
      let x, z;
      do {
        z = -100 + rng() * 1750;
        x = (rng() - 0.5) * 350;
      } while (this.nearest(x, z).distance < this.width + 4);
      const size = 0.4 + rng() * 1.4;
      dummy.position.set(x, terrainHeight(x, z) + size * 0.2, z);
      dummy.rotation.set(rng() * 2, rng() * 6, rng() * 2);
      dummy.scale.set(size, size * 0.55, size * 1.2);
      dummy.updateMatrix();
      rocks.setMatrixAt(i, dummy.matrix);
    }
    this.scene.add(rocks);
    const bushMat = new THREE.MeshStandardMaterial({
      color: this.config.surface === "snow" ? 0xc4d3d8 : 0x365d39,
      roughness: 1,
      flatShading: true,
    });
    const bushes = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(1, 0),
      bushMat,
      480,
    );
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
      dummy.updateMatrix();
      bushes.setMatrixAt(i, dummy.matrix);
    }
    bushes.castShadow = true;
    this.scene.add(bushes);
  }

  dispose() {
    this.root.removeFromParent();
    const geometries = new Set(),
      materials = new Set(),
      textures = new Set();
    this.root.traverse((object) => {
      if (object.geometry) geometries.add(object.geometry);
      if (object.customDepthMaterial) materials.add(object.customDepthMaterial);
      if (object.material)
        for (const mat of [object.material].flat()) materials.add(mat);
    });
    for (const mat of materials) {
      if (mat.map) textures.add(mat.map);
      mat.dispose();
    }
    for (const geo of geometries) geo.dispose();
    for (const tex of textures) tex.dispose();
  }

  _buildDetails() {
    const rng = randFactory(this.config.seed + 77);
    const snow = this.config.surface === "snow";
    // A distant ridgeline anchors the horizon without external assets.
    const mountains = new THREE.InstancedMesh(
      new THREE.ConeGeometry(1, 1, 9),
      new THREE.MeshStandardMaterial({
        color: snow ? 0xa8bbc4 : 0x697b79,
        roughness: 1,
        flatShading: true,
      }),
      38,
    );
    const o = new THREE.Object3D();
    for (let i = 0; i < 38; i++) {
      const x = (i % 2 ? 1 : -1) * (245 + rng() * 180),
        z = -160 + i * 52;
      const h = 55 + rng() * 125;
      o.position.set(x, h * 0.42 - 12, z);
      o.scale.set(85 + rng() * 85, h, 90 + rng() * 70);
      o.rotation.y = rng() * 6;
      o.updateMatrix();
      mountains.setMatrixAt(i, o.matrix);
    }
    this.scene.add(mountains);
    // Tire-worn strips, asphalt edge markings, and reflective muddy puddles.
    const lineMat = new THREE.MeshStandardMaterial({
      color: snow
        ? 0xa9bcc6
        : this.config.surface === "tarmac"
          ? 0xd2d3c5
          : 0x554631,
      transparent: true,
      opacity: this.config.surface === "tarmac" ? 0.7 : 0.22,
      roughness: 0.75,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    for (const side of [-1, 1]) {
      const lane = this.samples.map((s) => ({
        ...s,
        x:
          s.x +
          s.tangent.z *
            side *
            (this.config.surface === "tarmac" ? this.width - 0.35 : 0.8),
        z:
          s.z -
          s.tangent.x *
            side *
            (this.config.surface === "tarmac" ? this.width - 0.35 : 0.8),
      }));
      const mesh = new THREE.Mesh(
        makeStrip(
          lane,
          this.config.surface === "tarmac" ? 0.065 : 0.25,
          0.063,
          () => new THREE.Color(0xffffff),
        ),
        lineMat,
      );
      this.scene.add(mesh);
    }
    if (this.config.surface === "mud") {
      const puddles = new THREE.InstancedMesh(
        new THREE.CircleGeometry(1, 24),
        new THREE.MeshStandardMaterial({
          color: 0x899e9d,
          metalness: 0.5,
          roughness: 0.12,
          transparent: true,
          opacity: 0.55,
        }),
        75,
      );
      for (let i = 0; i < 75; i++) {
        const s = this.samples[8 + Math.floor(rng() * 690)];
        o.position.set(s.x + (rng() - 0.5) * 5, 0, s.z);
        o.position.y = terrainHeight(o.position.x, o.position.z) + 0.07;
        o.rotation.set(-Math.PI / 2, 0, rng() * 6);
        o.scale.set(0.3 + rng(), 0.6 + rng() * 2, 1);
        o.updateMatrix();
        puddles.setMatrixAt(i, o.matrix);
      }
      this.scene.add(puddles);
    }
    // Fine verge grass / snow stakes provides near-field scale.
    const blades = new THREE.InstancedMesh(
      new THREE.ConeGeometry(0.12, 0.65, 3),
      new THREE.MeshStandardMaterial({
        color: snow ? 0xe0e9ea : this.config.ground,
        roughness: 1,
      }),
      5500,
    );
    for (let i = 0; i < 5500; i++) {
      const s = this.samples[Math.floor(rng() * this.samples.length)];
      const side = rng() > 0.5 ? 1 : -1,
        offset = this.width + 1.4 + rng() * 20;
      const x = s.x + s.tangent.z * offset * side,
        z = s.z - s.tangent.x * offset * side;
      o.position.set(x, terrainHeight(x, z) + 0.16, z);
      o.rotation.set(0, rng() * 6, (rng() - 0.5) * 0.4);
      o.scale.setScalar(0.45 + rng());
      o.updateMatrix();
      blades.setMatrixAt(i, o.matrix);
    }
    this.scene.add(blades);
  }
}
