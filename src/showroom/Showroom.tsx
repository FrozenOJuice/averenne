import { useState, useCallback, useEffect, useRef } from "react";
import { Stage } from "../engine/Stage";
import { useVehicle } from "../engine/useVehicle";
import {
  clearRoomLoad,
  preloadPavilion,
  rooms,
  type Room,
} from "../engine/ShowroomRoom";
import { useMedia } from "../useMedia";
import catalog from "../vehicles/catalog.json";
import "./showroom.css";
function visited() {
  try {
    return localStorage.getItem("averenne.arrival") === "seen";
  } catch {
    return false;
  }
}
export default function Showroom() {
  const [selected, choose] = useState(0),
    entry = catalog[selected] ?? catalog[0];
  const [free, setFree] = useState(false);
  const orbit = useCallback(() => setFree(true), []);
  const [room, setRoom] = useState<Room>("Architectural"),
    [failed, setFailed] = useState(false),
    [attempt, retry] = useState(0);
  const compact = useMedia("(max-width:700px), (pointer:coarse)"),
    reduced = useMedia("(prefers-reduced-motion: reduce)");
  const [arrival, setArrival] = useState(() => !visited() && !reduced);
  const finish = useCallback(() => {
    setArrival(false);
    try {
      localStorage.setItem("averenne.arrival", "seen");
    } catch {}
  }, []);
  const failure = useCallback(() => setFailed(true), []);
  const tier = compact ? "compact" : "standard";
  useEffect(() => preloadPavilion(tier), [tier]);
  const { subject, setSubject, error } = useVehicle(
    entry?.definition ?? "",
    tier,
    attempt,
    failed,
  );
  const [present, setPresent] = useState(false),
    [exitVisible, setExitVisible] = useState(true);
  const shell = useRef<HTMLElement>(null),
    presentButton = useRef<HTMLButtonElement>(null),
    timer = useRef(0);
  const wake = useCallback(() => {
    setExitVisible(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setExitVisible(false), 2300);
  }, []);
  const close = useCallback(() => {
    setPresent(false);
    if (document.fullscreenElement)
      void document.exitFullscreen().catch(() => {});
    requestAnimationFrame(() => presentButton.current?.focus());
  }, []);
  useEffect(() => {
    if (reduced) finish();
  }, [reduced, finish]);
  useEffect(() => {
    document.title = `${entry?.label} — Averenne Automotive`;
  }, [entry]);
  useEffect(() => {
    if (!present) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    const screen = () => {
      if (!document.fullscreenElement) close();
    };
    window.addEventListener("keydown", key);
    document.addEventListener("fullscreenchange", screen);
    wake();
    shell.current?.querySelector("canvas")?.focus();
    return () => {
      clearTimeout(timer.current);
      window.removeEventListener("keydown", key);
      document.removeEventListener("fullscreenchange", screen);
    };
  }, [present, close, wake]);
  const ready = !!subject && !error && !failed,
    intro = arrival && !reduced;
  function preset(id?: string) {
    const view =
      subject?.definition.cameras.find((c) => c.id === id) ??
      subject?.definition.cameras[0];
    setFree(false);
    if (view) setSubject((s) => (s ? { ...s, view: { ...view } } : s));
  }
  return (
    <main
      ref={shell}
      className={`salon${present ? " presenting" : ""}${intro ? " arriving" : ""}`}
      onPointerMove={present ? wake : undefined}
      onPointerDown={present ? wake : undefined}
    >
      <header className="salon-header">
        <div className="brand">
          <i aria-hidden="true" />
          AVERENNE
        </div>
        <nav aria-label="Application modes">
          <span aria-current="page">Showroom</span>
          <span aria-disabled="true" title="Available in a future phase">
            Configure
          </span>
          <span aria-disabled="true" title="Available in a future phase">
            Inspect
          </span>
        </nav>
        <button
          ref={presentButton}
          disabled={!ready || intro}
          type="button"
          className="present"
          onClick={() => {
            setPresent(true);
            void shell.current?.requestFullscreen?.().catch(() => {});
          }}
        >
          <i className="screen-mark" aria-hidden="true" /> Present
        </button>
      </header>
      <section className="salon-scene" aria-label={`${room} environment`}>
        {!failed && (
          <div className="canvas-layer">
            <Stage
              key={attempt}
              tier={tier}
              room={room}
              subject={subject}
              reduced={reduced}
              reveal={intro}
              onArrival={finish}
              onOrbit={orbit}
              measure={new URLSearchParams(location.search).has("measure")}
              failure={failure}
            />
          </div>
        )}
        {(!ready || intro) && (
          <div className={ready ? "reveal-state" : "load-state"}>
            {!ready && (
              <>
                <p className="marque">Averenne</p>
                <p role="status">
                  {failed
                    ? "3D view unavailable"
                    : error || "Preparing showroom"}
                </p>
              </>
            )}
            {failed || error ? (
              <button
                type="button"
                onClick={() => {
                  clearRoomLoad(tier);
                  setFailed(false);
                  retry((v) => v + 1);
                }}
              >
                Retry showroom
              </button>
            ) : (
              intro && (
                <button type="button" onClick={finish}>
                  Skip introduction
                </button>
              )
            )}
          </div>
        )}
      </section>
      <section className="salon-console" aria-label="Showroom controls">
        <div className="identity">
          <span className="vehicle-label">Vehicle</span>
          <h1 aria-label={entry?.label}>
            {entry?.displayName}
            <i className="chevron" aria-hidden="true" />
          </h1>
          <select
            aria-label="Vehicle"
            value={selected}
            onChange={(e) => {
              setFree(false);
              choose(Number(e.target.value));
            }}
          >
            {catalog.map((c, i) => (
              <option key={c.definition} value={i}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <fieldset disabled={!ready || intro}>
          <legend>Environment</legend>
          <div className="environments">
            {rooms.map((r) => (
              <button
                type="button"
                key={r}
                aria-pressed={r === room}
                onClick={() => setRoom(r)}
              >
                {r}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset disabled={!ready || intro} className="camera-field">
          <legend>Perspective</legend>
          <div>
            <label className="perspective-select">
              <span aria-hidden="true">
                {free ? "Free orbit" : (subject?.view.label ?? "—")}
              </span>
              <i className="chevron" aria-hidden="true" />
              <select
                aria-label="Camera perspective"
                value={free ? "" : (subject?.view.id ?? "")}
                onChange={(e) => preset(e.target.value)}
              >
                {subject?.definition.cameras.map((c) => (
                  <option value={c.id} key={c.id}>
                    {c.label}
                  </option>
                ))}
                {free && (
                  <option value="" disabled>
                    Free orbit
                  </option>
                )}
              </select>
            </label>
            <button
              type="button"
              aria-label="Reset camera"
              title="Reset camera"
              onClick={() => preset()}
            >
              ↺
            </button>
          </div>
        </fieldset>
      </section>
      {present && (
        <button
          className={`exit-presentation${exitVisible ? "" : " concealed"}`}
          type="button"
          onClick={close}
        >
          Exit presentation
        </button>
      )}
    </main>
  );
}
