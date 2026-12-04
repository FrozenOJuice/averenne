import { z } from "zod";
import { buildEnvelope } from "../configuration/history";
import {
  restoreConfiguration,
  type Configuration,
  type Vehicle,
} from "../vehicles/contract";

const point = z.tuple([
  z.number().min(-10000).max(10000),
  z.number().min(-10000).max(10000),
  z.number().min(-10000).max(10000),
]);
const orbitSchema = z
  .object({
    eye: point,
    target: point,
    lens: z.number().positive().max(1000).optional(),
  })
  .refine(
    (p) => Math.hypot(...p.eye.map((v, i) => v - (p.target[i] ?? 0))) > 0.01,
  );
export type OrbitPose = z.infer<typeof orbitSchema>;
const snapshotSchema = z.object({
  version: z.literal(1),
  room: z.string().max(80),
  view: z.string().max(80),
  orbit: orbitSchema.nullable(),
  vehicleId: z.string().max(80),
  assetVersion: z.string().max(40),
  configurationVersion: z.number().int().positive(),
  materials: z.record(
    z.string(),
    z.record(z.string(), z.union([z.string().max(80), z.number()])),
  ),
  variants: z.record(z.string(), z.string().max(80)),
});
export type Snapshot = z.infer<typeof snapshotSchema>;
export function snapshot(
  v: Vehicle,
  c: Configuration,
  room: string,
  view: string,
  orbit: OrbitPose | null,
): Snapshot {
  return snapshotSchema.parse({
    version: 1,
    room,
    view,
    orbit,
    ...buildEnvelope(v, c),
  });
}
export function resolveBuild(v: Vehicle, s: Snapshot) {
  if (s.vehicleId !== v.id || s.configurationVersion !== v.configurationVersion)
    throw Error(
      "This build requires a different vehicle or configuration version.",
    );
  return restoreConfiguration(v, s);
}
export function shareURL(s: Snapshot) {
  const bytes = new TextEncoder().encode(JSON.stringify(s));
  const url = new URL(location.href);
  url.search = "";
  url.hash =
    "build=" +
    btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(""))
      .replaceAll("+", "-")
      .replaceAll("/", "_")
      .replace(/=+$/, "");
  return url.href;
}
export function readLink(hash: string) {
  if (!hash.startsWith("#build=")) return null;
  if (hash.length > 32000) throw Error("This build link is too large.");
  try {
    return snapshotSchema.parse(
      JSON.parse(
        new TextDecoder().decode(
          Uint8Array.from(
            atob(hash.slice(7).replaceAll("-", "+").replaceAll("_", "/")),
            (c) => c.charCodeAt(0),
          ),
        ),
      ),
    );
  } catch {
    throw Error("This build link is invalid or uses an unsupported version.");
  }
}

const recordSchema = z.object({
  id: z.uuid(),
  name: z.string().trim().min(1).max(64),
  build: snapshotSchema,
  image: z
    .string()
    .max(108000)
    .regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/)
    .optional()
    .catch(undefined),
});
export type Saved = z.infer<typeof recordSchema>;
export function buildId() {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  // A phone on a local HTTP origin has getRandomValues but no randomUUID.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(
    "",
  );
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
}
async function withStore<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open("averenne.builds", 1);
    req.onupgradeneeded = () =>
      req.result.createObjectStore("builds", { keyPath: "id" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction("builds", mode);
      const req = operation(tx.objectStore("builds"));
      tx.oncomplete = () => resolve(req.result);
      tx.onabort = () => reject(tx.error);
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
export async function readShelf() {
  const data = await withStore("readonly", (store) => store.getAll());
  return data
    .flatMap((raw) => {
      const row = recordSchema.safeParse(raw);
      return row.success ? [row.data] : [];
    })
    .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
}
export function writeRecord(row: Saved) {
  const data = recordSchema.parse(row);
  return withStore("readwrite", (store) => store.add(data));
}
export function renameRecord(id: string, name: string) {
  return withStore("readwrite", (store) => {
    const req = store.get(id);
    req.onsuccess = () => {
      if (req.result) store.put({ ...req.result, name });
    };
    return req;
  });
}
export function deleteRecord(id: string) {
  return withStore("readwrite", (store) => store.delete(id));
}
