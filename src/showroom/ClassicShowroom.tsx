import { BuildPanel } from "../builds/BuildPanel";
import {
  snapshot,
  resolveBuild,
  readLink,
  type Snapshot,
  type OrbitPose,
} from "../builds/records";
import { PhotoPanel } from "../photography/PhotoPanel";
import { neutral, type Photo, type CameraAccess } from "../photography/capture";
import type { Configuration } from "../vehicles/contract";
import "../builds/studio.css";
import { useEffectEvent } from "react";
import {
  startTransition,
  useState,
  useCallback,
  useEffect,
  useRef,
} from "react";
import { InspectionPanel } from "../inspection/Panel";
import {
  initialInspection,
  installed,
  isOn,
  actionKey,
  type Area,
  type Inspection,
} from "../inspection/state";
import type { View } from "../vehicles/contract";
import { Panel } from "../configuration/Panel";
import {
  updateHistory,
  initialHistory,
  buildKey,
  type History,
  type Edit,
} from "../configuration/history";
import { Stage } from "../engine/Stage";
import { useVehicle } from "../engine/useVehicle";
import { clearRoomLoad, preloadRoom } from "../engine/ShowroomRoom";
import { rooms } from "../environments/catalog";
import type { CSSProperties } from "react";
import { useMedia } from "../useMedia";
import catalog from "../vehicles/catalog.json";
import "./showroom.css";
import { Icon } from "./Icon";
function visited() {
  try {
    return localStorage.getItem("averenne.arrival") === "seen";
  } catch {
    return false;
  }
}
export default function Showroom() {
  const params = new URLSearchParams(location.search);
  const showFixtures = params.has("fixtures") || params.has("measure");
  const [selected, choose] = useState(catalog[0]?.id),
    entry = catalog.find((row) => row.id === selected) ?? catalog[0];
  const lineup = catalog.filter(
    (c) => !c.fixture || showFixtures || c.id === selected,
  );
  const [free, setFree] = useState(false);
  const orbit = useCallback(() => setFree(true), []);
  const [room, setRoom] = useState(rooms[0]),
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
  useEffect(() => preloadRoom(room, tier), [room, tier]);
  const { subject, setSubject, error } = useVehicle(
    entry?.definition ?? "",
    tier,
    attempt,
    failed,
  );
  const [configuring, configure] = useState(false),
    [categoryId, setCategory] = useState(""),
    [viewsOpen, toggleViews] = useState(false);
  const [inspecting, inspect] = useState(false),
    [inspection, setInspection] = useState(initialInspection);
  const [builds, setBuilds] = useState<Record<string, History>>({});
  const vehicle = subject?.definition,
    key = vehicle ? buildKey(vehicle) : "";
  const history = vehicle ? (builds[key] ?? initialHistory(vehicle)) : null;
  const [studio, setStudio] = useState<"builds" | "photo" | null>(null),
    [preview, setPreview] = useState<Configuration | null>(null),
    [photo, setPhoto] = useState<Photo>(neutral),
    [fittedLens, setFittedLens] = useState(50),
    [restored, setRestored] = useState<OrbitPose | null>(null);
  const viewToggle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!viewsOpen) return;
    function dismiss(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      toggleViews(false);
      viewToggle.current?.focus();
    }
    window.addEventListener("keydown", dismiss);
    return () => window.removeEventListener("keydown", dismiss);
  }, [viewsOpen]);
  const access = useRef<CameraAccess | null>(null);
  const [message, setMessage] = useState(""),
    [pending, setPending] = useState<{ hash: string; build: Snapshot } | null>(
      null,
    );
  useEffect(() => {
    function follow() {
      try {
        const hash = location.hash;
        const shared = readLink(hash);
        if (!shared) {
          setPending(null);
          return;
        }
        const registered = catalog.find((v) => v.id === shared.vehicleId);
        if (!registered) throw Error("The shared vehicle is unavailable.");
        setPending({ hash, build: shared });
        choose(registered.id);
        finish();
      } catch (e) {
        setPending(null);
        setMessage(e instanceof Error ? e.message : "Invalid build link.");
      }
    }
    follow();
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, [finish]);
  function restore(saved: Snapshot) {
    if (!vehicle) return;
    try {
      const config = resolveBuild(vehicle, saved);
      edit({ type: "restore", configuration: config });
      const nextRoom = rooms.find((r) => r.id === saved.room);
      setRoom(nextRoom ?? rooms[0]);
      inspect(false);
      configure(false);
      setInspection(initialInspection());
      setStudio(null);
      toggleViews(false);
      preset(vehicle.cameras.find((v) => v.id === saved.view)?.id);
      setRestored(saved.orbit ? { ...saved.orbit } : null);
      setFree(!!saved.orbit);
      setMessage(
        nextRoom
          ? "Build restored."
          : "Build restored in the default environment.",
      );
    } catch (e) {
      setMessage(
        e instanceof Error ? e.message : "Build could not be restored.",
      );
    }
  }
  const acceptLink = useEffectEvent(restore);
  useEffect(() => {
    // A replacement vehicle can finish loading after the visitor follows another link.
    if (
      pending &&
      pending.hash === location.hash &&
      vehicle?.id === pending.build.vehicleId
    ) {
      acceptLink(pending.build);
      setPending(null);
    }
  }, [pending, vehicle]);
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(""), 6500);
    return () => clearTimeout(t);
  }, [message]);
  function openStudio(mode: "builds" | "photo") {
    if (mode === studio) return;
    if (inspecting || configuring || studio === "photo") preset();
    if (mode === "photo") setPhoto(neutral);
    configure(false);
    inspect(false);
    setInspection(initialInspection());
    toggleViews(false);
    setStudio(mode);
  }
  const categories = vehicle?.studio?.categories;
  const category =
    categories?.find((c) => c.id === categoryId) ?? categories?.[0];
  const active = configuring && !!category;
  const examining = inspecting && !!vehicle?.inspection.length;
  const camera = useCallback(
    (view: View) => {
      setFree(false);
      setSubject((s) => (s ? { ...s, view } : s));
    },
    [setSubject],
  );
  function change(patch: Partial<Inspection>) {
    setInspection((s) => ({ ...s, ...patch }));
  }
  function area(name: Area) {
    setInspection((s) => ({
      ...initialInspection(),
      area: name,
      actions: s.actions,
    }));
    preset(
      name === "Assemblies"
        ? vehicle?.guide?.overview
        : name === "Cockpit"
          ? vehicle?.guide?.views.find((p) => p.firstPerson)?.id
          : undefined,
    );
  }
  function pick(id: string, operate = false) {
    if (!vehicle || !history) return;
    const t = installed(vehicle, history.current).find((t) => t.id === id);
    if (!t) return;
    setInspection((s) => ({
      ...s,
      selected: id,
      actions: operate
        ? { ...s.actions, [actionKey(vehicle, t)]: !isOn(vehicle, s, t) }
        : s.actions,
      frame: s.isolated ? s.frame + 1 : s.frame,
    }));
    if (
      t.view &&
      (inspection.area === "Explore" || inspection.area === "Cockpit")
    )
      preset(t.view);
  }
  const playback = inspection.playing;
  useEffect(() => {
    if (!playback || !examining) return;
    let handle = 0,
      previous = performance.now();
    const tick = (now: number) => {
      const dt = Math.max(0, Math.min(0.1, (now - previous) / 1000));
      previous = now;
      setInspection((s) => {
        if (s.playing !== playback) return s;
        const amount = reduced
          ? playback === 1
            ? 1
            : 0
          : Math.max(0, Math.min(1, s.amount + (playback * dt) / 1.85));
        return {
          ...s,
          amount,
          playing: amount === (playback === 1 ? 1 : 0) ? 0 : playback,
        };
      });
      handle = requestAnimationFrame(tick);
    };
    handle = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(handle);
  }, [playback, examining, reduced]);
  const loadedAsset = subject?.asset;
  const previousAsset = useRef(loadedAsset);
  useEffect(() => {
    if (previousAsset.current === loadedAsset) return;
    previousAsset.current = loadedAsset;
    if (!loadedAsset || !vehicle) return;
    const id = active
      ? category?.view
      : examining && inspection.area === "Cockpit"
        ? vehicle.guide?.views.find((p) => p.firstPerson)?.id
        : examining && inspection.area === "Assemblies"
          ? vehicle.guide?.overview
          : undefined;
    if (!id) return;
    const view = [
      ...vehicle.cameras,
      ...(vehicle.detailViews ?? []),
      ...(vehicle.studio?.views ?? []),
      ...(vehicle.guide?.views ?? []),
    ].find((p) => p.id === id);
    if (view) {
      setFree(false);
      setSubject((s) =>
        s?.asset === loadedAsset && s.view !== view ? { ...s, view } : s,
      );
    }
  }, [
    loadedAsset,
    active,
    examining,
    inspection.area,
    category,
    vehicle,
    setSubject,
  ]);
  const configured =
    subject && history
      ? {
          ...subject,
          configuration:
            studio === "builds" && preview ? preview : history.current,
          open: examining ? inspection.actions : subject.open,
        }
      : subject;
  function edit(action: Edit) {
    if (vehicle)
      setBuilds((old) => ({
        ...old,
        [key]: updateHistory(
          vehicle,
          old[key] ?? initialHistory(vehicle),
          action,
        ),
      }));
  }
  function focusView(id: string) {
    if (subject?.view.id !== id || free) preset(id);
  }
  function switchMode(next: boolean) {
    if (!studio && !inspecting && configuring === next) return;
    setStudio(null);
    inspect(false);
    setInspection(initialInspection());
    configure(next);
    toggleViews(false);
    preset(next ? category?.view : undefined);
  }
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
    requestAnimationFrame(() => {
      const trigger =
        presentButton.current ??
        shell.current?.querySelector<HTMLButtonElement>(
          '[data-control="Camera"]',
        );
      trigger?.focus();
    });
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
  const retryFocus = useRef(false);
  const recoveryObserver = useRef<ResizeObserver | null>(null);
  useEffect(() => () => recoveryObserver.current?.disconnect(), []);
  const focusRecoveredView = useCallback((canvas: HTMLCanvasElement) => {
    if (!retryFocus.current) return;
    recoveryObserver.current?.disconnect();
    // Fiber can attach the controls before React reveals the recovered canvas.
    const observer = new ResizeObserver(([entry]) => {
      if (!entry?.contentRect.width || !entry.contentRect.height) return;
      observer.disconnect();
      recoveryObserver.current = null;
      retryFocus.current = false;
      if (document.activeElement === document.body) canvas.focus();
    });
    recoveryObserver.current = observer;
    observer.observe(canvas);
  }, []);
  function preset(id?: string) {
    setRestored(null);
    const view =
      subject?.definition.cameras.find((c) => c.id === id) ??
      subject?.definition.studio?.views.find((c) => c.id === id) ??
      subject?.definition.guide?.views.find((c) => c.id === id) ??
      subject?.definition.detailViews?.find((c) => c.id === id) ??
      subject?.definition.cameras[0];
    setFree(false);
    if (view) setSubject((s) => (s ? { ...s, view: { ...view } } : s));
  }
  const identity = (
    <>
      <div className="brand">
        <i aria-hidden="true" />
        AVERENNE
      </div>
      <div className="identity">
        <span className="vehicle-label">Model</span>
        <h1 aria-label={entry?.label}>
          {entry?.displayName}
          {lineup.length > 1 && <i className="chevron" aria-hidden="true" />}
        </h1>
        <select
          aria-label="Vehicle"
          disabled={lineup.length < 2}
          value={selected}
          onChange={(e) => {
            setPending(null);
            setFree(false);
            setRestored(null);
            setPhoto(neutral);
            setPreview(null);
            setCategory("");
            setInspection(initialInspection());
            choose(e.target.value);
          }}
        >
          {lineup.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      </div>
    </>
  );
  return (
    <main
      ref={shell}
      className={`salon${active || examining || studio ? " configuring" : ""}${viewsOpen ? " views-open" : ""}${present ? " presenting" : ""}${intro ? " arriving" : ""}`}
      onPointerMove={present ? wake : undefined}
      onPointerDown={present ? wake : undefined}
    >
      <header className="salon-header">
        {identity}
        <nav aria-label="Application modes">
          <button
            className="mode-link"
            type="button"
            aria-current={!active && !examining && !studio ? "page" : undefined}
            onClick={() => switchMode(false)}
          >
            <Icon name="Showroom" />
            Showroom
          </button>
          <button
            className="mode-link"
            type="button"
            aria-current={active ? "page" : undefined}
            disabled={!ready || intro || !categories?.length}
            onClick={() => switchMode(true)}
          >
            <Icon name="Configure" />
            Configure
          </button>
          <button
            className="mode-link"
            type="button"
            aria-current={examining ? "page" : undefined}
            disabled={!ready || intro || !vehicle?.inspection.length}
            onClick={() => {
              if (examining) return;
              setStudio(null);
              configure(false);
              inspect(true);
              toggleViews(false);
              setInspection(initialInspection());
              preset();
            }}
          >
            <Icon name="Inspect" />
            Inspect
          </button>
          <button
            className="mode-link"
            type="button"
            disabled={!ready || intro}
            aria-current={studio === "photo" ? "page" : undefined}
            onClick={() => openStudio("photo")}
          >
            <Icon name="Photography" />
            Photography
          </button>
          <button
            className="mode-link"
            type="button"
            disabled={!ready || intro}
            aria-current={studio === "builds" ? "page" : undefined}
            onClick={() => openStudio("builds")}
          >
            <Icon name="Builds" />
            Builds
          </button>
        </nav>
        {(active || examining || studio) && (
          <button
            ref={viewToggle}
            className="view-toggle"
            aria-label={viewsOpen ? "Close views" : "Views"}
            title={viewsOpen ? "Close view controls" : "View controls"}
            type="button"
            aria-expanded={viewsOpen}
            onClick={() => toggleViews(!viewsOpen)}
          >
            <Icon name="Controls" />
            <span>Views</span>
          </button>
        )}
        <button
          aria-label="Present"
          title="Present"
          ref={presentButton}
          disabled={!ready || intro}
          type="button"
          className="present"
          onClick={() => {
            setPresent(true);
            void shell.current?.requestFullscreen?.().catch(() => {});
          }}
        >
          <Icon name="Present" /> <span>Present</span>
        </button>
      </header>
      <div className="salon-workspace">
        <section
          className="salon-scene"
          aria-label={`${room.label} environment`}
        >
          {!failed && (
            <div className="canvas-layer">
              <Stage
                key={attempt}
                tier={tier}
                studioCamera={{
                  fittedLens: studio === "photo" ? setFittedLens : undefined,
                  access,
                  photo: studio === "photo" ? photo : null,
                  restored,
                }}
                inspection={
                  examining
                    ? { state: inspection, change, pick, camera }
                    : undefined
                }
                room={room}
                subject={configured}
                reduced={reduced}
                reveal={intro}
                onArrival={finish}
                onOrbit={orbit}
                onControlsReady={focusRecoveredView}
                measure={new URLSearchParams(location.search).has("measure")}
                failure={failure}
              />
            </div>
          )}
          <div role="status">
            {message && !present && <p className="build-notice">{message}</p>}
          </div>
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
              {failed && (
                <p>
                  Check your connection and browser graphics settings, then
                  retry.
                </p>
              )}
              {failed || error ? (
                <button
                  type="button"
                  onClick={() => {
                    retryFocus.current = true;
                    clearRoomLoad(room, tier);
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
        {studio === "builds" && vehicle && history && (
          <BuildPanel
            viewsOpen={viewsOpen}
            closeViews={() => toggleViews(false)}
            history={history}
            edit={edit}
            key={key}
            vehicle={vehicle}
            restore={restore}
            preview={setPreview}
            thumbnail={() => access.current?.still(false, 320)}
            make={() =>
              snapshot(
                vehicle,
                history.current,
                room.id,
                subject?.view.id ?? "",
                access.current?.orbit() ?? null,
              )
            }
          />
        )}
        {studio === "photo" && vehicle && (
          <PhotoPanel
            viewsOpen={viewsOpen}
            closeViews={() => toggleViews(false)}
            fittedLens={fittedLens}
            access={access}
            vehicle={vehicle}
            photo={photo}
            change={setPhoto}
            reset={() => preset()}
            view={free ? "" : (subject?.view.id ?? "")}
            preset={preset}
          />
        )}
        {examining && vehicle && history && (
          <InspectionPanel
            vehicle={vehicle}
            config={history.current}
            currentView={subject?.view.id ?? ""}
            controls={{ state: inspection, change, pick, camera }}
            preset={preset}
            area={area}
            reset={() => {
              const name = inspection.area;
              setInspection({ ...initialInspection(), area: name });
              preset(
                name === "Assemblies"
                  ? vehicle.guide?.overview
                  : name === "Cockpit"
                    ? vehicle.guide?.views.find((p) => p.firstPerson)?.id
                    : undefined,
              );
            }}
            viewsOpen={viewsOpen}
            closeViews={() => toggleViews(false)}
          />
        )}
        {active && vehicle && category && history && (
          <Panel
            key={key}
            vehicle={vehicle}
            category={category}
            history={history}
            showViews={viewsOpen}
            closeViews={() => toggleViews(false)}
            edit={edit}
            focus={focusView}
            select={(id) => {
              setCategory(id);
              const c = categories?.find((c) => c.id === id);
              if (c) preset(c.view);
              toggleViews(false);
            }}
          />
        )}
      </div>
      <section className="salon-console" aria-label="Showroom controls">
        <fieldset disabled={!ready || intro}>
          <legend>Environment</legend>
          <div className="environments">
            {rooms
              .filter((r) => !r.fixture || showFixtures || r.id === room.id)
              .map((r) => (
                <button
                  type="button"
                  key={r.id}
                  className="room-choice"
                  style={
                    {
                      "--room-preview": `url("${r.preview}")`,
                    } as CSSProperties
                  }
                  aria-pressed={r === room}
                  onClick={() => {
                    preloadRoom(r, tier);
                    startTransition(() => setRoom(r));
                  }}
                >
                  {r.label}
                </button>
              ))}
          </div>
        </fieldset>
        {studio !== "photo" && (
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
                  {subject?.view.detail && !free && (
                    <option value={subject.view.id}>
                      {subject.view.label}
                    </option>
                  )}
                  {free && (
                    <option value="" disabled>
                      Free orbit
                    </option>
                  )}
                </select>
              </label>
              <button
                type="button"
                className="camera-reset"
                aria-label="Reset camera"
                title="Reset camera"
                onClick={() => preset()}
              >
                <Icon name="Reset" />
              </button>
            </div>
          </fieldset>
        )}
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
