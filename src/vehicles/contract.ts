import { z } from "zod";

const id = z.string().regex(/^[a-z][a-z0-9_]*$/);
const label = z.string().trim().min(1);
const vector = z.tuple([z.number(), z.number(), z.number()]);
const property = z.enum(["color", "metalness", "roughness", "clearcoat"]);
const fraction = z.number().min(0).max(1);
const finish = z.strictObject({
  color: z
    .string()
    .regex(/^#[a-fA-F0-9]{6}$/)
    .optional(),
  metalness: fraction.optional(),
  roughness: fraction.optional(),
  clearcoat: fraction.optional(),
});
const identified = z.object({ id, label });
const modelPath = z
  .string()
  .regex(/^\/models\/(?:[a-z0-9_-]+\/)+\d+\.\d+\.\d+\/[a-z0-9_-]+\.glb$/);
const definition = z.strictObject({
  schemaVersion: z.literal(1),
  configurationVersion: z.int().positive(),
  assetVersion: z.string().regex(/^\d+\.\d+\.\d+$/),
  id,
  label,
  resources: z.object({
    standard: modelPath,
    compact: modelPath,
    textures: z.array(
      z.object({
        name: label,
        usage: z.enum([
          "color",
          "emission",
          "normal",
          "metallicRoughness",
          "occlusion",
        ]),
      }),
    ),
  }),
  orientation: z.object({
    up: z.literal("+Y"),
    front: z.literal("+Z"),
    unit: z.literal("m"),
  }),
  dimensions: vector,
  bounds: z.object({ min: vector, max: vector }),
  components: z.record(id, z.object({ node: id, label })),
  materials: z.array(
    identified.extend({
      material: label,
      properties: z.array(property).min(1),
    }),
  ),
  motions: z.array(
    identified.extend({ clip: label, pivot: id, origin: vector, axis: vector }),
  ),
  cameras: z
    .array(
      identified.extend({
        eye: vector,
        target: vector,
        focalLength: z.number().min(12).max(200),
      }),
    )
    .min(1),
  inspection: z.array(identified.extend({ component: id })),
  assemblies: z.array(z.object({ component: id, translation: vector })),
  variants: z.array(
    identified.extend({
      socket: id,
      options: z
        .array(identified.extend({ components: z.array(id).min(1) }))
        .min(1),
    }),
  ),
  defaults: z.object({
    materials: z.record(id, finish),
    variants: z.record(id, id),
  }),
  capabilities: z.object({
    materials: z.boolean(),
    motion: z.boolean(),
    variants: z.boolean(),
    inspection: z.boolean(),
    explosion: z.boolean(),
  }),
});
export type Vehicle = z.infer<typeof definition>;
export type Finish = z.infer<typeof finish>;
export type Configuration = Vehicle["defaults"];
export type View = Vehicle["cameras"][number];
export type Vec3 = z.infer<typeof vector>;
export type Tier = "compact" | "standard";

function requireValue(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`Invalid vehicle definition: ${message}`);
}
function unique(ids: string[]) {
  requireValue(
    new Set(ids).size === ids.length,
    `duplicate binding in ${ids.join(", ")}`,
  );
}
export function parseVehicle(input: unknown): Vehicle {
  const v = definition.parse(input);
  for (const [i, size] of v.dimensions.entries())
    requireValue(
      size > 0 &&
        Math.abs((v.bounds.max[i] ?? 0) - (v.bounds.min[i] ?? 0) - size) <
          0.001,
      "dimensions and bounds disagree",
    );
  const ref = (key: string) =>
    requireValue(Object.hasOwn(v.components, key), `unknown component ${key}`);
  unique(Object.values(v.components).map((c) => c.node));
  for (const items of [
    v.materials,
    v.cameras,
    v.motions,
    v.variants,
    v.inspection,
  ])
    unique(items.map((item) => item.id));
  unique(v.materials.map((s) => s.material));
  unique(v.assemblies.map((s) => s.component));
  unique(v.motions.map((s) => s.clip));
  for (const pose of v.cameras)
    requireValue(
      pose.eye.some((p, i) => p !== pose.target[i]),
      "degenerate camera",
    );
  for (const entry of [...v.inspection, ...v.assemblies]) ref(entry.component);
  for (const m of v.motions) {
    ref(m.pivot);
    requireValue(
      Math.abs(Math.hypot(...m.axis) - 1) < 0.0001,
      "motion axis must be normalized",
    );
  }
  for (const slot of v.materials) {
    unique(slot.properties);
    const value = v.defaults.materials[slot.id];
    requireValue(
      value &&
        Object.keys(value).length === slot.properties.length &&
        slot.properties.every((p) => value[p] !== undefined),
      `defaults for ${slot.id}`,
    );
  }
  for (const variant of v.variants) {
    ref(variant.socket);
    unique(variant.options.map((o) => o.id));
    unique(variant.options.flatMap((o) => o.components));
    for (const opt of variant.options) opt.components.forEach(ref);
    requireValue(
      variant.options.some((o) => o.id === v.defaults.variants[variant.id]),
      `default for ${variant.id}`,
    );
  }
  requireValue(
    Object.keys(v.defaults.materials).length === v.materials.length &&
      Object.keys(v.defaults.variants).length === v.variants.length,
    "unknown defaults",
  );
  const features = {
    materials: v.materials.length > 0,
    motion: v.motions.length > 0,
    variants: v.variants.some((g) => g.options.length > 1),
    inspection: v.inspection.length > 0,
    explosion: v.assemblies.length > 0,
  };
  for (const k of Object.keys(features) as (keyof typeof features)[])
    requireValue(v.capabilities[k] === features[k], `capability ${k}`);
  return v;
}

// Builds address semantic IDs. An incompatible change requires a new configurationVersion.
export function restoreConfiguration(
  v: Vehicle,
  saved: unknown,
): Configuration {
  const result = structuredClone(v.defaults);
  const envelope = z
    .object({
      vehicleId: z.literal(v.id),
      configurationVersion: z.literal(v.configurationVersion),
      assetVersion: z.string(),
      materials: z.record(z.string(), z.unknown()),
      variants: z.record(z.string(), z.string()),
    })
    .safeParse(saved);
  if (!envelope.success) return result;
  for (const slot of v.materials) {
    const values = envelope.data.materials[slot.id];
    if (typeof values !== "object" || !values) continue;
    for (const key of slot.properties) {
      const checked = finish.safeParse({ [key]: Reflect.get(values, key) });
      if (checked.success && checked.data[key] !== undefined)
        Object.assign(result.materials[slot.id] ?? {}, checked.data);
    }
  }
  for (const group of v.variants) {
    const chosen = envelope.data.variants[group.id];
    if (chosen && group.options.some((o) => o.id === chosen))
      result.variants[group.id] = chosen;
  }
  return result;
}
