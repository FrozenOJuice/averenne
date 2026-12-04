import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import catalog from "./catalog.json";
import { parseVehicle, restoreConfiguration } from "./contract";
import { frameVehicle } from "../engine/framing";
import { PerspectiveCamera, Vector3 } from "three";

const definitions = catalog.map((entry) =>
  parseVehicle(JSON.parse(readFileSync(`public${entry.definition}`, "utf8"))),
);
for (const v of definitions) {
  it(`frames ${v.label} at portrait and reference aspect ratios`, () => {
    for (const a of [390 / 844, 1.6]) {
      for (const view of v.cameras) {
        const f = frameVehicle(v, view, a),
          cam = new PerspectiveCamera(f.fov, a, 0.01, 100);
        cam.position.setFromSpherical(f.offset).add(f.target);
        cam.lookAt(f.target);
        cam.updateMatrixWorld();
        for (const x of [v.bounds.min[0], v.bounds.max[0]])
          for (const y of [v.bounds.min[1], v.bounds.max[1]])
            for (const z of [v.bounds.min[2], v.bounds.max[2]]) {
              const ndc = new Vector3(x, y, z).project(cam);
              expect(Math.abs(ndc.x)).toBeLessThanOrEqual(1.000001);
              expect(Math.abs(ndc.y)).toBeLessThan(1);
            }
      }
    }
  });
}
const primary = definitions[0];
if (!primary) throw new Error("No registered vehicles");
it("rejects unsupported schema, dangling hinges, inconsistent bounds, duplicate IDs and invented capabilities", () => {
  for (const change of [
    { schemaVersion: 2 },
    { motions: primary.motions.map((m) => ({ ...m, pivot: "absent" })) },
    { dimensions: [2, 1, 3] },
    { cameras: [...primary.cameras, ...primary.cameras] },
    {
      capabilities: {
        ...primary.capabilities,
        variants: !primary.capabilities.variants,
      },
    },
  ])
    expect(() => parseVehicle({ ...primary, ...change })).toThrow();
});
it("restores supported properties across a compatible revision and defaults retired or malformed options", () => {
  const data = {
    vehicleId: primary.id,
    configurationVersion: 1,
    assetVersion: "0.9.0",
    materials: {
      finish: { color: "#ee9900", roughness: 2 },
      retired: { color: "#ffffff" },
    },
    variants: { wheels: "removed" },
  };
  const result = restoreConfiguration(primary, data);
  expect(result.materials.finish).toEqual({
    ...primary.defaults.materials.finish,
    color: "#ee9900",
  });
  expect(result.variants).toEqual(primary.defaults.variants);
  expect(
    restoreConfiguration(primary, { ...data, configurationVersion: 9 }),
  ).toEqual(primary.defaults);
  expect(
    restoreConfiguration(primary, { ...data, vehicleId: "different" }),
  ).toEqual(primary.defaults);
});

it("names invalid spatial bindings and rejects non-image preview paths", () => {
  const target = primary.inspection[0];
  const variant = primary.variants[0];
  if (!target || !variant) throw Error("Missing audit inputs");
  expect(() =>
    parseVehicle({
      ...primary,
      inspection: [{ ...target, category: "absent" }],
    }),
  ).toThrow(/unknown configuration category absent/);
  expect(() =>
    parseVehicle({ ...primary, inspection: [{ ...target, view: "absent" }] }),
  ).toThrow(/unknown inspection camera absent/);
  expect(() =>
    parseVehicle({
      ...primary,
      variants: [
        {
          ...variant,
          options: variant.options.map((option) => ({
            ...option,
            preview: "/models/../index.html",
          })),
        },
      ],
    }),
  ).toThrow(/versioned image/);
});

it("rejects invalid airflow bindings and control points", () => {
  const guide = primary.guide;
  const response = guide?.flowResponses?.[0];
  if (!guide || !response) throw Error("Missing SR1 flow response");
  for (const change of [
    { component: "absent" },
    { component: undefined },
    { action: "headlights" },
    { motion: "absent" },
    { motion: "release_left", action: "wing_circuit" },
    { paths: [guide.flow.length] },
    { knots: [{ index: 100, offset: [0, 0, 0] }] },
  ]) {
    expect(() =>
      parseVehicle({
        ...primary,
        guide: { ...guide, flowResponses: [{ ...response, ...change }] },
      }),
    ).toThrow(/airflow/);
  }
});
