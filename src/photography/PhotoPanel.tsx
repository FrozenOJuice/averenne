import {
  useId,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from "react";
import { Range, Selector } from "../showroom/Instruments";
import { StudioPanel } from "../showroom/StudioPanel";
import {
  neutral,
  type Photo,
  type CameraAccess,
  type CaptureFrame,
} from "./capture";
import { vehicleViews, type Vehicle } from "../vehicles/contract";
import { useMedia } from "../useMedia";
import { downloadPhoto, PhotoReview, reviewZoom } from "./PhotoReview";

const cameraSections = ["Framing", "Light", "Output"] as const;
export function PhotoPanel({
  photo,
  fittedLens,
  lensRange,
  recenter,
  freeComposition,
  shutterFeedback,
  captureFrame,
  seated = false,
  cockpitAvailable = true,
  change,
  vehicle,
  access,
  reset,
  view,
  preset,
  viewsOpen,
  closeViews,
  exit,
}: {
  viewsOpen: boolean;
  closeViews: () => void;
  exit?: () => void;
  photo: Photo;
  fittedLens: number;
  lensRange?: [number, number];
  recenter?: () => void;
  freeComposition?: () => void;
  shutterFeedback?: () => Promise<void>;
  captureFrame?: () => CaptureFrame | undefined;
  seated?: boolean;
  cockpitAvailable?: boolean;
  change: (p: Photo) => void;
  vehicle: Vehicle;
  access: RefObject<CameraAccess | null>;
  reset: () => void;
  view: string;
  preset: (id: string) => void;
}) {
  const [edge, setEdge] = useState(3840),
    [status, announce] = useState(""),
    [busy, setBusy] = useState(false);
  const narrow = useMedia("(max-width: 550px)");
  const compact = !!exit && narrow;
  const [section, setSection] =
    useState<(typeof cameraSections)[number]>("Framing");
  const [review, setReview] = useState<{
    blob: Blob;
    edge: number;
    zoom: number;
  } | null>(null);
  const shutter = useRef<HTMLButtonElement>(null);
  const filename = `${vehicle.id}-photograph.jpg`;

  async function exportStill() {
    const api = access.current;
    if (!api || busy) return;
    setBusy(true);
    announce("Rendering photograph…");
    try {
      const frame = captureFrame?.();
      const zoom = exit && frame ? reviewZoom : 1;
      const overscan =
        frame && zoom > 1
          ? {
              x: frame.x - (frame.width * (zoom - 1)) / 2,
              y: frame.y - (frame.height * (zoom - 1)) / 2,
              width: frame.width * zoom,
              height: frame.height * zoom,
            }
          : frame;
      const blob = await api.still(
        photo.aperture,
        Math.min(4096, Math.round(edge * zoom)),
        overscan,
      );
      if (exit) {
        if (!shutter.current || shutter.current.closest("[inert]")) return;
        await shutterFeedback?.();
        if (!shutter.current || shutter.current.closest("[inert]")) return;
        setReview({ blob, edge, zoom });
        announce("");
      } else {
        const url = URL.createObjectURL(blob);
        downloadPhoto(url, filename);
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        announce("Photograph exported.");
      }
    } catch {
      announce("Export failed. Try a smaller image.");
    } finally {
      setBusy(false);
    }
  }
  const views = exit
    ? vehicleViews(vehicle).filter(
        (pose) => pose.firstPerson || vehicle.cameras.includes(pose),
      )
    : vehicle.cameras;
  const photoId = useId();
  const Select = exit ? Selector : "select";
  const Slider = exit ? Range : "input";
  const exportOptions = (
    <div>
      <label className="atelier-field" htmlFor={`${photoId}-focus`}>
        Export focus
        <Select
          id={`${photoId}-focus`}
          caption="Export focus"
          value={photo.aperture ? "shallow" : "deep"}
          onChange={(e) =>
            change({ ...photo, aperture: e.target.value === "shallow" })
          }
        >
          <option value="deep">Deep focus</option>
          <option value="shallow">Shallow focus</option>
        </Select>
      </label>
      <label className="atelier-field" htmlFor={`${photoId}-size`}>
        Image size
        <Select
          id={`${photoId}-size`}
          caption="Image size"
          value={edge}
          onChange={(e) => setEdge(Number(e.target.value))}
        >
          <option value={3840}>
            {compact ? "3840 px" : "3840 px long edge"}
          </option>
          <option value={2048}>
            {compact ? "2048 px" : "2048 px long edge"}
          </option>
        </Select>
      </label>
      <button
        type="button"
        className="text-action"
        onClick={() => {
          setEdge(3840);
          announce("");
          change(neutral);
          reset();
        }}
      >
        {exit ? "Reset photo settings" : "Reset photograph"}
      </button>
    </div>
  );
  const perspective = (
    <label className="atelier-field" htmlFor={`${photoId}-perspective`}>
      Perspective
      <Select
        id={`${photoId}-perspective`}
        caption="Perspective"
        value={
          freeComposition && !views.some((pose) => pose.id === view) ? "" : view
        }
        onChange={(event) => {
          const id = event.target.value;
          if (id === "" && freeComposition) {
            freeComposition();
            return;
          }
          if (
            cockpitAvailable ||
            !views.find((pose) => pose.id === id)?.firstPerson
          )
            preset(id);
        }}
      >
        {freeComposition && <option value="">Free composition</option>}
        {!freeComposition && !views.some((pose) => pose.id === view) && (
          <option value={view} disabled={!!exit}>
            Free composition
          </option>
        )}
        {views.map((pose) => (
          <option
            key={pose.id}
            value={pose.id}
            disabled={pose.firstPerson && !cockpitAvailable}
          >
            {pose.label}
          </option>
        ))}
      </Select>
    </label>
  );
  function slider(
    key: "lens" | "ev" | "reflection",
    label: string,
    min: number,
    max: number,
    step: number,
    unit: string,
  ) {
    const scaleMin = key === "lens" ? Math.min(min, fittedLens) : min;
    const available = key === "lens" && !seated ? lensRange : undefined;
    const [lower, upper] = available ?? [scaleMin, max];
    const setting = photo[key] ?? fittedLens;
    const value = Math.min(
      upper,
      Math.max(lower, key === "lens" ? Math.round(setting) : setting),
    );
    const stop =
      key === "lens"
        ? lower >= upper
          ? "At lens limit"
          : value === lower
            ? "Minimum"
            : value === upper
              ? "Maximum"
              : ""
        : "";
    const distanceLimit =
      (value === lower && lower > scaleMin) || (value === upper && upper < max);
    const percent = (mm: number) =>
      `${(100 * (mm - scaleMin)) / (max - scaleMin)}%`;
    return (
      <label className="parameter">
        {label}
        <output aria-hidden="true">
          {stop && (
            <span className="lens-limit">
              {stop}
              {distanceLimit ? " at this distance" : ""}
            </span>
          )}
          {value}
          {unit}
        </output>
        <Slider
          type="range"
          aria-label={label}
          aria-valuetext={`${value}${unit}${stop ? `, ${stop.toLowerCase()}${distanceLimit ? " at this distance" : ""}` : ""}`}
          aria-description={
            available &&
            "The available settings keep the subject framed within camera travel."
          }
          aria-valuemin={available?.[0]}
          aria-valuemax={available?.[1]}
          className={available ? "framing-lens" : undefined}
          data-lens-limit={stop ? "" : undefined}
          style={
            available
              ? ({
                  "--lens-start": percent(lower),
                  "--lens-end": percent(upper),
                } as CSSProperties)
              : undefined
          }
          value={value}
          min={scaleMin}
          max={max}
          step={step}
          onChange={(event) => {
            const next = Math.min(
              upper,
              Math.max(lower, event.currentTarget.valueAsNumber),
            );
            if (next !== value) change({ ...photo, [key]: next });
          }}
        />
      </label>
    );
  }
  const framing = (
    <fieldset className="camera-group camera-framing">
      <legend>Framing</legend>
      {perspective}
      {slider("lens", "Focal length", 12, Math.max(120, fittedLens), 1, " mm")}
    </fieldset>
  );
  const lighting = (
    <fieldset className="camera-group camera-lighting">
      <legend>Light</legend>
      {slider("ev", "Exposure", -2, 2, 0.1, " EV")}
      {slider("reflection", "Reflected light", 0.4, 1.6, 0.05, "×")}
      <button
        className="text-control camera-light-reset"
        type="button"
        disabled={
          photo.ev === neutral.ev && photo.reflection === neutral.reflection
        }
        onClick={() =>
          change({ ...photo, ev: neutral.ev, reflection: neutral.reflection })
        }
      >
        Reset light
      </button>
    </fieldset>
  );
  return (
    <>
      <StudioPanel
        label="Photography settings"
        title="Photography"
        {...(exit ? { exit } : {})}
        className={compact ? "atelier camera-compact" : "atelier"}
        viewsOpen={viewsOpen}
        closeViews={closeViews}
        footer={
          <footer className={exit ? "print-foot camera-footer" : "print-foot"}>
            {exit && recenter && (
              <button className="text-control" type="button" onClick={recenter}>
                Recenter
              </button>
            )}
            <button
              ref={shutter}
              type="button"
              className={exit ? "shutter" : "ink-action"}
              disabled={busy || review !== null}
              onClick={exportStill}
            >
              {exit && <span className="shutter-release" aria-hidden="true" />}
              {exit ? "Take photograph" : "Export JPEG"}
            </button>
            <small role="status">{status}</small>
          </footer>
        }
      >
        {exit ? (
          <>
            <fieldset className="camera-tabs" aria-label="Camera controls">
              {cameraSections.map((item) => (
                <button
                  type="button"
                  key={item}
                  aria-pressed={section === item}
                  onClick={() => setSection(item)}
                >
                  {item}
                </button>
              ))}
            </fieldset>
            {section === "Framing" && framing}
            {section === "Light" && lighting}
            {section === "Output" && (
              <div className="camera-output">{exportOptions}</div>
            )}
          </>
        ) : (
          <>
            {perspective}
            {slider("lens", "Focal length", 12, 120, 1, " mm")}
            {slider("ev", "Exposure", -2, 2, 0.1, " EV")}
            {slider("reflection", "Reflected light", 0.4, 1.6, 0.05, "×")}
            <h3>Export settings</h3>
            {exportOptions}
          </>
        )}
      </StudioPanel>
      {review && (
        <PhotoReview
          {...review}
          filename={filename}
          close={() => {
            setReview(null);
            requestAnimationFrame(() =>
              shutter.current?.focus({ preventScroll: true }),
            );
          }}
        />
      )}
    </>
  );
}
