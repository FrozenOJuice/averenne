import { MathUtils, PerspectiveCamera, Spherical, Vector3 } from "three";
import type { Vehicle, View } from "../vehicles/contract";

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
