import {
  BufferGeometry,
  CanvasTexture,
  Color,
  DirectionalLight,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  InstancedMesh,
  BoxGeometry,
  Object3D,
  Texture,
  PMREMGenerator,
  RepeatWrapping,
  Scene,
  SRGBColorSpace,
  Vector3,
  BackSide,
  SphereGeometry,
} from "three";
import type { Environment } from "./contract";

function ribbon(left: number, right: number, level: number) {
  const pos: number[] = [],
    indices: number[] = [];
  for (let i = 0; i <= 96; i++) {
    const z = i - 48;
    const bend = 0.00019 * z * z * z + 0.004 * z * z;
    pos.push(bend + left, level, z, bend + right, level, z);
    if (i < 96) {
      const k = i * 2;
      indices.push(k, k + 2, k + 1, k + 2, k + 3, k + 1);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  const uv = [];
  const points = g.getAttribute("position");
  for (let i = 0; i < points.count; i++)
    uv.push(points.getX(i) * 0.85, points.getZ(i) * 0.85);
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  return g;
}

export const buildPass: Environment["build"] = ({
  room,
  vehicle,
  tier,
  gl,
  scene,
  images,
}) => {
  const group = new Group(),
    capture = new Scene();
  const sky = new Color(room.lighting.sky);
  capture.background = sky;
  scene.background = sky;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("Pass road texture unavailable");
  const pixels = ctx.createImageData(128, 128);
  let seed = 9821;
  for (let i = 0; i < pixels.data.length; i += 4) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    const v = 175 + (seed / 4294967296) * 78;
    pixels.data.set([v, v, v, 255], i);
  }
  ctx.putImageData(pixels, 0, 0);
  const grain = new CanvasTexture(canvas);
  grain.colorSpace = SRGBColorSpace;
  grain.wrapS = grain.wrapT = RepeatWrapping;
  const verge = new Mesh(
    ribbon(-9.1, 10.4, -0.061),
    new MeshStandardMaterial({ color: "#8d8666", map: grain, roughness: 0.98 }),
  );
  const posts = new InstancedMesh(
    new BoxGeometry(0.22, 0.55, 0.25),
    new MeshStandardMaterial({ color: "#a99e87", roughness: 0.91 }),
    24,
  );
  const marker = new Object3D();
  for (let i = 0; i < posts.count; i++) {
    const z = 3.7 * (i - 11.5);
    marker.position.set(0.00019 * z * z * z + 0.004 * z * z - 5.68, 0.204, z);
    marker.rotation.y = Math.atan(0.00057 * z * z + 0.008 * z);
    marker.updateMatrix();
    posts.setMatrixAt(i, marker.matrix);
  }
  posts.castShadow = true;
  const road = new Mesh(
    ribbon(-5.2, 5.2, -0.008),
    new MeshStandardMaterial({ color: "#635f57", map: grain, roughness: 0.91 }),
  );
  road.receiveShadow = true;
  const marking = new MeshStandardMaterial({
    color: "#cfc6ab",
    roughness: 0.86,
  });
  group.add(
    verge,
    posts,
    road,

    new Mesh(ribbon(-5.03, -4.96, -0.005), marking),
    new Mesh(ribbon(4.96, 5.03, -0.005), marking),
  );
  const panorama = new Texture(images[0]);
  panorama.colorSpace = SRGBColorSpace;
  panorama.needsUpdate = true;
  const dome = new Mesh(
    new SphereGeometry(96, tier === "compact" ? 48 : 72, 32),
    new MeshBasicMaterial({
      map: panorama,
      side: BackSide,
      fog: false,
      depthWrite: false,
    }),
  );
  dome.scale.z = -1;
  dome.rotation.y = -1.64;
  dome.renderOrder = -10;
  group.add(dome);
  const sunDir = new Vector3(-0.73, 0.57, -0.55).normalize();
  const sun = new DirectionalLight(room.lighting.key, room.lighting.power),
    ambient = new HemisphereLight("#d7e6fa", "#a7997d", 0.88);
  sun.position.copy(sunDir).multiplyScalar(18);
  capture.add(group, sun, ambient);
  const generator = new PMREMGenerator(gl);
  const probe = generator.fromScene(capture, 0.012, 0.1, 110, {
    size: room.tiers[tier].reflectionSize,
    position: new Vector3(0, 0.85, 0),
  });
  generator.dispose();
  const scale =
    Math.max(...vehicle.dimensions) / room.placement.referenceLength;
  group.scale.setScalar(scale);
  group.position.y = vehicle.bounds.min[1];
  sun.position.multiplyScalar(scale);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(room.tiers[tier].shadowSize);
  Object.assign(sun.shadow.camera, {
    left: -7 * scale,
    right: 7 * scale,
    top: 7 * scale,
    bottom: -7 * scale,
    far: 44 * scale,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.002 * scale;
  sun.shadow.radius = room.shadows.radius;
  sun.shadow.intensity = room.shadows.strength;
  scene.add(group, sun, ambient);
  scene.environment = probe.texture;
  scene.environmentIntensity = room.lighting.reflection;
  gl.shadowMap.autoUpdate = false;
  gl.shadowMap.needsUpdate = true;
  return {
    foreground: [posts],
    frame(camera) {
      group.worldToLocal(dome.position.copy(camera.position));
    },
    dispose() {
      scene.remove(group, sun, ambient);
      const materials = new Set<MeshStandardMaterial | MeshBasicMaterial>();
      group.traverse((obj) => {
        if (obj instanceof Mesh) {
          obj.geometry.dispose();
          materials.add(obj.material);
        }
      });
      for (const mat of materials) mat.dispose();
      posts.dispose();
      panorama.dispose();
      grain.dispose();
      sun.shadow.dispose();
      probe.dispose();
    },
  };
};
