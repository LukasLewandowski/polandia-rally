import * as THREE from "three";

function sectionMesh(sections, material) {
  const vertices = [],
    indices = [];
  for (const s of sections) {
    vertices.push(
      -s.width,
      s.bottom,
      s.z,
      s.width,
      s.bottom,
      s.z,
      -s.width,
      s.top,
      s.z,
      s.width,
      s.top,
      s.z,
    );
  }
  for (let i = 0; i < sections.length - 1; i++) {
    const a = i * 4,
      b = (i + 1) * 4;
    indices.push(a, a + 1, b, a + 1, b + 1, b);
    indices.push(a + 2, b + 2, a + 3, a + 3, b + 2, b + 3);
    indices.push(a, b, a + 2, a + 2, b, b + 2);
    indices.push(a + 1, a + 3, b + 1, a + 3, b + 3, b + 1);
  }
  indices.push(0, 2, 1, 1, 2, 3);
  const last = (sections.length - 1) * 4;
  indices.push(last, last + 1, last + 2, last + 1, last + 3, last + 2);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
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
    const paint = new THREE.MeshStandardMaterial({
      color: 0xdddeda,
      metalness: 0.48,
      roughness: 0.27,
      side: THREE.DoubleSide,
    });
    this.dirtUniforms = {
      value: Array.from({ length: 4 }, () => new THREE.Vector3()),
    };
    const dirtyMaterial = (material) => {
      material.onBeforeCompile = (shader) => {
        shader.uniforms.uDirt = this.dirtUniforms;
        shader.vertexShader = "varying vec3 vDirtPos;\n" + shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvDirtPos = position;",
        );
        shader.fragmentShader =
          "varying vec3 vDirtPos; uniform vec3 uDirt[4];\n" +
          shader.fragmentShader;
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <color_fragment>",
          `#include <color_fragment>
          float side = smoothstep(-0.7, 0.7, vDirtPos.x);
          float front = smoothstep(-1.2, 1.2, vDirtPos.z);
          vec3 amount = mix(mix(uDirt[2], uDirt[3], side), mix(uDirt[0], uDirt[1], side), front);
          float grain = fract(sin(dot(floor(vDirtPos.xz*85.0 + vDirtPos.y*31.0),vec2(12.9898,78.233)))*43758.5453);
          float splash = 0.55 + 0.25*sin(vDirtPos.z*19.0 + vDirtPos.x*27.0) + grain*0.35;
          float heightMask = 1.0 - smoothstep(-0.25,0.85,vDirtPos.y);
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
      roughness: 0.15,
      side: THREE.DoubleSide,
    });
    const trim = new THREE.MeshStandardMaterial({
      color: 0xdadbd2,
      metalness: 0.62,
      roughness: 0.3,
    });
    const orange = new THREE.MeshStandardMaterial({
      color: 0xeb6f3c,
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
        { z: -2.05, width: 0.72, bottom: -0.25, top: 0.19 },
        { z: -1.72, width: 0.87, bottom: -0.3, top: 0.32 },
        { z: -1.1, width: 0.89, bottom: -0.32, top: 0.3 },
        { z: 0.95, width: 0.89, bottom: -0.32, top: 0.24 },
        { z: 1.74, width: 0.84, bottom: -0.29, top: 0.18 },
        { z: 2.13, width: 0.7, bottom: -0.22, top: 0.09 },
      ],
      paint,
    );
    lower.castShadow = true;
    lower.receiveShadow = true;
    this.body.add(lower);
    const cabin = sectionMesh(
      [
        { z: -1.45, width: 0.68, bottom: 0.28, top: 0.31 },
        { z: -1.12, width: 0.68, bottom: 0.28, top: 0.84 },
        { z: 0.55, width: 0.67, bottom: 0.24, top: 0.83 },
        { z: 1.18, width: 0.78, bottom: 0.22, top: 0.25 },
      ],
      glass,
    );
    cabin.castShadow = true;
    this.body.add(cabin);
    box(this.body, 1.38, 0.06, 1.72, 0, 0.85, -0.28, paint);
    // Slim pillars and windshield border define the cabin without a block silhouette.
    for (const x of [-0.69, 0.69]) {
      const a = box(this.body, 0.065, 0.64, 0.065, x, 0.55, 0.66, paint);
      a.rotation.x = -0.65;
      const b = box(this.body, 0.065, 0.56, 0.065, x, 0.55, -1.16, paint);
      b.rotation.x = 0.34;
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
    const antenna = box(this.body, 0.02, 0.54, 0.02, 0.44, 1.1, -0.86, dark);
    antenna.rotation.z = -0.15;
    for (const x of [-0.58, 0.58]) {
      box(this.body, 0.33, 0.13, 0.045, x, 0.04, 2.115, light);
      box(this.body, 0.31, 0.14, 0.04, x, 0.07, -2.075, rearLight);
      box(this.body, 0.22, 0.07, 0.33, x > 0 ? 0.92 : -0.92, 0.34, 0.57, dark);
    }
    this.wheelGroups = [];
    const tireMat = new THREE.MeshStandardMaterial({
      color: 0x121619,
      roughness: 0.96,
    });
    const rimMat = new THREE.MeshStandardMaterial({
      color: 0xadb2ae,
      metalness: 0.85,
      roughness: 0.27,
    });
    for (let i = 0; i < 4; i++) {
      const pivot = new THREE.Group();
      const wheel = new THREE.Group();
      const tire = new THREE.Mesh(
        new THREE.CylinderGeometry(0.33, 0.33, 0.245, 16),
        tireMat,
      );
      tire.rotation.z = Math.PI / 2;
      tire.castShadow = true;
      wheel.add(tire);
      const rim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.2, 0.2, 0.255, 12),
        rimMat,
      );
      rim.rotation.z = Math.PI / 2;
      wheel.add(rim);
      const hub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.065, 0.065, 0.268, 10),
        dark,
      );
      hub.rotation.z = Math.PI / 2;
      wheel.add(hub);
      pivot.add(wheel);
      this.group.add(pivot);
      this.wheelGroups.push({ pivot, wheel });
    }
    // Authored rally livery, wide arches and functional-looking aero details.
    const teal = new THREE.MeshStandardMaterial({
      color: 0x16727c,
      metalness: 0.3,
      roughness: 0.34,
    });
    dirtyMaterial(teal);
    for (const side of [-1, 1]) {
      box(this.body, 0.04, 0.2, 3.35, side * 0.895, -0.12, 0, teal);
      for (const z of [-1.27, 1.23]) {
        box(this.body, 0.14, 0.1, 0.95, side * 0.88, 0.2, z, paint);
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
      box(this.body, 0.035, 0.55, 0.06, side * 0.69, 0.53, -0.3, paint);
      const canvas = document.createElement("canvas");
      canvas.width = 512;
      canvas.height = 256;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#f4efe0";
      ctx.fillRect(0, 0, 512, 256);
      ctx.fillStyle = "#152831";
      ctx.font = "bold 145px sans-serif";
      ctx.fillText("07", 28, 169);
      ctx.fillStyle = "#ed774d";
      ctx.fillRect(260, 36, 230, 35);
      ctx.fillStyle = "#152831";
      ctx.font = "bold 36px sans-serif";
      ctx.fillText("RALLY ONE", 270, 122);
      ctx.font = "22px sans-serif";
      ctx.fillText("MOTORSPORT", 270, 158);
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      const decalMat = new THREE.MeshStandardMaterial({
        map: texture,
        roughness: 0.5,
      });
      dirtyMaterial(decalMat);
      const decal = new THREE.Mesh(
        new THREE.PlaneGeometry(1.25, 0.46),
        decalMat,
      );
      decal.position.set(side * 0.902, 0.03, -0.13);
      decal.rotation.y = (side * Math.PI) / 2;
      this.body.add(decal);
      box(this.body, 0.055, 0.35, 0.07, side * 0.5, 0.43, -1.82, dark);
    }
    box(this.body, 1.72, 0.08, 0.38, 0, 0.63, -1.88, teal);
    box(this.body, 0.42, 0.055, 0.38, 0, 0.3, 1.15, dark);
    for (let i = 0; i < 5; i++)
      box(this.body, 0.3, 0.012, 0.025, 0, 0.335, 1.04 + i * 0.055, trim);
    const exhaust = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.065, 0.21, 12),
      trim,
    );
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(0.53, -0.23, -2.13);
    this.body.add(exhaust);
    this.headlights = [];
    for (const x of [-0.57, 0.57]) {
      const source = new THREE.SpotLight(0xe7eee7, 30, 34, 0.3, 0.8, 1.6);
      source.position.set(x, 0.06, 2.18);
      source.target.position.set(x, -0.6, 15);
      this.group.add(source, source.target);
      this.headlights.push(source);
    }
  }

  update(vehicle) {
    for (let i = 0; i < 4; i++)
      this.dirtUniforms.value[i].fromArray(vehicle.wheels[i].dirt);
    this.rearLight.emissiveIntensity = vehicle.controls.brake > 0 ? 4 : 0.65;
    this.group.position.copy(vehicle.position);
    this.group.quaternion.copy(vehicle.quaternion);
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
