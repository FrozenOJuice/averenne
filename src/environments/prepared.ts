import {
  BackSide,
  CanvasTexture,
  PlaneGeometry,
  Path,
  BoxGeometry,
  BufferGeometry,
  Color,
  DirectionalLight,
  DoubleSide,
  SphereGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  InstancedMesh,
  LatheGeometry,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  MeshPhysicalMaterial,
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
import type { Environment } from "./contract";
import { polishedSurface } from "./polish";
import { acceleratedRaycast, MeshBVH } from "three-mesh-bvh";
import { pineGrove } from "./landscape";
import { galleryBays } from "./surfaces";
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
  // Radial rings carry the light pool continuously from the turntable out to the cove.
  const flatRings = [0, 2, 3.5, 5, 6.8, 7.9];
  section.unshift(...flatRings.map((r) => new Vector2(r, -0.017)));
  for (const y of [0.82, 1.18, 1.7, 2.18, 2.48, 2.8, 3.2, 3.8, 4.8, 6.5]) {
    if (y > (gallery ? 0.68 : 2)) section.push(new Vector2(radius, y));
  }
  const geo = new LatheGeometry(section, 96);
  const pos = geo.getAttribute("position");
  const colors = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    const a = Math.atan2(x, z),
      wall = Math.min(1, Math.hypot(x, z) / radius) ** 3;
    if (gallery) {
      const scallop = (0.5 + 0.5 * Math.cos(8 * a + 0.6)) ** 2;
      const sconce = Math.exp(-((y - 1.5) ** 2) / 2.8) * scallop;
      const wash =
        0.68 + wall * (0.18 + 0.46 * sconce + 0.15 * Math.cos(a + 1.8));
      colors.push(wash * 1.035, wash, wash * 0.94);
    } else {
      const key = (0.5 + 0.5 * Math.cos(a + 2.1)) ** 4;
      const wallWash = wall * key * Math.exp(-((y - 0.46) ** 2) / 1.6);
      const floorWash = Math.exp(-((x + 2.2) ** 2 / 13 + (z + 1.8) ** 2 / 23));
      const base = 0.16 + (1 - wall) * floorWash * 0.76;
      colors.push(
        base + wallWash * 0.66,
        base + wallWash * 0.91,
        base + wallWash * 1.12,
      );
    }
  }
  geo.setAttribute("color", new Float32BufferAttribute(colors, 3));
  // Keep the continuous normals, shading and UVs while allowing the upright
  // cove to fade independently of the ground plane.
  const floorIndices: number[] = [];
  const wallIndices: number[] = [];
  const indices = geo.index?.array ?? [];
  for (let i = 0; i < indices.length; i += 6) {
    const ring = (i / 6) % (section.length - 1);
    const part = ring < flatRings.length ? floorIndices : wallIndices;
    part.push(...indices.slice(i, i + 6));
  }
  geo.setIndex(floorIndices);
  const cove = new BufferGeometry();
  for (const attrib of Object.keys(geo.attributes))
    cove.setAttribute(attrib, geo.getAttribute(attrib));
  cove.setIndex(wallIndices);
  return { floor: geo, cove };
}

// A continuous poured spandrel with arched openings. Extrusion UVs use metres.
function arcade() {
  const wall = new Shape();
  wall.moveTo(-15, 4.45);
  wall.lineTo(-15, 0);
  for (const start of [-14.5, -8.5, -2.5, 3.5, 9.5]) {
    wall.lineTo(start, 0);
    wall.lineTo(start, 1.36);
    wall.bezierCurveTo(start, 2.78, start + 0.97, 3.88, start + 2.48, 3.88);
    wall.bezierCurveTo(
      start + 3.99,
      3.88,
      start + 4.96,
      2.78,
      start + 4.96,
      1.36,
    );
    wall.lineTo(start + 4.96, 0);
  }
  wall.lineTo(15, 0);
  wall.lineTo(15, 4.45);
  wall.closePath();
  const arch = new ExtrudeGeometry(wall, {
    depth: 0.75,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.033,
    bevelThickness: 0.033,
    curveSegments: 18,
  });
  const pos = arch.getAttribute("position"),
    normals = arch.getAttribute("normal"),
    uv = arch.getAttribute("uv");
  for (let i = 0; i < pos.count; i++) {
    const face = Math.abs(normals.getZ(i)) > 0.62;
    uv.setXY(
      i,
      face ? pos.getX(i) * 0.9 : pos.getZ(i) * 1.7,
      pos.getY(i) * 0.93,
    );
  }
  return arch;
}

export function prepareRoom(
  form: "arcade" | "rotunda" | "sweep",
): Environment["build"] {
  return ({ room, vehicle, tier, gl, scene, images, reflection, detail }) => {
    const textureFiltering = Math.min(
      detail ? (tier === "standard" ? 16 : 8) : 4,
      gl.capabilities.getMaxAnisotropy(),
    );
    const arch = form === "arcade",
      gallery = form === "rotunda";
    const scale = Math.max(
      Math.max(...vehicle.dimensions) / room.placement.referenceLength,
      ...vehicle.cameras.map(
        (c) =>
          new Vector3(...c.eye).distanceTo(new Vector3(...c.target)) /
          room.placement.referenceDistance,
      ),
    );
    const world = new Group(),
      ceiling = new Group();
    const geometries = new Set<BufferGeometry>(),
      materials = new Set<Material>(),
      textures: Texture[] = [];
    const foreground: Mesh[] = [];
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
      arch ? "#d6c5aa" : gallery ? "#c9c5bc" : "#11161d",
      arch ? 0.82 : gallery ? 0.76 : 0.68,
    );
    const revealMat = finish(gallery ? "#827966" : "#25272a", 0.39, 0.52);
    const light = emitter(
      gallery ? 3.6 : 5.2,
      gallery ? 3.48 : 5.25,
      gallery ? 3.25 : 5.5,
    );
    const sky = new Color(room.lighting.sky);
    let dome: Mesh | undefined;
    let animateWater: ((elapsed: number) => void) | undefined;
    let waterTime = 0,
      waterTick = 0;
    world.add(ceiling);

    ceiling.userData.cutawayHeight =
      vehicle.bounds.min[1] + (arch ? 4.3 : 5.1) * scale;
    if (arch && images) {
      const floor = finish("#e1d7c5", 0.38);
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
      dome.rotation.y = 1.55;
      dome.position.y = -6.4;
      dome.renderOrder = -10;

      const cast = new Texture(images[1]);
      cast.colorSpace = SRGBColorSpace;
      cast.wrapS = cast.wrapT = RepeatWrapping;
      cast.repeat.set(0.28, 0.38);
      cast.anisotropy = textureFiltering;
      cast.needsUpdate = true;
      skin.map = cast;
      skin.bumpMap = cast;
      skin.bumpScale = 0.011;
      const slab = new Texture(images[2]);
      slab.colorSpace = SRGBColorSpace;
      slab.wrapS = slab.wrapT = RepeatWrapping;
      slab.anisotropy = cast.anisotropy;
      slab.repeat.set(7, 10);
      slab.rotation = Math.PI / 2;
      slab.needsUpdate = true;
      floor.map = slab;
      floor.bumpMap = slab;
      floor.bumpScale = 0.003;
      const needles = new Texture(images[3]);
      needles.colorSpace = SRGBColorSpace;
      needles.anisotropy = textureFiltering;
      needles.needsUpdate = true;
      textures.push(needles);
      const planting = mesh(
        pineGrove([
          [-14, 0, -14, 7.3],
          [-6, 0, -16, 6.2],
          [8, 0, -18, 5.9],
          [-17, 0, 3, 6.2],
          [11, 0, 16, 7.1],
          [17, 0, 5, 6.1],
        ]),
        new MeshStandardMaterial({
          vertexColors: true,
          map: needles,
          alphaTest: 0.32,
          side: DoubleSide,
          roughness: 0.9,
        }),
      );
      planting.castShadow = planting.receiveShadow = true;
      planting.geometry.boundsTree = new MeshBVH(planting.geometry);
      planting.raycast = acceleratedRaycast;
      foreground.push(planting);
      backdrop.color.set("#e1e7e9");
      textures.push(panorama, cast, slab);
      const facing = slab.clone();
      facing.rotation = 0;
      facing.repeat.set(0.27, 0.32);
      facing.needsUpdate = true;
      textures.push(facing);
      skin.map = skin.bumpMap = facing;
      skin.roughness = 0.57;
      const arcadeWall = arcade();
      const piers = [
        [2.0, -9.2, -0.23],
        [-0.4, 11.6, 2.98],
        [-11.25, 0, Math.PI / 2],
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
      const feet = new InstancedMesh(plane, occlusion, piers.length * 6);
      world.add(feet);
      let index = 0;
      for (const [x, z, yaw] of piers) {
        const m = mesh(arcadeWall, skin);
        foreground.push(m);
        m.scale.set(0.9, 0.93, 1.7);
        m.position.set(x, 0, z);
        m.rotation.y = yaw;
        m.castShadow = m.receiveShadow = true;
        m.updateMatrix();
        for (const footX of [-14.75, -9.02, -3.02, 2.98, 8.98, 14.73]) {
          const foot = new Object3D();
          foot.position.set(footX, 0, 0.36).applyMatrix4(m.matrix);
          foot.position.y = -0.007;
          foot.rotation.set(-Math.PI / 2, 0, yaw, "YXZ");
          foot.scale.set(3.4, 2.8, 1);
          foot.updateMatrix();
          feet.setMatrixAt(index++, foot.matrix);
        }
      }
      // Honed coping above the distant court. The west arcade carries the cantilever roots.
      const parapet = finish("#bab4a5", 0.76);
      parapet.bumpMap = cast;
      parapet.bumpScale = 0.006;
      for (const z of [-12.2, 16.8]) {
        const rail = box(parapet, 0, 0.17, z, 39, 0.34, 0.6);
        rail.receiveShadow = true;
        foreground.push(rail);
      }
      // An inset reflecting channel runs the length of the loggia. Its water sits
      // below the coping; a low-amplitude stationary ripple breaks up the reflections.
      const coping = new Shape();
      coping.moveTo(-1.17, -8.8);
      coping.lineTo(1.17, -8.8);
      coping.lineTo(1.17, 8.8);
      coping.lineTo(-1.17, 8.8);
      coping.closePath();
      const opening = new Path();
      opening.moveTo(-1.04, -8.66);
      opening.lineTo(-1.04, 8.66);
      opening.lineTo(1.04, 8.66);
      opening.lineTo(1.04, -8.66);
      opening.closePath();
      coping.holes.push(opening);
      const rim = mesh(
        new ExtrudeGeometry(coping, {
          depth: 0.11,
          bevelThickness: 0.015,
          bevelSize: 0.012,
          bevelSegments: 1,
        }).rotateX(-Math.PI / 2),
        parapet,
      );
      rim.position.set(-6.15, -0.016, 0);
      rim.receiveShadow = true;
      rim.scale.x = 1.45;
      const water = new MeshPhysicalMaterial({
        color: "#45625e",
        transparent: true,
        opacity: 0.88,
        metalness: 0.16,
        roughness: 0.09,
        ior: 1.333,
        clearcoat: 0.86,
        clearcoatRoughness: 0.075,
      });
      const basin = mesh(
        new PlaneGeometry(2.11, 17.37, 14, 74).rotateX(-Math.PI / 2),
        water,
      );
      const ripples = basin.geometry.getAttribute("position");
      animateWater = (elapsed) => {
        for (let i = 0; i < ripples.count; i++) {
          const x = ripples.getX(i),
            z = ripples.getZ(i);
          ripples.setY(
            i,
            0.0018 * Math.sin(z * 4.5 + x * 5.0 + elapsed * 0.8) +
              0.0014 * Math.sin(z * 7.2 - x * 3.0 - elapsed * 0.55),
          );
        }
        ripples.needsUpdate = true;
        basin.geometry.computeVertexNormals();
      };
      animateWater(0);
      basin.scale.x = 1.45;
      basin.position.set(-6.15, 0.062, 0);
      basin.receiveShadow = true;
      // Broad roof planes frame an open court and leave a single bank of sunlight.
      for (const [x, z, w, d] of [
        [2, -9.95, 25, 3.3],
        [0.8, 12.0, 25, 3.4],
      ] as const) {
        box(skin, x, 4.2, z, w, 0.25, d, -0.19, ceiling).castShadow = true;
      }
      // Deep fins cross the west loggia; their shadows traverse the court at low sun.
      const rafters = new InstancedMesh(cubes, finish("#ab9781", 0.68), 9);
      const beam = new Object3D();
      for (let i = 0; i < 9; i++) {
        beam.position.set(-7.3, 4.02, -9.4 + 2.34 * i);
        beam.rotation.y = -0.19;
        beam.scale.set(7.6, 0.26, 0.21);
        beam.updateMatrix();
        rafters.setMatrixAt(i, beam.matrix);
      }
      rafters.castShadow = rafters.receiveShadow = true;
      ceiling.add(rafters);
      box(
        parapet,
        -3.66,
        4.05,
        -0.05,
        0.26,
        0.38,
        19.9,
        0,
        ceiling,
      ).castShadow = true;
    } else {
      skin.side = BackSide;
      skin.vertexColors = true;
      const radius = gallery ? 11 : 10.5;
      const sweepSkin = gallery
        ? skin
        : new MeshPhysicalMaterial({
            color: "#171c24",
            roughness: 0.8,
            specularIntensity: 0.26,
            ior: 1.36,
            side: BackSide,
            vertexColors: true,
          });
      if (!gallery) {
        // Indirect light from the side banks crosses the sweep at floor level.
        sweepSkin.onBeforeCompile = (shader) => {
          shader.fragmentShader = shader.fragmentShader.replace(
            "#include <emissivemap_fragment>",
            `#include <emissivemap_fragment>
             totalEmissiveRadiance += vColor.rgb * vec3(0.032,0.037,0.044);`,
          );
        };
      }
      const sweep = cyclorama(radius, gallery);
      const sweepFloor = mesh(sweep.floor, sweepSkin);
      const sweepWall = mesh(sweep.cove, sweepSkin);
      for (const surface of [sweepFloor, sweepWall])
        surface.receiveShadow = true;
      foreground.push(sweepWall);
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

        const terrazzo = finish("#e2d7c6", 0.31);
        const aggregate = new Texture(images[0]);
        aggregate.colorSpace = SRGBColorSpace;
        aggregate.wrapS = aggregate.wrapT = RepeatWrapping;
        aggregate.needsUpdate = true;
        aggregate.anisotropy = textureFiltering;
        textures.push(aggregate);
        const outerFloor = finish("#b7ac9b", 0.42);
        outerFloor.map = aggregate;
        outerFloor.side = BackSide;
        outerFloor.vertexColors = true;
        sweepFloor.material = outerFloor;
        const apron = sweepFloor.geometry.getAttribute("position"),
          apronUV = sweepFloor.geometry.getAttribute("uv");
        for (let i = 0; i < apron.count; i++)
          apronUV.setXY(i, apron.getX(i) / 3.8, apron.getZ(i) / 3.8);
        terrazzo.map = aggregate;
        terrazzo.bumpMap = aggregate;
        terrazzo.bumpScale = 0.0014;
        const dais = rim(
          [
            [0.001, -0.003],
            [3.61, -0.003],
            [3.65, -0.014],
            [3.67, -0.045],
          ],
          terrazzo,
        );
        dais.receiveShadow = true;
        const paving = dais.geometry.getAttribute("position");
        const pavingUV = dais.geometry.getAttribute("uv");
        for (let i = 0; i < paving.count; i++)
          pavingUV.setXY(i, paving.getX(i) / 3.2, paving.getZ(i) / 3.2);
        rim(
          [
            [3.67, -0.045],
            [3.67, -0.1],
            [3.61, -0.12],
            [3.61, -0.174],
          ],
          revealMat,
        );
        rim(
          [
            [3.612, -0.123],
            [3.612, -0.139],
          ],
          emitter(2.6, 1.45, 0.61),
        );
        sweepWall.position.y = -0.17;
        sweepFloor.position.y = -0.17;
        foreground.push(
          rim(
            [
              [10.92, 0.085],
              [10.21, 0.115],
              [10.21, 0.164],
              [10.89, 0.19],
            ],
            revealMat,
          ),
        );
        foreground.push(
          rim(
            [
              [10.99, 2.52],
              [10.19, 2.57],
              [10.19, 2.63],
              [10.98, 2.69],
            ],
            revealMat,
          ),
        );
        foreground.push(
          rim(
            [
              [10.97, 2.68],
              [10.97, 2.78],
            ],
            light,
          ),
        );
        foreground.push(
          mesh(
            galleryBays(),
            new MeshBasicMaterial({
              map: aggregate,
              vertexColors: true,
              side: DoubleSide,
            }),
          ),
        );
        // Recessed battens soften the return from each lit bay to the plaster drum.
        const ribs = finish("#857864", 0.46, 0.34);
        const slats = new InstancedMesh(cubes, ribs, 108);
        geometries.add(cubes);
        const t = new Object3D();
        let j = 0;
        for (const center of [-2.6, -0.4, 1.64])
          for (const side of [-1, 1])
            for (let i = 0; i < 18; i++) {
              const a = center + side * (0.67 + i * 0.009);
              t.position.set(10.65 * Math.sin(a), 1.38, 10.65 * Math.cos(a));
              t.rotation.y = a + side * 0.18;
              t.scale.set(0.033, 2.29, 0.14);
              t.updateMatrix();
              slats.setMatrixAt(j++, t.matrix);
            }
        const flutes = new InstancedMesh(cubes, ribs, 25);
        for (let i = 0; i < flutes.count; i++) {
          const a = -2.91 + i * 0.009;
          t.position.set(10.31 * Math.sin(a), 1.45, 10.31 * Math.cos(a));
          t.rotation.y = a + 0.2;
          t.scale.set(0.055, 2.65, 0.17);
          t.updateMatrix();
          flutes.setMatrixAt(i, t.matrix);
        }
        world.add(flutes);
        foreground.push(flutes);
        world.add(slats);
        foreground.push(slats);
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
        // Suspended strip banks keep the sweep clear behind either three-quarter view.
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
      room.lighting.key,
      room.lighting.power,
    );
    sunlight.position.set(
      arch ? -5.5 : 4.2,
      arch ? 6.5 : 5.8,
      arch ? -2.8 : 3.1,
    );
    const ambient = new HemisphereLight(
      arch ? "#d3e4f7" : gallery ? "#fffdfa" : "#acbdd7",
      arch ? "#716659" : "#44434a",
      arch ? 0.42 : gallery ? 0.42 : 0.15,
    );
    function prepareReflection() {
      if (reflection) {
        const texture = reflection();
        return { texture, dispose: () => texture.dispose() };
      }
      const capture = new Scene();
      capture.background = sky;
      capture.add(world, sunlight, ambient);
      const cards = new Group();
      capture.add(cards);
      const flag = emitter(0.016, 0.019, 0.023);
      box(flag, 0, 0.032, 0, 48, 0.026, 48, 0, cards);
      // Grade the fabric in linear light. The long edge describes a shoulder line;
      // the feathered end fades across curved panels as the observer moves.
      function bank(
        position: [number, number, number],
        width: number,
        height: number,
        roll: number,
        tint: [number, number, number],
        spread: number,
      ) {
        const g = new PlaneGeometry(width, height, 12, 8);
        const uv = g.getAttribute("uv"),
          radiance = [];
        for (let i = 0; i < uv.count; i++) {
          const u = uv.getX(i),
            v = uv.getY(i);
          const edge = Math.min(1, Math.min(u, 1 - u) * 8);
          const diffusion =
            edge * (0.06 + 0.94 * Math.sin(Math.PI * v) ** spread);
          radiance.push(
            tint[0] * diffusion,
            tint[1] * diffusion,
            tint[2] * diffusion,
          );
        }
        g.setAttribute("color", new Float32BufferAttribute(radiance, 3));
        const card = mesh(
          g,
          new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }),
          cards,
        );
        card.position.set(...position);
        card.lookAt(0, 0.7, 0);
        card.rotateZ(roll);
      }
      if (arch) {
        bank([-4, 2.7, 1.3], 7.6, 1.3, -0.08, [3.8, 4.35, 4.8], 0.65);
        bank([3.7, 2.45, -2.2], 6.8, 1.05, 0.16, [2.95, 2.64, 2.15], 0.65);
        bank([0, 1.0, 6.2], 4.8, 0.58, -0.1, [0.96, 1.1, 1.23], 0.8);
      } else if (gallery) {
        bank([-3.8, 3.6, 1.4], 8.8, 2.0, -0.13, [5.2, 5.0, 4.65], 0.7);
        bank([3.8, 2.1, -1.6], 7.4, 0.95, 0.08, [3.15, 3.43, 3.7], 0.7);
        bank([0.6, 1.5, 6.2], 3.7, 1.05, 0.14, [1.65, 1.62, 1.51], 1);
        bank([4.4, 1.2, 2.0], 4.4, 0.48, -0.13, [2.4, 2.45, 2.5], 0.9);
        box(flag, 2.9, 0.63, -1, 0.16, 1.0, 6.8, 0.23, cards);
      } else {
        bank([-3.6, 3.2, 0.6], 8.3, 1.45, -0.19, [6.4, 7.1, 7.8], 1.35);
        bank([-3.3, 1.85, -5.0], 7.6, 0.67, 0.17, [6.0, 6.5, 7.2], 0.78);
        bank([3.6, 2.3, -2.5], 6.5, 0.72, 0.26, [6.4, 5.35, 4.2], 0.85);
        bank([1.2, 1.9, 5.5], 4.3, 0.8, -0.12, [2.2, 2.6, 3.1], 1.7);
        bank([0.6, 2.2, -5.8], 3.3, 0.54, -0.08, [2.8, 3.4, 3.9], 1.2);
      }
      if (arch) bank([1.8, 5.2, 0.4], 6.2, 1.05, 0.37, [3.1, 3.2, 3.2], 0.8);
      if (gallery)
        bank([-0.8, 5.6, -0.8], 6.3, 1.6, -0.38, [3.4, 3.5, 3.55], 0.8);
      if (!arch && !gallery)
        bank([2.8, 4.8, 1.4], 6.8, 0.48, -0.4, [4.9, 4.7, 4.4], 0.8);
      const generator = new PMREMGenerator(gl);
      const env = generator.fromScene(capture, 0.009, 0.05, 60, {
        size: room.tiers[tier].reflectionSize,
        position: new Vector3(0, 0.88, 0),
      });
      generator.dispose();
      // The probe now owns the lighting result. Retire its private flags and
      // fabric panels immediately; the box geometry still serves the visible room.
      cards.traverse((card) => {
        if (!(card instanceof Mesh)) return;
        if (card.geometry !== cubes && geometries.delete(card.geometry))
          card.geometry.dispose();
        if (materials.delete(card.material)) card.material.dispose();
      });
      cards.clear();
      return env;
    }
    const env = prepareReflection();
    const polished =
      arch || gallery ? polishedSurface(arch, tier === "compact") : undefined;
    if (polished) world.add(polished.mirror);
    scene.background = sky;

    scene.environment = env.texture;
    scene.environmentIntensity = room.lighting.reflection;
    if (dome) {
      scene.add(dome);
      dome.scale.multiplyScalar(scale);
    }
    world.scale.setScalar(scale);
    world.position.y = vehicle.bounds.min[1];
    sunlight.position.multiplyScalar(2 * scale);
    const restX = sunlight.position.x;
    let sweep = 0;
    sunlight.castShadow = true;
    const shadow = sunlight.shadow;
    shadow.mapSize.setScalar(room.tiers[tier].shadowSize);
    Object.assign(shadow.camera, {
      left: -9 * scale,
      right: 9 * scale,
      top: 9 * scale,
      bottom: -9 * scale,
      near: 0.1 * scale,
      far: 48 * scale,
    });
    shadow.camera.updateProjectionMatrix();
    shadow.bias = -0.00014;
    shadow.normalBias = 0.003 * scale;
    shadow.radius = room.shadows.radius;
    shadow.intensity = room.shadows.strength;
    const pool = new SpotLight(
      gallery ? "#fffdfa" : "#c7d8f4",
      (arch ? 0 : gallery ? 43 : 54) * scale * scale,
      0,
      0.95,
      0.94,
    );
    pool.position.set(-3 * scale, 5.4 * scale, 1.5 * scale);
    scene.add(world, sunlight, ambient, pool);
    foreground.push(
      ...ceiling.children.filter((object) => object instanceof Mesh),
    );
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    return {
      foreground,
      frame(camera, dt, reveal) {
        polished?.frame(dt);
        if (dome) {
          dome.position.copy(camera.position);
          dome.position.y -= 6.4 * scale;
        }
        waterTime += Math.min(dt, 0.1);
        if (animateWater && waterTime - waterTick > 0.1) {
          animateWater(waterTime);
          waterTick = waterTime;
        }
        ceiling.visible = camera.position.y < ceiling.userData.cutawayHeight;
        if (!reveal && !sweep) return;
        sweep = reveal ? Math.min(1, sweep + Math.min(dt, 0.1) / 1.75) : 0;
        sunlight.position.x = restX * (reveal ? 0.6 + 0.4 * sweep : 1);
        gl.shadowMap.needsUpdate = true;
      },
      dispose() {
        scene.remove(world, sunlight, ambient, pool);
        scene.environment = null;
        scene.background = null;
        if (dome) scene.remove(dome);

        scene.environmentIntensity = 1;
        polished?.dispose();
        pool.dispose();
        shadow.dispose();
        env.dispose();
        world.traverse((o) => {
          if (o instanceof InstancedMesh) o.dispose();
        });
        for (const g of geometries) g.dispose();
        for (const m of materials) m.dispose();
        for (const tex of textures) tex.dispose();
      },
    };
  };
}
