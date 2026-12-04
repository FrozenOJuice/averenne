import {
  Box3,
  Group,
  FrontSide,
  type Material,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  Quaternion,
  Vector3,
} from "three";
import type { LoadedVehicle } from "../engine/asset";
import type { Configuration, Vehicle } from "../vehicles/contract";
import { installed, type Inspection } from "./state";

// Separation lives on identity parents, outside animated and configurable nodes.
export function mountRig(asset: LoadedVehicle, v: Vehicle) {
  const offsets = v.assemblies.map((a) => {
    const node = asset.nodes.get(a.component);
    if (!node?.parent) throw Error("Missing assembly pivot");
    const parent = node.parent,
      wrapper = new Group();
    parent.add(wrapper);
    wrapper.add(node);
    return { node, parent, wrapper, delta: new Vector3(...a.translation) };
  });
  const meshes: {
    mesh: Mesh;
    original: Material | Material[];
    visible: boolean;
    ids: Set<string>;
  }[] = [];
  const ids = new Map([...asset.nodes].map(([id, n]) => [n, id]));
  asset.scene.traverse((o) => {
    if (o instanceof Mesh) {
      const ancestry = new Set<string>();
      for (let n: Object3D | null = o; n; n = n.parent) {
        const key = ids.get(n);
        if (key) ancestry.add(key);
      }
      meshes.push({
        mesh: o,
        original: o.material,
        visible: o.visible,
        ids: ancestry,
      });
    }
  });
  const derivatives = new Map<Material, Map<string, Material>>();
  const actuators = (v.guide?.actions ?? []).flatMap((a) =>
    a.kind === "light"
      ? []
      : a.parts.map((key) => {
          const node = asset.nodes.get(key);
          if (!node) throw Error("Missing actuator pivot");
          return {
            action: a,
            node,
            position: node.position.clone(),
            rotation: node.quaternion.clone(),
            axis: new Vector3(...a.axis),
            amount: 0,
          };
        }),
  );
  const turn = new Quaternion();
  function appearance(
    s: Pick<
      Inspection,
      "selected" | "hidden" | "isolated" | "xray" | "actions" | "area"
    >,
    hover: string,
    config: Configuration,
  ) {
    const variantMeshes = new Map(
      v.variants.flatMap((g) =>
        g.options.flatMap((o) =>
          o.components.map(
            (id) =>
              [asset.nodes.get(id), config.variants[g.id] === o.id] as const,
          ),
        ),
      ),
    );
    const active = installed(v, config),
      selected = active.find((t) => t.id === s.selected);
    const hidden = active.filter((t) => s.hidden.includes(t.id));
    const lights = v.guide?.actions.filter((a) => a.kind === "light") ?? [];
    for (const { mesh, original, visible, ids } of meshes) {
      const marked = !!selected && ids.has(selected.component);
      mesh.visible =
        (variantMeshes.get(mesh) ?? visible) &&
        (!s.isolated || marked) &&
        !hidden.some((t) => ids.has(t.component));
      const ghost = s.xray && v.guide?.xray.some((n) => ids.has(n));
      const hovered = active.some(
        (t) => t.id === hover && ids.has(t.component),
      );
      function surface(source: Material) {
        if (!(source instanceof MeshStandardMaterial)) return source;
        const off = lights.some(
          (l) => l.material === source.name && s.actions[l.target] === false,
        );
        const glazing =
          s.area === "Cockpit" && v.guide?.glazing?.includes(source.name);
        if (!marked && !hovered && !ghost && !glazing && !off) return source;
        const key = [marked, hovered, ghost, off, glazing].join("/");
        let cache = derivatives.get(source);
        if (!cache) {
          cache = new Map();
          derivatives.set(source, cache);
        }
        let mat = cache.get(key);
        if (!mat) {
          const copy = source.clone();
          copy.onBeforeCompile = source.onBeforeCompile;
          if (glazing) {
            copy.transparent = true;
            copy.opacity = 0.08;
            copy.depthWrite = false;
          }
          if (ghost) {
            copy.forceSinglePass = true;
            copy.side = FrontSide;
            // Leave the centre transparent; outline the assembled volume at grazing angles.
            copy.onBeforeCompile = (shader) => {
              shader.fragmentShader = shader.fragmentShader.replace(
                "#include <opaque_fragment>",
                `float rim = 1.0 - abs(dot(normalize(vViewPosition), normal));
                 diffuseColor.a *= 0.34 + 1.66 * rim * rim;
                 #include <opaque_fragment>`,
              );
            };
            copy.transparent = true;
            copy.opacity = 0.13;
            copy.depthWrite = false;
            copy.color.set("#9cbbc2");
            copy.roughness = 0.58;
            copy.metalness = 0.12;
          }
          if (off) {
            copy.emissiveIntensity = 0;
            copy.color.multiplyScalar(0.12);
          }
          if ((marked || hovered) && !off) {
            copy.emissive.addScalar(hovered ? 0.055 : 0.025);
          }
          mat = copy;
          cache.set(key, mat);
        }
        return mat;
      }
      mesh.material = Array.isArray(original)
        ? original.map(surface)
        : surface(original);
    }
  }
  function separate(fraction: number) {
    for (const o of offsets)
      o.wrapper.position.copy(o.delta).multiplyScalar(fraction);
    asset.scene.updateMatrixWorld(true);
  }
  function drive(s: Inspection, dt: number, reduced: boolean) {
    let moved = false;
    for (const a of actuators) {
      const goal = s.actions[a.action.target] ? 1 : 0,
        diff = goal - a.amount;
      if (!diff) continue;
      a.amount +=
        Math.sign(diff) * Math.min(Math.abs(diff), reduced ? 1 : dt * 2);
      const d = a.action.amount * a.amount;
      if (a.action.kind === "turn")
        a.node.quaternion
          .copy(a.rotation)
          .multiply(turn.setFromAxisAngle(a.axis, d));
      else a.node.position.copy(a.position).addScaledVector(a.axis, d);
      moved = true;
    }
    return moved;
  }
  function bounds(component: string) {
    const box = new Box3();
    asset.scene.updateMatrixWorld(true);
    for (const m of meshes)
      if (m.ids.has(component)) {
        let visible = true;
        for (let n: Object3D | null = m.mesh; n; n = n.parent)
          if (!n.visible) {
            visible = false;
            break;
          }
        if (visible) {
          if (!m.mesh.geometry.boundingBox)
            m.mesh.geometry.computeBoundingBox();
          if (m.mesh.geometry.boundingBox)
            box.union(
              m.mesh.geometry.boundingBox
                .clone()
                .applyMatrix4(m.mesh.matrixWorld),
            );
        }
      }
    return box;
  }
  function dispose() {
    for (const o of offsets.reverse()) {
      o.parent.add(o.node);
      o.wrapper.removeFromParent();
    }
    for (const a of actuators) {
      a.node.position.copy(a.position);
      a.node.quaternion.copy(a.rotation);
    }
    for (const { mesh, original, visible } of meshes) {
      mesh.material = original;
      mesh.visible = visible;
    }
    for (const cache of derivatives.values())
      for (const m of cache.values()) m.dispose();
    for (const m of asset.motions) m.action.time = 0;
    asset.mixer.update(0);
    asset.scene.updateMatrixWorld(true);
  }
  function deployment(target: string) {
    return actuators.find((a) => a.action.target === target)?.amount ?? 0;
  }
  return { appearance, separate, drive, deployment, bounds, dispose };
}
