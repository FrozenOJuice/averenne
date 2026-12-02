import {
  useLayoutEffect,
  useRef,
  useState,
  useMemo,
  useEffectEvent,
} from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Html } from "@react-three/drei/web/Html.js";
import { Vector3, Vector2, Mesh, Raycaster, type Object3D } from "three";
import type { Vehicle, Configuration } from "../vehicles/contract";
import type { LoadedVehicle } from "../engine/asset";
import { installed, type InspectionControls } from "./state";
import { Airflow } from "./Airflow";
import { mountRig } from "./rig";
export function InspectionScene({
  asset,
  v,
  config,
  controls,
  reduced,
}: {
  asset: LoadedVehicle;
  v: Vehicle;
  config: Configuration;
  controls: InspectionControls;
  reduced: boolean;
}) {
  const { state: s, pick, camera: frame } = controls;
  const { invalidate, gl, size, camera } = useThree();
  const rig = useRef<ReturnType<typeof mountRig> | null>(null);
  const [hover, setHover] = useState("");
  const [anchor, anchorAt] = useState<[number, number, number] | null>(null);
  const targets = useMemo(() => installed(v, config), [v, config]);
  useLayoutEffect(() => {
    const r = mountRig(asset, v);
    rig.current = r;
    return () => {
      r.dispose();
      rig.current = null;
      gl.shadowMap.needsUpdate = true;
      invalidate();
    };
  }, [asset, v, gl, invalidate]);
  useLayoutEffect(() => {
    rig.current?.appearance(
      {
        selected: s.selected,
        hidden: s.hidden,
        isolated: s.isolated,
        xray: s.xray,
        actions: s.actions,
        area: s.area,
      },
      hover,
      config,
    );
    gl.shadowMap.needsUpdate = true;
    invalidate();
  }, [
    s.selected,
    s.hidden,
    s.isolated,
    s.xray,
    s.actions,
    hover,
    config,
    s.area,
    gl,
    invalidate,
  ]); // appearance is independent of separation
  useLayoutEffect(() => {
    rig.current?.separate(s.amount);
    gl.shadowMap.needsUpdate = true;
    invalidate();
  }, [s.amount, gl, invalidate]);
  const lastFrame = useRef(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: bounds are measured again after separation and visibility writes to the Three scene.
  useLayoutEffect(() => {
    const target = targets.find((t) => t.id === s.selected);
    if (!target) {
      anchorAt(null);
      lastFrame.current = s.frame;
      return;
    }
    const b = rig.current?.bounds(target.component);
    if (!b || b.isEmpty()) {
      anchorAt(null);
      return;
    }
    const center = b.getCenter(new Vector3());
    anchorAt(s.annotations ? [center.x, b.max.y + 0.08, center.z] : null);
    if (s.frame !== lastFrame.current) {
      lastFrame.current = s.frame;
      const span = Math.max(0.3, b.getSize(new Vector3()).length()),
        distance = (span * 1.16) / Math.min(1, size.width / size.height);
      frame({
        id: "inspection_focus",
        label: target.label,
        detail: true,
        target: center.toArray(),
        eye: center
          .clone()
          .addScaledVector(
            new Vector3(...(target.direction ?? [1, 0.55, 1])).normalize(),
            distance,
          )
          .toArray(),
        focalLength: 33,
      });
    }
  }, [
    targets,
    s.selected,
    s.frame,
    s.amount,
    s.annotations,
    s.hidden,
    frame,
    size,
  ]);
  useFrame((_, dt) => {
    if (rig.current?.drive(s, Math.min(0.1, dt), reduced)) {
      gl.shadowMap.needsUpdate = true;
      invalidate();
    }
  });
  const activate = useEffectEvent((id: string) =>
    pick(id, s.area === "Explore" || s.area === "Cockpit"),
  );
  useLayoutEffect(() => {
    const canvas = gl.domElement,
      ray = new Raycaster(),
      pointer = new Vector2();
    const current = targets.find((t) => t.id === s.selected);
    const family = current?.parent ?? current?.id;
    const transparent = new Set(
      (s.xray ? (v.guide?.xray ?? []) : []).map((id) => asset.nodes.get(id)),
    );
    const lookup = new Map(
      targets
        .filter((t) =>
          s.area === "Cockpit"
            ? t.interior
            : s.area === "Assemblies" || s.area === "Technical"
              ? t.assembly ||
                (family && t.parent === family) ||
                !targets.some((other) => other.assembly)
              : true,
        )
        .map((t) => [asset.nodes.get(t.component), t.id]),
    );
    let down: { x: number; y: number; id: number } | null = null,
      scheduled = 0;
    function hit(x: number, y: number) {
      const rect = canvas.getBoundingClientRect();
      pointer.set(
        (2 * (x - rect.left)) / rect.width - 1,
        1 - (2 * (y - rect.top)) / rect.height,
      );
      ray.setFromCamera(pointer, camera);
      const visible: Mesh[] = [];
      asset.scene.traverseVisible((node) => {
        if (node instanceof Mesh) visible.push(node);
      });
      let shell = "";
      for (const h of ray.intersectObjects(visible, false)) {
        let candidate = "";
        let translucent = false;
        for (let n: Object3D | null = h.object; n; n = n.parent) {
          candidate ||= lookup.get(n) ?? "";
          translucent ||= transparent.has(n);
        }
        if (candidate && !translucent) return candidate;
        shell ||= candidate;
      }
      return shell;
    }
    function start(e: PointerEvent) {
      down = e.isPrimary
        ? { x: e.clientX, y: e.clientY, id: e.pointerId }
        : null;
    }
    function move(e: PointerEvent) {
      if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5)
        down = null;
      cancelAnimationFrame(scheduled);
      if (!e.buttons && e.pointerType !== "touch")
        scheduled = requestAnimationFrame(() =>
          setHover(hit(e.clientX, e.clientY)),
        );
    }
    function finish(e: PointerEvent) {
      if (
        down?.id === e.pointerId &&
        Math.hypot(e.clientX - down.x, e.clientY - down.y) <= 5
      ) {
        const id = hit(e.clientX, e.clientY);
        if (id) activate(id);
      }
      down = null;
    }
    function leave() {
      cancelAnimationFrame(scheduled);
      setHover("");
      down = null;
    }
    canvas.addEventListener("pointerdown", start, true);
    canvas.addEventListener("pointermove", move, true);
    canvas.addEventListener("pointerup", finish, true);
    canvas.addEventListener("pointercancel", leave);
    canvas.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(scheduled);
      canvas.removeEventListener("pointerdown", start, true);
      canvas.removeEventListener("pointermove", move, true);
      canvas.removeEventListener("pointerup", finish, true);
      canvas.removeEventListener("pointercancel", leave);
      canvas.removeEventListener("pointerleave", leave);
    };
  }, [s.area, s.selected, s.xray, v.guide, gl, targets, asset, camera]);
  return (
    <>
      <primitive object={asset.scene} dispose={null} />
      {s.airflow && v.guide?.flow.length ? (
        <Airflow paths={v.guide.flow} />
      ) : null}
      {s.annotations && anchor && (
        <Html position={anchor} center style={{ pointerEvents: "none" }}>
          <span className="assembly-tag">
            {targets.find((t) => t.id === s.selected)?.label}
          </span>
        </Html>
      )}
    </>
  );
}
