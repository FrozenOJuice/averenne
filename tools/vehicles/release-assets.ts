import { readFileSync, readdirSync } from "node:fs";
import { resolve, relative, isAbsolute } from "node:path";
import type { Plugin } from "vite";
import { parseVehicle } from "../../src/vehicles/contract.ts";
import catalog from "../../src/vehicles/catalog.json" with { type: "json" };

// Archive revisions remain available to authoring and migration tests. Ship the
// reference graph, including any older binary still used by a current definition.
export function releaseAssets(): Plugin {
  let publicRoot: string;
  return {
    name: "averenne-release-assets",
    apply: "build",
    configResolved(config) {
      publicRoot = config.publicDir;
    },
    generateBundle: {
      order: "post",
      handler(_, bundle) {
        const models = new Set<string>();
        for (const row of catalog) {
          const v = parseVehicle(
            JSON.parse(
              readFileSync(resolve(publicRoot, `.${row.definition}`), "utf8"),
            ),
          );
          if (v.id !== row.id)
            throw Error(`Registry ID mismatch in ${row.definition}`);
          models.add(row.definition);
          models.add(v.resources.standard);
          models.add(v.resources.compact);
          for (const group of v.variants)
            for (const option of group.options)
              if (option.preview) models.add(option.preview);
        }
        const ship = (path: string) => {
          const fileName = relative(publicRoot, path);
          if (fileName.startsWith("..") || isAbsolute(fileName))
            throw Error(`Invalid public asset path: ${fileName}`);
          this.emitFile({
            type: "asset",
            fileName: fileName.split("\\").join("/"),
            source: readFileSync(path),
          });
        };
        for (const file of models) ship(resolve(publicRoot, `.${file}`));
        for (const entry of readdirSync(publicRoot, { withFileTypes: true })) {
          if (entry.name === "models") continue;
          const path = resolve(publicRoot, entry.name);
          if (entry.isFile()) ship(path);
          if (entry.isDirectory())
            for (const child of readdirSync(path, {
              recursive: true,
              withFileTypes: true,
            }))
              if (child.isFile()) ship(resolve(child.parentPath, child.name));
        }
        const index = bundle["index.html"];
        if (index?.type !== "asset")
          this.error("Missing production HTML entry");
        this.emitFile({
          type: "asset",
          fileName: "study/index.html",
          source: index.source,
        });
      },
    },
  };
}
