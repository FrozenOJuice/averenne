import { useLayoutEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  BackSide,
  type BufferGeometry,
  BoxGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Group,
  HemisphereLight,
  InstancedMesh,
  type Matrix4,
  Mesh,
  LatheGeometry,
  Vector2,
  SpotLight,
  MeshBasicMaterial,
  MeshStandardMaterial,
  MeshPhysicalMaterial,
  Object3D,
  PMREMGenerator,
  RepeatWrapping,
  Scene,
  SRGBColorSpace,
  Vector3,
} from "three";
import type { Tier, Vehicle } from "../vehicles/contract";
export const rooms = ["Architectural", "Gallery", "Blackbox"] as const;
export type Room = (typeof rooms)[number];

// Seamless formwork grain, aggregate and tie holes in one repeating concrete panel.
function concrete() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Concrete texture unavailable");
  const pixels = ctx.createImageData(512, 512);
  let seed = 731;
  for (let y = 0; y < 512; y++)
    for (let x = 0; x < 512; x++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const grain = (seed / 4294967296 - 0.5) * 15;
      const seam = x < 2 || y < 2 ? -23 : 0;
      const pore = Math.hypot((x % 256) - 46, (y % 256) - 46) < 2.4 ? -43 : 0;
      const n =
        201 +
        grain +
        seam +
        pore +
        2 * Math.sin(x * 0.18) +
        2 * Math.cos((y * Math.PI) / 128);
      const at = (y * 512 + x) * 4;
      pixels.data.set([n + 3, n + 1, n - 3, 255], at);
    }
  ctx.putImageData(pixels, 0, 0);
  const tex = new CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

export function ShowroomRoom({
  room,
  vehicle,
  tier,
  reveal,
}: {
  room: Room;
  vehicle: Vehicle;
  tier: Tier;
  reveal: boolean;
}) {
  const { gl, scene, invalidate } = useThree();
  const key = useRef<DirectionalLight | null>(null),
    sweep = useRef(0),
    restX = useRef(0);
  const overhead = useRef<Group | null>(null);
  useFrame(({ camera }, delta) => {
    if (overhead.current)
      overhead.current.visible =
        camera.position.y < overhead.current.userData.cutawayHeight;
    if (!key.current || (!reveal && sweep.current === 0)) return;
    sweep.current = reveal
      ? Math.min(1, sweep.current + Math.min(0.1, delta) / 1.75)
      : 0;
    key.current.position.x =
      restX.current * (reveal ? 0.6 + 0.4 * sweep.current : 1);
    gl.shadowMap.needsUpdate = true;
  });
  useLayoutEffect(() => {
    const arch = room === "Architectural",
      gallery = room === "Gallery";
    const sky = new Color(arch ? "#d4dcdd" : gallery ? "#e7e7e4" : "#101217");
    const world = new Group(),
      cube = new BoxGeometry(),
      grain = arch ? concrete() : null;
    const surface = (color: string, roughness = 0.8) =>
      new MeshStandardMaterial({ color, roughness });
    const floor = new MeshPhysicalMaterial({
      color: arch ? "#b9b3a9" : gallery ? "#c7c7c2" : "#0c0d11",
      roughness: gallery ? 0.55 : 0.65,
      specularIntensity: arch ? 0.55 : gallery ? 0.4 : 0.18,
    });
    const wall = surface(arch ? "#b0aba0" : gallery ? "#d7d5ce" : "#101116");
    const trim = surface(arch ? "#615e56" : gallery ? "#9c9a91" : "#0d0e11");
    const glow = new MeshBasicMaterial({
      color: new Color(
        ...((arch
          ? [3, 2.9, 2.6]
          : gallery
            ? [3.8, 3.8, 3.7]
            : [5, 5.2, 5.6]) as [number, number, number]),
      ),
      side: DoubleSide,
    });
    const scale = Math.max(
      Math.max(...vehicle.dimensions) / 4.6,
      ...vehicle.cameras.map(
        (view) =>
          new Vector3(...view.eye).distanceTo(new Vector3(...view.target)) / 9,
      ),
    );
    const roof = new Group();
    world.add(roof);
    const overheadMaterial = arch ? wall.clone() : glow.clone();
    roof.userData.cutawayHeight =
      vehicle.bounds.min[1] + (arch ? 5.1 : gallery ? 5.3 : 4.4) * scale;
    overhead.current = roof;
    const geometries: BufferGeometry[] = [cube];
    const materials = [floor, wall, trim, glow, overheadMaterial];
    const tile = grain?.clone();
    if (grain && tile) {
      grain.repeat.set(5, 1);
      wall.map = grain;
      tile.repeat.set(20, 20);
      floor.map = tile;
      tile.needsUpdate = true;
    }
    // Batch repeated rigid elements by finish. All room dimensions use a normalized bay.
    const batches = new Map<(typeof materials)[number], Matrix4[]>();
    function box(
      mat: (typeof materials)[number],
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      ry = 0,
    ) {
      const transform = new Object3D();
      transform.position.set(x, y, z);
      transform.scale.set(w, h, d);
      transform.rotation.y = ry;
      transform.updateMatrix();
      const list = batches.get(mat) ?? [];
      list.push(transform.matrix);
      batches.set(mat, list);
    }
    box(floor, 0, -0.104, 0, 64, 0.2, 64);
    if (arch) {
      // Offset panel courses leave actual recessed horizontal and vertical joints.
      for (let row = 0; row < 4; row++)
        for (let col = 0; col < 7; col++)
          box(
            wall,
            -13 + col * 4.05 + (row % 2) * 1.65,
            0.66 + row * 1.34,
            -11.5,
            4.035,
            1.329,
            0.38,
          );
      box(trim, 0, 2.6, -11.74, 32, 5.4, 0.15);
      box(wall, -14, 1.25, 0, 0.5, 2.5, 26);
      box(overheadMaterial, -11.2, 5.32, -0.5, 3.4, 0.24, 25);
      for (let j = 0; j < 13; j++)
        box(wall, -11.2, 2.6, -11 + j * 1.86, 0.36, 5.2, 1.2, -0.48);
      for (let j = 0; j < 9; j++)
        box(overheadMaterial, -0.6, 5.55, -8 + j * 1.48, 13, 0.22, 0.24);
      box(trim, 0, 0.09, -11.28, 24, 0.18, 0.08);
      for (let j = 0; j < 4; j++)
        box(wall, 9 + j * 3.1, 1.7, 14, 3.08, 3.4, 1.2);
      box(wall, 14, 3.65, 10, 12, 0.46, 9);
    } else if (gallery) {
      const curve = Array.from({ length: 17 }, (_, i) => {
        const angle = (i * Math.PI) / 32;
        return new Vector2(
          11 + 2 * Math.sin(angle),
          -0.002 + 2 * (1 - Math.cos(angle)),
        );
      });
      curve.push(new Vector2(13, 7));
      const drum = new LatheGeometry(curve, 96);
      geometries.push(drum);
      wall.side = BackSide;
      const surround = new Mesh(drum, wall);
      world.add(surround);
      const ring = (
        r: number,
        y: number,
        h: number,
        mat: (typeof materials)[number],
      ) => {
        const geo = new CylinderGeometry(r, r, h, 96, 1, true);
        geometries.push(geo);
        const mesh = new Mesh(geo, mat);
        mesh.position.y = y;
        (mat === overheadMaterial ? roof : world).add(mesh);
      };
      ring(12.95, 2.04, 0.05, glow);
      ring(12.9, 5.3, 0.29, glow);
      ring(7.4, 5.5, 0.25, overheadMaterial);
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8;
        box(
          trim,
          12.98 * Math.sin(a),
          3.68,
          12.98 * Math.cos(a),
          0.015,
          3.27,
          0.08,
          a,
        );
      }
    } else {
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6,
          x = Math.sin(a),
          z = Math.cos(a);
        box(wall, x * 12, 3.45, z * 12, 6.49, 7, 0.18, a);
        if (i % 3 === 1)
          for (const offset of [-0.49, 0.49])
            box(
              glow,
              x * 11.76 + z * offset,
              2.35,
              z * 11.76 - x * offset,
              0.065,
              3.6,
              0.05,
              a,
            );
      }
      for (const x of [-2.5, 2.5])
        box(overheadMaterial, x, 4.5, 0, 0.34, 0.04, 7.5);
    }
    for (const [mat, transforms] of batches) {
      const batch = new InstancedMesh(cube, mat, transforms.length);
      for (const [index, matrix] of transforms.entries())
        batch.setMatrixAt(index, matrix);
      batch.castShadow = mat === wall || (arch && mat === overheadMaterial);
      batch.receiveShadow = mat !== glow;
      (mat === overheadMaterial ? roof : world).add(batch);
    }
    const sunlight = new DirectionalLight(
      arch ? "#fff0d8" : gallery ? "#fffaf4" : "#dce3ff",
      arch ? 3.4 : gallery ? 1.2 : 0.28,
    );
    sunlight.position.set(arch ? 3 : 4, arch ? 6 : 8, arch ? -5 : 3);
    const ambient = new HemisphereLight(
      arch ? "#e2ebfa" : "#ffffff",
      gallery ? "#ccc8bf" : "#53504a",
      arch ? 0.46 : gallery ? 0.52 : 0.11,
    );
    const capture = new Scene();
    capture.background = sky;
    capture.add(world, ambient, sunlight);
    // Off-camera softboxes stay visible to glossy surfaces around the complete orbit.
    const cardMat = new MeshBasicMaterial({
      color: new Color(gallery ? 5 : 4, gallery ? 5 : 4, gallery ? 5 : 4),
    });
    const boxes: [number, number, number, number, number, number][] = [
      [-4, 3, 1, 0.35, 2, 5],
      [4, 3, -1, 0.4, 2.8, 6],
      [1, 5, 0, 3, 0.1, 4],
    ];
    if (arch) boxes.splice(1, 1);
    for (const [x, y, z, w, h, d] of boxes) {
      const card = new Mesh(cube, cardMat);
      card.position.set(x, y, z);
      card.scale.set(w, h, d);
      capture.add(card);
    }
    const flag = new MeshBasicMaterial({
      color: new Color(0.016, 0.019, 0.021),
    });
    const lowerFlag = new Mesh(cube, flag);
    lowerFlag.position.y = 0.025;
    lowerFlag.scale.set(50, 0.03, 50);
    capture.add(lowerFlag);
    if (gallery) {
      for (const x of [-4.5, 5.5]) {
        const panel = new Mesh(cube, flag);
        panel.scale.set(0.1, 1.75, 8);
        panel.position.set(x, 0.9, 0);
        capture.add(panel);
      }
    }
    const pmrem = new PMREMGenerator(gl);
    const env = pmrem.fromScene(capture, 0.018, 0.05, 60, {
      size: tier === "compact" ? 128 : 256,
      position: new Vector3(0, 0.85, 0),
    });
    pmrem.dispose();
    cardMat.dispose();
    flag.dispose();
    scene.background = sky;
    scene.environment = env.texture;
    scene.environmentIntensity = arch ? 0.82 : gallery ? 0.95 : 0.85;
    world.scale.setScalar(scale);
    world.position.y = vehicle.bounds.min[1] - 0.002;
    sunlight.position.multiplyScalar(scale * 2);
    key.current = sunlight;
    restX.current = sunlight.position.x;
    sunlight.castShadow = true;
    const shadow = sunlight.shadow;
    shadow.mapSize.setScalar(tier === "compact" ? 1024 : 2048);
    Object.assign(shadow.camera, {
      left: -12 * scale,
      right: 12 * scale,
      top: 12 * scale,
      bottom: -12 * scale,
      near: 0.1 * scale,
      far: 45 * scale,
    });
    shadow.camera.updateProjectionMatrix();
    shadow.bias = -0.00015;
    shadow.normalBias = 0.003 * scale;
    const pool = new SpotLight(
      gallery ? "#ffffff" : "#c5d6ed",
      (arch ? 0 : gallery ? 78 : 140) * scale * scale,
      0,
      0.92,
      0.8,
    );
    pool.position.set(-3 * scale, 4.8 * scale, -3 * scale);
    scene.add(world, ambient, sunlight, pool);
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    invalidate();
    return () => {
      key.current = null;
      overhead.current = null;
      scene.remove(world, ambient, sunlight, pool);
      pool.dispose();
      scene.environment = null;
      scene.background = null;
      scene.environmentIntensity = 1;
      env.dispose();
      shadow.dispose();
      world.traverse((o) => {
        if (o instanceof InstancedMesh) o.dispose();
      });
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      grain?.dispose();
      tile?.dispose();
    };
  }, [room, vehicle, tier, gl, scene, invalidate]);
  return null;
}
