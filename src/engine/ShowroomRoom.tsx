import { useLayoutEffect, useRef } from "react";
import { useFrame, useLoader, useThree } from "@react-three/fiber";
import {
  BackSide,
  CanvasTexture,
  PlaneGeometry,
  BoxGeometry,
  type BufferGeometry,
  Color,
  DirectionalLight,
  DoubleSide,
  SphereGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  ImageLoader,
  InstancedMesh,
  LatheGeometry,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PMREMGenerator,
  RepeatWrapping,
  Scene,
  Shape,
  SpotLight,
  SRGBColorSpace,
  Texture,
  Vector2,
  Vector3,
} from "three";
import type { Tier, Vehicle } from "../vehicles/contract";
import concreteUrl from "./room-assets/board-cast.webp";
import floorUrl from "./room-assets/honed-slab.webp";
import compactLandscapeUrl from "./room-assets/cape-hill-compact.webp";
import landscapeUrl from "./room-assets/cape-hill.webp";

export const rooms = ["Architectural", "Gallery", "Blackbox"] as const;
export type Room = (typeof rooms)[number];
type Props = { room: Room; vehicle: Vehicle; tier: Tier; reveal: boolean };
const outdoorImages = {
  standard: [landscapeUrl, concreteUrl, floorUrl],
  compact: [compactLandscapeUrl, concreteUrl, floorUrl],
};
export function preloadPavilion(tier: Tier) {
  useLoader.preload(ImageLoader, outdoorImages[tier]);
}
export function clearRoomLoad(tier: Tier) {
  useLoader.clear(ImageLoader, outdoorImages[tier]);
}
function Pavilion(props: Props) {
  const images = useLoader(ImageLoader, outdoorImages[props.tier]);
  return <RoomLighting {...props} images={images} />;
}
export function ShowroomRoom(props: Props) {
  return props.room === "Architectural" ? (
    <Pavilion {...props} />
  ) : (
    <RoomLighting {...props} />
  );
}

// Wall and floor share a continuous curved section. Vertex shading describes
// the wall wash and loss of indirect light in the foot of the sweep.
function cyclorama(radius: number, gallery: boolean) {
  const section = Array.from({ length: 13 }, (_, i) => {
    const a = (i * Math.PI) / 24;
    return new Vector2(
      radius - (gallery ? 0.68 : 2) * (1 - Math.sin(a)),
      (gallery ? 0.68 : 2) * (1 - Math.cos(a)) - 0.017,
    );
  });
  section.unshift(new Vector2(0, -0.017), new Vector2(4, -0.017));
  for (const y of [1.15, 1.9, 2.48, 2.79, 3.0, 3.55, 4.5, 6.5]) {
    if (y > (gallery ? 0.68 : 2)) section.push(new Vector2(radius, y));
  }
  const geo = new LatheGeometry(section, 112);
  const pos = geo.attributes.position;
  if (!pos) throw new Error("Missing cyclorama vertices");
  const colors = [];
  for (let i = 0; i < pos.count; i++) {
    const angle = Math.atan2(pos.getX(i), pos.getZ(i)),
      y = pos.getY(i);
    const wash = ((1 + Math.cos(angle + 2.45)) / 2) ** (gallery ? 2 : 9);
    const wallMix =
      Math.min(1, Math.hypot(pos.getX(i), pos.getZ(i)) / radius) ** 5;
    const light = gallery
      ? 0.48 +
        0.42 * wash +
        0.12 * Math.min(1, y) +
        0.52 * Math.exp(-(((y - 2.8) / 0.45) ** 2))
      : 0.18 + 0.95 * wallMix * wash * Math.exp(-(((y - 0.75) / 1.3) ** 2));
    colors.push(light, light, light);
  }
  geo.setAttribute("color", new Float32BufferAttribute(colors, 3));
  return geo;
}

// A continuous poured spandrel with arched openings. Extrusion UVs use metres.
function arcade() {
  const wall = new Shape();
  wall.moveTo(-15, 4.45);
  wall.lineTo(-15, 0);
  for (const start of [-14.6, -4.6, 5.4]) {
    wall.lineTo(start, 0);
    wall.lineTo(start, 0.42);
    wall.bezierCurveTo(start, 2.15, start + 1.72, 3.56, start + 4.47, 3.56);
    wall.bezierCurveTo(
      start + 7.16,
      3.56,
      start + 8.94,
      2.15,
      start + 8.94,
      0.42,
    );
    wall.lineTo(start + 8.94, 0);
  }
  wall.lineTo(15, 0);
  wall.lineTo(15, 4.45);
  wall.closePath();
  return new ExtrudeGeometry(wall, {
    depth: 0.75,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.033,
    bevelThickness: 0.033,
    curveSegments: 18,
  });
}

function RoomLighting({
  room,
  vehicle,
  tier,
  reveal,
  images,
}: Props & { images?: HTMLImageElement[] }) {
  const { gl, scene, invalidate } = useThree();
  const key = useRef<DirectionalLight | null>(null),
    restX = useRef(0),
    sweep = useRef(0);
  const roof = useRef<Group | null>(null);
  const horizon = useRef<Mesh | null>(null);
  useFrame(({ camera }, dt) => {
    if (horizon.current) horizon.current.position.copy(camera.position);
    if (roof.current)
      roof.current.visible =
        camera.position.y < roof.current.userData.cutawayHeight;
    if (!key.current || (!reveal && sweep.current === 0)) return;
    sweep.current = reveal
      ? Math.min(1, sweep.current + Math.min(dt, 0.1) / 1.75)
      : 0;
    key.current.position.x =
      restX.current * (reveal ? 0.6 + 0.4 * sweep.current : 1);
    gl.shadowMap.needsUpdate = true;
  });

  useLayoutEffect(() => {
    const arch = room === "Architectural",
      gallery = room === "Gallery";
    const scale = Math.max(
      Math.max(...vehicle.dimensions) / 4.6,
      ...vehicle.cameras.map(
        (c) => new Vector3(...c.eye).distanceTo(new Vector3(...c.target)) / 9,
      ),
    );
    const world = new Group(),
      ceiling = new Group();
    const geometries = new Set<BufferGeometry>(),
      materials = new Set<Material>(),
      textures: Texture[] = [];
    function mesh(
      geometry: BufferGeometry,
      material: Material,
      parent = world,
    ) {
      geometries.add(geometry);
      materials.add(material);
      const m = new Mesh(geometry, material);
      parent.add(m);
      return m;
    }
    const cubes = new BoxGeometry();
    function box(
      mat: Material,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      yaw = 0,
      parent = world,
    ) {
      const m = mesh(cubes, mat, parent);
      m.position.set(x, y, z);
      m.scale.set(w, h, d);
      m.rotation.y = yaw;
      return m;
    }
    function finish(color: string, roughness: number, metalness = 0) {
      const mat = new MeshStandardMaterial({ color, roughness, metalness });
      materials.add(mat);
      return mat;
    }
    function emitter(r: number, g: number, b: number) {
      const mat = new MeshBasicMaterial({
        color: new Color(r, g, b),
        side: DoubleSide,
      });
      materials.add(mat);
      return mat;
    }
    const skin = finish(
      arch ? "#d1c5b4" : gallery ? "#c4c1b8" : "#161c26",
      arch ? 0.75 : gallery ? 0.66 : 0.48,
    );
    const revealMat = finish(gallery ? "#6c6250" : "#292a28", 0.39, 0.52);
    const light = emitter(
      gallery ? 3.6 : 5.2,
      gallery ? 3.48 : 5.25,
      gallery ? 3.25 : 5.5,
    );
    const sky = new Color(arch ? "#b7c6cd" : gallery ? "#bebcb5" : "#06070a");
    let dome: Mesh | undefined;
    world.add(ceiling);
    roof.current = ceiling;
    ceiling.userData.cutawayHeight =
      vehicle.bounds.min[1] + (arch ? 4.3 : 5.1) * scale;
    if (arch && images) {
      const floor = finish("#b5b0a5", 0.63);
      box(floor, 0, -0.109, 0, 41, 0.2, 36).receiveShadow = true;
      const panorama = new Texture(images[0]);
      panorama.colorSpace = SRGBColorSpace;

      panorama.needsUpdate = true;
      const backdrop = new MeshBasicMaterial({
        map: panorama,
        side: BackSide,
        depthWrite: false,
      });
      dome = mesh(new SphereGeometry(38, 64, 32), backdrop);
      dome.scale.z = -1;
      dome.rotation.y = -1.6;
      dome.renderOrder = -10;

      const cast = new Texture(images[1]);
      cast.colorSpace = SRGBColorSpace;
      cast.wrapS = cast.wrapT = RepeatWrapping;
      cast.repeat.set(0.38, 0.38);
      cast.anisotropy = Math.min(4, gl.capabilities.getMaxAnisotropy());
      cast.needsUpdate = true;
      skin.map = cast;
      skin.bumpMap = cast;
      skin.bumpScale = 0.045;
      const slab = new Texture(images[2]);
      slab.colorSpace = SRGBColorSpace;
      slab.wrapS = slab.wrapT = RepeatWrapping;
      slab.anisotropy = cast.anisotropy;
      slab.repeat.set(9, 12);
      slab.rotation = Math.PI / 2;
      slab.needsUpdate = true;
      floor.map = slab;
      floor.bumpMap = slab;
      floor.bumpScale = 0.018;
      floor.roughnessMap = slab;
      textures.push(panorama, cast, slab);
      const arcadeWall = arcade();
      const piers = [
        [0.9, -10.8, -0.17],
        [0, 13.8, 3.0],
      ] as const;
      // Short-range occlusion beneath the concrete carries across direct-light changes.
      const mask = document.createElement("canvas");
      mask.width = mask.height = 64;
      const ctx = mask.getContext("2d");
      if (!ctx) throw new Error("Missing contact texture context");
      const penumbra = ctx.createRadialGradient(32, 32, 4, 32, 32, 32);
      penumbra.addColorStop(0, "rgba(18,17,16,0.42)");
      penumbra.addColorStop(0.48, "rgba(18,17,16,0.17)");
      penumbra.addColorStop(1, "rgba(18,17,16,0)");
      ctx.fillStyle = penumbra;
      ctx.fillRect(0, 0, 64, 64);
      const contact = new CanvasTexture(mask);
      textures.push(contact);
      const occlusion = new MeshBasicMaterial({
        map: contact,
        transparent: true,
        depthWrite: false,
      });
      const plane = new PlaneGeometry(1, 1);
      materials.add(occlusion);
      geometries.add(plane);
      const feet = new InstancedMesh(plane, occlusion, piers.length * 4);
      world.add(feet);
      let index = 0;
      for (const [x, z, yaw] of piers) {
        const m = mesh(arcadeWall, skin);
        m.scale.y = 0.84;
        m.position.set(x, 0, z);
        m.rotation.y = yaw;
        m.castShadow = m.receiveShadow = true;
        m.updateMatrix();
        for (const footX of [-14.8, -5.13, 4.87, 14.7]) {
          const foot = new Object3D();
          foot.position.set(footX, 0, 0.36).applyMatrix4(m.matrix);
          foot.position.y = -0.007;
          foot.rotation.set(-Math.PI / 2, 0, yaw, "YXZ");
          foot.scale.set(3.4, 2.8, 1);
          foot.updateMatrix();
          feet.setMatrixAt(index++, foot.matrix);
        }
      }
      // Along the open elevation a low parapet leads the eye to the distant headland.
      box(skin, -15.2, 0.66, 0, 0.38, 1.32, 26).castShadow = true;
      const parapet = finish("#8d867a", 0.82);
      for (const z of [-12.2, 16.8]) {
        box(parapet, 0, 0.16, z, 39, 0.32, 0.55).receiveShadow = true;
        box(skin, 0, 0.34, z, 39, 0.04, 0.64);
      }
      // Broad roof planes frame an open court and leave a single bank of sunlight.
      for (const [x, z, w, d] of [
        [2, -11.8, 23, 3.8],
        [4, 13.5, 23, 4.6],
      ] as const) {
        box(skin, x, 3.76, z, w, 0.29, d, -0.17, ceiling).castShadow = true;
      }
    } else {
      skin.side = BackSide;
      skin.vertexColors = true;
      const radius = gallery ? 11 : 10.5;
      const sweepWall = mesh(cyclorama(radius, gallery), skin);
      sweepWall.receiveShadow = true;
      function rim(
        profile: [number, number][],
        material: Material,
        parent = world,
      ) {
        const geo = new LatheGeometry(
          profile.map(([r, y]) => new Vector2(r, y)),
          112,
        );
        material.side = DoubleSide;
        return mesh(geo, material, parent);
      }
      if (gallery) {
        // The slab sits flush with tyre contact. The rolled bronze edge drops to the gallery floor.

        const terrazzo = finish("#c0bdb3", 0.43);
        rim(
          [
            [0.001, -0.003],
            [3.61, -0.003],
            [3.65, -0.014],
            [3.67, -0.045],
          ],
          terrazzo,
        ).receiveShadow = true;
        rim(
          [
            [3.67, -0.045],
            [3.67, -0.1],
            [3.61, -0.12],
            [3.61, -0.174],
          ],
          revealMat,
        );
        sweepWall.position.y = -0.17;
        rim(
          [
            [10.92, 0.12],
            [10.72, 0.14],
            [10.72, 0.24],
            [10.96, 0.26],
          ],
          revealMat,
        );
        rim(
          [
            [10.99, 2.52],
            [10.74, 2.55],
            [10.74, 2.63],
            [10.98, 2.69],
          ],
          revealMat,
        );
        rim(
          [
            [10.97, 2.68],
            [10.97, 2.78],
          ],
          light,
        );
        // Closely spaced flutes follow two curved wall bays, leaving openings to the cove.
        const slats = new InstancedMesh(cubes, revealMat, 192);
        geometries.add(cubes);
        const t = new Object3D();
        for (let i = 0; i < 192; i++) {
          const a = (i < 96 ? -2.26 : 0.86) + (i % 96) * 0.0115;
          t.position.set(10.79 * Math.sin(a), 1.395, 10.79 * Math.cos(a));
          t.rotation.y = a + 0.17;
          t.scale.set(0.047, 2.35, 0.15);
          t.updateMatrix();
          slats.setMatrixAt(i, t.matrix);
        }
        world.add(slats);
        rim(
          [
            [5.7, 5.1],
            [6.2, 5.1],
            [6.2, 5.21],
          ],
          light,
          ceiling,
        );
      } else {
        // Narrow standing softboxes expose the far shoulder against the seamless sweep.
        for (const a of [-1.2, 1.14]) {
          const stand = new Group();
          world.add(stand);
          stand.position.set(8.1 * Math.sin(a), 0, 8.1 * Math.cos(a));
          stand.rotation.y = a;
          box(revealMat, 0, 0.63, 0, 0.042, 1.22, 0.04, 0, stand);
          box(revealMat, 0, 1.92, 0, 0.34, 2.44, 0.15, 0, stand);
          box(
            emitter(1.8, 1.89, 2.05),
            0,
            1.93,
            -0.081,
            0.255,
            2.32,
            0.015,
            0,
            stand,
          );
          box(revealMat, 0, 0.035, 0, 0.72, 0.05, 0.4, 0, stand);
        }
        // Suspended strip banks above a seamless photographic sweep.
        for (const [x, y, z, yaw] of [
          [-3.5, 5.0, 0, -0.48],
          [3.8, 5.7, -1.7, 0.42],
        ] as const) {
          box(revealMat, x, y, z, 0.65, 0.12, 6.3, yaw, ceiling);
          box(light, x, y - 0.07, z, 0.47, 0.025, 6.08, yaw, ceiling);
        }
      }
    }
    const sunlight = new DirectionalLight(
      arch ? "#ffebcf" : gallery ? "#fffaf3" : "#d8e3fa",
      arch ? 2.75 : gallery ? 1.15 : 0.44,
    );
    sunlight.position.set(arch ? -5 : 4, arch ? 4.8 : 7, arch ? -4.3 : 2.4);
    const ambient = new HemisphereLight(
      arch ? "#d3e4f7" : gallery ? "#fffdfa" : "#acbdd7",
      arch ? "#716659" : "#44434a",
      arch ? 0.6 : gallery ? 0.47 : 0.12,
    );
    const capture = new Scene();
    capture.background = sky;
    capture.add(world, sunlight, ambient);
    const cards = new Group();
    capture.add(cards);
    const flag = emitter(0.009, 0.011, 0.012);
    box(flag, 0, 0.032, 0, 48, 0.026, 48, 0, cards);
    if (arch) {
      box(emitter(1.35, 1.45, 1.55), 4, 2.5, 2, 0.18, 1.25, 5.4, 0.48, cards);
      box(
        emitter(2.2, 2.45, 2.65),
        -4,
        3.8,
        1.6,
        0.16,
        1.75,
        6.7,
        -0.36,
        cards,
      );
    } else if (gallery) {
      box(
        emitter(3.5, 3.55, 3.65),
        -4,
        3.5,
        0.8,
        0.22,
        2.45,
        6.6,
        -0.18,
        cards,
      );
      box(emitter(2.0, 1.96, 1.85), 4, 3.9, -1, 0.2, 1.9, 6, 0.46, cards);
      box(flag, 4.1, 0.88, -1, 0.25, 1.48, 7, 0.25, cards);
    } else {
      // A wide key graduates into its black flag, with a narrow opposing rim.
      for (let i = 0; i < 6; i++) {
        const l = 0.35 + 5.8 * (i / 5) ** 1.7;
        box(
          emitter(l, l * 1.02, l * 1.06),
          -3.65,
          2.18 + i * 0.23,
          0.35,
          0.08,
          0.235,
          6.2,
          -0.3,
          cards,
        );
      }
      box(emitter(7, 6.4, 5.6), 3.5, 2.25, -2.4, 0.09, 0.4, 5.3, 0.58, cards);
      box(emitter(1.2, 1.35, 1.62), 0, 2.9, 5.1, 5.2, 0.62, 0.09, 0, cards);
    }
    const generator = new PMREMGenerator(gl);
    const env = generator.fromScene(capture, 0.018, 0.05, 60, {
      size: tier === "compact" ? 128 : 256,
      position: new Vector3(0, 0.88, 0),
    });
    generator.dispose();
    scene.background = capture.background;

    scene.environment = env.texture;
    scene.environmentIntensity = arch ? 0.9 : gallery ? 0.88 : 1.04;
    if (dome) {
      scene.add(dome);
      dome.scale.multiplyScalar(scale);
      horizon.current = dome;
    }
    world.scale.setScalar(scale);
    world.position.y = vehicle.bounds.min[1];
    sunlight.position.multiplyScalar(2 * scale);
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
      far: 48 * scale,
    });
    shadow.camera.updateProjectionMatrix();
    shadow.bias = -0.00014;
    shadow.normalBias = 0.003 * scale;
    shadow.radius = arch ? 3.4 : 3;
    shadow.intensity = arch ? 0.78 : 0.89;
    const pool = new SpotLight(
      gallery ? "#fffdfa" : "#c7d8f4",
      (arch ? 0 : gallery ? 50 : 95) * scale * scale,
      0,
      0.95,
      0.94,
    );
    pool.position.set(-3 * scale, 5.4 * scale, 1.5 * scale);
    scene.add(world, sunlight, ambient, pool);
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    invalidate();
    return () => {
      roof.current = null;
      key.current = null;
      scene.remove(world, sunlight, ambient, pool);
      scene.environment = null;
      scene.background = null;
      if (dome) scene.remove(dome);
      horizon.current = null;
      scene.environmentIntensity = 1;
      pool.dispose();
      shadow.dispose();
      env.dispose();
      world.traverse((o) => {
        if (o instanceof InstancedMesh) o.dispose();
      });
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const tex of textures) tex.dispose();
    };
  }, [room, vehicle, tier, gl, scene, invalidate, images]);
  return null;
}
