// Validate a single packed revision before switching its catalog pointer.
import { readFile, writeFile, rename, open, unlink } from "node:fs/promises";
import { createHash } from "node:crypto";
import { parseVehicle } from "../../src/vehicles/contract.ts";
const [definition, displayName, flag] = process.argv.slice(2);
if (
  !/^\/models\/[a-z][a-z0-9_]*\/\d+\.\d+\.\d+\/definition\.json$/.test(
    definition ?? "",
  ) ||
  !displayName?.trim() ||
  (flag && flag !== "--fixture")
)
  throw Error(
    "Usage: npm run assets:register -- /models/<id>/<revision>/definition.json 'Display name' [--fixture]",
  );
const vehicle = parseVehicle(
  JSON.parse(await readFile(`public${definition}`, "utf8")),
);
if (
  definition !== `/models/${vehicle.id}/${vehicle.assetVersion}/definition.json`
)
  throw Error("Definition path, ID and revision must agree");
const report = JSON.parse(
  await readFile(`assets/generated/runtime/${vehicle.id}-exports.json`, "utf8"),
);
for (const tier of ["standard", "compact"]) {
  const checked = report.find(
    (r) =>
      r.vehicle === vehicle.id &&
      r.assetVersion === vehicle.assetVersion &&
      r.tier === tier,
  );
  const digest = createHash("sha256")
    .update(await readFile(`public${vehicle.resources[tier]}`))
    .digest("hex");
  if (
    checked?.sha256 !== digest ||
    checked.definitionSha256 !==
      createHash("sha256")
        .update(await readFile(`public${definition}`))
        .digest("hex")
  )
    throw Error(`Repack ${definition}: ${tier} validation is stale`);
}
const path = "src/vehicles/catalog.json";
const lock = await open(`${path}.lock`, "wx");
try {
  const rows = JSON.parse(await readFile(path, "utf8"));
  if (new Set(rows.map((r) => r.id)).size !== rows.length)
    throw Error("Duplicate existing vehicle ID in catalog");
  const index = rows.findIndex((r) => r.id === vehicle.id);
  const row = {
    label: vehicle.label,
    definition,
    displayName,
    id: vehicle.id,
    ...(flag || rows[index]?.fixture ? { fixture: true } : {}),
  };
  if (index < 0) rows.push(row);
  else rows[index] = row;
  const temp = `${path}.${process.pid}.tmp`;
  await writeFile(temp, `${JSON.stringify(rows, null, 2)}\n`);
  await rename(temp, path);
} finally {
  await lock.close();
  await unlink(`${path}.lock`);
}
