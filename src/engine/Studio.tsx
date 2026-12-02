import { useLayoutEffect } from "react";
import { useThree } from "@react-three/fiber";
import {
  Color,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
} from "three";
import type { Tier, Vehicle } from "../vehicles/contract";

const cards = [
  [-1.85, 5.1, -0.9, 4.2, 2.25, 6.5],
  [3.65, 3.25, -0.3, 0.84, 5.6, 8],
  [-3, 2.1, -0.4, 0.7, 5, 9],
  [0.1, 2, 4.4, 3.3, 1.5, 3.8],
  [-0.5, 2.7, -4.4, 3.8, 0.85, 6],
] as const;

export function Studio({ vehicle, tier }: { vehicle: Vehicle; tier: Tier }) {
  const { gl, scene, invalidate } = useThree();
  useLayoutEffect(() => {
    const room = new Scene();
    room.background = new Color(0.105, 0.113, 0.118);
    const plane = new PlaneGeometry();
    const panels = cards.map(([x, y, z, w, h, radiance], i) => {
      const material = new MeshBasicMaterial({
        color: new Color(radiance, radiance * 0.99, radiance * 0.97),
        side: DoubleSide,
      });
      const card = new Mesh(plane, material);
      card.position.set(x, y, z);
      card.lookAt(0, 0.5, 0);
      card.scale.set(w, h, 1);
      if (i === 1 || i === 2) card.rotateZ(Math.PI / 2);
      room.add(card);
      return material;
    });
    const generator = new PMREMGenerator(gl);
    const env = generator.fromScene(room, 0.018, 0.1, 50, {
      size: tier === "compact" ? 128 : 256,
    });
    scene.environment = env.texture;
    generator.dispose();
    plane.dispose();
    for (const mat of panels) mat.dispose();
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    invalidate();
    return () => {
      scene.environment = null;
      env.dispose();
    };
  }, [gl, scene, tier, invalidate]);
  const span = Math.max(...vehicle.dimensions);
  return (
    <>
      <color attach="background" args={["#2c3132"]} />
      <fog attach="fog" args={["#2c3132", span * 1.75, span * 6]} />
      <directionalLight
        position={[span * 0.8, span * 1.5, span * 0.6]}
        intensity={1.05}
        castShadow
        shadow-mapSize-width={tier === "standard" ? 2048 : 1024}
        shadow-mapSize-height={tier === "standard" ? 2048 : 1024}
        shadow-camera-left={-span * 0.77}
        shadow-camera-right={span * 0.77}
        shadow-camera-top={span * 0.77}
        shadow-camera-bottom={-span * 0.77}
        shadow-camera-near={span * 0.1}
        shadow-camera-far={span * 4}
        shadow-radius={5}
        shadow-normalBias={0.003}
        shadow-bias={-0.00015}
      />
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, vehicle.bounds.min[1] - 0.003, 0]}
        receiveShadow
      >
        <planeGeometry args={[span * 80, span * 80]} />
        <meshStandardMaterial color="#777e80" roughness={1} metalness={0} />
      </mesh>
    </>
  );
}
