import {
  BoxGeometry,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PMREMGenerator,
  RepeatWrapping,
  Scene,
  SRGBColorSpace,
  Texture,
} from "three";
import type { Environment } from "./contract";

export function freightCourt(version: 1 | 2): Environment {
  const annex = version === 2;
  const preview = `/audit-fixture/court-${version}-compact.png`;
  return {
    id: "freight_court",
    label: annex ? "Freight Annex" : "Freight Court",
    fixture: true,
    version,
    preview,
    camera: {
      minDistance: annex ? 0.52 : 0.46,
      maxDistance: annex ? 2.0 : 2.85,
      polarLimit: 1.51,
    },
    placement: { referenceLength: 3.0, referenceDistance: annex ? 7 : 6 },
    lighting: {
      sky: annex ? "#d5ae8d" : "#9bb1c2",
      key: annex ? "#ffdab4" : "#eaf2ff",
      power: 2.5,
      reflection: annex ? 0.93 : 0.78,
      exposure: annex ? 0.88 : 1.08,
    },
    fog: { color: annex ? "#c59c7c" : "#adc2d1", density: 0.013 },
    shadows: { radius: 2, strength: 0.68 },
    tiers: {
      standard: {
        images: [`/audit-fixture/court-${version}-standard.png`],
        reflectionSize: 128,
        shadowSize: 1024,
      },
      compact: { images: [preview], reflectionSize: 64, shadowSize: 512 },
    },
    build({ scene, gl, images, vehicle, tier, room }) {
      const world = new Group();
      const scale =
        Math.max(...vehicle.dimensions) / room.placement.referenceLength;
      world.position.y = vehicle.bounds.min[1];
      world.scale.setScalar(scale);
      const tile = new Texture(images[0]);
      tile.wrapS = tile.wrapT = RepeatWrapping;
      tile.repeat.set(5, annex ? 4 : 7);
      tile.colorSpace = SRGBColorSpace;
      tile.needsUpdate = true;
      const box = new BoxGeometry();
      const floor = new MeshStandardMaterial({ map: tile, roughness: 0.53 });
      const wall = new MeshStandardMaterial({
        color: annex ? "#a15239" : "#59637a",
        roughness: 0.76,
      });
      function block(
        material: MeshStandardMaterial,
        x: number,
        y: number,
        z: number,
        w: number,
        h: number,
        d: number,
      ) {
        const item = new Mesh(box, material);
        item.position.set(x, y, z);
        item.scale.set(w, h, d);
        item.receiveShadow = true;
        world.add(item);
        return item;
      }
      block(floor, 0, -0.12, 0, 36, 0.22, 30);
      const screen = block(
        wall,
        annex ? 2.9 : -3.4,
        1.5,
        -3.7,
        annex ? 7.2 : 11,
        3,
        0.26,
      );
      const pier = block(wall, 3.1, 1.1, 2.6, 0.24, 2.2, 0.65);
      screen.castShadow = pier.castShadow = true;
      const ambient = new HemisphereLight(room.lighting.sky, "#54515a", 2.1);
      const key = new DirectionalLight(room.lighting.key, room.lighting.power);
      key.position.set(4 * scale, 7 * scale, -3 * scale);
      key.castShadow = true;
      key.shadow.mapSize.setScalar(room.tiers[tier].shadowSize);
      key.shadow.radius = room.shadows.radius;
      key.shadow.intensity = room.shadows.strength;
      Object.assign(key.shadow.camera, {
        left: -7 * scale,
        right: 7 * scale,
        top: 7 * scale,
        bottom: -7 * scale,
      });
      key.shadow.camera.updateProjectionMatrix();
      const probe = new Scene();
      probe.background = new Color(room.lighting.sky);
      probe.add(world, key, ambient);
      const generator = new PMREMGenerator(gl);
      const reflection = generator.fromScene(probe, 0.06, 0.1, 60, {
        size: room.tiers[tier].reflectionSize,
      });
      generator.dispose();
      scene.add(world, key, ambient);
      scene.background = probe.background;
      scene.environment = reflection.texture;
      scene.environmentIntensity = room.lighting.reflection;
      gl.shadowMap.autoUpdate = false;
      gl.shadowMap.needsUpdate = true;
      return {
        foreground: [screen, pier],
        dispose() {
          scene.remove(world, key, ambient);
          scene.environment = null;
          reflection.dispose();
          key.shadow.dispose();
          box.dispose();
          floor.dispose();
          wall.dispose();
          tile.dispose();
        },
      };
    },
  };
}
