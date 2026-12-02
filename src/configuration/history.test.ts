import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import catalog from "../vehicles/catalog.json";
import { parseVehicle, restoreConfiguration } from "../vehicles/contract";
import {
  initialHistory,
  updateHistory,
  buildEnvelope,
  buildKey,
} from "./history";

const vehicles = catalog.map((c) =>
  parseVehicle(JSON.parse(readFileSync(`public${c.definition}`, "utf8"))),
);
const [v, fixture] = vehicles;
if (!v || !fixture) throw Error("Both vehicle fixtures are required");
it("coalesces a material gesture and discards redo when a new edit branches", () => {
  const start = initialHistory(v);
  let h = start;
  for (const roughness of [0.4, 0.6, 0.75])
    h = updateHistory(v, h, {
      type: "material",
      id: "finish",
      values: { roughness },
      gesture: 1,
    });
  expect(h.past).toEqual([start.current]);
  const back = updateHistory(v, h, { type: "undo" });
  expect(back.current).toEqual(start.current);
  expect(updateHistory(v, back, { type: "redo" }).current).toEqual(h.current);
  const branched = updateHistory(v, back, {
    type: "variant",
    id: "wheels",
    choice: "blade",
  });
  expect(branched.future).toEqual([]);
  expect(v.defaults.variants.wheels).toBe("fork");
});
it("resets a category or the entire build and restores a serializable envelope", () => {
  let h = updateHistory(v, initialHistory(v), {
    type: "material",
    id: "finish",
    values: { color: "#cc7733" },
  });
  h = updateHistory(v, h, { type: "package", category: "aero", id: "circuit" });
  expect(h.current.variants).toMatchObject({
    rear_aero: "wing",
    splitter: "club",
    diffuser: "club",
  });
  expect(
    restoreConfiguration(
      v,
      JSON.parse(JSON.stringify(buildEnvelope(v, h.current))),
    ),
  ).toEqual(h.current);
  expect(buildKey(fixture)).not.toEqual(buildKey(v));
  expect(restoreConfiguration(fixture, buildEnvelope(v, h.current))).toEqual(
    fixture.defaults,
  );
  const reset = updateHistory(v, h, { type: "reset", category: "aero" });
  expect(reset.current.variants).toEqual(v.defaults.variants);
  expect(reset.current.materials.finish?.color).toBe("#cc7733");
  expect(updateHistory(v, reset, { type: "undo" }).current).toBe(h.current);
  expect(updateHistory(v, h, { type: "reset" }).current).toEqual(v.defaults);
});
it("rejects unsupported edits and broken studio references", () => {
  const h = initialHistory(v);
  for (const values of [
    { metalness: 1.4 },
    { roughness: 0 },
    { surface: "suede" as const },
  ])
    expect(
      updateHistory(v, h, { type: "material", id: "finish", values }),
    ).toBe(h);
  expect(
    updateHistory(v, h, {
      type: "material",
      id: "stitch",
      values: { iridescence: 1 },
    }),
  ).toBe(h);
  expect(
    updateHistory(v, h, { type: "variant", id: "wheels", choice: "unknown" }),
  ).toBe(h);
  const invalid = structuredClone(v);
  const p = invalid.studio?.categories.flatMap((c) => c.packages ?? [])[0];
  if (!p) throw Error("Missing package");
  p.variants.wheels = "blade";
  expect(() => parseVehicle(invalid)).toThrow("component package");
});
