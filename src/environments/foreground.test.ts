import { expect, test } from "vitest";
import {
  BoxGeometry,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
} from "three";
import { foregroundCutaway } from "./foreground";

test("fades a foreground blocker and restores its shared material as the orbit clears", () => {
  const geometry = new BoxGeometry(2, 3, 0.3);
  const material = new MeshStandardMaterial();
  const near = new Mesh(geometry, material);
  near.position.set(0, 1, 4);
  const far = new Mesh(geometry, material);
  far.position.set(0, 1, -4);
  const cutaway = foregroundCutaway([near, far], {
    min: [-1, 0, -2],
    max: [1, 1.4, 2],
  });
  const camera = new PerspectiveCamera(65, 1, 0.1, 100);
  camera.position.set(0, 1, 8);
  camera.lookAt(0.8, 0.6, 0);

  expect(cutaway.update(camera, 1 / 60, false)).toBe(true);
  expect(near.material.opacity).toBeLessThan(1);
  expect(far.material).toBe(material);
  expect(material.opacity).toBe(1);
  expect(cutaway.update(camera, 1 / 60, true)).toBe(false);
  expect(near.material.opacity).toBe(0);
  expect(near.material.depthWrite).toBe(false);

  camera.position.set(8, 1, 0);
  camera.lookAt(0, 0.6, 0);
  expect(cutaway.update(camera, 1 / 60, false)).toBe(true);
  expect(near.material.opacity).toBeGreaterThan(0);
  expect(cutaway.update(camera, 1 / 60, true)).toBe(false);
  expect(cutaway.count).toBe(0);
  expect(near.material).toBe(material);

  cutaway.dispose();
  geometry.dispose();
  material.dispose();
});
