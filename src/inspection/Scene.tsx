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
import { canShowAirflow, installed, type InspectionControls } from "./state";
import { Airflow } from "./Airflow";
import {
  assemblyDisplacement,
  componentView,
  visibleComponentView,
} from "./focus";
import { mountRig } from "./rig";
export function InspectionScene({
  asset,
  v,
  config,
  controls,
  reduced,
  interactive = true,
}: {
  asset: LoadedVehicle;
  v: Vehicle;
  config: Configuration;
  controls: InspectionControls;
  reduced: boolean;
  interactive?: boolean;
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
        selected: interactive || s.isolated ? s.selected : "",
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
    interactive,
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
      const part = asset.nodes.get(target.component);
      if (!part) return;
      const displacement = assemblyDisplacement(v, asset.nodes, part, s.amount);
      const view = componentView(
        v,
        target,
        b,
        size.width / size.height,
        controls.focusWindow?.(),
        displacement,
      );
      frame(
        !s.isolated && target.revealWhenOccluded && !target.interior
          ? visibleComponentView(view, part, asset.scene, v)
          : view,
      );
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
  }, -0.5);
  const activate = useEffectEvent((id: string) =>
    pick(id, s.area === "Explore" || s.area === "Cockpit"),
  );
  useLayoutEffect(() => {
    if (!interactive) return;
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
  }, [
    s.area,
    s.selected,
    s.xray,
    v.guide,
    gl,
    targets,
    asset,
    camera,
    interactive,
  ]);
  return (
    <>
      <primitive object={asset.scene} dispose={null} />
      {s.airflow && canShowAirflow(s) && v.guide?.flow.length ? (
        <Airflow
          guide={v.guide}
          variants={v.variants}
          choices={config.variants}
          deployment={(target) => rig.current?.deployment(target) ?? 0}
          motion={(id) => {
            const clip = asset.motions.find((motion) => motion.id === id);
            return clip?.duration ? clip.action.time / clip.duration : 0;
          }}
          reduced={reduced}
        />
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
