import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { NodeIO } from "@gltf-transform/core";
import {
  ALL_EXTENSIONS,
  EXTMeshoptCompression,
} from "@gltf-transform/extensions";
import {
  getBounds,
  reorder,
  simplify,
  textureCompress,
  weld,
} from "@gltf-transform/functions";
import validator from "gltf-validator";
import {
  MeshoptDecoder,
  MeshoptEncoder,
  MeshoptSimplifier,
} from "meshoptimizer";
import {
  parseVehicle,
  inspectionMaterials,
} from "../../src/vehicles/contract.ts";
import catalog from "../../src/vehicles/catalog.json" with { type: "json" };

const stage = "assets/generated/runtime";
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    "meshopt.encoder": MeshoptEncoder,
    "meshopt.decoder": MeshoptDecoder,
  });
await Promise.all([
  MeshoptDecoder.ready,
  MeshoptEncoder.ready,
  MeshoptSimplifier.ready,
]);
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
const pending = [];
const reports = [];
const candidate = process.argv[2];
if (
  candidate &&
  !/^\/models\/[a-z][a-z0-9_]*\/\d+\.\d+\.\d+\/definition\.json$/.test(
    candidate,
  )
)
  throw Error("Pass /models/<vehicle>/<revision>/definition.json");
for (const { definition } of candidate
  ? [{ definition: candidate }]
  : catalog) {
  const source = await readFile(path.join("public", definition));
  const vehicle = parseVehicle(JSON.parse(source.toString("utf8")));
  if (
    definition !==
    `/models/${vehicle.id}/${vehicle.assetVersion}/definition.json`
  )
    throw Error(`Registry path disagrees with vehicle identity: ${definition}`);
  const input = await readFile(path.join(stage, `${vehicle.id}.glb`));
  for (const tier of ["standard", "compact"]) {
    if (
      candidate &&
      vehicle.resources[tier] !==
        definition.replace("definition.json", `${tier}.glb`)
    )
      throw Error(
        `${vehicle.id}/${tier}: use a delivery path in the candidate revision before packing`,
      );
    const doc = await io.readBinary(input);
    await doc.transform(weld());
    if (doc.getRoot().listTextures().length) {
      const limit = tier === "compact" ? 1024 : 2048;
      await doc.transform(
        textureCompress({ resize: [limit, limit], targetFormat: "png" }),
      );
    }
    if (tier === "compact")
      await doc.transform(
        simplify({ simplifier: MeshoptSimplifier, ratio: 0.32, error: 0.0015 }),
      );
    await doc.transform(reorder({ encoder: MeshoptEncoder, target: "size" }));
    // Lossless index/vertex compression after tier selection. Keep normals and pivot transforms.
    doc.createExtension(EXTMeshoptCompression).setRequired(true);
    const bytes = await io.writeBinary(doc);
    const decoded = await io.readBinary(bytes);
    const root = decoded.getRoot();
    root
      .listExtensionsUsed()
      .find((ext) => ext.extensionName === "EXT_meshopt_compression")
      .dispose();
    const plain = await io.writeBinary(decoded);
    const checks = [];
    for (const [label, data] of [
      ["shipping", bytes],
      ["decoded", plain],
    ]) {
      const { issues } = await validator.validateBytes(data, {
        writeTimestamp: false,
        maxIssues: 200,
      });
      if (issues.numErrors)
        throw new Error(JSON.stringify({ tier, label, issues }));
      checks.push({
        label,
        errors: issues.numErrors,
        warnings: issues.numWarnings,
        messages: [...new Set(issues.messages.map((i) => i.code))],
      });
    }
    const nodes = root.listNodes();
    const lookup = new Map(nodes.map((n) => [n.getExtras().component_id, n]));
    if (lookup.size !== nodes.length || lookup.has(undefined))
      throw new Error("Missing or duplicate component IDs");
    for (const c of Object.values(vehicle.components))
      if (!lookup.has(c.node))
        throw new Error(
          `${vehicle.id}/${tier}: missing component_id ${c.node}`,
        );
    const materialNames = new Set(root.listMaterials().map((m) => m.getName()));
    for (const name of [
      ...vehicle.materials.map((s) => s.material),
      ...inspectionMaterials(vehicle),
    ])
      if (!materialNames.has(name))
        throw new Error(`Missing prepared material: ${name}`);
    for (const m of vehicle.motions) {
      const node = lookup.get(vehicle.components[m.pivot].node);
      const clip = root.listAnimations().find((a) => a.getName() === m.clip);
      if (
        !clip?.listChannels().some((c) => c.getTargetNode() === node) ||
        node
          .getWorldTranslation()
          .some((x, i) => Math.abs(x - m.origin[i]) > 0.001)
      )
        throw new Error(m.clip);
    }
    for (const group of vehicle.variants) {
      const socket = lookup.get(vehicle.components[group.socket].node);
      for (const option of group.options)
        for (const key of option.components) {
          let at = lookup.get(vehicle.components[key].node);
          while (at && at !== socket) at = at.getParentNode();
          if (!at) throw new Error(`Variant outside socket: ${key}`);
        }
    }
    for (const node of nodes) {
      const matrix = node.getWorldMatrix();
      if (!matrix.every(Number.isFinite) || node.getScale().some((s) => s <= 0))
        throw new Error(node.getName());
    }
    const images = root.listTextures();
    if (
      images.length !== vehicle.resources.textures.length ||
      images.some(
        (t) => !vehicle.resources.textures.some((r) => r.name === t.getName()),
      )
    )
      throw new Error("Texture inventory differs");
    await writeFile(
      path.join(stage, `${vehicle.id}-${tier}-decoded.glb`),
      plain,
    );
    const bounds = getBounds(root.listScenes()[0]);
    for (const key of ["min", "max"])
      if (
        bounds[key].some((x, i) => Math.abs(x - vehicle.bounds[key][i]) > 0.005)
      )
        throw new Error(
          `${vehicle.id}/${tier}: measured ${key} ${bounds[key]} differs from declared ${vehicle.bounds[key]}`,
        );
    const primitives = nodes.flatMap(
      (n) => n.getMesh()?.listPrimitives() ?? [],
    );
    const triangles = primitives.reduce(
      (n, p) =>
        n +
        (p.getIndices()?.getCount() ?? p.getAttribute("POSITION").getCount()) /
          3,
      0,
    );
    const destination = path.join("public", vehicle.resources[tier]);
    pending.push([destination, bytes]);
    reports.push({
      vehicle: vehicle.id,
      definitionSha256: digest(source),
      assetVersion: vehicle.assetVersion,
      tier,
      bytes: bytes.length,
      sha256: digest(bytes),
      triangles,
      primitives: primitives.length,
      nodes: nodes.length,
      materials: root.listMaterials().length,
      textures: root.listTextures().length,
      clips: root.listAnimations().map((a) => a.getName()),
      checks,
    });
  }
}
for (const [dest, bytes] of pending) {
  await mkdir(path.dirname(dest), { recursive: true });
  await writeFile(dest, bytes);
}
await writeFile(
  candidate
    ? path.join(stage, `${reports[0].vehicle}-exports.json`)
    : "docs/reviews/rendering/exports.json",
  `${JSON.stringify(reports, null, 2)}\n`,
);
console.table(
  reports.map(({ vehicle, tier, bytes, triangles, primitives }) => ({
    vehicle,
    tier,
    bytes,
    triangles,
    primitives,
  })),
);
