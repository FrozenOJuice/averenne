import { FogExp2 } from "three";
import type { RoomContext, RoomInstance } from "./contract";

export function mountEnvironment(context: RoomContext): RoomInstance {
  const { scene, gl, room } = context;
  const { fog, background, environment, environmentIntensity } = scene;
  const autoShadow = gl.shadowMap.autoUpdate,
    exposure = gl.toneMappingExposure;
  const instance = room.build(context);
  scene.fog = room.fog ? new FogExp2(room.fog.color, room.fog.density) : null;
  gl.toneMappingExposure = room.lighting.exposure;
  return {
    foreground: instance.foreground,
    frame(camera, elapsed, reveal) {
      instance.frame?.(camera, elapsed, reveal);
    },
    dispose() {
      instance.dispose();
      Object.assign(scene, {
        fog,
        background,
        environment,
        environmentIntensity,
      });
      gl.shadowMap.autoUpdate = autoShadow;
      gl.toneMappingExposure = exposure;
    },
  };
}
