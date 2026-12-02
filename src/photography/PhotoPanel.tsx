import { useState, type RefObject } from "react";
import { neutral, type Photo, type CameraAccess } from "./capture";
import type { Vehicle } from "../vehicles/contract";
export function PhotoPanel({
  photo,
  fittedLens,
  change,
  vehicle,
  access,
  reset,
  view,
  preset,
}: {
  photo: Photo;
  fittedLens: number;
  change: (p: Photo) => void;
  vehicle: Vehicle;
  access: RefObject<CameraAccess | null>;
  reset: () => void;
  view: string;
  preset: (id: string) => void;
}) {
  const [edge, setEdge] = useState(3840),
    [status, announce] = useState(""),
    [busy, setBusy] = useState(false),
    [expanded, expand] = useState(true);
  async function exportStill() {
    const api = access.current;
    if (!api || busy) return;
    setBusy(true);
    announce("Rendering photograph…");
    try {
      const blob = await api.still(photo.aperture, edge);
      const url = URL.createObjectURL(blob),
        a = document.createElement("a");
      a.href = url;
      a.download = `${vehicle.id}-photograph.jpg`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      announce("Photograph exported.");
    } catch {
      announce("Export failed. Try a smaller image.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <aside
      className={`config-panel atelier ${expanded ? "expanded" : ""}`}
      aria-label="Photography settings"
    >
      <header className="panel-head">
        <div>
          <span className="studio-caption">Camera</span>
          <h2>Photography</h2>
        </div>
        <button
          className="panel-toggle"
          onClick={() => expand(!expanded)}
          type="button"
          aria-expanded={expanded}
        >
          {expanded ? "Collapse" : "Expand"}
        </button>
      </header>
      <div className="panel-content">
        <label className="atelier-field">
          Perspective
          <select value={view} onChange={(e) => preset(e.target.value)}>
            {!vehicle.cameras.some((v) => v.id === view) && (
              <option value={view}>Free composition</option>
            )}
            {vehicle.cameras.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>
        </label>
        {(
          [
            {
              k: "lens",
              label: "Focal length",
              min: 12,
              max: 120,
              step: 1,
              unit: " mm",
            },
            {
              k: "ev",
              label: "Exposure",
              min: -2,
              max: 2,
              step: 0.1,
              unit: " EV",
            },
            {
              k: "reflection",
              label: "Reflected light",
              min: 0.4,
              max: 1.6,
              step: 0.05,
              unit: "×",
            },
          ] as const
        ).map((r) => (
          <label className="parameter" key={r.k}>
            {r.label}
            <output>
              {photo[r.k] ?? fittedLens}
              {r.unit}
            </output>
            <input
              type="range"
              aria-label={r.label}
              value={photo[r.k] ?? fittedLens}
              min={r.k === "lens" ? Math.min(r.min, fittedLens) : r.min}
              max={r.max}
              step={r.step}
              onChange={(e) =>
                change({ ...photo, [r.k]: Number(e.target.value) })
              }
            />
          </label>
        ))}
        <label className="atelier-field">
          Export focus
          <select
            value={photo.aperture ? "shallow" : "deep"}
            onChange={(e) =>
              change({ ...photo, aperture: e.target.value === "shallow" })
            }
          >
            <option value="deep">Deep focus</option>
            <option value="shallow">Shallow · orbit target</option>
          </select>
        </label>
        <label className="atelier-field">
          Image size
          <select
            value={edge}
            onChange={(e) => setEdge(Number(e.target.value))}
          >
            <option value={3840}>3840 px · long edge</option>
            <option value={2048}>2048 px · long edge</option>
          </select>
        </label>
        <button
          type="button"
          className="text-action"
          onClick={() => {
            change(neutral);
            reset();
          }}
        >
          Reset photograph
        </button>
      </div>
      <footer className="print-foot">
        <button
          type="button"
          className="ink-action"
          disabled={busy}
          onClick={exportStill}
        >
          Export JPEG
        </button>
        <small role="status">{status}</small>
      </footer>
    </aside>
  );
}
