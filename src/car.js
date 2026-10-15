import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

function sectionMesh(sections, material) {
  const vertices = [],
    indices = [];
  const ringSize = 7;
  for (const s of sections) {
    const base = s.baseWidth || s.width;
    for (const [x, y] of [
      [-base, s.bottom],
      [base, s.bottom],
      [s.width, s.top - 0.025],
      [s.width * 0.86, s.top],
      [0, s.top + 0.018],
      [-s.width * 0.86, s.top],
      [-s.width, s.top - 0.025],
    ])
      vertices.push(x, y, s.z);
  }
  for (let i = 0; i < sections.length - 1; i++)
    for (let j = 0; j < ringSize; j++) {
      const a = i * ringSize + j,
        b = i * ringSize + ((j + 1) % ringSize),
        c = a + ringSize,
        d = b + ringSize;
      indices.push(a, b, c, b, d, c);
    }
  for (let j = 1; j < ringSize - 1; j++) {
    indices.push(0, j + 1, j);
    const last = (sections.length - 1) * ringSize;
    indices.push(last, last + j, last + j + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, material);
}

function box(group, w, h, d, x, y, z, material) {
  const mesh = new THREE.Mesh(
    new RoundedBoxGeometry(w, h, d, 2, Math.min(0.025, w / 5, h / 5, d / 5)),
    material,
  );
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
    const paint = new THREE.MeshStandardMaterial({
      color: 0x1246b8,
      metalness: 0.62,
      roughness: 0.36,
      envMapIntensity: 0.42,
      side: THREE.DoubleSide,
    });
    this.carInverse = { value: new THREE.Matrix4() };
    this.dirtUniforms = {
      value: Array.from({ length: 4 }, () => new THREE.Vector3()),
    };
    const dirtyMaterial = (material) => {
      material.onBeforeCompile = (shader) => {
        shader.uniforms.uCarInverse = this.carInverse;
        shader.uniforms.uDirt = this.dirtUniforms;
        shader.vertexShader = "varying vec3 vDirtPos;\n" + shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvDirtPos = (modelMatrix * vec4(position, 1.0)).xyz;",
        );
        shader.fragmentShader =
          "varying vec3 vDirtPos; uniform vec3 uDirt[4]; uniform mat4 uCarInverse;\n" +
          shader.fragmentShader;
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <color_fragment>",
          `#include <color_fragment>
          vec3 localDirtPos = (uCarInverse * vec4(vDirtPos,1.0)).xyz;
          float side = smoothstep(-0.7, 0.7, localDirtPos.x);
          float front = smoothstep(-1.2, 1.2, localDirtPos.z);
          vec3 amount = mix(mix(uDirt[2], uDirt[3], side), mix(uDirt[0], uDirt[1], side), front);
          float grain = fract(sin(dot(floor(localDirtPos.xz*85.0 + localDirtPos.y*31.0),vec2(12.9898,78.233)))*43758.5453);
          float splash = 0.55 + 0.25*sin(localDirtPos.z*19.0 + localDirtPos.x*27.0) + grain*0.35;
          float heightMask = 1.0 - smoothstep(-0.25,0.85,localDirtPos.y);
          vec3 dirt = clamp(amount * (heightMask*1.6+0.12) * splash,0.0,0.96);
          diffuseColor.rgb = mix(diffuseColor.rgb,vec3(0.36,0.28,0.17),dirt.x);
          diffuseColor.rgb = mix(diffuseColor.rgb,vec3(0.115,0.075,0.04),dirt.y);
          diffuseColor.rgb = mix(diffuseColor.rgb,vec3(0.78,0.86,0.9),dirt.z);
        `,
        );
      };
    };
    dirtyMaterial(paint);
    const dark = new THREE.MeshStandardMaterial({
      color: 0x14222a,
      metalness: 0.18,
      roughness: 0.65,
    });
    const glass = new THREE.MeshStandardMaterial({
      color: 0x192c37,
      metalness: 0.18,
      roughness: 0.23,
      envMapIntensity: 0.45,
      side: THREE.DoubleSide,
    });
    const trim = new THREE.MeshStandardMaterial({
      color: 0xdadbd2,
      metalness: 0.62,
      roughness: 0.3,
    });
    const orange = new THREE.MeshStandardMaterial({
      color: 0xf3ce35,
      metalness: 0.22,
      roughness: 0.44,
    });
    const light = new THREE.MeshStandardMaterial({
      color: 0xdce8e3,
      emissive: 0xa5b4a9,
      emissiveIntensity: 0.65,
      roughness: 0.18,
    });
    dirtyMaterial(orange);
    const rearLight = new THREE.MeshStandardMaterial({
      color: 0x961e20,
      emissive: 0x761719,
      emissiveIntensity: 0.75,
    });

    this.rearLight = rearLight;
    const lower = sectionMesh(
      [
        { z: -2.18, width: 0.75, bottom: 0.08, top: 0.26 },
        { z: -1.8, width: 0.85, bottom: 0.1, top: 0.37 },
        { z: -1.1, width: 0.87, bottom: 0.12, top: 0.39 },
        { z: 0.95, width: 0.87, bottom: 0.12, top: 0.35 },
        { z: 1.75, width: 0.84, bottom: 0.08, top: 0.28 },
        { z: 2.17, width: 0.76, bottom: 0.04, top: 0.18 },
      ],
      paint,
    );
    lower.castShadow = lower.receiveShadow = true;
    this.body.add(lower);
    for (const side of [-1, 1]) {
      const shape = new THREE.Shape();
      shape.moveTo(-2.16, -0.23);
      for (const axle of [-1.27, 1.23]) {
        shape.lineTo(axle - 0.39, -0.25);
        for (let j = 0; j <= 24; j++) {
          const t = Math.PI - (j / 24) * Math.PI;
          shape.lineTo(axle + Math.cos(t) * 0.39, -0.25 + Math.sin(t) * 0.39);
        }
      }
      shape.lineTo(2.16, -0.23);
      shape.lineTo(2.16, 0.16);
      shape.lineTo(1.75, 0.29);
      shape.lineTo(0.95, 0.36);
      shape.lineTo(-1.1, 0.4);
      shape.lineTo(-1.8, 0.38);
      shape.lineTo(-2.16, 0.25);
      shape.closePath();
      const geometry = new THREE.ExtrudeGeometry(shape, {
        depth: 0.09,
        bevelEnabled: true,
        bevelThickness: 0.025,
        bevelSize: 0.025,
        bevelSegments: 2,
        steps: 1,
      });
      geometry.applyMatrix4(
        new THREE.Matrix4().set(
          0,
          0,
          side,
          side * 0.79,
          0,
          1,
          0,
          0,
          1,
          0,
          0,
          0,
          0,
          0,
          0,
          1,
        ),
      );
      const panel = new THREE.Mesh(geometry, paint);
      panel.castShadow = true;
      this.body.add(panel);
      for (const z of [-1.27, 1.23]) {
        const points = [];
        for (let j = 0; j <= 32; j++) {
          const a = (j / 32) * Math.PI;
          points.push(
            new THREE.Vector3(
              side * 0.885,
              -0.25 + Math.sin(a) * 0.4,
              z + Math.cos(a) * 0.4,
            ),
          );
        }
        const lip = new THREE.Mesh(
          new THREE.TubeGeometry(
            new THREE.CatmullRomCurve3(points),
            32,
            0.032,
            6,
            false,
          ),
          paint,
        );
        this.body.add(lip);
      }
      box(this.body, 0.08, 0.12, 1.52, side * 0.87, -0.23, -0.02, paint);
      box(this.body, 0.018, 0.028, 0.15, side * 0.891, 0.23, -0.4, dark);
    }
    const frontBumper = sectionMesh(
      [
        { z: 1.92, width: 0.86, bottom: -0.25, top: 0.04 },
        { z: 2.16, width: 0.79, bottom: -0.25, top: 0.055 },
        { z: 2.22, width: 0.7, bottom: -0.2, top: 0.04 },
      ],
      paint,
    );
    const rearBumper = sectionMesh(
      [
        { z: -2.21, width: 0.73, bottom: -0.24, top: 0.1 },
        { z: -2.14, width: 0.8, bottom: -0.27, top: 0.12 },
        { z: -1.95, width: 0.85, bottom: -0.25, top: 0.12 },
      ],
      paint,
    );
    frontBumper.castShadow = rearBumper.castShadow = true;
    this.body.add(frontBumper, rearBumper);
    const cabin = sectionMesh(
      [
        { z: -1.32, width: 0.72, bottom: 0.38, top: 0.4 },
        { z: -0.72, width: 0.65, baseWidth: 0.75, bottom: 0.38, top: 0.88 },
        { z: 0.43, width: 0.64, baseWidth: 0.75, bottom: 0.35, top: 0.87 },
        { z: 1.06, width: 0.75, bottom: 0.34, top: 0.36 },
      ],
      glass,
    );
    cabin.castShadow = true;
    this.body.add(cabin);
    box(this.body, 1.32, 0.055, 1.2, 0, 0.89, -0.14, paint);
    // Slim pillars and windshield border define the cabin without a block silhouette.
    for (const x of [-0.69, 0.69]) {
      const a = box(this.body, 0.065, 0.77, 0.065, x, 0.61, 0.73, paint);
      a.rotation.x = -0.87;
      const b = box(this.body, 0.065, 0.74, 0.065, x, 0.62, -1.02, paint);
      b.rotation.x = 0.9;
    }

    box(this.body, 0.62, 0.18, 0.08, 0, 0.12, 2.17, dark);
    box(this.body, 0.95, 0.22, 0.12, 0, -0.1, 2.23, dark);
    box(this.body, 1.38, 0.07, 0.11, 0, -0.24, -2.17, dark);
    box(this.body, 0.48, 0.15, 0.025, 0, 0.04, -2.08, trim);
    box(this.body, 0.18, 0.045, 0.04, -0.44, 0.13, -2.08, rearLight);
    box(this.body, 0.18, 0.045, 0.04, 0.44, 0.13, -2.08, rearLight);
    box(this.body, 1.64, 0.06, 0.24, 0, -0.27, 2.12, dark);
    const antenna = box(this.body, 0.012, 0.48, 0.012, 0, 1.12, -0.45, dark);
    antenna.rotation.z = -0.15;
    for (const x of [-0.58, 0.58]) {
      box(this.body, 0.43, 0.16, 0.065, x, 0.12, 2.15, light);
      box(this.body, 0.43, 0.2, 0.05, x, 0.17, -2.17, rearLight);
      box(this.body, 0.22, 0.07, 0.33, x > 0 ? 0.92 : -0.92, 0.34, 0.57, dark);
    }
    this.wheelGroups = [];
    const tireMat = new THREE.MeshStandardMaterial({
      color: 0x121619,
      roughness: 0.96,
    });
    const rimMat = new THREE.MeshStandardMaterial({
      color: 0xc5a252,
      metalness: 0.85,
      roughness: 0.24,
    });
    for (let i = 0; i < 4; i++) {
      const pivot = new THREE.Group();
      const wheel = new THREE.Group();
      const tire = new THREE.Mesh(
        new THREE.CylinderGeometry(0.33, 0.33, 0.255, 32),
        tireMat,
      );
      tire.rotation.z = Math.PI / 2;
      tire.castShadow = true;
      wheel.add(tire);
      // Recessed brake discs, open gold six-spoke rims and separate outer lips.
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.185, 0.185, 0.22, 32),
        dark,
      );
      disc.rotation.z = Math.PI / 2;
      wheel.add(disc);
      for (const side of [-1, 1]) {
        const lip = new THREE.Mesh(
          new THREE.TorusGeometry(0.225, 0.016, 8, 32),
          rimMat,
        );
        lip.rotation.y = Math.PI / 2;
        lip.position.x = side * 0.134;
        wheel.add(lip);
        for (let j = 0; j < 6; j++) {
          const a = (j / 6) * Math.PI * 2;
          const spoke = box(
            wheel,
            0.018,
            0.035,
            0.19,
            side * 0.137,
            Math.sin(a) * 0.115,
            Math.cos(a) * 0.115,
            rimMat,
          );
          spoke.rotation.x = -a;
        }
      }
      const hub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.055, 0.285, 12),
        rimMat,
      );
      hub.rotation.z = Math.PI / 2;
      wheel.add(hub);
      pivot.add(wheel);
      this.group.add(pivot);
      this.wheelGroups.push({ pivot, wheel });
    }
    // Authored rally livery, wide arches and functional-looking aero details.
    const teal = new THREE.MeshStandardMaterial({
      color: 0x123ca0,
      metalness: 0.3,
      roughness: 0.34,
    });
    dirtyMaterial(teal);
    for (const side of [-1, 1]) {
      for (const z of [-1.27, 1.23]) {
        const flap = box(
          this.body,
          0.3,
          0.33,
          0.035,
          side * 0.79,
          -0.27,
          z - 0.42,
          dark,
        );
        flap.rotation.x = -0.12;
      }
      box(this.body, 0.035, 0.55, 0.06, side * 0.67, 0.61, -0.23, paint);
      const canvas = document.createElement("canvas");
      canvas.width = 512;
      canvas.height = 256;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#f4efe0";
      ctx.fillRect(0, 0, 512, 256);
      ctx.fillStyle = "#152831";
      ctx.font = "bold 145px sans-serif";
      ctx.fillText("05", 28, 169);
      ctx.fillStyle = "#e6c52e";
      ctx.fillRect(260, 36, 230, 35);
      ctx.fillStyle = "#152831";
      ctx.font = "bold 36px sans-serif";
      ctx.fillText("RALLY ONE", 270, 122);
      ctx.font = "22px sans-serif";
      ctx.fillText("BOXER TURBO", 270, 158);
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      const decalMat = new THREE.MeshStandardMaterial({
        map: texture,
        roughness: 0.5,
      });
      dirtyMaterial(decalMat);
      const decal = new THREE.Mesh(
        new THREE.PlaneGeometry(1.05, 0.39),
        decalMat,
      );
      decal.position.set(side * 0.91, 0.03, -0.08);
      decal.rotation.y = (side * Math.PI) / 2;
      this.body.add(decal);
      box(this.body, 0.075, 0.44, 0.25, side * 0.65, 0.61, -1.86, dark);
    }
    box(this.body, 1.78, 0.075, 0.41, 0, 0.84, -1.88, teal);
    box(this.body, 0.58, 0.13, 0.42, 0, 0.39, 1.32, paint);
    box(this.body, 0.48, 0.075, 0.018, 0, 0.385, 1.54, dark);
    for (let i = 0; i < 5; i++)
      box(this.body, 0.22, 0.012, 0.025, 0.47, 0.34, 1.1 + i * 0.055, trim);
    const exhaust = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.065, 0.21, 12),
      trim,
    );
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(0.53, -0.23, -2.13);
    this.body.add(exhaust);
    for (const side of [-1, 1]) {
      box(this.body, 0.05, 0.2, 0.44, side * 0.87, 0.84, -1.88, paint);
      const lamp = new THREE.Mesh(
        new THREE.CylinderGeometry(0.105, 0.105, 0.045, 24),
        light,
      );
      lamp.rotation.x = Math.PI / 2;
      lamp.position.set(side * 0.63, -0.13, 2.225);
      this.body.add(lamp);
      box(this.body, 0.018, 0.035, 0.55, side * 0.891, 0.31, 1.08, orange);
      box(this.body, 0.018, 0.07, 0.47, side * 0.895, 0.03, -1.94, orange);
      // Long coupé door with a restrained engraved shut line.
      const seam = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(side * 0.909, 0.31, 0.66),
        new THREE.Vector3(side * 0.909, -0.18, 0.66),
        new THREE.Vector3(side * 0.909, -0.18, -0.65),
        new THREE.Vector3(side * 0.909, 0.33, -0.65),
      ]);
      this.body.add(
        new THREE.Line(seam, new THREE.LineBasicMaterial({ color: 0x0b2258 })),
      );
    }
    box(this.body, 0.38, 0.14, 0.025, 0, 0.06, -2.185, orange);
    this.headlights = [];
    for (const x of [-0.57, 0.57]) {
      const source = new THREE.SpotLight(0xe7eee7, 30, 34, 0.3, 0.8, 1.6);
      source.position.set(x, 0.06, 2.18);
      source.target.position.set(x, -0.6, 15);
      this.group.add(source, source.target);
      source.visible = false;
      this.headlights.push(source);
    }
  }

  update(vehicle) {
    for (let i = 0; i < 4; i++)
      this.dirtUniforms.value[i].fromArray(vehicle.wheels[i].dirt);
    this.rearLight.emissiveIntensity =
      vehicle.controls.brake > 0 || vehicle.controls.handbrake > 0 ? 4 : 0.65;
    this.group.position.copy(vehicle.position);
    this.group.quaternion.copy(vehicle.quaternion);
    this.group.updateMatrixWorld(true);
    this.carInverse.value.copy(this.group.matrixWorld).invert();
    for (let i = 0; i < 4; i++) {
      const w = vehicle.wheels[i];
      const side = i % 2 === 0 ? -1 : 1;
      const item = this.wheelGroups[i];
      item.pivot.position.set(
        side * (i < 2 ? 0.76 : 0.75),
        0.04 - Math.max(0.08, Math.min(0.48, w.length)),
        i < 2 ? 1.23 : -1.27,
      );
      item.pivot.rotation.y = w.steer;
      item.wheel.rotation.x = w.spin;
    }
  }
}
