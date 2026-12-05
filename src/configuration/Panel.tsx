import { StudioPanel } from "../showroom/StudioPanel";
import { Icon } from "../showroom/Icon";
import { Range } from "../showroom/Instruments";
import { ColourPicker } from "../showroom/ColourPicker";
import { useRef, useState, type CSSProperties } from "react";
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
  exhibition = false,
  value,
  edit,
  focus,
}: {
  exhibition?: boolean;
  slot: Vehicle["materials"][number];
  value: Finish;
  edit: (action: Edit) => void;
  focus: () => void;
}) {
  const [tuning, setTuning] = useState(false);
  const pageButton = useRef<HTMLButtonElement>(null);
  const toggleTuning = (active: boolean) => {
    setTuning(active);
    requestAnimationFrame(() => pageButton.current?.focus());
  };
  function backOnEscape(event: React.KeyboardEvent) {
    if (event.key === "Escape" && tuning) {
      event.preventDefault();
      toggleTuning(false);
    }
  }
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
  const colourLabel = slot.controlLabel ?? `${slot.label} colour`;
  const Slider = exhibition ? Range : "input";
  const parameters = slot.properties
    .filter((p): p is Scalar => p in propertyNames)
    .map((p) => (
      <label className="parameter" key={p}>
        <span>{propertyNames[p]}</span>
        <output aria-hidden="true">{value[p]?.toFixed(2)}</output>
        <Slider
          type="range"
          disabled={p === "clearcoatRoughness" && value.clearcoat === 0}
          aria-label={propertyNames[p]}
          aria-valuetext={value[p]?.toFixed(2)}
          min={p === "roughness" ? 0.04 : p === "clearcoatRoughness" ? 0.03 : 0}
          max={1}
          step={0.01}
          value={value[p]}
          onPointerDown={(e) => {
            begin();
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerUp={end}
          onPointerCancel={end}
          onKeyDown={(event) => {
            if (event.key === "Escape") backOnEscape(event);
            else begin();
          }}
          onKeyUp={end}
          onBlur={end}
          onChange={(e) => change({ [p]: e.target.valueAsNumber })}
        />
      </label>
    ));
  return (
    <section
      className="material-control"
      data-surface={exhibition ? value.surface : undefined}
      style={
        exhibition
          ? ({
              "--polish": Math.max(
                0,
                Math.min(1, 1 - ((value.roughness ?? 0.25) - 0.2) / 0.48),
              ),
            } as CSSProperties)
          : undefined
      }
      aria-label={slot.label}
      onFocus={focus}
    >
      {exhibition && slot.advanced && tuning ? (
        <div className="property-bank">
          <button
            type="button"
            className="material-page"
            ref={pageButton}
            onKeyDown={backOnEscape}
            onClick={() => toggleTuning(false)}
          >
            <Icon name="Back" />
            Back to finishes
          </button>
          {parameters}
        </div>
      ) : (
        <>
          {slot.palette && (
            <fieldset>
              <legend>{slot.controlLabel ?? slot.label}</legend>
              {!exhibition && (
                <p className="finish-name">{color?.label ?? "Custom colour"}</p>
              )}
              <div className="paint-row">
                {slot.palette.map((c) => (
                  <button
                    type="button"
                    key={c.label}
                    aria-label={c.label}
                    title={exhibition ? undefined : c.label}
                    data-hint={exhibition ? c.label : undefined}
                    aria-pressed={color === c}
                    className="paint-chip"
                    style={{ color: c.color }}
                    onClick={() => change({ color: c.color })}
                  >
                    <i />
                  </button>
                ))}
                <ColourPicker
                  className="custom-colour"
                  caption={colourLabel}
                  label={`Custom ${colourLabel.toLowerCase()}`}
                  hint={exhibition ? "Custom colour" : undefined}
                  value={value.color ?? "#000000"}
                  onChange={(color) => change({ color })}
                >
                  <span aria-hidden="true">
                    <Icon name="Add" />
                  </span>
                </ColourPicker>
              </div>
              {exhibition && (
                <div className="finish-caption">
                  <p className="finish-name">
                    {color?.label ?? "Custom colour"}
                  </p>
                  <span>{value.color}</span>
                </div>
              )}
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
                    {exhibition && p.values.surface && (
                      <i
                        className="trim-sample"
                        aria-hidden="true"
                        data-texture={p.values.surface}
                        style={{
                          backgroundColor: p.values.color ?? value.color,
                        }}
                      />
                    )}
                    {p.label}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          {exhibition && slot.advanced && (
            <button
              type="button"
              className="material-page"
              ref={pageButton}
              onClick={() => toggleTuning(true)}
            >
              <Icon name="Controls" />
              Advanced material
              <Icon name="Forward" />
            </button>
          )}
          {!exhibition && slot.advanced && (
            <details className="advanced">
              <summary>Advanced material</summary>
              {parameters}
            </details>
          )}
        </>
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
  const studio = vehicle.studio;
  if (!studio) return null;
  const { current } = history;
  return (
    <StudioPanel
      label="Configuration studio"
      title="Configuration"
      collapsedTitle={category.label}
      viewsOpen={showViews}
      closeViews={closeViews}
      footer={<HistoryActions history={history} edit={edit} />}
    >
      <fieldset className="category-index" aria-label="Configuration category">
        {studio.categories.map((c) => (
          <label key={c.id}>
            <input
              type="radio"
              name="category"
              value={c.id}
              checked={c.id === category.id}
              onChange={() => select(c.id)}
            />
            <span>{c.label}</span>
          </label>
        ))}
      </fieldset>
      <div key={category.id}>
        <CategoryOptions
          vehicle={vehicle}
          category={category}
          current={current}
          edit={edit}
          focus={focus}
        />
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
    </StudioPanel>
  );
}

export function CategoryOptions({
  exhibition = false,
  vehicle,
  category,
  current,
  edit,
  focus,
}: Pick<Props, "vehicle" | "category" | "edit" | "focus"> & {
  current: History["current"];
  exhibition?: boolean;
}) {
  return (
    <>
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
                  edit({
                    type: "package",
                    category: category.id,
                    id: p.id,
                  });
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
              exhibition={exhibition}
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
    </>
  );
}

export function HistoryActions({
  history,
  edit,
  exhibition = false,
}: {
  exhibition?: boolean;
  history: History;
  edit: (action: Edit) => void;
}) {
  return (
    <fieldset className="history-actions" aria-label="Configuration history">
      <button
        type="button"
        aria-label="Undo"
        title={exhibition ? undefined : "Undo configuration change"}
        data-hint={exhibition ? "Undo configuration change" : undefined}
        disabled={!history.past.length}
        onClick={() => edit({ type: "undo" })}
      >
        {exhibition ? <Icon name="Undo" /> : "↶"} <span>Undo</span>
      </button>
      <button
        type="button"
        aria-label="Redo"
        title={exhibition ? undefined : "Redo configuration change"}
        data-hint={exhibition ? "Redo configuration change" : undefined}
        disabled={!history.future.length}
        onClick={() => edit({ type: "redo" })}
      >
        {exhibition ? <Icon name="Redo" /> : "↷"} <span>Redo</span>
      </button>
    </fieldset>
  );
}
