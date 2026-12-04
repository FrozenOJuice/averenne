import { Box3, Mesh, Raycaster, Vector3, type Object3D } from "three";
import type { FrameWindow, Vehicle, View } from "../vehicles/contract";
import type { Target } from "./state";

export function assemblyDisplacement(
  vehicle: Vehicle,
  nodes: Map<string, Object3D>,
  part: Object3D,
  amount: number,
) {
  const delta = new Vector3();
  for (let node: Object3D | null = part; node; node = node.parent) {
    const joint = vehicle.assemblies.find(
      (a) => nodes.get(a.component) === node,
    );
    if (joint) delta.addScaledVector(new Vector3(...joint.translation), amount);
  }
  return delta;
}

export function componentView(
  vehicle: Vehicle,
  target: Target,
  bounds: Box3,
  aspect: number,
  window: FrameWindow | undefined,
  displacement: Vector3,
): View {
  const center = bounds.getCenter(new Vector3());
  const detail = [
    ...(vehicle.detailViews ?? []),
    ...(vehicle.studio?.views ?? []),
    ...(vehicle.guide?.views ?? []),
  ].find((v) => v.id === target.view);
  if (target.interior && detail) {
    // Cabin viewpoints are surveyed inside the shell. Follow the separated cockpit.
    return {
      ...detail,
      id: "inspection_focus",
      label: target.label,
      window,
      target: bounds
        .clampPoint(
          new Vector3(...detail.target).add(displacement),
          new Vector3(),
        )
        .toArray(),
      eye: new Vector3(...detail.eye).add(displacement).toArray(),
    };
  }
  const rest = center.clone().sub(displacement);
  const vehicleBox = new Box3(
    new Vector3(...vehicle.bounds.min),
    new Vector3(...vehicle.bounds.max),
  );
  const local = vehicleBox
    .getParameter(rest, new Vector3())
    .multiplyScalar(2)
    .subScalar(1);
  const direction = new Vector3();
  if (target.direction) direction.fromArray(target.direction);
  else if (Math.abs(local.x) > 0.48)
    direction.set(Math.sign(local.x), 0.22, local.z * 0.28);
  else if (Math.abs(local.z) > 0.32)
    direction.set(0.24, 0.28, Math.sign(local.z));
  else direction.set(1, target.interior ? 1.2 : 0.65, 0.65);
  direction.normalize();
  const right = new Vector3(0, 1, 0).cross(direction).normalize();
  const up = direction.clone().cross(right);
  const focalLength = 33;
  const halfY = 18 / (focalLength * Math.max(0.82, aspect));
  const halfX = halfY * aspect;
  const margin = 0.78;
  let distance = Math.max(...vehicle.dimensions) * 0.095;
  for (const x of [bounds.min.x, bounds.max.x])
    for (const y of [bounds.min.y, bounds.max.y])
      for (const z of [bounds.min.z, bounds.max.z]) {
        const p = new Vector3(x, y, z).sub(center);
        distance = Math.max(
          distance,
          p.dot(direction) +
            Math.max(
              Math.abs(p.dot(right)) / (halfX * (window?.width ?? 1) * margin),
              Math.abs(p.dot(up)) / (halfY * (window?.height ?? 1) * margin),
            ),
        );
      }
  return {
    id: "inspection_focus",
    label: target.label,
    detail: true,
    focalLength,
    target: center.toArray(),
    eye: center.clone().addScaledVector(direction, distance).toArray(),
    window,
  };
}

/** Try nearby sight lines for a fitted part before offering manual isolation. */
export function visibleComponentView(
  view: View,
  part: Object3D,
  model: Object3D,
  vehicle: Vehicle,
): View {
  const members: Mesh[] = [];
  const visible: Mesh[] = [];
  model.traverseVisible((node) => {
    if (node instanceof Mesh) visible.push(node);
  });
  part.traverseVisible((node) => {
    if (node instanceof Mesh && visible.includes(node)) members.push(node);
  });
  if (!members.length) return view;

  const ray = new Raycaster();
  ray.firstHitOnly = true;
  const probes: Vector3[] = [];
  for (let i = 0; i < 12; i++) {
    const mesh = members[Math.floor(((i + 0.5) * members.length) / 12)];
    if (!mesh) continue;
    const positions = mesh.geometry.getAttribute("position");
    const vertex = Math.floor(((i * 0.381966 + 0.17) % 1) * positions.count);
    probes.push(
      mesh.localToWorld(new Vector3().fromBufferAttribute(positions, vertex)),
    );
  }
  function sightLines(eye: Vector3) {
    ray.ray.origin.copy(eye);
    let exposed = 0;
    for (const point of probes) {
      ray.ray.direction.copy(point).sub(eye).normalize();
      const hit = ray.intersectObjects(visible, false).find((entry) => {
        if (!(entry.object instanceof Mesh)) return false;
        const mat = Array.isArray(entry.object.material)
          ? entry.object.material[entry.face?.materialIndex ?? 0]
          : entry.object.material;
        return mat && (!mat.transparent || mat.opacity > 0.2);
      });
      if (hit && members.includes(hit.object as Mesh)) exposed++;
    }
    return exposed;
  }

  const eye = new Vector3(...view.eye);
  const target = new Vector3(...view.target);
  const offset = eye.clone().sub(target);
  const up = new Vector3(0, 1, 0);
  const vehicleBox = new Box3(
    new Vector3(...vehicle.bounds.min),
    new Vector3(...vehicle.bounds.max),
  );
  let best = eye;
  let exposed = sightLines(eye);
  for (const angle of [-Math.PI / 6, Math.PI / 6, -Math.PI / 3, Math.PI / 3]) {
    if (exposed >= probes.length * 0.85) break;
    const candidate = offset.clone().applyAxisAngle(up, angle).add(target);
    if (vehicleBox.containsPoint(candidate)) continue;
    const score = sightLines(candidate);
    if (score > exposed) {
      exposed = score;
      best = candidate;
    }
  }
  return best === eye ? view : { ...view, eye: best.toArray() };
}
