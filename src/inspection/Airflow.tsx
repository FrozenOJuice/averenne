import { useLayoutEffect } from "react";
import { useThree } from "@react-three/fiber";
import {
  CatmullRomCurve3,
  ConeGeometry,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  TubeGeometry,
  Vector3,
  type BufferGeometry,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Vec3 } from "../vehicles/contract";

export function Airflow({ paths }: { paths: Vec3[][] }) {
  const { scene, invalidate } = useThree();
  useLayoutEffect(() => {
    const parts: BufferGeometry[] = [];
    for (const path of paths) {
      const curve = new CatmullRomCurve3(path.map((p) => new Vector3(...p)));
      parts.push(new TubeGeometry(curve, 64, 0.007, 6, false));
      for (const t of [0.32, 0.77]) {
        const arrow = new ConeGeometry(0.029, 0.13, 10),
          point = curve.getPointAt(t);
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
    const material = new MeshBasicMaterial({ color: "#aadfd3" });
    const mesh = new Mesh(geometry, material);
    scene.add(mesh);
    invalidate();
    return () => {
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
      invalidate();
    };
  }, [paths, scene, invalidate]);
  return null;
}
