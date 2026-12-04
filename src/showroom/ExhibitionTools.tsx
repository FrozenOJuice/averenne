import { useState } from "react";
import type { Part } from "../engine/ComponentPicking";
import type { Category, Vehicle, View } from "../vehicles/contract";
import type { Inspection, Target } from "../inspection/state";
import { canShowAirflow, isOn } from "../inspection/state";
import { CategoryOptions, HistoryActions } from "../configuration/Panel";
import type { Edit, History } from "../configuration/history";
import { Range } from "./Instruments";
import { Icon, type IconName } from "./Icon";

const categorySymbols: Record<string, IconName> = {
  exterior: "Paint",
  wheels: "Wheel",
  interior: "Seat",
  aero: "Aero",
};
const keepCamera = () => {};

export type ActiveEntries = {
  xray: boolean;
  airflow: boolean;
  doors: Vehicle["motions"];
  cockpit: View | null;
};

export function ActiveInstrument({
  state,
  entries,
  change,
  close,
  seated,
  cockpitAvailable,
  toggleCockpit,
}: {
  state: Inspection;
  entries: ActiveEntries;
  change: (patch: Partial<Inspection>) => void;
  close: () => void;
  seated: boolean;
  cockpitAvailable: boolean;
  toggleCockpit: (view: View) => void;
}) {
  const overlays = [
    { key: "xray", label: "X-ray" },
    { key: "airflow", label: "Airflow" },
  ] as const;
  const cockpit = entries.cockpit;

  return (
    <section
      id="active-inspection"
      aria-label="Active inspection"
      className="instrument-drawer active-instrument"
    >
      <header className="instrument-head">
        <h2>Active</h2>
        <button
          type="button"
          className="icon-control"
          aria-label="Close active inspection"
          onClick={close}
        >
          <Icon name="Close" />
        </button>
      </header>
      <ul className="active-items">
        {cockpit && (
          <li>
            <span>Cockpit</span>
            <button
              type="button"
              className="text-control"
              disabled={!seated && !cockpitAvailable}
              onClick={() => toggleCockpit(cockpit)}
            >
              {seated ? "Exit cockpit" : "Enter cockpit"}
            </button>
          </li>
        )}
        {overlays
          .filter(({ key }) => entries[key])
          .map(({ key, label }) => {
            const action = state[key] ? "Turn off" : "Turn on";
            return (
              <li key={key}>
                <span>{label}</span>
                <button
                  type="button"
                  className="text-control"
                  aria-label={`${action} ${label}`}
                  disabled={key === "airflow" && !canShowAirflow(state)}
                  onClick={() => change({ [key]: !state[key] })}
                >
                  {action}
                </button>
              </li>
            );
          })}
        {entries.doors.map(({ id, label }) => {
          const open = !!state.actions[id];
          const action = open ? "Close" : "Open";
          return (
            <li key={id}>
              <span>
                {label} {open ? "open" : "closed"}
              </span>
              <button
                type="button"
                className="text-control"
                aria-label={`${action} ${label.toLowerCase()}`}
                onClick={() =>
                  change({ actions: { ...state.actions, [id]: !open } })
                }
              >
                {action} door
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function PartCard({
  vehicle,
  category,
  target,
  categoryHeading,
  history,
  edit,
  close,
  back,
  focus,
  state,
  change,
  operate,
  cockpit,
}: {
  vehicle: Vehicle;
  category: Category | undefined;
  target: Target | undefined;
  categoryHeading: boolean;
  history: History;
  edit: (edit: Edit) => void;
  close: () => void;
  back: () => void;
  focus: () => void;
  state: Inspection;
  change: (patch: Partial<Inspection>) => void;
  operate: () => void;
  cockpit: (() => void) | undefined;
}) {
  const [page, setPage] = useState("");
  const slots = vehicle.materials.filter((slot) =>
    category?.materials.includes(slot.id),
  );
  const sections = [
    ...(category?.variants.length ? [{ id: "", label: "Design" }] : []),
    ...slots.map(({ id, label, controlLabel }) => ({
      id,
      label: controlLabel ?? label,
    })),
  ];
  const current = sections.some(({ id }) => id === page)
    ? page
    : sections[0]?.id;
  const { packages, ...options } = category ?? {};
  const motion = vehicle.motions.find(
    (item) => item.pivot === target?.component,
  );
  const action = vehicle.guide?.actions.find(
    (item) => item.target === target?.id,
  );
  const open = target && isOn(vehicle, state, target);
  const hidden = !!target && state.hidden.includes(target.id);
  const working =
    motion?.operation === "door"
      ? open
        ? "Close door"
        : "Open door"
      : action?.kind === "light"
        ? open
          ? "Switch off"
          : "Switch on"
        : open
          ? "Return to rest"
          : "Actuate";
  return (
    <aside
      className="part-card config-panel expanded"
      aria-label="Component controls"
    >
      <header className="instrument-head">
        <button
          type="button"
          className="icon-control part-back"
          aria-label="Back to parts"
          data-hint="Back to parts"
          onClick={back}
        >
          <Icon name="Back" />
        </button>
        <h2 tabIndex={-1}>
          {target && !categoryHeading
            ? target.label
            : (category?.label ?? target?.label)}
        </h2>
        <button
          type="button"
          className="text-control"
          disabled={hidden}
          onClick={focus}
        >
          <Icon name="Focus" />
          Focus
        </button>
        <button
          type="button"
          className="icon-control"
          aria-label="Close component controls"
          data-hint="Close"
          onClick={close}
        >
          <Icon name="Close" />
        </button>
      </header>
      {(motion || action || cockpit || target) && (
        <div className="part-actions">
          {(motion || action) && (
            <button type="button" onClick={operate}>
              {working}
            </button>
          )}
          {cockpit && (
            <button type="button" onClick={cockpit}>
              Enter cockpit
            </button>
          )}
          {target && (
            <>
              <button
                type="button"
                aria-pressed={state.isolated}
                onClick={() =>
                  change({
                    isolated: !state.isolated,
                    selected: target.id,
                    hidden: state.hidden.filter((id) => id !== target.id),
                  })
                }
              >
                {state.isolated ? "Show vehicle" : "Isolate"}
              </button>
              <button
                type="button"
                onClick={() =>
                  change({
                    isolated: false,
                    hidden: hidden
                      ? state.hidden.filter((id) => id !== target.id)
                      : [...state.hidden, target.id],
                  })
                }
              >
                {hidden ? "Show part" : "Hide part"}
              </button>
            </>
          )}
        </div>
      )}
      {category && (
        <>
          {sections.length > 1 && (
            <fieldset className="part-index" aria-label="Component finishes">
              {sections.map(({ id, label }) => (
                <button
                  type="button"
                  key={id}
                  aria-pressed={current === id}
                  onClick={() => setPage(id)}
                >
                  {label}
                </button>
              ))}
            </fieldset>
          )}
          <div className="part-scroll" key={current}>
            <CategoryOptions
              exhibition
              vehicle={vehicle}
              category={{
                ...options,
                id: category.id,
                view: category.view,
                label: category.label,
                variants: current ? [] : category.variants,
                materials: current ? [current] : [],
                ...(!current && packages ? { packages } : {}),
              }}
              current={history.current}
              edit={edit}
              focus={keepCamera}
            />
          </div>
          <div className="part-footer">
            <HistoryActions exhibition history={history} edit={edit} />
            <button
              type="button"
              className="text-control"
              onClick={() => edit({ type: "reset", category: category.id })}
            >
              Reset part
            </button>
          </div>
        </>
      )}
      {target?.note && !category && (
        <p className="part-note part-scroll">{target.note}</p>
      )}
    </aside>
  );
}

export function AssemblyInstrument({
  vehicle,
  state,
  change,
  close,
  reset,
}: {
  vehicle: Vehicle;
  state: Inspection;
  change: (patch: Partial<Inspection>) => void;
  close: () => void;
  reset: () => void;
}) {
  const percent = Math.round(state.amount * 100);
  const airflowAvailable = canShowAirflow(state);
  const airflowDescription = airflowAvailable
    ? "Illustrates how flow routes change with door position and fitted aero. No aerodynamic simulation."
    : "Reassemble the vehicle to enable Airflow.";
  return (
    <section
      data-scene-obstacle
      className="assembly-instrument"
      aria-label="Assembly instrument"
      tabIndex={-1}
    >
      <header className="instrument-head">
        <h2>Assemblies</h2>
        <button
          type="button"
          className="icon-control"
          aria-label="Close assemblies"
          onClick={close}
        >
          <Icon name="Close" />
        </button>
      </header>
      {vehicle.assemblies.length > 0 && (
        <div className="assembly-scrub">
          <label className="parameter">
            Separation
            <output aria-hidden="true">{percent}%</output>
            <Range
              aria-label="Assembly separation"
              aria-valuetext={`${percent}%`}
              min="0"
              max="100"
              value={percent}
              onChange={(event) =>
                change({
                  amount: event.currentTarget.valueAsNumber / 100,
                  playing: 0,
                })
              }
            />
          </label>
          <fieldset
            className="assembly-transport"
            aria-label="Separation playback"
          >
            <button
              type="button"
              aria-label={
                state.playing === -1 ? "Pause reassembly" : "Reassemble"
              }
              disabled={state.amount === 0 && state.playing === 0}
              aria-pressed={state.playing === -1}
              onClick={() => change({ playing: state.playing === -1 ? 0 : -1 })}
            >
              <Icon name={state.playing === -1 ? "Pause" : "Reverse"} />
              {state.playing === -1 ? "Pause" : "Reassemble"}
            </button>
            <button
              type="button"
              aria-label={
                state.playing === 1 ? "Pause disassembly" : "Disassemble"
              }
              disabled={state.amount === 1 && state.playing === 0}
              aria-pressed={state.playing === 1}
              onClick={() => change({ playing: state.playing === 1 ? 0 : 1 })}
            >
              {state.playing === 1 ? "Pause" : "Disassemble"}
              <Icon name={state.playing === 1 ? "Pause" : "Play"} />
            </button>
          </fieldset>
        </div>
      )}
      <div className="instrument-actions">
        {!!vehicle.guide?.xray.length && (
          <button
            type="button"
            aria-pressed={state.xray}
            onClick={() => change({ xray: !state.xray })}
          >
            <Icon name="Blueprint" />
            X-ray
          </button>
        )}
        {!!vehicle.guide?.flow.length && (
          <button
            type="button"
            title={airflowDescription}
            aria-description={airflowDescription}
            disabled={!airflowAvailable}
            aria-pressed={state.airflow && airflowAvailable}
            onClick={() => change({ airflow: !state.airflow })}
          >
            <Icon name="Flow" />
            Airflow
          </button>
        )}
        <button type="button" onClick={reset}>
          <Icon name="Reset" />
          Reset inspection
        </button>
      </div>
    </section>
  );
}

export function PartIndex({
  active = true,
  nearby,
  categories,
  targets,
  showAssemblies,
  allParts,
  selected,
  choose,
  close,
  markers,
  setMarkers,
  reset,
}: {
  active?: boolean;
  nearby: boolean;
  categories: Category[];
  targets: Target[];
  showAssemblies: boolean;
  allParts: (() => void) | undefined;
  selected: Part | null;
  choose: (part: Part) => void;
  close: () => void;
  markers: boolean;
  setMarkers: (value: boolean) => void;
  reset: () => void;
}) {
  return (
    <section
      className={`part-library${nearby ? " nearby-parts" : ""}`}
      aria-label={nearby ? "Nearby parts" : "Parts"}
      tabIndex={-1}
      data-scene-obstacle={active || undefined}
    >
      {!nearby && (
        <span className="parts-caption" aria-hidden="true">
          <Icon name="Parts" />
          Parts
        </span>
      )}
      <header className="instrument-head">
        <h2>{nearby ? "Nearby parts" : "Parts"}</h2>
        <button
          type="button"
          className="icon-control"
          aria-label={nearby ? "Close nearby parts" : "Close parts"}
          onClick={close}
        >
          <Icon name="Close" />
        </button>
      </header>
      <div className="index-scroll">
        {categories.length > 0 && (
          <>
            <h3>Customize</h3>
            {categories.map((category) => (
              <button
                type="button"
                key={category.id}
                data-current-part={
                  selected?.category === category.id && !selected.target
                    ? ""
                    : undefined
                }
                onClick={() => choose({ category: category.id })}
              >
                <Icon name={categorySymbols[category.id] ?? "Configure"} />
                <span>{category.label}</span>
                <Icon name="Forward" />
              </button>
            ))}
          </>
        )}
        {[
          {
            label: "Components",
            items: targets.filter((item) => !item.assembly),
          },
          ...(showAssemblies
            ? [
                {
                  label: "Assemblies",
                  items: targets.filter((item) => item.assembly),
                },
              ]
            : []),
        ]
          .filter(({ items }) => items.length)
          .map(({ label, items }) => (
            <section key={label} aria-label={label}>
              <h3>{label}</h3>
              {items.map((target) => (
                <button
                  type="button"
                  key={target.id}
                  data-current-part={
                    selected?.target === target.id ? "" : undefined
                  }
                  onClick={() => choose({ target: target.id })}
                >
                  <span>{target.label}</span>
                  <Icon name="Forward" />
                </button>
              ))}
            </section>
          ))}
      </div>
      <div className="instrument-actions">
        {allParts && (
          <button type="button" onClick={allParts}>
            <Icon name="Back" />
            All parts
          </button>
        )}
        {!nearby && (categories.length > 0 || targets.length > 0) && (
          <button
            type="button"
            aria-pressed={markers}
            onClick={() => setMarkers(!markers)}
          >
            <Icon name="Parts" />
            Hotspots
          </button>
        )}
        {!nearby && categories.length > 0 && (
          <button type="button" onClick={reset}>
            Reset specification
          </button>
        )}
      </div>
    </section>
  );
}
