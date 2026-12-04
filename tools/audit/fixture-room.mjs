import { copyFile, readFile, stat, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

const [path, operation] = process.argv.slice(2);
if (!path || !["add", "replace", "remove"].includes(operation))
  throw Error("Pass an isolated checkout and add, replace or remove");
const root = resolve(path);
if (await stat(join(root, ".git")).catch(() => null))
  throw Error("The temporary room belongs in an isolated source copy");
const catalog = join(root, "src/environments/catalog.ts");
const version = operation === "replace" ? 2 : 1;
const source = (await readFile(catalog, "utf8"))
  .replace('import { freightCourt } from "./freight-court";\n', "")
  .replace(/^ {2}freightCourt\([12]\),\n/m, "");
if (operation === "remove") {
  await writeFile(catalog, source);
} else {
  const end = source.lastIndexOf("\n);");
  if (end < 0) throw Error("Could not locate the end of registerEnvironments");
  await copyFile(
    new URL("./fixtures/freight-court.ts", import.meta.url),
    join(root, "src/environments/freight-court.ts"),
  );
  await writeFile(
    catalog,
    `import { freightCourt } from "./freight-court";\n${source.slice(0, end)}\n  freightCourt(${version}),${source.slice(end)}`,
  );
}
