import { expect, it, vi } from "vitest";
import { Fog, Scene, Group, type WebGLRenderer } from "three";
import { readFileSync } from "node:fs";
import catalog from "../vehicles/catalog.json";
import { parseVehicle } from "../vehicles/contract";
import { rooms } from "./catalog";
import { registerEnvironments, type Environment } from "./contract";
import { mountEnvironment } from "./lifecycle";
it("replaces a registered environment with independently prepared resources", () => {
  const scene = new Scene(),
    gl = {
      toneMappingExposure: 1.1,
      shadowMap: { autoUpdate: true },
    } as WebGLRenderer;
  const originalFog = new Fog(0xffffff, 2, 20);
  scene.fog = originalFog;
  const vehicle = parseVehicle(
    JSON.parse(readFileSync(`public${catalog[0]?.definition}`, "utf8")),
  );
  const subject = new Group();
  scene.add(subject);
  const marker = new Group(),
    dispose = vi.fn(() => {
      scene.remove(marker);
    });
  const replacement: Environment = {
    ...rooms[0],
    id: "courtyard",
    label: "Courtyard",
    preview: "/courtyard.webp",
    fog: { color: "#ccaabb", density: 0.01 },
    lighting: { ...rooms[0].lighting, exposure: 0.75 },
    build(context) {
      expect(context.vehicle).toBe(vehicle);
      expect(context.tier).toBe("compact");
      context.scene.add(marker);
      gl.shadowMap.autoUpdate = false;
      scene.environmentIntensity = 0.6;
      return { dispose };
    },
  };
  const [entry] = registerEnvironments(replacement);
  const room = mountEnvironment({
    room: entry,
    tier: "compact",
    scene,
    gl,
    vehicle,
    images: [],
  });
  expect(scene.children).toContain(marker);
  expect(gl.toneMappingExposure).toBe(0.75);
  expect(scene.fog).not.toBe(originalFog);
  room.dispose();
  expect(dispose).toHaveBeenCalledOnce();
  expect(scene.children).toEqual([subject]);
  expect(scene.fog).toBe(originalFog);
  expect(gl.toneMappingExposure).toBe(1.1);
  expect(gl.shadowMap.autoUpdate).toBe(true);
  expect(scene.environmentIntensity).toBe(1);
  expect(() => registerEnvironments(entry, entry)).toThrow("Duplicate");
});
