import { useState } from "react";
import type { Configuration, Vehicle } from "../vehicles/contract";
import {
  areas,
  installed,
  isOn,
  actionKey,
  type InspectionControls,
  type Area,
} from "./state";
import "./inspection.css";

export function InspectionPanel({
  vehicle: v,
  config,
  controls,
  area,
  reset,
  preset,
  currentView,
  viewsOpen,
  closeViews,
}: {
  vehicle: Vehicle;
  config: Configuration;
  controls: InspectionControls;
  area: (name: Area) => void;
  reset: () => void;
  preset: (id: string) => void;
  currentView: string;
  viewsOpen: boolean;
  closeViews: () => void;
}) {
  const [expanded, expand] = useState(true);
  const { state: s, change, pick } = controls;
  const all = installed(v, config),
    choices = all.filter((t) =>
      s.area === "Cockpit"
        ? t.interior
        : s.area === "Explore"
          ? !!t.view || (!t.parent && !all.some((x) => x.view))
          : t.assembly || !all.some((x) => x.assembly),
    );
  const selected = all.find((t) => t.id === s.selected);
  const closures = v.motions.filter((m) => m.operation === "door");
  const actions = v.guide?.actions ?? [];
  const hasAction =
    selected &&
    (actions.some((a) => a.target === selected.id) ||
      v.motions.some((m) => m.pivot === selected.component));
  const open = expanded && !viewsOpen;
  function doors(on: boolean) {
    change({
      actions: {
        ...s.actions,
        ...Object.fromEntries(closures.map((m) => [m.id, on])),
      },
    });
  }
  return (
    <aside
      aria-label="Vehicle inspection"
      className={`config-panel inspect-panel${expanded ? " expanded" : ""}`}
    >
      <div className="panel-head">
        <div>
          <p className="studio-caption">Inspection studio</p>
          <h2>{s.area}</h2>
        </div>
        <button
          className="panel-toggle"
          type="button"
          aria-expanded={open}
          onClick={() => {
            closeViews();
            expand(!open);
          }}
        >
          {open ? "Collapse" : "Expand"}
        </button>
      </div>
      <div className="panel-content">
        <nav aria-label="Inspection experiences" className="inspect-tabs">
          {areas(v).map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={s.area === name}
              onClick={() => area(name)}
            >
              {name}
            </button>
          ))}
        </nav>
        {s.area === "Cockpit" && (
          <fieldset>
            <legend>Seated perspective</legend>
            <div className="options-row">
              {v.guide?.views
                .filter((p) => p.firstPerson)
                .map((p) => (
                  <button
                    type="button"
                    key={p.id}
                    aria-pressed={currentView === p.id}
                    onClick={() => preset(p.id)}
                  >
                    {p.label}
                  </button>
                ))}
            </div>
            <p className="inspect-note">
              Drag or use the arrow keys to look around.
            </p>
          </fieldset>
        )}
        {s.area === "Assemblies" && (
          <fieldset>
            <legend>Separation</legend>
            <label className="separation">
              <output>{Math.round(100 * s.amount)}%</output>
              <input
                aria-label="Assembly separation"
                type="range"
                min={0}
                max={100}
                value={Math.round(s.amount * 100)}
                onChange={(e) =>
                  change({ amount: e.target.valueAsNumber / 100, playing: 0 })
                }
              />
            </label>
            <div className="options-row">
              {(
                [
                  ["Disassemble", 1],
                  ["Reassemble", -1],
                ] as const
              ).map(([label, dir]) => (
                <button
                  type="button"
                  key={dir}
                  aria-pressed={s.playing === dir}
                  onClick={() =>
                    change({ playing: s.playing === dir ? 0 : dir })
                  }
                >
                  {s.playing === dir ? "Pause" : label}
                </button>
              ))}
            </div>
          </fieldset>
        )}
        {s.area === "Technical" && (
          <fieldset>
            <legend>Layers</legend>
            <div className="options-row">
              {(
                [
                  ["xray", "X-ray bodywork", v.guide?.xray.length],
                  ["airflow", "Airflow paths", v.guide?.flow.length],
                  ["annotations", "Annotations", choices.length],
                ] as const
              ).map(([key, label, supported]) =>
                supported ? (
                  <button
                    type="button"
                    key={key}
                    aria-pressed={s[key]}
                    onClick={() =>
                      change({
                        [key]: !s[key],
                        selected:
                          key === "annotations" && !s.selected
                            ? (choices[0]?.id ?? "")
                            : s.selected,
                      })
                    }
                  >
                    {label}
                  </button>
                ) : null,
              )}
            </div>
            {s.airflow && (
              <p className="inspect-note">
                Illustrative flow paths · no CFD simulation.
              </p>
            )}
          </fieldset>
        )}
        <fieldset>
          <legend>
            {s.area === "Assemblies" || s.area === "Technical"
              ? "Assembly index"
              : "Components"}
          </legend>
          <div className="inspect-index">
            {choices.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-pressed={t.id === s.selected}
                onClick={() => pick(t.id)}
              >
                {t.label}
                {s.hidden.includes(t.id) ? " · hidden" : ""}
              </button>
            ))}
          </div>
        </fieldset>
        {selected &&
          (s.area === "Assemblies" || s.area === "Technical") &&
          all.some((t) => t.parent === (selected.parent ?? selected.id)) && (
            <fieldset>
              <legend>
                {all.find((t) => t.id === selected.parent)?.label ??
                  selected.label}{" "}
                · Parts
              </legend>
              <div className="inspect-index">
                {all
                  .filter((t) => t.parent === (selected.parent ?? selected.id))
                  .map((t) => (
                    <button
                      type="button"
                      key={t.id}
                      aria-pressed={selected.id === t.id}
                      onClick={() => pick(t.id)}
                    >
                      {t.label}
                    </button>
                  ))}
              </div>
            </fieldset>
          )}
        {selected && (
          <section className="inspect-detail">
            <h3>{selected.label}</h3>
            <p>{selected.note}</p>
            <div className="options-row">
              {hasAction && (
                <button
                  type="button"
                  aria-pressed={isOn(v, s, selected)}
                  onClick={() =>
                    change({
                      actions: {
                        ...s.actions,
                        [actionKey(v, selected)]: !isOn(v, s, selected),
                      },
                    })
                  }
                >
                  {closures.some((m) => m.pivot === selected.component)
                    ? isOn(v, s, selected)
                      ? "Close"
                      : "Open"
                    : actions.some(
                          (a) => a.target === selected.id && a.kind === "light",
                        )
                      ? isOn(v, s, selected)
                        ? "Switch off"
                        : "Switch on"
                      : isOn(v, s, selected)
                        ? "Return to rest"
                        : "Actuate"}
                </button>
              )}
              {(s.area === "Assemblies" || s.area === "Technical") && (
                <>
                  <button
                    type="button"
                    onClick={() => change({ frame: s.frame + 1 })}
                  >
                    Frame part
                  </button>
                  <button
                    type="button"
                    aria-pressed={s.isolated}
                    onClick={() => {
                      change({
                        isolated: !s.isolated,
                        hidden: s.hidden.filter((id) => id !== selected.id),
                        frame: s.isolated ? s.frame : s.frame + 1,
                      });
                      if (s.isolated)
                        preset(
                          (s.area === "Assemblies" && v.guide?.overview) ||
                            v.cameras[0]?.id ||
                            "",
                        );
                    }}
                  >
                    Isolate
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      change({
                        isolated: false,
                        hidden: s.hidden.includes(selected.id)
                          ? s.hidden.filter((id) => id !== selected.id)
                          : [...s.hidden, selected.id],
                      })
                    }
                  >
                    {s.hidden.includes(selected.id) ? "Show part" : "Hide part"}
                  </button>
                </>
              )}
            </div>
          </section>
        )}
        {s.area === "Explore" && closures.length > 1 && (
          <div className="options-row">
            <button type="button" onClick={() => doors(true)}>
              Open all doors
            </button>
            <button type="button" onClick={() => doors(false)}>
              Close all doors
            </button>
          </div>
        )}
      </div>
      <footer className="history-actions">
        <button type="button" onClick={reset}>
          Restore inspection
        </button>
      </footer>
    </aside>
  );
}
