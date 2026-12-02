import { useRef, useState } from "react";
import type { Vehicle, Category, Finish } from "../vehicles/contract";
import type { Edit, History } from "./history";
import "./studio.css";

const propertyNames = {
  metalness: "Metallic",
  roughness: "Roughness",
  clearcoat: "Clearcoat",
  clearcoatRoughness: "Coat roughness",
  iridescence: "Pearlescence",
} as const;
type Scalar = keyof typeof propertyNames;
function MaterialControl({
  slot,
  value,
  edit,
  focus,
}: {
  slot: Vehicle["materials"][number];
  value: Finish;
  edit: (action: Edit) => void;
  focus: () => void;
}) {
  const gesture = useRef<number | undefined>(undefined);
  const begin = () => {
    gesture.current ??= performance.now();
  };
  const end = () => {
    gesture.current = undefined;
  };
  const change = (values: Finish) =>
    edit({
      type: "material",
      id: slot.id,
      values,
      ...(gesture.current !== undefined ? { gesture: gesture.current } : {}),
    });
  const color = slot.palette?.find(
    (c) => c.color.toLowerCase() === value.color?.toLowerCase(),
  );
  return (
    <section
      className="material-control"
      aria-label={slot.label}
      onFocus={focus}
    >
      {slot.palette && (
        <fieldset>
          <legend>{slot.controlLabel ?? slot.label}</legend>
          <p className="finish-name">{color?.label ?? "Custom colour"}</p>
          <div className="paint-row">
            {slot.palette.map((c) => (
              <button
                type="button"
                key={c.label}
                aria-label={c.label}
                title={c.label}
                aria-pressed={color === c}
                className="paint-chip"
                style={{ color: c.color }}
                onClick={() => change({ color: c.color })}
              >
                <i />
              </button>
            ))}
            <label className="custom-colour" title="Custom colour">
              <span aria-hidden="true">＋</span>
              <input
                aria-label={`Custom ${slot.label} colour`}
                type="color"
                value={value.color}
                onClick={begin}
                onBlur={end}
                onChange={(e) => change({ color: e.target.value })}
              />
            </label>
          </div>
        </fieldset>
      )}
      {slot.presets && (
        <fieldset className="finish-options">
          <legend>{slot.palette ? "Finish" : slot.label}</legend>
          <div className="options-row">
            {slot.presets.map((p) => (
              <button
                type="button"
                key={p.id}
                aria-pressed={Object.entries(p.values).every(
                  ([k, n]) => value[k as keyof Finish] === n,
                )}
                onClick={() => change(p.values)}
              >
                {p.label}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      {slot.advanced && (
        <details className="advanced">
          <summary>Advanced material</summary>
          {slot.properties
            .filter((p): p is Scalar => p in propertyNames)
            .map((p) => (
              <label className="parameter" key={p}>
                <span>{propertyNames[p]}</span>
                <output>{value[p]?.toFixed(2)}</output>
                <input
                  type="range"
                  disabled={p === "clearcoatRoughness" && value.clearcoat === 0}
                  aria-label={propertyNames[p]}
                  min={
                    p === "roughness"
                      ? 0.04
                      : p === "clearcoatRoughness"
                        ? 0.03
                        : 0
                  }
                  max={1}
                  step={0.01}
                  value={value[p]}
                  onPointerDown={(e) => {
                    begin();
                    e.currentTarget.setPointerCapture(e.pointerId);
                  }}
                  onPointerUp={end}
                  onPointerCancel={end}
                  onKeyDown={begin}
                  onKeyUp={end}
                  onBlur={end}
                  onChange={(e) => change({ [p]: e.target.valueAsNumber })}
                />
              </label>
            ))}
        </details>
      )}
    </section>
  );
}

interface Props {
  vehicle: Vehicle;
  category: Category;
  history: History;
  showViews: boolean;
  closeViews: () => void;
  select: (id: string) => void;
  edit: (edit: Edit) => void;
  focus: (id: string) => void;
}
export function Panel({
  vehicle,
  category,
  history,
  showViews,
  closeViews,
  select,
  edit,
  focus,
}: Props) {
  const [expanded, expand] = useState(true);
  const open = expanded && !showViews;
  const studio = vehicle.studio;
  if (!studio) return null;
  const { current } = history;
  return (
    <aside
      className={`config-panel${expanded ? " expanded" : ""}`}
      aria-label="Configuration studio"
    >
      <div className="panel-head">
        <div>
          <p className="studio-caption">Configuration category</p>
          <label className="category-choice">
            <span>{category.label}</span>
            <i className="chevron" aria-hidden="true" />
            <select
              aria-label="Configuration category"
              value={category.id}
              onChange={(e) => {
                select(e.target.value);
                expand(true);
              }}
            >
              {studio.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <button
          type="button"
          className="panel-toggle"
          aria-expanded={open}
          aria-controls="config-controls"
          onClick={() => {
            closeViews();
            expand(!open);
          }}
        >
          {open ? "Collapse" : "Expand"}
        </button>
      </div>
      <div id="config-controls" className="panel-content" key={category.id}>
        {category.packages && (
          <fieldset>
            <legend>Package</legend>
            <div className="options-row">
              {category.packages.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={Object.entries(p.variants).every(
                    ([id, val]) => current.variants[id] === val,
                  )}
                  onClick={() => {
                    edit({ type: "package", category: category.id, id: p.id });
                    focus(category.view);
                  }}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </fieldset>
        )}
        {category.variants.map((id) => {
          const group = vehicle.variants.find((g) => g.id === id);
          return (
            group && (
              <fieldset key={id}>
                <legend>{group.label}</legend>
                <div className="component-options">
                  {group.options.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      aria-pressed={current.variants[id] === o.id}
                      onClick={() => {
                        edit({ type: "variant", id, choice: o.id });
                        focus(group.view ?? category.view);
                      }}
                    >
                      {o.preview && (
                        <img src={o.preview} alt="" width="110" height="62" />
                      )}
                      <span>{o.label}</span>
                    </button>
                  ))}
                </div>
              </fieldset>
            )
          );
        })}
        {category.materials.map((id) => {
          const slot = vehicle.materials.find((m) => m.id === id),
            value = current.materials[id];
          return (
            slot &&
            value && (
              <MaterialControl
                key={id}
                slot={slot}
                value={value}
                edit={edit}
                focus={() => {
                  focus(slot.view ?? category.view);
                }}
              />
            )
          );
        })}
        <div className="reset-options">
          <button
            type="button"
            disabled={
              category.materials.every(
                (id) =>
                  JSON.stringify(current.materials[id]) ===
                  JSON.stringify(vehicle.defaults.materials[id]),
              ) &&
              category.variants.every(
                (id) => current.variants[id] === vehicle.defaults.variants[id],
              )
            }
            onClick={() => edit({ type: "reset", category: category.id })}
          >
            Reset category
          </button>
          <button
            type="button"
            disabled={
              JSON.stringify(current) === JSON.stringify(vehicle.defaults)
            }
            onClick={() => edit({ type: "reset" })}
          >
            Reset all
          </button>
        </div>
      </div>
      <HistoryActions history={history} edit={edit} />
    </aside>
  );
}

export function HistoryActions({
  history,
  edit,
}: {
  history: History;
  edit: (action: Edit) => void;
}) {
  return (
    <fieldset className="history-actions" aria-label="Configuration history">
      <button
        type="button"
        aria-label="Undo"
        title="Undo configuration change"
        disabled={!history.past.length}
        onClick={() => edit({ type: "undo" })}
      >
        ↶ <span>Undo</span>
      </button>
      <button
        type="button"
        aria-label="Redo"
        title="Redo configuration change"
        disabled={!history.future.length}
        onClick={() => edit({ type: "redo" })}
      >
        ↷ <span>Redo</span>
      </button>
    </fieldset>
  );
}
