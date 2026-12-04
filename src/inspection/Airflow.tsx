import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  CatmullRomCurve3,
  ConeGeometry,
  Float32BufferAttribute,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  TubeGeometry,
  Vector3,
  type BufferGeometry,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Vec3, Vehicle } from "../vehicles/contract";

type Guide = NonNullable<Vehicle["guide"]>;
type Response = NonNullable<Guide["flowResponses"]>[number];

function geometryFor(paths: Vec3[][], response?: Response) {
  const parts: BufferGeometry[] = [];
  for (const [index, path] of paths.entries()) {
    const points = path.map((p) => new Vector3(...p));
    if (response?.paths.includes(index))
      for (const knot of response.knots)
        points[knot.index]?.add(new Vector3(...knot.offset));
    const curve = new CatmullRomCurve3(points);
    const tube = new TubeGeometry(curve, 64, 0.006, 6, false);
    const uv = tube.getAttribute("uv");
    tube.setAttribute(
      "flowAlong",
      new Float32BufferAttribute(
        Array.from({ length: uv.count }, (_, i) => uv.getX(i)),
        1,
      ),
    );
    parts.push(tube);
    for (const t of [0.32, 0.77]) {
      const arrow = new ConeGeometry(0.018, 0.095, 8),
        point = curve.getPointAt(t);
      arrow.setAttribute(
        "flowAlong",
        new Float32BufferAttribute(
          new Float32Array(arrow.getAttribute("position").count).fill(t),
          1,
        ),
      );
      arrow.applyQuaternion(
        new Quaternion().setFromUnitVectors(
          new Vector3(0, 1, 0),
          curve.getTangentAt(t),
        ),
      );
      parts.push(arrow.translate(point.x, point.y, point.z));
    }
  }
  const geometry = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return geometry;
}

export function Airflow({
  guide,
  variants,
  choices,
  deployment,
  motion,
  reduced,
}: {
  guide: Guide;
  variants: Vehicle["variants"];
  choices: Record<string, string>;
  deployment: (action: string) => number;
  motion: (id: string) => number;
  reduced: boolean;
}) {
  const { scene, invalidate } = useThree();
  const object = useRef<Mesh | null>(null);
  const phase = useMemo(() => ({ value: 0 }), []);
  const installed = useMemo(
    () =>
      new Set(
        variants.flatMap(
          (group) =>
            group.options.find((option) => option.id === choices[group.id])
              ?.components ?? [],
        ),
      ),
    [variants, choices],
  );
  useLayoutEffect(() => {
    const geometry = geometryFor(guide.flow);
    // Each authored shape uses the same tube/arrow topology. The GPU blends their
    // displacements using the actual clip and actuator travel.
    if (guide.flowResponses?.length) {
      geometry.morphAttributes.position = guide.flowResponses.map(
        (response) => {
          const shape = geometryFor(guide.flow, response);
          const positions = shape.getAttribute("position");
          positions.name = [
            response.component,
            response.action,
            response.motion,
          ]
            .filter(Boolean)
            .join("/");
          shape.dispose();
          return positions;
        },
      );
    }
    const material = new MeshBasicMaterial({
      color: "#bceee4",
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.flowPhase = phase;
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nattribute float flowAlong; varying float vFlowAlong;",
        )
        .replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvFlowAlong = flowAlong;",
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nuniform float flowPhase; varying float vFlowAlong;",
        )
        .replace(
          "#include <opaque_fragment>",
          `
          float edge = smoothstep(0.0, 0.1, vFlowAlong) * (1.0 - smoothstep(0.82, 1.0, vFlowAlong));
          float trail = fract(vFlowAlong * 2.0 - flowPhase);
          float pulse = smoothstep(0.34, 0.75, trail) * (1.0 - smoothstep(0.84, 1.0, trail));
          diffuseColor.a *= edge * mix(0.46, 0.96, pulse);
          #include <opaque_fragment>
        `,
        );
    };
    const mesh = new Mesh(geometry, material);
    mesh.name = "Inspection airflow";
    object.current = mesh;
    scene.add(mesh);
    invalidate();
    return () => {
      object.current = null;
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
      invalidate();
    };
  }, [guide, scene, invalidate, phase]);
  useLayoutEffect(() => {
    if (reduced) {
      invalidate();
      return;
    }
    const timer = window.setInterval(() => {
      if (!document.hidden) invalidate();
    }, 1000 / 30);
    return () => window.clearInterval(timer);
  }, [reduced, invalidate]);
  useFrame(({ clock }) => {
    phase.value = reduced ? 0 : (clock.elapsedTime * 0.9) % 1;
    const weights = object.current?.morphTargetInfluences;
    if (!weights) return;
    guide.flowResponses?.forEach((response, i) => {
      const fitted = !response.component || installed.has(response.component);
      const travel = response.motion
        ? motion(response.motion)
        : response.action
          ? deployment(response.action)
          : 1;
      weights[i] = fitted ? travel : 0;
    });
  });
  return null;
}
