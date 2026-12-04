import { useCallback, useEffect, useState } from "react";
import { useVehicle } from "../engine/useVehicle";
import { Stage, type Subject } from "../engine/Stage";
import catalog from "../vehicles/catalog.json";
import type { Tier } from "../vehicles/contract";
import "./study.css";
import { Selector } from "../showroom/Instruments";
import { ColourPicker } from "../showroom/ColourPicker";

import { useMedia } from "../useMedia";
const initial = catalog[0]?.definition ?? "";
const params = new URLSearchParams(window.location.search);
export default function Study() {
  const [path, select] = useState(initial);
  const compact = useMedia("(max-width: 700px), (pointer: coarse)");
  const reduced = useMedia("(prefers-reduced-motion: reduce)");
  const tier: Tier = compact ? "compact" : "standard";
  const [attempt, retry] = useState(0),
    [graphicsFailed, setGraphicsFailed] = useState(false);
  const failed = useCallback(() => setGraphicsFailed(true), []);
  const { error, subject, setSubject } = useVehicle(
    path,
    tier,
    attempt,
    graphicsFailed,
  );
  useEffect(() => {
    document.title = "Rendering study — Averenne Automotive";
  }, []);
  const vehicle = subject?.definition;
  const update = (fn: (s: Subject) => Subject) =>
    setSubject((s) => (s ? fn(s) : null));
  const title = catalog.find((v) => v.definition === path)?.label;
  return (
    <main className={`study${params.has("plate") ? " plate" : ""}`}>
      <header className="study-head">
        <a className="wordmark" href="/">
          Averenne <span>Automotive</span>
        </a>
        <span className="study-label">Rendering study</span>
      </header>
      <div className="study-layout">
        <section className="viewer" aria-label="Neutral studio">
          <header className="viewer-title">
            <div>
              <p className="study-label">Neutral studio</p>
              <h1>{title}</h1>
            </div>
            <span className="revision">
              {vehicle && `v${vehicle.assetVersion}`}
            </span>
          </header>
          <div className="stage">
            {!graphicsFailed && (
              <Stage
                key={attempt}
                subject={subject}
                tier={tier}
                measure={params.has("measure")}
                reduced={reduced}
                failure={failed}
              />
            )}
            {(graphicsFailed || error || !subject) && (
              <div className="stage-state" role="status">
                <strong>
                  {graphicsFailed
                    ? "3D view unavailable"
                    : error
                      ? "Vehicle unavailable"
                      : "Loading vehicle…"}
                </strong>
                {(graphicsFailed || error) && (
                  <>
                    <p>
                      {graphicsFailed
                        ? "A WebGL 2 context is required for this study."
                        : error}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setGraphicsFailed(false);
                        retry((n) => n + 1);
                      }}
                    >
                      Retry view
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
          <footer className="view-caption">
            <span>{subject?.view.label ?? "Studio view"}</span>
            <span>
              {vehicle
                ? `${vehicle.dimensions.map((n) => n.toFixed(2)).join(" × ")} m`
                : ""}
            </span>
          </footer>
        </section>
        <aside aria-label="Study controls">
          <div className="control-group">
            <label htmlFor="vehicle">Vehicle asset</label>
            <Selector
              caption="Vehicle asset"
              id="vehicle"
              value={path}
              onChange={(e) => select(e.target.value)}
            >
              {catalog.map((v) => (
                <option key={v.definition} value={v.definition}>
                  {v.label}
                </option>
              ))}
            </Selector>
          </div>
          {vehicle && subject && (
            <>
              <fieldset>
                <legend>Camera</legend>
                <div className="choices">
                  {vehicle.cameras.map((view) => (
                    <button
                      key={view.id}
                      type="button"
                      aria-pressed={subject.view.id === view.id}
                      onClick={() =>
                        update((s) => ({ ...s, view: { ...view } }))
                      }
                    >
                      {view.label}
                    </button>
                  ))}
                </div>
              </fieldset>
              {vehicle.capabilities.materials && (
                <fieldset>
                  <legend>Materials</legend>
                  {vehicle.materials
                    .filter((s) => s.properties.includes("color"))
                    .map((slot) => {
                      const color =
                        subject.configuration.materials[slot.id]?.color ??
                        "#000000";
                      return (
                        <ColourPicker
                          key={`${vehicle.id}/${slot.id}`}
                          caption={`${slot.label} colour`}
                          className="swatch"
                          value={color}
                          onChange={(color) => {
                            update((s) => ({
                              ...s,
                              configuration: {
                                ...s.configuration,
                                materials: {
                                  ...s.configuration.materials,
                                  [slot.id]: {
                                    ...s.configuration.materials[slot.id],
                                    color,
                                  },
                                },
                              },
                            }));
                          }}
                        >
                          <span
                            className="swatch-sample"
                            aria-hidden="true"
                            style={{ backgroundColor: color }}
                          />
                          {slot.label}
                        </ColourPicker>
                      );
                    })}
                </fieldset>
              )}
              {vehicle.capabilities.motion && (
                <fieldset>
                  <legend>Mechanical motion</legend>
                  <div className="choices">
                    {vehicle.motions.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        aria-pressed={Boolean(subject.open[m.id])}
                        onClick={() =>
                          update((s) => ({
                            ...s,
                            open: { ...s.open, [m.id]: !s.open[m.id] },
                          }))
                        }
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </fieldset>
              )}
              {vehicle.capabilities.variants &&
                vehicle.variants
                  .filter((g) => g.options.length > 1)
                  .map((g) => (
                    <fieldset key={g.id}>
                      <legend>{g.label}</legend>
                      <div className="choices">
                        {g.options.map((o) => (
                          <button
                            type="button"
                            key={o.id}
                            aria-pressed={
                              subject.configuration.variants[g.id] === o.id
                            }
                            onClick={() =>
                              update((s) => ({
                                ...s,
                                configuration: {
                                  ...s.configuration,
                                  variants: {
                                    ...s.configuration.variants,
                                    [g.id]: o.id,
                                  },
                                },
                              }))
                            }
                          >
                            {o.label}
                          </button>
                        ))}
                      </div>
                    </fieldset>
                  ))}
              <p className="orbit-help">
                Drag to orbit. Scroll or pinch to zoom. With the view focused,
                use the arrow keys and + / −.
              </p>
            </>
          )}
        </aside>
      </div>
    </main>
  );
}
