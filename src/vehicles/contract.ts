import { z } from "zod";

const id = z.string().regex(/^[a-z][a-z0-9_]*$/);
const label = z.string().trim().min(1);
const vector = z.tuple([z.number(), z.number(), z.number()]);
const property = z.enum([
  "color",
  "metalness",
  "roughness",
  "clearcoat",
  "clearcoatRoughness",
  "iridescence",
  "surface",
]);
const fraction = z.number().min(0).max(1);
const finish = z.strictObject({
  color: z
    .string()
    .regex(/^#[a-fA-F0-9]{6}$/)
    .optional(),
  metalness: fraction.optional(),
  roughness: fraction.optional(),
  clearcoat: fraction.optional(),
  clearcoatRoughness: fraction.optional(),
  iridescence: fraction.optional(),
  surface: z.enum(["plain", "twill", "grain", "suede"]).optional(),
});
const identified = z.object({ id, label });
const pose = identified.extend({
  eye: vector,
  target: vector,
  focalLength: z.number().min(12).max(200),
  detail: z.boolean().optional(),
});
const category = identified.extend({
  view: id,
  materials: z.array(id),
  variants: z.array(id),
  packages: z
    .array(identified.extend({ variants: z.record(id, id) }))
    .optional(),
});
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
  studio: z
    .object({ views: z.array(pose), categories: z.array(category).min(1) })
    .optional(),
  materials: z.array(
    identified.extend({
      material: label,
      controlLabel: label.optional(),
      properties: z.array(property).min(1),
      palette: z
        .array(
          z.object({ label, color: z.string().regex(/^#[a-fA-F0-9]{6}$/) }),
        )
        .optional(),
      presets: z.array(identified.extend({ values: finish })).optional(),
      advanced: z.boolean().optional(),
      view: id.optional(),
    }),
  ),
  motions: z.array(
    identified.extend({ clip: label, pivot: id, origin: vector, axis: vector }),
  ),
  cameras: z.array(pose).min(1),
  inspection: z.array(identified.extend({ component: id })),
  assemblies: z.array(z.object({ component: id, translation: vector })),
  variants: z.array(
    identified.extend({
      socket: id,
      view: id.optional(),
      options: z
        .array(
          identified.extend({
            components: z.array(id),
            preview: z.string().startsWith("/models/").optional(),
          }),
        )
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
export type Category = z.infer<typeof category>;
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
        slot.properties.every((p) => value[p] !== undefined) &&
        validFinish(slot, value),
      `defaults for ${slot.id}`,
    );
  }
  unique(
    v.variants.flatMap((group) =>
      group.options.flatMap((option) => option.components),
    ),
  );
  for (const variant of v.variants) {
    ref(variant.socket);
    unique(variant.options.map((o) => o.id));
    requireValue(
      variant.options.every((o) => !o.components.includes(variant.socket)),
      "option controls its own socket",
    );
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
  if (v.studio) {
    const views = [...v.cameras, ...v.studio.views];
    unique(views.map((x) => x.id));
    unique(v.studio.categories.map((c) => c.id));
    unique(v.studio.categories.flatMap((c) => c.materials));
    unique(v.studio.categories.flatMap((c) => c.variants));
    for (const view of views)
      requireValue(
        view.eye.some((x, i) => x !== view.target[i]),
        "degenerate studio camera",
      );
    for (const slot of v.materials) {
      if (slot.view)
        requireValue(
          views.some((x) => x.id === slot.view),
          "unknown material camera",
        );
      unique((slot.presets ?? []).map((x) => x.id));
      for (const preset of slot.presets ?? [])
        requireValue(
          Object.keys(preset.values).length && validFinish(slot, preset.values),
          "unsupported finish preset",
        );
    }
    for (const group of v.variants)
      if (group.view)
        requireValue(
          views.some((v) => v.id === group.view),
          "unknown component camera",
        );
    for (const c of v.studio.categories) {
      requireValue(
        views.some((x) => x.id === c.view),
        "unknown studio view",
      );
      requireValue(
        c.materials.every((id) => v.materials.some((s) => s.id === id)) &&
          c.variants.every((id) =>
            v.variants.some((s) => s.id === id && s.options.length > 1),
          ),
        "unknown studio control",
      );
      unique((c.packages ?? []).map((x) => x.id));
      for (const pack of c.packages ?? [])
        requireValue(
          Object.keys(pack.variants).length > 0 &&
            Object.entries(pack.variants).every(
              ([id, choice]) =>
                c.variants.includes(id) &&
                v.variants
                  .find((g) => g.id === id)
                  ?.options.some((o) => o.id === choice),
            ),
          "invalid component package",
        );
    }
  }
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

export function validFinish(
  slot: Vehicle["materials"][number],
  values: Finish,
) {
  return (
    finish.safeParse(values).success &&
    Object.entries(values).every(
      ([key, value]) =>
        value !== undefined &&
        slot.properties.some((p) => p === key) &&
        (key !== "surface" ||
          value === "plain" ||
          slot.presets?.some((p) => p.values.surface === value)) &&
        (!slot.advanced || key !== "roughness" || Number(value) >= 0.04) &&
        (!slot.advanced ||
          key !== "clearcoatRoughness" ||
          Number(value) >= 0.03),
    )
  );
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
      if (
        checked.success &&
        validFinish(slot, checked.data) &&
        checked.data[key] !== undefined
      )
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
