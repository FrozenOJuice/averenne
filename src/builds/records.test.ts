import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import catalog from "../vehicles/catalog.json";
import { parseVehicle } from "../vehicles/contract";
import { readLink, resolveBuild, snapshot } from "./records";

const v = parseVehicle(
  JSON.parse(readFileSync(`public${catalog[0]?.definition}`, "utf8")),
);
const original = snapshot(
  v,
  v.defaults,
  "gallery",
  v.cameras[0]?.id ?? "",
  null,
);
const encode = (o: unknown) =>
  `#build=${Buffer.from(JSON.stringify(o)).toString("base64url")}`;
it("validates links and resolves supported choices from earlier asset revisions", () => {
  const saved = readLink(
    encode({
      ...original,
      assetVersion: "0.9.0",
      variants: { ...original.variants, wheels: "retired" },
      materials: {
        ...original.materials,
        finish: { color: "#112233", roughness: -2 },
      },
    }),
  );
  if (!saved) throw Error("Missing link");
  const c = resolveBuild(v, saved);
  expect(c.materials.finish).toEqual({
    ...v.defaults.materials.finish,
    color: "#112233",
  });
  expect(c.variants).toEqual(v.defaults.variants);
  expect(() =>
    resolveBuild(v, { ...saved, configurationVersion: 999 }),
  ).toThrow();
  expect(() => resolveBuild(v, { ...saved, vehicleId: "retired" })).toThrow();
});
it("rejects malformed, oversized and unknown-version links", () => {
  expect(readLink("#elsewhere")).toBeNull();
  for (const hash of [
    encode({ ...original, version: 8 }),
    encode({ ...original, orbit: { eye: [0, 0, 0], target: [0, 0, 0] } }),
    "#build=abc!",
    `#build=${"x".repeat(33000)}`,
  ])
    expect(() => readLink(hash)).toThrow();
});

it.each(["1.2.0", "1.3.0", "1.4.0", "1.5.0"])(
  "restores the shipped SR1 %s fitment and material values",
  (revision) => {
    const old = parseVehicle(
      JSON.parse(
        readFileSync(`public/models/sr1/${revision}/definition.json`, "utf8"),
      ),
    );
    const configured = {
      materials: {
        ...old.defaults.materials,
        calipers: { ...old.defaults.materials.calipers, color: "#314b3b" },
      },
      variants: Object.fromEntries(
        old.variants.map((group) => [group.id, group.options.at(-1)?.id ?? ""]),
      ),
    };
    const saved = snapshot(old, configured, "blackbox", "rear", null);
    const restored = readLink(encode(saved));
    expect(restored?.assetVersion).toBe(revision);
    if (!restored) throw Error("Missing SR1 build");
    expect(resolveBuild(v, restored)).toEqual(configured);
  },
);
