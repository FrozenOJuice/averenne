import {
  frameWindow,
  inRect,
  nearestPoint,
  overlaps,
  placePart,
  segmentCrosses,
  type Rect,
} from "../showroom/placement";
import { useFrame, useThree } from "@react-three/fiber";
import {
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  type RefObject,
} from "react";
import { Mesh, Raycaster, Vector2, Vector3, type Object3D } from "three";
import type { LoadedVehicle } from "./asset";
import { assemblyDisplacement } from "../inspection/focus";
import type { FrameWindow, Vehicle, View } from "../vehicles/contract";
import type { Target } from "../inspection/state";

export interface Part {
  category?: string;
  target?: string;
  anchor?: { node: Object3D; local: Vector3 };
}
export interface ComponentInteraction {
  part: Part | null;
  select: (part: Part | null) => void;
  targets: Target[];
  overlay: RefObject<HTMLDivElement | null>;
  markers: boolean;
  layoutKey: string;
  composing: boolean;
  safeFrame: RefObject<FrameWindow | null>;
  categoryPose: RefObject<((pose: View, amount: number) => View) | null>;
}

function visible(node: Object3D) {
  for (let current: Object3D | null = node; current; current = current.parent)
    if (!current.visible) return false;
  return true;
}

export function ComponentPicking({
  asset,
  vehicle,
  interaction,
}: {
  asset: LoadedVehicle;
  vehicle: Vehicle;
  interaction: ComponentInteraction;
}) {
  const { gl, camera, invalidate } = useThree();
  const categories = vehicle.studio?.categories;
  const { part, overlay, markers, targets, layoutKey } = interaction;
  const hover = useRef<Part | null>(null);
  const select = useEffectEvent(interaction.select);
  const ray = useMemo(() => new Raycaster(), []);
  const uv = useMemo(() => new Vector2(), []);
  const point = useMemo(() => new Vector3(), []);
  const bindings = useMemo(() => {
    const entries = new Map<Object3D, string>();
    const surfaces = new Map<string, string>();
    for (const category of categories ?? []) {
      for (const slot of vehicle.materials)
        if (category.materials.includes(slot.id))
          surfaces.set(slot.material, category.id);
      for (const group of vehicle.variants) {
        if (!category.variants.includes(group.id)) continue;
        const socket = asset.nodes.get(group.socket);
        if (socket?.parent && socket.parent !== asset.scene)
          entries.set(socket, category.id);
        for (const option of group.options)
          for (const id of option.components) {
            const node = asset.nodes.get(id);
            if (node) entries.set(node, category.id);
          }
      }
    }
    const meshes: Mesh[] = [];
    asset.scene.traverse((node) => {
      if (node instanceof Mesh) meshes.push(node);
    });
    return { entries, surfaces, meshes };
  }, [asset, categories, vehicle.materials, vehicle.variants]);
  const discover = markers || !!part;
  const accelerated = useRef(false);
  useEffect(() => {
    if (!discover) return;
    let active = true;
    import("three-mesh-bvh")
      .then(({ MeshBVH, acceleratedRaycast }) => {
        if (!active) return;
        // Indirect indices preserve the GLB draw order. Geometry and its CPU tree share a lifetime.
        const options = { indirect: true, maxLeafTris: 12 };
        for (const mesh of bindings.meshes) {
          if (!mesh.geometry.index || mesh.morphTargetInfluences?.length)
            continue;
          mesh.geometry.boundsTree ??= new MeshBVH(mesh.geometry, options);
          mesh.raycast = acceleratedRaycast;
        }
        ray.firstHitOnly = true;
      })
      .catch(() => {
        /* The native mesh raycast remains available if acceleration cannot load. */
      })
      .finally(() => {
        if (active) {
          accelerated.current = true;
          invalidate();
        }
      });
    return () => {
      active = false;
      accelerated.current = false;
    };
  }, [bindings, discover, ray, invalidate]);
  const targetByNode = useMemo(
    () =>
      new Map(
        targets.map((target) => [asset.nodes.get(target.component), target]),
      ),
    [asset, targets],
  );

  // Index physical surfaces once. Re-evaluate visibility and world transforms after rig motion.
  const { groups, parts } = useMemo(() => {
    const parts = new Map<Mesh, Part>();
    const groups = new Map<string, Mesh[]>();
    for (const mesh of bindings.meshes) {
      const keys = new Set<string>();
      let target: string | undefined;
      let category: string | undefined;
      for (let n: Object3D | null = mesh; n; n = n.parent) {
        category ??= bindings.entries.get(n);
        const t = targetByNode.get(n);
        if (t) {
          target ??= t.id;
          keys.add(`target/${t.id}`);
        }
      }
      category ??= (
        Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      )
        .map((m) => bindings.surfaces.get(m.name))
        .find(Boolean);
      if (category) keys.add(`category/${category}`);
      parts.set(mesh, {
        ...(category ? { category } : {}),
        ...(target ? { target } : {}),
      });
      for (const key of keys) {
        const group = groups.get(key) ?? [];
        group.push(mesh);
        groups.set(key, group);
      }
    }
    return { groups, parts };
  }, [bindings, targetByNode]);

  const { categoryPose } = interaction;
  useEffect(() => {
    categoryPose.current = (pose, amount) => {
      if (!amount || !part?.category) return pose;
      const at = new Vector3(...pose.target);
      let nearest = Infinity,
        shift = new Vector3();
      for (const mesh of groups.get(`category/${part.category}`) ?? []) {
        if (!visible(mesh)) continue;
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        const center = mesh.geometry.boundingBox?.getCenter(new Vector3());
        if (!center) continue;
        const delta = assemblyDisplacement(vehicle, asset.nodes, mesh, amount);
        const distance = mesh
          .localToWorld(center)
          .sub(delta)
          .distanceToSquared(at);
        if (distance < nearest) {
          nearest = distance;
          shift = delta;
        }
      }
      return {
        ...pose,
        eye: new Vector3(...pose.eye).add(shift).toArray(),
        target: at.add(shift).toArray(),
      };
    };
    return () => {
      categoryPose.current = null;
    };
  }, [categoryPose, groups, vehicle, asset, part]);
  function hitAt(x: number, y: number) {
    ray.setFromCamera(uv.set(x, y), camera);
    return ray
      .intersectObjects(bindings.meshes.filter(visible), false)
      .find((hit) => {
        if (!visible(hit.object) || !(hit.object instanceof Mesh)) return false;
        const material = Array.isArray(hit.object.material)
          ? hit.object.material[hit.face?.materialIndex ?? 0]
          : hit.object.material;
        return material && (!material.transparent || material.opacity > 0.2);
      });
  }

  const pick = useEffectEvent((x: number, y: number): Part | null => {
    const rect = gl.domElement.getBoundingClientRect();
    const hit = hitAt(
      (2 * (x - rect.left)) / rect.width - 1,
      1 - (2 * (y - rect.top)) / rect.height,
    );
    if (!(hit?.object instanceof Mesh)) return null;
    const result = parts.get(hit.object);
    if (!result || (!result.category && !result.target)) return null;
    return {
      ...result,
      anchor: { node: hit.object, local: hit.object.worldToLocal(hit.point) },
    };
  });

  useEffect(() => {
    const canvas = gl.domElement;
    let down: PointerEvent | null = null;
    let frame = 0;
    function clear() {
      cancelAnimationFrame(frame);
      hover.current = null;
      canvas.style.cursor = "";
      invalidate();
    }
    function start(event: PointerEvent) {
      down =
        event.isPrimary &&
        event.button === 0 &&
        !event.shiftKey &&
        !event.ctrlKey &&
        !event.metaKey
          ? event
          : null;
      clear();
    }
    function move(event: PointerEvent) {
      if (
        down &&
        Math.hypot(event.clientX - down.clientX, event.clientY - down.clientY) >
          7
      )
        down = null;
      if (event.buttons || event.pointerType !== "mouse") return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        hover.current = pick(event.clientX, event.clientY);
        canvas.style.cursor = hover.current ? "pointer" : "";
        invalidate();
      });
    }
    function end(event: PointerEvent) {
      if (
        down?.pointerId === event.pointerId &&
        Math.hypot(
          event.clientX - down.clientX,
          event.clientY - down.clientY,
        ) <= 7
      )
        select(pick(event.clientX, event.clientY));
      down = null;
    }
    function cancel() {
      down = null;
      clear();
    }
    canvas.addEventListener("pointerdown", start, true);
    canvas.addEventListener("pointermove", move, true);
    canvas.addEventListener("pointerup", end, true);
    canvas.addEventListener("pointerleave", cancel);
    canvas.addEventListener("pointercancel", cancel);
    return () => {
      canvas.removeEventListener("pointerdown", start, true);
      canvas.removeEventListener("pointermove", move, true);
      canvas.removeEventListener("pointerup", end, true);
      canvas.removeEventListener("pointerleave", cancel);
      canvas.removeEventListener("pointercancel", cancel);
      clear();
    };
  }, [gl, invalidate]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: layoutKey replaces scene obstacles that must be observed.
  useEffect(() => {
    const layer = overlay.current;
    if (!layer) return;
    const observer = new ResizeObserver(() => invalidate());
    observer.observe(layer);
    for (const node of layer.parentElement?.querySelectorAll(
      "[data-scene-obstacle], .part-card",
    ) ?? [])
      observer.observe(node);
    if (markers) hover.current = null;
    for (const el of layer.querySelectorAll(".part-scroll > *"))
      observer.observe(el);
    const content = layer.querySelector(".part-card");
    const mutation = new MutationObserver(() => invalidate());
    if (content)
      mutation.observe(content, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["aria-expanded", "aria-pressed"],
      });
    invalidate();
    return () => {
      observer.disconnect();
      mutation.disconnect();
    };
  }, [overlay, part, markers, layoutKey, invalidate]);

  function project(selection: Part, check: boolean) {
    const key = selection.target
      ? `target/${selection.target}`
      : `category/${selection.category}`;
    const meshes = groups.get(key) ?? [];
    function inView() {
      return (
        Math.abs(point.x) < 1 && Math.abs(point.y) < 1 && Math.abs(point.z) < 1
      );
    }
    if (selection.anchor && visible(selection.anchor.node)) {
      const { node, local } = selection.anchor;
      node.localToWorld(point.copy(local)).project(camera);
      if (!inView()) return false;
      if (!check) return true;
      const hit = hitAt(point.x, point.y);
      if (!hit) return false;
      const matches =
        hit.point.distanceTo(node.localToWorld(point.copy(local))) < 0.035;
      point.project(camera);
      return matches;
    }
    const candidates = meshes
      .filter(visible)
      .map((mesh) => {
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        mesh.geometry.boundingBox?.getCenter(point);
        const distance = mesh
          .localToWorld(point)
          .distanceToSquared(camera.position);
        return { mesh, distance };
      })
      .sort((a, b) => a.distance - b.distance);
    // Batched parts (paired emitters, hollow rims) can have centres in empty space.
    // Try real surface vertices as well, and accept only a matching first visible hit.
    for (const sample of [-1, 0.19, 0.53, 0.81]) {
      for (const { mesh } of candidates) {
        const vertices = mesh.geometry.getAttribute("position");
        if (sample === -1) mesh.geometry.boundingBox?.getCenter(point);
        else
          point.fromBufferAttribute(
            vertices,
            Math.floor(vertices.count * sample),
          );
        mesh.localToWorld(point).project(camera);
        if (!inView()) continue;
        if (!check) return true;
        const hit = hitAt(point.x, point.y);
        if (hit?.object instanceof Mesh && meshes.includes(hit.object))
          return true;
      }
    }
    return false;
  }

  const placement = useRef<{
    part: Part;
    key: string;
    slot: Rect;
    height: number;
  } | null>(null);
  const lastPins = useRef(-Infinity);
  useFrame(() => {
    const layer = overlay.current;
    if (!layer) return;
    const current = part || hover.current;
    const pins =
      markers && accelerated.current
        ? layer.querySelectorAll<HTMLElement>("[data-pin]")
        : [];
    if (!current && !pins.length) {
      placement.current = null;
      lastPins.current = -Infinity;
      delete layer.dataset.anchor;
      delete layer.dataset.positioned;
      return;
    }
    camera.updateMatrixWorld();
    const width = layer.clientWidth,
      height = layer.clientHeight;
    const viewport = {
      left: 12,
      top: 8,
      right: width - 12,
      bottom: height - 12,
    };
    const origin = layer.getBoundingClientRect();
    const occupied = [
      ...(layer.parentElement?.querySelectorAll("[data-scene-obstacle]") ?? []),
    ].flatMap((element) => {
      if (element.closest("[inert]")) return [];
      const box = element.getBoundingClientRect();
      return box.width && box.height
        ? [
            {
              left: box.left - origin.left - 8,
              right: box.right - origin.left + 8,
              top: box.top - origin.top - 8,
              bottom: box.bottom - origin.top + 8,
            },
          ]
        : [];
    });
    if (pins.length && performance.now() - lastPins.current < 90) {
      invalidate();
      return;
    }
    if (pins.length) lastPins.current = performance.now();
    const used: Rect[] = [...occupied];
    const clusters: {
      x: number;
      y: number;
      pin: HTMLElement;
      members: string[];
    }[] = [];

    for (const pin of pins) {
      const key = pin.dataset.pin ?? "";
      const [kind, id] = key.split("/");
      if (
        !id ||
        !project(kind === "target" ? { target: id } : { category: id }, true)
      ) {
        pin.hidden = true;
        continue;
      }
      const x = (0.5 + point.x * 0.5) * width,
        y = (0.5 - point.y * 0.5) * height;
      pin.hidden = false;
      const label = pin.firstElementChild as HTMLElement | null;
      if (label) delete label.dataset.extra;
      const length = (label?.offsetWidth ?? 80) + 41;
      const sides = [
        {
          side: "right",
          left: x - 22,
          right: x + 22 + length,
          top: y - 22,
          bottom: y + 22,
        },
        {
          side: "left",
          left: x - 22 - length,
          right: x + 22,
          top: y - 22,
          bottom: y + 22,
        },
      ];
      const fit = sides.find(
        (box) =>
          box.left >= viewport.left &&
          box.right <= viewport.right &&
          box.top >= viewport.top &&
          box.bottom <= viewport.bottom &&
          !used.some((other) => overlaps(box, other)),
      );
      pin.hidden = !fit;
      if (fit) {
        clusters.push({ x, y, pin, members: [key] });
        used.push(fit);
        pin.dataset.side = fit.side;
        pin.style.left = `${x}px`;
        pin.style.top = `${y}px`;
      } else {
        const near = clusters.find((c) => Math.hypot(c.x - x, c.y - y) < 100);
        if (near) near.members.push(key);
      }
    }
    for (const { pin, members } of clusters) {
      pin.dataset.members = members.join(" ");
      const label = pin.firstElementChild as HTMLElement;
      if (members.length > 1) label.dataset.extra = ` +${members.length - 1}`;
      pin.setAttribute(
        "aria-label",
        members.length > 1
          ? `${label.textContent}, ${members.length} nearby parts`
          : (label.textContent ?? ""),
      );
    }
    const onScreen = !!current && project(current, !!part);
    const projected = onScreen
      ? { x: (0.5 + point.x * 0.5) * width, y: (0.5 - point.y * 0.5) * height }
      : null;
    const anchor =
      projected && !occupied.some((obstacle) => inRect(projected, obstacle))
        ? projected
        : null;
    layer.dataset.anchor = anchor ? (part ? "selected" : "hover") : "parked";
    const leader = layer.querySelector<HTMLElement>(".part-leader");
    leader?.removeAttribute("data-connected");
    if (anchor) {
      layer.style.setProperty("--part-x", `${anchor.x}px`);
      layer.style.setProperty("--part-y", `${anchor.y}px`);
    }
    const panel = layer.querySelector<HTMLElement>(
      ".part-controls-surface:not([inert]) .part-card",
    );
    if (!panel || !part) {
      placement.current = null;
      return;
    }
    const guide = layer.querySelector(".part-dock")?.getBoundingClientRect();
    if (!guide) return;
    const dock = {
      left: guide.left - origin.left,
      top: Math.max(viewport.top, guide.top - origin.top),
      right: guide.right - origin.left,
      bottom: guide.bottom - origin.top,
    };
    const side = layer.dataset.partDock === "left" ? "left" : "right";
    const alignTop =
      side === "left" &&
      !!layer.parentElement?.hasAttribute("data-parts-at-top");
    // Reserve a free slot from the viewport and its obstacles. Reading the
    // editor's clamped height back into placement can cause a resize loop.
    const panelWidth = panel.getBoundingClientRect().width;
    const key = JSON.stringify([dock, side, alignTop, panelWidth, occupied]);
    const last = placement.current;
    const slot =
      last?.part === part && last.key === key
        ? last.slot
        : placePart(dock, occupied, panelWidth, side, alignTop);
    if (!slot) return;
    if (last?.slot !== slot || !("positioned" in layer.dataset)) {
      layer.style.setProperty("--panel-x", `${slot.left}px`);
      layer.style.setProperty(
        "--panel-top",
        alignTop ? `${slot.top}px` : "auto",
      );
      layer.style.setProperty(
        "--panel-bottom",
        alignTop ? "auto" : `${height - slot.bottom}px`,
      );
      layer.style.setProperty(
        "--panel-limit",
        `${Math.min(slot.bottom - slot.top, width < 580 ? height * 0.34 : height)}px`,
      );
      layer.dataset.positioned = "";
    }
    const panelHeight = panel.getBoundingClientRect().height;
    const box = alignTop
      ? { ...slot, bottom: slot.top + panelHeight }
      : { ...slot, top: slot.bottom - panelHeight };
    if (last?.slot !== slot || last.height !== panelHeight) {
      interaction.safeFrame.current = frameWindow(
        { left: 0, top: 0, right: width, bottom: height },
        [...occupied, box],
      );
      invalidate();
    }
    placement.current = { part, key, slot, height: panelHeight };
    if (anchor) {
      const end = nearestPoint(box, anchor);
      if (
        !inRect(anchor, box) &&
        !occupied.some((obstacle) => segmentCrosses(anchor, end, obstacle))
      ) {
        const dx = end.x - anchor.x,
          dy = end.y - anchor.y;
        layer.style.setProperty("--leader-length", `${Math.hypot(dx, dy)}px`);
        layer.style.setProperty("--leader-angle", `${Math.atan2(dy, dx)}rad`);
        leader?.setAttribute("data-connected", "");
      } else if (inRect(anchor, box)) {
        layer.dataset.anchor = "parked";
      }
    }
  });
  return null;
}
