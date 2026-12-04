import type { Camera, Mesh, Scene, WebGLRenderer } from "three";
import type { PreparedReflection } from "./reflection";
import type { Tier, Vehicle } from "../vehicles/contract";

export interface RoomInstance {
  foreground?: readonly Mesh[] | undefined;
  frame?(camera: Camera, elapsed: number, reveal: boolean): void;
  dispose(): void;
}
export interface Environment {
  id: string;
  label: string;
  fixture?: boolean;
  version: number;
  preview: string;
  exhibitionPreview?: string;
  lighting: {
    sky: string;
    key: string;
    power: number;
    reflection: number;
    exposure: number;
  };
  fog?: { color: string; density: number };
  shadows: { radius: number; strength: number };
  placement: { referenceLength: number; referenceDistance: number };
  camera: { minDistance: number; maxDistance: number; polarLimit: number };
  tiers: Record<
    Tier,
    {
      images: string[];
      reflectionMap?: string;
      reflectionSize: number;
      shadowSize: number;
    }
  >;
  build(context: RoomContext): RoomInstance;
}
export interface RoomContext {
  room: Environment;
  scene: Scene;
  gl: WebGLRenderer;
  vehicle: Vehicle;
  tier: Tier;
  images: HTMLImageElement[];
  reflection?: PreparedReflection | undefined;
  detail?: boolean | undefined;
}
export function registerEnvironments(
  first: Environment,
  ...rest: Environment[]
): [Environment, ...Environment[]] {
  const entries: [Environment, ...Environment[]] = [first, ...rest];
  if (new Set(entries.map((e) => e.id)).size !== entries.length)
    throw new Error("Duplicate environment ID");
  for (const e of entries) {
    if (
      !e.id ||
      !e.label ||
      !e.preview ||
      !Number.isInteger(e.version) ||
      e.version < 1 ||
      !(e.camera.polarLimit > 0 && e.camera.polarLimit <= Math.PI) ||
      !(
        e.shadows.radius >= 0 &&
        e.shadows.strength >= 0 &&
        e.shadows.strength <= 1
      ) ||
      !(e.lighting.power >= 0 && e.lighting.reflection >= 0) ||
      (e.fog && !(e.fog.density >= 0)) ||
      !(e.lighting.exposure > 0) ||
      !(e.placement.referenceLength > 0 && e.placement.referenceDistance > 0) ||
      !(e.camera.minDistance > 0 && e.camera.maxDistance > e.camera.minDistance)
    )
      throw new Error(
        `Invalid environment ${e.id || "(missing ID)"}: check metadata, camera range, placement, shadows and lighting`,
      );
    for (const tier of ["standard", "compact"] as const) {
      const quality = e.tiers[tier];
      if (
        !quality ||
        !Array.isArray(quality.images) ||
        !Number.isInteger(quality.shadowSize) ||
        !Number.isInteger(quality.reflectionSize) ||
        !(quality.shadowSize > 0 && quality.reflectionSize > 0)
      )
        throw new Error(
          `Invalid environment ${e.id}: ${tier} needs an image list and positive integer resolutions`,
        );
      if (
        quality.reflectionMap !== undefined &&
        (typeof quality.reflectionMap !== "string" ||
          !quality.reflectionMap.trim())
      )
        throw Error(
          `Invalid environment ${e.id}: ${tier} reflectionMap needs an asset URL`,
        );
    }
  }
  return entries;
}
