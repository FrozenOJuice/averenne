import {
  Box2,
  MathUtils,
  PerspectiveCamera,
  Spherical,
  Vector2,
  Vector3,
} from "three";
import type { FrameWindow, Vehicle, View } from "../vehicles/contract";

export function projectBounds(
  bounds: Vehicle["bounds"],
  camera: PerspectiveCamera,
) {
  const screen = new Box2();
  const corner = new Vector3();
  for (const x of [bounds.min[0], bounds.max[0]])
    for (const y of [bounds.min[1], bounds.max[1]])
      for (const z of [bounds.min[2], bounds.max[2]]) {
        corner.set(x, y, z).project(camera);
        screen.expandByPoint(
          new Vector2((1 + corner.x) / 2, (1 - corner.y) / 2),
        );
      }
  return screen;
}

export function fitPhotoWindow(
  frame: FrameWindow,
  bounds: Box2,
  scale: number,
) {
  const { min, max } = bounds;
  // Leave even breathing room around the projected silhouette, including mirrors.
  const zoom = Math.min(
    scale,
    (0.92 * frame.width) / (max.x - min.x),
    (0.92 * frame.height) / (max.y - min.y),
  );
  return {
    x: frame.x - ((min.x + max.x - 1) * zoom) / 2,
    y: frame.y - ((min.y + max.y - 1) * zoom) / 2,
    scale: zoom,
  };
}

// 36 mm horizontal sensor at the native 16:10 review aspect. Preserve the composition
// on wider stages and retreat on narrow ones until all eight bounds corners fit.
export function frameVehicle(v: Vehicle, view: View, aspect: number) {
  const target = new Vector3(...view.target);
  const eye = new Vector3(...view.eye);
  const dir = eye.clone().sub(target).normalize();
  const fov = 2 * Math.atan(36 / (2 * view.focalLength * 1.6));
  const camera = new PerspectiveCamera(MathUtils.radToDeg(fov), aspect);
  camera.position.copy(eye);
  camera.lookAt(target);
  const inv = camera.quaternion.clone().invert();
  let distance = eye.distanceTo(target);
  for (const x of [v.bounds.min[0], v.bounds.max[0]])
    for (const y of [v.bounds.min[1], v.bounds.max[1]])
      for (const z of [v.bounds.min[2], v.bounds.max[2]]) {
        const p = new Vector3(x, y, z).sub(target).applyQuaternion(inv);
        const half = Math.tan(fov / 2);
        distance = Math.max(
          distance,
          p.z + Math.abs(p.x) / (half * aspect),
          p.z + Math.abs(p.y) / (half * 0.94),
        );
      }
  return {
    target,
    offset: new Spherical().setFromVector3(dir.multiplyScalar(distance)),
    fov: camera.fov,
  };
}
