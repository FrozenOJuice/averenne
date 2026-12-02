// Blender can import a plain GLB. Decode the reviewed shipping file without simplifying it.
import { mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";

const [input, output] = process.argv.slice(2);
if (!input || !output || input === output)
  throw Error(
    "Usage: node tools/vehicles/decode-review.mjs input.glb review.glb",
  );
await MeshoptDecoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.decoder": MeshoptDecoder });
const doc = await io.read(input);
doc
  .getRoot()
  .listExtensionsUsed()
  .find((ext) => ext.extensionName === "EXT_meshopt_compression")
  ?.dispose();
await mkdir(dirname(output), { recursive: true });
await io.write(output, doc);
