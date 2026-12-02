import {
  validFinish,
  type Configuration,
  type Finish,
  type Vehicle,
} from "../vehicles/contract";
export type Edit =
  | { type: "material"; id: string; values: Finish; gesture?: number }
  | { type: "variant"; id: string; choice: string }
  | { type: "package"; category: string; id: string }
  | { type: "reset"; category?: string }
  | { type: "restore"; configuration: Configuration }
  | { type: "undo" | "redo" };
export interface History {
  past: Configuration[];
  current: Configuration;
  future: Configuration[];
  gesture: number | undefined;
}
export const initialHistory = (v: Vehicle): History => ({
  past: [],
  current: v.defaults,
  future: [],
  gesture: undefined,
});

export function updateHistory(v: Vehicle, h: History, edit: Edit): History {
  const { past, current, future } = h;
  if (edit.type === "undo" || edit.type === "redo") {
    const undo = edit.type === "undo";
    const next = (undo ? past : future).at(-1);
    if (!next) return h;
    return {
      current: next,
      past: undo ? past.slice(0, -1) : [...past, current],
      future: undo ? [...future, current] : future.slice(0, -1),
      gesture: undefined,
    };
  }
  let next = current;
  if (edit.type === "restore") next = edit.configuration;
  else if (edit.type === "material") {
    const slot = v.materials.find((s) => s.id === edit.id);
    if (!slot || !validFinish(slot, edit.values)) return h;
    next = {
      ...current,
      materials: {
        ...current.materials,
        [slot.id]: { ...current.materials[slot.id], ...edit.values },
      },
    };
  } else if (edit.type === "variant") {
    const group = v.variants.find((g) => g.id === edit.id);
    if (!group?.options.some((o) => o.id === edit.choice)) return h;
    next = {
      ...current,
      variants: { ...current.variants, [group.id]: edit.choice },
    };
  } else if (edit.type === "package") {
    const pack = v.studio?.categories
      .find((c) => c.id === edit.category)
      ?.packages?.find((p) => p.id === edit.id);
    if (!pack) return h;
    next = { ...current, variants: { ...current.variants, ...pack.variants } };
  } else if (edit.type === "reset") {
    if (!edit.category) next = v.defaults;
    else {
      const cat = v.studio?.categories.find((c) => c.id === edit.category);
      if (!cat) return h;
      next = {
        materials: { ...current.materials },
        variants: { ...current.variants },
      };
      for (const id of cat.materials)
        next.materials[id] = { ...v.defaults.materials[id] };
      for (const id of cat.variants) {
        const value = v.defaults.variants[id];
        if (value) next.variants[id] = value;
      }
    }
  }
  if (JSON.stringify(current) === JSON.stringify(next)) return h;
  const gesture = edit.type === "material" ? edit.gesture : undefined;
  const continuing = gesture !== undefined && gesture === h.gesture;
  const history = continuing ? past : [...past.slice(-79), current];
  if (continuing && JSON.stringify(history.at(-1)) === JSON.stringify(next))
    return {
      past: history.slice(0, -1),
      current: next,
      future: [],
      gesture: undefined,
    };
  return { past: history, current: next, future: [], gesture };
}

export function buildKey(vehicle: Vehicle) {
  return [vehicle.id, vehicle.assetVersion, vehicle.configurationVersion].join(
    "/",
  );
}
export function buildEnvelope(v: Vehicle, config: Configuration) {
  return {
    vehicleId: v.id,
    assetVersion: v.assetVersion,
    configurationVersion: v.configurationVersion,
    ...config,
  };
}
