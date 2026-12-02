import { OrbitControls } from "@react-three/drei/core/OrbitControls.js";
import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useRef, type ComponentRef } from "react";
import { MathUtils, PerspectiveCamera, Spherical, type Vector3 } from "three";
import type { Vehicle, View } from "../vehicles/contract";
import { frameVehicle } from "./framing";
export function CameraRig({
  vehicle,
  preset,
  reduced,
}: {
  vehicle: Vehicle;
  preset: View;
  reduced: boolean;
}) {
  const { camera, size, invalidate, gl } = useThree();
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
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
    const pose = frameVehicle(vehicle, preset, size.width / size.height);
    camera.fov = pose.fov;
    const extent = Math.max(...vehicle.dimensions);
    camera.near = extent * 0.012;
    camera.far = extent * 100;
    camera.updateProjectionMatrix();
    orbit.minDistance = extent * 0.4;
    orbit.maxDistance = Math.max(extent * 8, pose.offset.radius * 1.5);
    const frameKey = [
      vehicle.id,
      vehicle.assetVersion,
      size.width,
      size.height,
    ].join("/");
    if (reduced || last.current !== frameKey) {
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
    last.current = frameKey;
    invalidate();
  }, [camera, size.width, size.height, preset, vehicle, reduced, invalidate]);
  useLayoutEffect(() => {
    const canvas = gl.domElement;
    canvas.tabIndex = 0;
    canvas.setAttribute(
      "aria-label",
      "Vehicle view. Use arrow keys to orbit and plus or minus to zoom.",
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
      e.preventDefault();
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
    return () => canvas.removeEventListener("keydown", keyboard);
  }, [gl, camera, invalidate]);
  useFrame((_, delta) => {
    const t = transition.current,
      orbit = controls.current;
    if (!t || !orbit) return;
    t.time += Math.min(delta, 0.1);
    const u = Math.min(1, t.time / 0.55),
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
      enableDamping={false}
      maxPolarAngle={Math.PI * 0.494}
      onStart={() => {
        transition.current = null;
      }}
    />
  );
}
