import type { Configuration, Vehicle, View } from "../vehicles/contract";
export type Area = "Explore" | "Cockpit" | "Assemblies" | "Technical";
export type Target = Vehicle["inspection"][number];
export interface Inspection {
  area: Area;
  selected: string;
  hidden: string[];
  isolated: boolean;
  amount: number;
  playing: -1 | 0 | 1;
  actions: Record<string, boolean>;
  xray: boolean;
  airflow: boolean;
  annotations: boolean;
  frame: number;
}
export function initialInspection(): Inspection {
  return {
    area: "Explore",
    selected: "",
    hidden: [],
    isolated: false,
    amount: 0,
    playing: 0,
    actions: {},
    xray: false,
    airflow: false,
    annotations: false,
    frame: 0,
  };
}
export function canShowAirflow({ amount, playing }: Inspection) {
  return amount === 0 && playing !== 1;
}
export function installed(v: Vehicle, config: Configuration) {
  return v.inspection.filter((t) =>
    v.variants.every((g) =>
      g.options.every(
        (o) =>
          !o.components.includes(t.component) || config.variants[g.id] === o.id,
      ),
    ),
  );
}
export function areas(v: Vehicle): Area[] {
  const result: Area[] = ["Explore"];
  if (v.guide?.views.some((p) => p.firstPerson)) result.push("Cockpit");
  if (v.assemblies.length) result.push("Assemblies");
  if (v.inspection.length) result.push("Technical");
  return result;
}
export function actionKey(v: Vehicle, t: Target) {
  return v.motions.find((m) => m.pivot === t.component)?.id ?? t.id;
}
export function isOn(v: Vehicle, s: Inspection, t: Target) {
  return (
    s.actions[actionKey(v, t)] ??
    !!v.guide?.actions.some((a) => a.target === t.id && a.kind === "light")
  );
}
export interface InspectionControls {
  state: Inspection;
  change: (patch: Partial<Inspection>) => void;
  pick: (id: string, operate?: boolean) => void;
  camera: (view: View) => void;
  focusWindow?: () => View["window"];
}
