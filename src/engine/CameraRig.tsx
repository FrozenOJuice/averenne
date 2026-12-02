import { capture, type StudioCamera } from "../photography/capture";
import { OrbitControls } from "@react-three/drei/core/OrbitControls.js";
import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useRef, type ComponentRef } from "react";
import {
  MathUtils,
  PerspectiveCamera,
  Spherical,
  Vector3,
  Mesh,
  type Object3D,
} from "three";
import type { Vehicle, View } from "../vehicles/contract";
import type { Environment } from "../environments/contract";
import { frameVehicle } from "./framing";
export function CameraRig({
  vehicle,
  preset,
  model,
  reduced,
  environment,
  reveal,
  onArrival,
  onOrbit,
  onControlsReady,
  studioCamera,
}: {
  studioCamera?: StudioCamera | undefined;
  vehicle: Vehicle;
  preset: View;
  model: Object3D;
  reduced: boolean;
  environment: Environment | undefined;
  reveal: boolean;
  onArrival: (() => void) | undefined;
  onOrbit: (() => void) | undefined;
  onControlsReady: ((canvas: HTMLCanvasElement) => void) | undefined;
}) {
  const fittedLens = studioCamera?.fittedLens;
  const showroom = !!environment,
    exposure = environment?.lighting.exposure ?? 1,
    min = environment?.camera.minDistance ?? 0.4,
    max = environment?.camera.maxDistance ?? 8;
  const { camera, size, invalidate, gl, scene } = useThree();
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const introTime = useRef(0);
  const previousPreset = useRef<View | null>(null);
  const last = useRef("");
  const transition = useRef<{
    from: Spherical;
    to: Spherical;
    target: Vector3;
    start: Vector3;
    time: number;
  } | null>(null);
  useLayoutEffect(() => {
    const orbit = controls.current;
    if (!(camera instanceof PerspectiveCamera) || !orbit) return;
    const aspect = size.width / size.height;
    const pose = frameVehicle(
      vehicle,
      preset,
      showroom ? Math.max(1.6, aspect) : aspect,
    );
    if (preset.detail) {
      pose.offset = new Spherical().setFromVector3(
        new Vector3(...preset.eye).sub(pose.target),
      );
      pose.fov = MathUtils.radToDeg(
        2 * Math.atan(18 / (preset.focalLength * Math.max(0.82, aspect))),
      );
    }
    if (showroom && !preset.detail)
      pose.offset.phi = Math.PI / 2 - (Math.PI / 2 - pose.offset.phi) * 0.79;
    if (showroom && !preset.detail && aspect < 1.6) {
      let horizontal = Math.tan(MathUtils.degToRad(pose.fov) / 2) * 1.6;
      if (aspect < 1.15) {
        // Measure the visible mesh at the authored angle. A diagonal bounding box
        // includes empty space beyond the nose and tail of a tapered vehicle.
        const lens = new PerspectiveCamera();
        lens.position.setFromSpherical(pose.offset).add(pose.target);
        lens.lookAt(pose.target);
        lens.updateMatrixWorld();
        model.updateWorldMatrix(true, true);
        let required = 0;
        const p = new Vector3();
        model.traverseVisible((node) => {
          if (!(node instanceof Mesh)) return;
          const positions = node.geometry.getAttribute("position");
          if (!positions) return;
          const toCamera = lens.matrixWorldInverse
            .clone()
            .multiply(node.matrixWorld);
          const stride = Math.max(1, Math.floor(positions.count / 640));
          for (let i = 0; i < positions.count; i += stride) {
            p.fromBufferAttribute(positions, i).applyMatrix4(toCamera);
            if (p.z < 0) required = Math.max(required, Math.abs(p.x) / -p.z);
          }
        });
        horizontal = MathUtils.lerp(
          horizontal,
          Math.max(horizontal * 0.77, required / 0.9),
          MathUtils.smoothstep(1.15 - aspect, 0, 0.38),
        );
      }
      pose.fov = MathUtils.radToDeg(2 * Math.atan(horizontal / aspect));
    }
    camera.fov = pose.fov;
    fittedLens?.(Math.round(camera.getFocalLength()));
    const extent = Math.max(...vehicle.dimensions);
    camera.near = extent * (preset.detail ? 0.001 : 0.012);
    camera.far = extent * 100;
    camera.updateProjectionMatrix();
    orbit.minDistance = extent * (preset.detail ? 0.035 : min);
    orbit.maxDistance = Math.max(extent * 8, pose.offset.radius * 1.5);
    if (showroom)
      orbit.maxDistance = Math.max(pose.offset.radius * 1.12, extent * max);
    const frameKey = [
      vehicle.id,
      vehicle.assetVersion,
      size.width,
      size.height,
    ].join("/");
    if (
      showroom &&
      previousPreset.current === preset &&
      introTime.current === 0 &&
      !reveal
    ) {
      // A presentation or responsive resize changes the lens while keeping the visitor’s orbit.
      transition.current = null;
      orbit.update();
    } else if (reveal && !reduced) {
      const from = pose.offset.clone();
      from.theta -= 0.47;
      from.radius *= 1.1;
      from.phi -= 0.08;
      orbit.target.copy(pose.target);
      camera.position.setFromSpherical(from).add(pose.target);
      orbit.update();
      transition.current = {
        from,
        to: pose.offset,
        start: pose.target,
        target: pose.target,
        time: 0,
      };
      introTime.current = 0;
      gl.toneMappingExposure = 0.25;
    } else if (reduced || last.current !== frameKey || introTime.current > 0) {
      introTime.current = 0;
      gl.toneMappingExposure = exposure;
      transition.current = null;
      orbit.target.copy(pose.target);
      camera.position.setFromSpherical(pose.offset).add(pose.target);
      orbit.update();
    } else {
      const from = new Spherical().setFromVector3(
        camera.position.clone().sub(orbit.target),
      );
      const angle = pose.offset.theta - from.theta;
      pose.offset.theta =
        from.theta + Math.atan2(Math.sin(angle), Math.cos(angle));
      transition.current = {
        from,
        to: pose.offset,
        target: pose.target,
        start: orbit.target.clone(),
        time: 0,
      };
    }
    previousPreset.current = preset;
    last.current = frameKey;
    invalidate();
  }, [
    camera,
    fittedLens,
    size.width,
    size.height,
    model,
    preset,
    vehicle,
    reduced,
    invalidate,
    reveal,
    showroom,
    min,
    max,
    exposure,
    gl,
  ]);
  const access = studioCamera?.access,
    photo = studioCamera?.photo,
    restored = studioCamera?.restored;
  const composing = Boolean(photo);
  useLayoutEffect(() => {
    if (!composing || !(camera instanceof PerspectiveCamera)) return;
    const { width, height } = size;
    // Give the nose a little room in the frame while preserving the chosen orbit.
    // A narrow phone frame keeps its full horizontal margin.
    const lateral = new Vector3(...preset.eye)
      .sub(new Vector3(...preset.target))
      .normalize().x;
    const lead = width > height ? -0.042 * lateral * width : 0;
    camera.setViewOffset(width, height, lead, -0.028 * height, width, height);
    invalidate();
    return () => {
      camera.clearViewOffset();
      invalidate();
    };
  }, [composing, camera, size, preset, invalidate]);
  useLayoutEffect(() => {
    const orbit = controls.current;
    if (!access || !orbit || !(camera instanceof PerspectiveCamera)) return;
    access.current = {
      orbit: () => ({
        eye: camera.position.toArray(),
        target: orbit.target.toArray(),
      }),

      still: (shallow, edge) =>
        capture(gl, scene, camera, orbit.target, shallow, edge),
    };
    return () => {
      access.current = null;
    };
  }, [access, gl, scene, camera]);
  useLayoutEffect(() => {
    const orbit = controls.current;
    if (!restored || !orbit) return;
    transition.current = null;
    camera.position.fromArray(restored.eye);
    orbit.target.fromArray(restored.target);
    orbit.update();
    invalidate();
  }, [restored, camera, invalidate]);
  useLayoutEffect(() => {
    if (!photo || !(camera instanceof PerspectiveCamera) || !environment)
      return;
    invalidate();
    return () => {
      gl.toneMappingExposure = environment.lighting.exposure;
      scene.environmentIntensity = environment.lighting.reflection;
    };
  }, [photo, camera, environment, invalidate, gl, scene]);
  useFrame(() => {
    if (photo && environment && camera instanceof PerspectiveCamera) {
      if (
        photo.lens !== null &&
        Math.abs(camera.getFocalLength() - photo.lens) > 0.001
      )
        camera.setFocalLength(photo.lens);
      gl.toneMappingExposure = environment.lighting.exposure * 2 ** photo.ev;
      scene.environmentIntensity =
        environment.lighting.reflection * photo.reflection;
    }
  });
  useLayoutEffect(() => {
    const canvas = gl.domElement;
    canvas.tabIndex = 0;
    canvas.setAttribute("role", "group");
    canvas.setAttribute(
      "aria-label",
      preset.firstPerson
        ? "Cockpit view. Use the arrow keys to look around."
        : "Vehicle view. Use arrow keys to orbit and plus or minus to zoom.",
    );
    function keyboard(e: KeyboardEvent) {
      const orbit = controls.current;
      if (
        !orbit ||
        ![
          "ArrowLeft",
          "ArrowRight",
          "ArrowUp",
          "ArrowDown",
          "+",
          "=",
          "-",
        ].includes(e.key)
      )
        return;
      if (!orbit.enabled) return;
      e.preventDefault();
      onOrbit?.();
      transition.current = null;
      const pos = new Spherical().setFromVector3(
        camera.position.clone().sub(orbit.target),
      );
      if (e.key === "ArrowLeft") pos.theta -= 0.12;
      if (e.key === "ArrowRight") pos.theta += 0.12;
      if (e.key === "ArrowUp") pos.phi -= 0.1;
      if (e.key === "ArrowDown") pos.phi += 0.1;
      if (e.key === "+" || e.key === "=") pos.radius *= 0.88;
      if (e.key === "-") pos.radius /= 0.88;
      pos.radius = MathUtils.clamp(
        pos.radius,
        orbit.minDistance,
        orbit.maxDistance,
      );
      pos.phi = MathUtils.clamp(pos.phi, 0.06, orbit.maxPolarAngle);
      camera.position.setFromSpherical(pos).add(orbit.target);
      orbit.update();
      invalidate();
    }
    canvas.addEventListener("keydown", keyboard);
    onControlsReady?.(canvas);
    return () => canvas.removeEventListener("keydown", keyboard);
  }, [gl, camera, invalidate, onOrbit, onControlsReady, preset.firstPerson]);
  useLayoutEffect(() => {
    if (!preset.firstPerson) return;
    const canvas = gl.domElement,
      eye = new Vector3(...preset.eye),
      heading = new Vector3(...preset.target).sub(eye).normalize();
    const initialYaw = Math.atan2(heading.x, heading.z),
      initialPitch = Math.asin(heading.y);
    let yaw = 0,
      pitch = 0,
      drag: { id: number; x: number; y: number } | null = null;
    function look(dx: number, dy: number) {
      const orbit = controls.current;
      if (!orbit) return;
      transition.current = null;
      yaw = MathUtils.clamp(yaw + dx, -1.38, 1.38);
      pitch = MathUtils.clamp(pitch + dy, -0.82, 0.7);
      const h = initialYaw + yaw,
        v = initialPitch + pitch;
      camera.position.copy(eye);
      orbit.target
        .set(Math.sin(h) * Math.cos(v), Math.sin(v), Math.cos(h) * Math.cos(v))
        .add(eye);
      camera.lookAt(orbit.target);
      invalidate();
    }
    function down(e: PointerEvent) {
      if (!e.isPrimary) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
      canvas.setPointerCapture(e.pointerId);
    }
    function move(e: PointerEvent) {
      if (drag?.id !== e.pointerId) return;
      look((drag.x - e.clientX) * 0.005, (e.clientY - drag.y) * 0.005);
      drag.x = e.clientX;
      drag.y = e.clientY;
    }
    function up() {
      drag = null;
    }
    function key(e: KeyboardEvent) {
      const directions: Record<string, [number, number]> = {
        ArrowLeft: [0.1, 0],
        ArrowRight: [-0.1, 0],
        ArrowUp: [0, 0.08],
        ArrowDown: [0, -0.08],
      };
      const d = directions[e.key];
      if (d) {
        e.preventDefault();
        look(...d);
      }
    }
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    canvas.addEventListener("keydown", key);
    return () => {
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      canvas.removeEventListener("keydown", key);
    };
  }, [preset, gl, camera, invalidate]);
  useFrame((_, delta) => {
    if (reveal) {
      introTime.current += Math.min(delta, 0.1);
      const u = Math.min(1, introTime.current / 1.75);
      gl.toneMappingExposure = exposure * (0.25 + 0.75 * u * u * (3 - 2 * u));
      if (u === 1) onArrival?.();
      else invalidate();
    }
    const t = transition.current,
      orbit = controls.current;
    if (!t || !orbit) return;
    t.time += Math.min(delta, 0.1);
    const u = Math.min(1, t.time / (reveal ? 1.75 : 0.65)),
      ease = u * u * (3 - 2 * u);
    orbit.target.lerpVectors(t.start, t.target, ease);
    camera.position
      .setFromSphericalCoords(
        MathUtils.lerp(t.from.radius, t.to.radius, ease),
        MathUtils.lerp(t.from.phi, t.to.phi, ease),
        MathUtils.lerp(t.from.theta, t.to.theta, ease),
      )
      .add(orbit.target);
    orbit.update();
    if (u === 1) transition.current = null;
    else invalidate();
  });
  return (
    <OrbitControls
      ref={controls}
      domElement={gl.domElement}
      enablePan={false}
      enabled={!reveal && !preset.firstPerson}
      enableDamping={showroom && !reduced}
      dampingFactor={0.14}
      maxPolarAngle={environment?.camera.polarLimit ?? Math.PI * 0.494}
      onStart={() => {
        onOrbit?.();
        transition.current = null;
      }}
    />
  );
}
