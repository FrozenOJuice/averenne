import { useThree } from "@react-three/fiber";
import { useLayoutEffect, useRef } from "react";
import {
  Color,
  DoubleSide,
  LinearMipmapLinearFilter,
  OrthographicCamera,
  Scene,
  ShaderMaterial,
  WebGLRenderTarget,
} from "three";
import type { LoadedVehicle } from "./asset";
import type { Tier, Vehicle } from "../vehicles/contract";

// Capture the closest surface from beneath the vehicle. Mip levels give progressively
// wider penumbrae while retaining a tight contact patch at each tyre.
export function ContactPatch({
  asset,
  vehicle,
  tier,
  variants,
}: {
  variants: Vehicle["defaults"]["variants"];
  asset: LoadedVehicle;
  vehicle: Vehicle;
  tier: Tier;
}) {
  const { gl, invalidate } = useThree();
  const material = useRef<ShaderMaterial>(null);
  const [width, height, length] = vehicle.dimensions;
  const span = Math.max(width, length) * 1.38,
    floor = vehicle.bounds.min[1];
  const x = (vehicle.bounds.min[0] + vehicle.bounds.max[0]) / 2,
    z = (vehicle.bounds.min[2] + vehicle.bounds.max[2]) / 2;
  useLayoutEffect(() => {
    const display = material.current;
    if (!display) return;
    const size = tier === "standard" ? 512 : 256;
    const target = new WebGLRenderTarget(size, size, {
      generateMipmaps: true,
      minFilter: LinearMipmapLinearFilter,
    });
    const depth = new ShaderMaterial({
      side: DoubleSide,
      uniforms: { floor: { value: floor }, falloff: { value: height * 0.43 } },
      vertexShader: `varying float height;
         void main() {
           vec4 world = modelMatrix * vec4(position, 1.0);
           height = world.y;
           gl_Position = projectionMatrix * viewMatrix * world;
         }`,
      fragmentShader: `varying float height;
         uniform float floor;
         uniform float falloff;
         void main() {
           float clearance = max(0.0, height - floor) / falloff;
           gl_FragColor = vec4(exp(-clearance), exp(-clearance * 6.0), 0.0, 1.0);
         }`,
    });
    asset.applyVariants(variants);
    const capture = new Scene();
    capture.overrideMaterial = depth;
    capture.background = new Color(0);
    // Borrow the root for this one render without changing its parent or ownership.
    capture.children.push(asset.scene);
    const camera = new OrthographicCamera(
      -span / 2,
      span / 2,
      span / 2,
      -span / 2,
      0.01,
      height + 1.1,
    );
    camera.position.set(x, floor - 1, z);
    camera.up.set(0, 0, 1);
    camera.lookAt(x, floor, z);
    const previous = gl.getRenderTarget(),
      shadows = gl.shadowMap.enabled;
    try {
      gl.shadowMap.enabled = false;
      gl.setRenderTarget(target);
      gl.render(capture, camera);
    } finally {
      gl.setRenderTarget(previous);
      gl.shadowMap.enabled = shadows;
      capture.children.length = 0;
      depth.dispose();
    }
    display.uniforms.contactMap = { value: target.texture };
    display.uniforms.bias = { value: tier === "standard" ? 0 : -1 };
    display.uniformsNeedUpdate = true;
    invalidate();
    return () => target.dispose();
  }, [asset, gl, span, x, z, height, floor, tier, variants, invalidate]);
  return (
    <mesh
      position={[x, floor - 0.001, z]}
      rotation={[-Math.PI / 2, 0, 0]}
      renderOrder={-1}
    >
      <planeGeometry args={[span, span]} />
      <shaderMaterial
        ref={material}
        transparent
        depthWrite={false}
        vertexShader={`varying vec2 coord;
          void main() {
            coord = vec2(uv.x, 1.0 - uv.y);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`}
        fragmentShader={`uniform sampler2D contactMap;
          uniform float bias;
          varying vec2 coord;
          void main() {
            float tyre = textureLod(contactMap, coord, 1.25 + bias).g;
            float middle = textureLod(contactMap, coord, 3.8 + bias).r;
            float wide = textureLod(contactMap, coord, 5.45 + bias).r;
            float contact = 1.0 - (1.0-0.81*tyre)*(1.0-0.64*middle)*(1.0-0.52*wide);
            gl_FragColor = vec4(0.009, 0.012, 0.016, contact);
          }`}
      />
    </mesh>
  );
}
