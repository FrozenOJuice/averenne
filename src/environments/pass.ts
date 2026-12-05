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
  DoubleSide,
  IcosahedronGeometry,
  SphereGeometry,
  MathUtils,
} from "three";
import type { Environment, RoomInstance } from "./contract";

import { MeshBVH, acceleratedRaycast } from "three-mesh-bvh";
import { pineGrove, roadside, vergeHeight, roadBend } from "./landscape";

function ribbon(
  left: number | ((z: number) => number),
  right: number | ((z: number) => number),
  level: number,
) {
  const pos: number[] = [],
    indices: number[] = [];
  for (let i = 0; i <= 96; i++) {
    const z = i - 48;
    const bend = roadBend(z);
    const a = typeof left === "number" ? left : left(z);
    const b = typeof right === "number" ? right : right(z);
    pos.push(bend + a, level, z, bend + b, level, z);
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

export const buildPass: Environment["build"] = (context) =>
  prepareRoad(context, false);
export const buildOverlook: Environment["build"] = (context) =>
  prepareRoad(context, true);

const coastalLanes = { inner: 2.15, center: 5.55, outer: 8.95 };
const coastalPavementEdge = 9.34;
const coastalCliffOffset = coastalPavementEdge - 5.2;

function turnoutEdge(z: number) {
  const turnout = 1 - MathUtils.smoothstep(Math.abs(z), 6.5, 15);
  return MathUtils.lerp(1.76, -3.55, turnout);
}

function prepareRoad(
  {
    room,
    vehicle,
    tier,
    gl,
    scene,
    images,
  }: Parameters<Environment["build"]>[0],
  coastal: boolean,
): RoomInstance {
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
    coastal ? ribbon(-5.78, 9.62, -0.037) : ribbon(-9.1, 10.4, -0.061),
    new MeshStandardMaterial({
      color: coastal ? "#a09481" : "#8d8666",
      map: grain,
      roughness: 0.98,
    }),
  );
  const posts = new InstancedMesh(
    new BoxGeometry(0.22, 0.55, 0.25),
    new MeshStandardMaterial({ color: "#a99e87", roughness: 0.91 }),
    24,
  );
  const marker = new Object3D();
  for (let i = 0; i < posts.count; i++) {
    const z = 3.7 * (i - 11.5);
    marker.position.set(roadBend(z) - 5.68, 0.204, z);
    marker.rotation.y = Math.atan(0.00057 * z * z + 0.008 * z);
    marker.updateMatrix();
    posts.setMatrixAt(i, marker.matrix);
  }
  posts.castShadow = true;
  const road = new Mesh(
    coastal
      ? ribbon(turnoutEdge, coastalPavementEdge, -0.008)
      : ribbon(-5.2, 5.2, -0.008),
    new MeshStandardMaterial({ color: "#635f57", map: grain, roughness: 0.91 }),
  );
  road.receiveShadow = true;
  const marking = new MeshStandardMaterial({
    color: "#cfc6ab",
    roughness: 0.86,
  });
  group.add(verge, posts, road);
  for (const edge of coastal
    ? [coastalLanes.inner, coastalLanes.outer]
    : [-4.995, 4.995])
    group.add(new Mesh(ribbon(edge - 0.035, edge + 0.035, -0.005), marking));
  const extraMaps: Texture[] = [];
  if (coastal) {
    function surface(image: HTMLImageElement | undefined) {
      if (!image)
        throw Error("Coastal Overlook requires asphalt and cliff maps");
      const tex = new Texture(image);
      tex.colorSpace = SRGBColorSpace;
      tex.wrapS = tex.wrapT = RepeatWrapping;
      tex.anisotropy = Math.min(12, gl.capabilities.getMaxAnisotropy());
      tex.needsUpdate = true;
      extraMaps.push(tex);
      return tex;
    }
    const dashes = new InstancedMesh(
      new BoxGeometry(0.09, 0.002, 2.35),
      marking,
      21,
    );
    for (let i = 0; i < dashes.count; i++) {
      const z = (i - 10) * 4.35;
      marker.position.set(roadBend(z) + coastalLanes.center, -0.005, z);
      marker.rotation.set(0, Math.atan(0.00057 * z * z + 0.008 * z), 0);
      marker.scale.set(1, 1, 1);
      marker.updateMatrix();
      dashes.setMatrixAt(i, marker.matrix);
    }
    group.add(dashes);
    const asphalt = surface(images[1]);
    asphalt.repeat.set(0.68, 0.68);
    road.material.map = asphalt;
    road.material.color.set("#a4a1a0");
    road.material.bumpMap = asphalt;
    road.material.bumpScale = 0.02;
    const shoulder = new MeshStandardMaterial({
      color: "#80746a",
      map: asphalt,
      roughness: 0.98,
    });
    const apron = new Mesh(
      ribbon((z) => turnoutEdge(z) - 0.32, turnoutEdge, -0.012),
      shoulder,
    );
    const gutter = new Mesh(
      ribbon(coastalPavementEdge, 9.55, -0.027),
      shoulder,
    );
    apron.receiveShadow = gutter.receiveShadow = true;
    group.add(apron, gutter);
    const pavement = road.geometry.getAttribute("position"),
      tint = [];
    for (let i = 0; i < pavement.count; i++) {
      const z = pavement.getZ(i),
        v =
          0.84 +
          0.08 * Math.sin(z * 0.81) +
          0.05 * Math.cos(z * 0.26 + (i % 2));
      tint.push(v * 0.99, v, v * 1.01);
    }
    road.geometry.setAttribute("color", new Float32BufferAttribute(tint, 3));
    road.material.vertexColors = true;
    const stone = surface(images[2]);
    const strata = new MeshStandardMaterial({
      map: stone,
      bumpMap: stone,
      bumpScale: 0.045,
      roughness: 0.88,
      color: "#a6a7a2",
    });
    for (const side of [-1, 1]) {
      const slope = new Mesh(roadside(side), strata);
      if (side > 0) slope.position.x = coastalCliffOffset;
      slope.geometry.boundsTree = new MeshBVH(slope.geometry);
      slope.raycast = acceleratedRaycast;
      slope.receiveShadow = true;
      group.add(slope);
    }
    const boulder = new IcosahedronGeometry(1, 2);
    const rock = boulder.getAttribute("position");
    for (let i = 0; i < rock.count; i++) {
      const x = rock.getX(i),
        y = rock.getY(i),
        z = rock.getZ(i);
      const ridge =
        1 +
        0.15 * Math.sin(x * 5 + y * 2 + z * 3) +
        0.11 * Math.cos(z * 4 - x * 3);
      rock.setXYZ(
        i,
        x * ridge + 0.19 * y,
        Math.max(-0.73, Math.min(0.77, y * ridge)),
        z * ridge,
      );
    }
    boulder.computeVertexNormals();
    const blocks = new InstancedMesh(boulder, strata, 140);
    const treeSites: [number, number, number, number][] = [];
    for (let i = 0; i < 140; i++) {
      const z = 46 * Math.sin(i * 53.27),
        offset =
          (i % 4 === 0 ? -1 : 1) *
          (7.8 + 14 * (0.5 + 0.5 * Math.sin(i * 12.19)));
      marker.position.set(
        roadBend(z) + offset + (offset > 0 ? coastalCliffOffset : 0),
        vergeHeight(offset, z) - 0.43,
        z,
      );
      marker.rotation.set(i * 0.31, i * 1.54, i * 0.44);
      marker.scale.set(
        1.4 + 0.8 * Math.sin(i),
        1.0 + 0.44 * Math.sin(i * 1.3),
        1.7 + 0.8 * Math.cos(i * 0.84),
      );
      marker.updateMatrix();
      blocks.setMatrixAt(i, marker.matrix);
      if (i % 8 === 0)
        treeSites.push([
          marker.position.x,
          vergeHeight(offset, z) - 0.12,
          z,
          3.2 + 1.6 * Math.sin(i * 0.7),
        ]);
    }
    for (let i = 0; i < 28; i++) {
      const z = (i - 13.5) * 2.9 + 0.8 * Math.cos(i * 9.3);
      const side = i % 3 === 0 ? 1 : -1;
      const offset = side * (6.35 + 1.6 * Math.sin(i * 13.4) ** 2);
      treeSites.push([
        roadBend(z) + offset + (side > 0 ? coastalCliffOffset : 0),
        vergeHeight(offset, z) - 0.08,
        z,
        0.55 + 0.66 * Math.sin(i * 2.19) ** 2,
      ]);
    }
    blocks.castShadow = blocks.receiveShadow = true;
    const grove = new Mesh(
      pineGrove(treeSites, true),
      new MeshStandardMaterial({
        vertexColors: true,
        map: surface(images[4]),
        alphaTest: 0.39,
        alphaToCoverage: true,
        side: DoubleSide,
        roughness: 0.9,
      }),
    );
    grove.geometry.boundsTree = new MeshBVH(grove.geometry);
    grove.raycast = acceleratedRaycast;
    grove.castShadow = grove.receiveShadow = true;
    group.add(blocks, grove);
    const masonry = surface(images[3]);
    const stoneBlock = new BoxGeometry(1, 1, 1);
    const wall = new InstancedMesh(
      stoneBlock,
      new MeshStandardMaterial({
        map: masonry,
        bumpMap: masonry,
        bumpScale: 0.024,
        color: "#c5bba7",
        roughness: 0.87,
      }),
      168,
    );
    for (let i = 0; i < 168; i++) {
      const course = i % 2,
        joint = (n: number) =>
          (n - 42) * 0.98 +
          course * 0.47 +
          0.2 * Math.sin(n * 2.39 + course * 0.7),
        start = joint(Math.floor(i / 2)),
        end = joint(Math.floor(i / 2) + 1),
        z = (start + end) / 2;
      marker.position.set(
        roadBend(z) - 5.66 + 0.018 * Math.sin(i * 11),
        course * 0.23 + 0.07,
        z,
      );
      marker.rotation.set(0, Math.atan(0.00057 * z * z + 0.008 * z), 0);
      marker.scale.set(
        0.49 - course * 0.04,
        0.224,
        (end - start - 0.014) * Math.hypot(1, 0.00057 * z * z + 0.008 * z),
      );
      marker.updateMatrix();
      wall.setMatrixAt(i, marker.matrix);
      wall.setColorAt(
        i,
        new Color().setScalar(0.87 + 0.11 * Math.sin(i * 4.77)),
      );
    }
    wall.receiveShadow = wall.castShadow = true;
    const coping = new InstancedMesh(
      stoneBlock,
      new MeshStandardMaterial({
        map: masonry,
        color: "#8d8475",
        roughness: 0.91,
      }),
      72,
    );
    for (let i = 0; i < coping.count; i++) {
      const z = (i - 35.5) * 1.14;
      const tangent = 0.00057 * z * z + 0.008 * z;
      marker.position.set(roadBend(z) - 5.66, 0.45, z);
      marker.rotation.set(0, Math.atan(tangent), 0);
      marker.scale.set(0.58, 0.08, 1.128 * Math.hypot(1, tangent));
      marker.updateMatrix();
      coping.setMatrixAt(i, marker.matrix);
    }
    coping.castShadow = coping.receiveShadow = true;
    group.add(wall, coping);
    posts.visible = false;
  }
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
  dome.rotation.y = coastal ? 2.65 : -1.64;
  dome.renderOrder = -10;
  if (coastal) dome.position.y = -4.8;
  group.add(dome);
  const sunDir = new Vector3(-0.73, coastal ? 0.39 : 0.57, -0.55).normalize();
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
    foreground: coastal
      ? group.children.filter(
          (obj): obj is Mesh =>
            obj instanceof Mesh &&
            obj !== dome &&
            obj !== road &&
            obj !== verge &&
            obj.visible,
        )
      : [posts],
    frame(camera) {
      group.worldToLocal(dome.position.copy(camera.position));
      if (coastal) dome.position.y -= 4.8;
    },
    dispose() {
      scene.remove(group, sun, ambient);
      const materials = new Set<MeshStandardMaterial | MeshBasicMaterial>();
      group.traverse((obj) => {
        if (obj instanceof Mesh) {
          obj.geometry.dispose();
          if (obj instanceof InstancedMesh) obj.dispose();
          materials.add(obj.material);
        }
      });
      for (const mat of materials) mat.dispose();
      for (const texture of extraMaps) texture.dispose();
      panorama.dispose();
      grain.dispose();
      sun.shadow.dispose();
      probe.dispose();
    },
  };
}
