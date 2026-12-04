import {
  MathUtils,
  Matrix4,
  Raycaster,
  Vector3,
  type Camera,
  type Intersection,
  type Material,
  type Mesh,
} from "three";
import type { Vehicle } from "../vehicles/contract";

// Sample across the authored vehicle volume. Testing the car directly keeps
// this independent of the orbit target, which can be moved by panning.
export function foregroundCutaway(
  meshes: readonly Mesh[],
  bounds: Vehicle["bounds"],
) {
  const surfaces = meshes.flatMap((mesh) =>
    Array.isArray(mesh.material)
      ? []
      : [
          {
            mesh,
            original: mesh.material,
            faded: null as Material | null,
            amount: 0,
            blocked: false,
          },
        ],
  );
  for (const surface of surfaces) surface.mesh.updateWorldMatrix(true, false);
  const points: Vector3[] = [];
  const min = new Vector3(...bounds.min);
  const span = new Vector3(...bounds.max).sub(min);
  for (const z of [0.08, 0.5, 0.92]) {
    for (const [x, y] of [
      [0.5, 0.83],
      [0.15, 0.49],
      [0.5, 0.49],
      [0.85, 0.49],
      [0.5, 0.18],
    ] as const) {
      points.push(new Vector3(x, y, z).multiply(span).add(min));
    }
  }
  const ray = new Raycaster();
  const hits: Intersection[] = [];
  const projected = new Vector3();
  const view = new Matrix4();
  const projection = new Matrix4();
  let count = 0;

  return {
    get count() {
      return count;
    },
    update(camera: Camera, dt: number, reduced: boolean) {
      camera.updateWorldMatrix(true, false);
      if (
        !view.equals(camera.matrixWorld) ||
        !projection.equals(camera.projectionMatrix)
      ) {
        view.copy(camera.matrixWorld);
        projection.copy(camera.projectionMatrix);
        ray.ray.origin.setFromMatrixPosition(view);
        ray.near = 0;
        for (const surface of surfaces) surface.blocked = false;
        for (const point of points) {
          projected.copy(point).project(camera);
          if (
            Math.abs(projected.x) > 1 ||
            Math.abs(projected.y) > 1 ||
            Math.abs(projected.z) > 1
          )
            continue;
          const direction = ray.ray.direction.copy(point).sub(ray.ray.origin);
          ray.far = direction.length();
          if (ray.far === 0) continue;
          direction.multiplyScalar(1 / ray.far);
          for (const surface of surfaces) {
            if (
              surface.blocked ||
              !surface.mesh.visible ||
              surface.mesh.parent?.visible === false
            )
              continue;
            hits.length = 0;
            ray.intersectObject(surface.mesh, false, hits);
            surface.blocked = hits.length > 0;
          }
        }
      }

      count = 0;
      let moving = false;
      for (const surface of surfaces) {
        const goal = surface.blocked ? 1 : 0;
        const step = MathUtils.damp(
          surface.amount,
          goal,
          goal ? 24 : 13,
          Math.min(dt, 1 / 30),
        );
        surface.amount = reduced || Math.abs(step - goal) < 0.007 ? goal : step;
        moving ||= surface.amount !== goal;
        if (!surface.amount) {
          surface.mesh.material = surface.original;
          continue;
        }
        count++;
        if (!surface.faded) {
          surface.faded = surface.original.clone();
          surface.faded.onBeforeCompile = surface.original.onBeforeCompile;
          surface.faded.customProgramCacheKey =
            surface.original.customProgramCacheKey;
          surface.faded.transparent = true;
          surface.faded.depthWrite = false;
        }
        surface.faded.opacity = surface.original.opacity * (1 - surface.amount);
        surface.mesh.material = surface.faded;
      }
      return moving;
    },
    dispose() {
      for (const { mesh, original, faded } of surfaces) {
        mesh.material = original;
        faded?.dispose();
      }
    },
  };
}
