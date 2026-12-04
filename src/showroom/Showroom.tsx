import {
  startTransition,
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { BuildPanel } from "../builds/BuildPanel";
import {
  readLink,
  resolveBuild,
  snapshot,
  type OrbitPose,
  type Snapshot,
} from "../builds/records";
import {
  initialHistory,
  buildKey,
  updateHistory,
  type Edit,
  type History,
} from "../configuration/history";
import type { DrawerFrame } from "../engine/CameraRig";
import type { Part } from "../engine/ComponentPicking";
import { Stage } from "../engine/Stage";
import { clearRoomLoad, preloadRoom } from "../engine/ShowroomRoom";
import { useVehicle } from "../engine/useVehicle";
import { rooms } from "../environments/catalog";
import type { Environment } from "../environments/contract";
import {
  actionKey,
  canShowAirflow,
  initialInspection,
  installed,
  isOn,
  type Inspection,
} from "../inspection/state";
import { neutral, type CameraAccess, type Photo } from "../photography/capture";
import { PhotoPanel } from "../photography/PhotoPanel";
import { useMedia } from "../useMedia";
import catalog from "../vehicles/catalog.json";
import {
  vehicleViews,
  type Configuration,
  type FrameWindow,
  type View,
} from "../vehicles/contract";
import {
  ActiveInstrument,
  type ActiveEntries,
  AssemblyInstrument,
  PartCard,
  PartIndex,
} from "./ExhibitionTools";
import { ToolSurface } from "./ToolSurface";
import { ControlHint, Selector } from "./Instruments";
import { focusWindow } from "./placement";
import { Icon } from "./Icon";
import "../builds/studio.css";
import "./exhibition.css";
const tools = {
  Location: "Pavilion",
  Assemblies: "Blueprint",
  Camera: "Photography",
  Garage: "Garage",
} as const;
type NavigationTool = keyof typeof tools;
type Tool = NavigationTool | "Active";
type PartSource = "parts" | "nearby" | "vehicle";
const inert = () => {};

function firstVisit() {
  try {
    return localStorage.getItem("averenne.arrival") !== "seen";
  } catch {
    return true;
  }
}

export default function Showroom() {
  const params = new URLSearchParams(location.search);
  const measure = params.has("measure");
  const fixtures = params.has("fixtures");
  const reduced = useMedia("(prefers-reduced-motion: reduce)");
  const tier = useMedia("(max-width:700px), (pointer:coarse)")
    ? "compact"
    : "standard";
  const [selected, choose] = useState(catalog[0]?.id);
  const entry = catalog.find((item) => item.id === selected) ?? catalog[0];
  const lineup = catalog.filter(
    (item) => !item.fixture || fixtures || item.id === selected,
  );
  const [room, setRoom] = useState(rooms[0]);
  const [requestedRoom, setRequestedRoom] = useState<Environment | null>(null);
  const [dissolvingRoom, setDissolvingRoom] = useState(false);
  const pendingRoom = useRef<Environment | null>(null);
  const heldRoom = useRef(false);
  const renderedRoom = useRef<Environment | null>(null);
  const blendLayer = useRef<HTMLCanvasElement>(null);
  const blendHost = useRef<HTMLDivElement>(null);
  const blendRoots = useRef(new WeakMap<HTMLDivElement, ShadowRoot>());
  const mountBlend = useCallback((host: HTMLDivElement | null) => {
    if (!host) return;
    // The held image is a presentation surface. Keep it outside canvas queries and picking.
    const layer = document.createElement("canvas");
    layer.style.cssText = "display:block;width:100%;height:100%";
    layer.width = layer.height = 0;
    const root =
      blendRoots.current.get(host) ?? host.attachShadow({ mode: "closed" });
    blendRoots.current.set(host, root);
    root.append(layer);
    blendHost.current = host;
    blendLayer.current = layer;
    return () => {
      layer.remove();
      blendHost.current = null;
      blendLayer.current = null;
    };
  }, []);
  const blendFrame = useRef(0);
  const shutterPlate = useRef<HTMLDivElement>(null);
  const viewfinder = useRef<HTMLDivElement>(null);
  const access = useRef<CameraAccess | null>(null);
  const revealScene = useCallback((duration = 320, done?: () => void) => {
    const layer = blendLayer.current;
    const host = blendHost.current;
    if (!layer || !host || host.style.opacity !== "1") {
      done?.();
      return;
    }
    const directional = heldRoom.current;
    if (directional) host.dataset.roomReveal = "";
    const animation = host.animate(
      directional
        ? [
            { maskPosition: "100% 0%", opacity: 1 },
            { maskPosition: "0% 0%", opacity: 0.86 },
          ]
        : [{ opacity: 1 }, { opacity: 0 }],
      {
        duration,
        easing: directional ? "cubic-bezier(.36,0,.24,1)" : "ease-in-out",
      },
    );
    host.style.opacity = "0";
    animation.onfinish = () => {
      delete host.dataset.roomReveal;
      layer.width = layer.height = 0;
      done?.();
    };
  }, []);
  const holdScene = useCallback(
    (roomChange = false) => {
      const layer = blendLayer.current;
      const host = blendHost.current;
      if (!host || !layer || reduced) return false;
      const style = getComputedStyle(host);
      const opacity = Number(style.opacity);
      const mask = host.hasAttribute("data-room-reveal")
        ? 1 - parseFloat(style.maskPosition) / 100
        : null;
      if (!access.current?.holdFrame?.(layer, opacity, roomChange, mask))
        return false;
      cancelAnimationFrame(blendFrame.current);
      for (const animation of host.getAnimations()) animation.cancel();
      delete host.dataset.roomReveal;
      heldRoom.current = roomChange;
      host.style.opacity = "1";
      return true;
    },
    [reduced],
  );
  const blendScene = useCallback(() => {
    if (dissolvingRoom || pendingRoom.current || !holdScene()) return;
    blendFrame.current = requestAnimationFrame(() => {
      blendFrame.current = requestAnimationFrame(() => revealScene());
    });
  }, [dissolvingRoom, holdScene, revealScene]);
  const roomReady = useCallback(
    (active: Environment) => {
      renderedRoom.current = active;
      if (pendingRoom.current !== active) return;
      pendingRoom.current = null;
      setRequestedRoom(null);
      revealScene(760, () => {
        setDissolvingRoom(false);
      });
    },
    [revealScene],
  );
  useEffect(() => () => cancelAnimationFrame(blendFrame.current), []);
  const [failed, setFailed] = useState(false),
    [attempt, retry] = useState(0);
  const { subject, setSubject, error } = useVehicle(
    entry?.definition ?? "",
    tier,
    attempt,
    failed,
  );
  const vehicle = subject?.definition;
  const vehicleKey = vehicle ? buildKey(vehicle) : "";
  const [histories, setHistories] = useState<Record<string, History>>({});
  const history = useMemo(
    () => (vehicle ? (histories[vehicleKey] ?? initialHistory(vehicle)) : null),
    [vehicle, vehicleKey, histories],
  );
  const categories = vehicle?.studio?.categories;
  const targets = useMemo(
    () => (vehicle && history ? installed(vehicle, history.current) : []),
    [vehicle, history],
  );

  const [tool, setTool] = useState<Tool | null>(null);
  const [index, setIndex] = useState(false),
    [markers, setMarkers] = useState(false);
  const partsBeforeAssemblies = useRef(false);
  const [selection, updateSelection] = useState<Part | null>(null);
  const [cluster, setCluster] = useState<string[]>([]);
  const [nearbyIndex, setNearbyIndex] = useState(false);
  const [lastPart, setLastPart] = useState<Part | null>(null);
  const [partSource, setPartSource] = useState<PartSource>("vehicle");
  const part = useMemo<Part | null>(() => {
    if (
      !selection?.target ||
      targets.some((item) => item.id === selection.target)
    )
      return selection;
    const { target: _, anchor: _anchor, ...remaining } = selection;
    return remaining;
  }, [selection, targets]);
  const target = targets.find((item) => item.id === part?.target);
  const category =
    categories?.find((item) => item.id === part?.category) ??
    categories?.find((item) => item.id === target?.category) ??
    (target &&
      categories?.find(
        (item) =>
          item.variants.some((group) =>
            vehicle?.variants
              .find((g) => g.id === group)
              ?.options.some((o) => o.components.includes(target.component)),
          ) ||
          item.id === target.id ||
          item.id === target.parent,
      ));
  const [inspection, inspect] = useState(initialInspection);
  const [preparingSeparation, prepareSeparation] = useState(false);
  const cockpitAvailable =
    inspection.amount === 0 && inspection.playing !== 1 && !preparingSeparation;
  const openDoors =
    vehicle?.motions.filter(
      (motion) => motion.operation === "door" && inspection.actions[motion.id],
    ) ?? [];
  const airflowActive = inspection.airflow && canShowAirflow(inspection);
  const seatedView = subject?.view.firstPerson ? subject.view : null;
  const activeCount =
    openDoors.length +
    Number(inspection.xray) +
    Number(airflowActive) +
    Number(!!seatedView);
  const [activeEntries, setActiveEntries] = useState<ActiveEntries>({
    xray: false,
    airflow: false,
    doors: [],
    cockpit: null,
  });
  const [photo, setPhoto] = useState<Photo>(neutral),
    [fittedLens, setFittedLens] = useState(50),
    [lensRange, setLensRange] = useState<[number, number]>([12, 120]);
  const [focusOwner, setFocusOwner] = useState<Part | null>(null);
  const [preview, setPreview] = useState<Configuration | null>(null);
  const activePreview = useRef<Configuration | null>(null);
  const previewBuild = useCallback(
    (next: Configuration | null) => {
      if (activePreview.current === next) return;
      activePreview.current = next;
      blendScene();
      setPreview(next);
    },
    [blendScene],
  );
  function setSelection(next: Part | null) {
    setFocusOwner(null);
    updateSelection(next);
  }
  const [restored, setRestored] = useState<OrbitPose | null>(null);
  const [free, setFree] = useState(false);
  const orbit = useCallback(() => {
    setFree(true);
    for (const animation of blendHost.current?.getAnimations() ?? [])
      animation.updatePlaybackRate(3);
  }, []);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState<{
    hash: string;
    build: Snapshot;
  } | null>(null);
  const [arrival, setArrival] = useState(() => firstVisit() && !reduced);
  const [present, setPresent] = useState(false);
  const [presentationControls, showPresentationControls] = useState(true);
  const presentationPointer = useRef<{
    id: number;
    x: number;
    y: number;
  } | null>(null);
  const presentationFocus = useRef(false);
  const compactTools = useMedia("(max-width:950px), (max-height:510px)");
  const scene = useRef<HTMLElement>(null),
    overlay = useRef<HTMLDivElement>(null);
  const drawerSurface = useRef<HTMLDivElement>(null);
  const locationPanel = useRef<HTMLElement>(null);
  const locationDock = useRef<HTMLDivElement>(null);
  const toolDock = useRef<HTMLDivElement>(null);
  const partsDock = useRef<HTMLDivElement>(null);
  const [dockFrames, setDockFrames] = useState<{
    location: DrawerFrame;
    tool: DrawerFrame;
    parts: DrawerFrame;
    belowParts: DrawerFrame;
    assemblyWithParts: DrawerFrame;
  } | null>(null);
  const [crossingDocks, setCrossingDocks] = useState(false);
  const drawerHeight = useRef<number | null>(null);
  const [drawer, setDrawer] = useState<Tool | null>(null);
  const [drawerTraveling, setDrawerTraveling] = useState(false);
  const lastTravel = useRef(0);
  const drawDrawer = useCallback((travel: number) => {
    drawerSurface.current?.style.setProperty("--drawer-travel", String(travel));
    if (
      drawerSurface.current?.classList.contains("assemblies-surface") &&
      !scene.current?.hasAttribute("data-parts-departing")
    )
      scene.current?.style.setProperty("--assembly-travel", String(travel));
    locationPanel.current?.style.setProperty(
      "--location-travel",
      String(travel),
    );
    if (travel > 0 !== lastTravel.current > 0) setDrawerTraveling(travel > 0);
    lastTravel.current = travel;
    if (travel === 1) setCrossingDocks(false);
  }, []);
  const categoryPose = useRef<((pose: View, amount: number) => View) | null>(
    null,
  );
  const safeFrame = useRef<FrameWindow | null>(null);
  const controls = useRef<HTMLButtonElement>(null),
    trigger = useRef<HTMLButtonElement | null>(null);
  const partOrigin = useRef<HTMLElement | null>(null);
  const ready = !!subject && !failed && !error;
  const intro = arrival && !reduced;
  const interactive = ready && !intro && !present;
  const picking = interactive && (!tool || tool === "Assemblies");
  const showPart = !!(
    part &&
    (category || target) &&
    vehicle &&
    history &&
    picking
  );
  useLayoutEffect(() => {
    const layer = overlay.current;
    const leader = part && layer?.querySelector(".part-leader");
    return () => {
      layer?.removeAttribute("data-anchor");
      layer?.removeAttribute("data-positioned");
      leader?.removeAttribute("data-connected");
    };
  }, [part]);
  const [partPresent, setPartPresent] = useState(false);
  const [indexPresent, setIndexPresent] = useState(false);
  const [nearbyPresent, setNearbyPresent] = useState(false);
  const [partsExitAtTop, setPartsExitAtTop] = useState(false);
  const partsDeparting = indexPresent && !picking && !present && !!tool;
  const assemblyTucked =
    tool === "Assemblies" &&
    compactTools &&
    (showPart || nearbyIndex || partPresent || nearbyPresent);
  const desiredDrawer = present || assemblyTucked ? null : tool;
  // Keep the Camera subtree mounted when its Presentation view hides the controls.
  const retainedDrawer =
    present && tool === "Camera" ? "Camera" : desiredDrawer;
  const sameDock =
    drawer !== null &&
    drawer !== "Location" &&
    retainedDrawer !== null &&
    retainedDrawer !== "Location";
  if (drawer !== retainedDrawer && (sameDock || reduced || !drawerTraveling))
    setDrawer(retainedDrawer);
  // A reduced-motion handoff can replace the panel at the same travel
  // endpoint. Seed the new element even when the camera emits no update.
  useLayoutEffect(() => {
    if (drawer) drawDrawer(lastTravel.current);
  }, [drawer, drawDrawer]);
  const waitingForAssemblyExit = assemblyTucked && drawer === "Assemblies";
  const partVisible = showPart && !waitingForAssemblyExit;
  const indexVisible =
    index &&
    picking &&
    drawer !== "Location" &&
    !waitingForAssemblyExit &&
    (!compactTools || (!showPart && !nearbyIndex));
  const nearbyVisible = nearbyIndex && !waitingForAssemblyExit;
  const portraitDrawer = useMedia(
    "(max-width: 700px) and (orientation: portrait)",
  );
  const partsAtTop =
    portraitDrawer &&
    (tool === "Assemblies" ||
      (indexPresent && drawer === "Assemblies") ||
      (partsDeparting && partsExitAtTop));
  const replaceParts =
    (partVisible && (compactTools || partSource === "parts")) ||
    (compactTools && nearbyVisible);
  useLayoutEffect(() => {
    if (indexVisible) {
      setIndexPresent(true);
      return;
    }
    const animations =
      scene.current
        ?.querySelector(".parts-surface .part-library")
        ?.getAnimations() ?? [];
    if (
      !animations.length ||
      (!picking && !partsDeparting) ||
      reduced ||
      replaceParts
    ) {
      setIndexPresent(false);
      return;
    }
    let current = true;
    void Promise.allSettled(
      animations.map((animation) => animation.finished),
    ).then(() => {
      if (current) setIndexPresent(false);
    });
    return () => {
      current = false;
    };
  }, [indexVisible, picking, partsDeparting, reduced, replaceParts]);
  const waitForPartsExit =
    partsDeparting &&
    (drawer === "Location" || (portraitDrawer && !partsExitAtTop));
  const activeDrawer =
    drawer === desiredDrawer && !waitForPartsExit ? drawer : null;
  const drawerOpen = activeDrawer !== null;
  const framedDrawer = desiredDrawer ?? drawer;
  const leftToolsOpen = indexVisible || (partVisible && partSource === "parts");
  const pairedParts = leftToolsOpen || indexPresent;
  const frameParts = leftToolsOpen && (indexVisible || part !== focusOwner);
  const keepDrawerFraming = desiredDrawer !== null || frameParts;
  let frameKey: keyof NonNullable<typeof dockFrames> = framedDrawer
    ? "tool"
    : "parts";
  if (framedDrawer === "Location") frameKey = "location";
  else if (!desiredDrawer && frameParts)
    frameKey = tool === "Assemblies" && portraitDrawer ? "belowParts" : "parts";
  else if (
    framedDrawer === "Assemblies" &&
    (leftToolsOpen || (!desiredDrawer && indexPresent))
  )
    frameKey = "assemblyWithParts";
  const drawerFrame = dockFrames?.[frameKey] ?? null;
  const drawerDuration = crossingDocks ? (drawerOpen ? 0.14 : 0.105) : 0.29;
  useLayoutEffect(() => {
    const root = scene.current;
    const location = locationDock.current;
    const tool = toolDock.current;
    const parts = partsDock.current;
    if (!root || !location || !tool || !parts || present) return;
    function measure(
      root: HTMLElement,
      location: HTMLElement,
      tool: HTMLElement,
      parts: HTMLElement,
    ) {
      const { clientWidth: w, clientHeight: h } = root;
      if (!w || !h) return;
      const header =
        root.querySelector<HTMLElement>(".exhibition-header")?.offsetHeight ??
        0;
      const padding = 12 / w;
      function windowFor(
        left: number,
        right: number,
        top: number,
        bottom: number,
        portraitFit = 1,
      ) {
        return {
          x: (left + right) / 2,
          y: (top + bottom) / 2,
          width: right - left,
          height: bottom - top,
          scale: Math.min(right - left, (bottom - top) * portraitFit),
        };
      }
      setDockFrames({
        location: windowFor(
          (location.offsetLeft + location.offsetWidth + 12) / w,
          1 - padding,
          location.offsetTop / h,
          1,
        ),
        parts:
          portraitDrawer || w < 580
            ? windowFor(
                padding,
                1 - padding,
                header / h,
                (parts.offsetTop - 10) / h,
                1.9,
              )
            : windowFor(
                (parts.offsetLeft + parts.offsetWidth + 12) / w,
                1 - padding,
                header / h,
                1,
              ),
        belowParts: windowFor(
          padding,
          1 - padding,
          (header + 19 + parts.offsetHeight) / h,
          1,
          1.9,
        ),
        assemblyWithParts: portraitDrawer
          ? windowFor(
              padding,
              1 - padding,
              (header + 19 + parts.offsetHeight) / h,
              (tool.offsetTop - 10) / h,
              3.5,
            )
          : windowFor(
              (parts.offsetLeft + parts.offsetWidth + 12) / w,
              (tool.offsetLeft - 12) / w,
              header / h,
              1,
            ),
        tool: portraitDrawer
          ? windowFor(
              padding,
              1 - padding,
              header / h,
              (tool.offsetTop - 10) / h,
              1.9,
            )
          : windowFor(padding, (tool.offsetLeft - 12) / w, header / h, 1),
      });
    }
    const observer = new ResizeObserver(() =>
      measure(root, location, tool, parts),
    );
    observer.observe(root);
    observer.observe(location);
    observer.observe(tool);
    observer.observe(parts);
    measure(root, location, tool, parts);
    return () => observer.disconnect();
  }, [portraitDrawer, present]);
  useLayoutEffect(() => {
    const from = drawerHeight.current;
    drawerHeight.current = null;
    const panel =
      drawerSurface.current?.querySelector<HTMLElement>(".drawer-body > *");
    if (reduced || !activeDrawer || !panel || from === null) return;
    const to = panel.offsetHeight;
    if (Math.abs(from - to) > 1)
      panel.animate([{ height: `${from}px` }, { height: `${to}px` }], {
        duration: 210,
        easing: "cubic-bezier(.22,.75,.3,1)",
      });
  }, [activeDrawer, reduced]);
  useLayoutEffect(() => {
    const root = scene.current;
    const panel = drawerSurface.current?.querySelector<HTMLElement>(
      ".assembly-instrument",
    );
    const body = panel?.offsetParent;
    if (
      activeDrawer !== "Assemblies" ||
      !root ||
      !panel ||
      !(body instanceof HTMLElement)
    )
      return;
    const measure = () =>
      root.style.setProperty(
        "--assembly-bottom",
        `${body.offsetTop + panel.offsetTop + panel.offsetHeight}px`,
      );
    const observer = new ResizeObserver(measure);
    observer.observe(body);
    observer.observe(panel);
    measure();
    return () => {
      observer.disconnect();
      root.style.removeProperty("--assembly-bottom");
    };
  }, [activeDrawer]);
  const markerMode = markers && picking && !showPart;

  const finish = useCallback(() => {
    setArrival(false);
    try {
      localStorage.setItem("averenne.arrival", "seen");
    } catch {}
  }, []);
  useEffect(() => {
    if (reduced) finish();
  }, [reduced, finish]);
  useEffect(() => {
    preloadRoom(room, tier);
  }, [room, tier]);
  useEffect(() => {
    document.title = `${entry?.label} — Averenne Automotive`;
  }, [entry]);
  const failure = useCallback(() => {
    pendingRoom.current = null;
    setRequestedRoom(null);
    setDissolvingRoom(false);
    const layer = blendHost.current;
    for (const animation of layer?.getAnimations() ?? []) animation.cancel();
    if (layer) layer.style.opacity = "0";
    setTool(null);
    drawDrawer(0);
    if (preparingSeparation)
      inspect((old) => ({ ...old, amount: 0, playing: 0 }));
    prepareSeparation(false);
    setFailed(true);
  }, [drawDrawer, preparingSeparation]);
  const retryFocus = useRef(false);
  const recoveryObserver = useRef<ResizeObserver | null>(null);
  useEffect(() => () => recoveryObserver.current?.disconnect(), []);
  const focusRecoveredView = useCallback((canvas: HTMLCanvasElement) => {
    if (!retryFocus.current) return;
    recoveryObserver.current?.disconnect();
    const observer = new ResizeObserver(([frame]) => {
      if (!frame?.contentRect.width || !frame.contentRect.height) return;
      observer.disconnect();
      recoveryObserver.current = null;
      retryFocus.current = false;
      if (document.activeElement === document.body) canvas.focus();
    });
    recoveryObserver.current = observer;
    observer.observe(canvas);
  }, []);

  function edit(action: Edit) {
    if (
      action.type !== "restore" &&
      (action.type !== "material" || action.gesture === undefined)
    )
      blendScene();
    if (vehicle)
      setHistories((previous) => ({
        ...previous,
        [vehicleKey]: updateHistory(
          vehicle,
          previous[vehicleKey] ?? initialHistory(vehicle),
          action,
        ),
      }));
  }
  const camera = useCallback(
    (view: View) => {
      setFocusOwner(view.window ? part : null);
      setPhoto((old) => (old.lens === null ? old : { ...old, lens: null }));
      setRestored(null);
      setFree(false);
      setSubject((old) => (old ? { ...old, view: { ...view } } : old));
      inspect((old) => ({
        ...old,
        area: view.firstPerson
          ? "Cockpit"
          : old.area === "Cockpit"
            ? "Explore"
            : old.area,
      }));
    },
    [setSubject, part],
  );
  function preset(id?: string) {
    if (!vehicle) return;
    const view =
      vehicleViews(vehicle).find((p) => p.id === id) ?? vehicle.cameras[0];
    if (view) camera(view);
  }
  async function pulseShutter() {
    const surface = shutterPlate.current;
    if (!surface || reduced) return;
    await surface
      .animate(
        [{ opacity: 0 }, { opacity: 0.82, offset: 0.25 }, { opacity: 0 }],
        { duration: 220, easing: "ease-out" },
      )
      .finished.catch(inert);
  }
  function captureFrame() {
    const frame = viewfinder.current?.getBoundingClientRect();
    const viewport = scene.current?.getBoundingClientRect();
    if (!frame?.width || !frame.height || !viewport?.width || !viewport.height)
      return undefined;
    return {
      x: (frame.left - viewport.left) / viewport.width,
      y: (frame.top - viewport.top) / viewport.height,
      width: frame.width / viewport.width,
      height: frame.height / viewport.height,
    };
  }
  function buildThumbnail() {
    const viewport = scene.current;
    const slot = dockFrames?.tool;
    if (
      !viewport?.clientWidth ||
      !viewport.clientHeight ||
      !slot ||
      slot.height <= 0
    ) {
      return access.current?.still(false, 320);
    }
    const ratio = (16 / 9) * (viewport.clientHeight / viewport.clientWidth);
    const width = Math.min(slot.width, slot.height * ratio);
    const height = width / ratio;
    return access.current?.still(false, 320, {
      x: slot.x - width / 2,
      y: slot.y - height / 2,
      width,
      height,
    });
  }
  function change(patch: Partial<Inspection>) {
    if (
      !preparingSeparation &&
      inspection.amount === 0 &&
      ((patch.amount ?? 0) > 0 || patch.playing === 1) &&
      (seatedView || access.current?.inspectionView().inside)
    ) {
      prepareSeparation(true);
      preset(vehicle?.guide?.overview);
    }
    if (
      (patch.xray !== undefined && patch.xray !== inspection.xray) ||
      (patch.airflow !== undefined && patch.airflow !== inspection.airflow) ||
      (patch.isolated !== undefined &&
        patch.isolated !== inspection.isolated) ||
      (patch.hidden !== undefined && patch.hidden !== inspection.hidden)
    )
      blendScene();
    inspect((old) => {
      const next = { ...old, ...patch };
      if (!canShowAirflow(next)) next.airflow = false;
      return next;
    });
  }
  function restore(saved: Snapshot) {
    if (!vehicle) return;
    try {
      edit({ type: "restore", configuration: resolveBuild(vehicle, saved) });
      const next = rooms.find((item) => item.id === saved.room);
      const destination = next ?? rooms[0];
      if (destination === room && !pendingRoom.current) blendScene();
      else selectRoom(destination);
      setTool(null);
      setIndex(false);
      setNearbyIndex(false);
      setSelection(null);
      previewBuild(null);
      prepareSeparation(false);
      inspect(initialInspection());
      preset(saved.view);
      setPhoto({ ...neutral, lens: saved.orbit?.lens ?? null });
      setRestored(saved.orbit ? { ...saved.orbit } : null);
      setFree(!!saved.orbit);
      requestAnimationFrame(() =>
        (trigger.current ?? controls.current)?.focus(),
      );
      setMessage(
        next ? "Build restored." : "Build restored in the default environment.",
      );
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Build could not be restored.",
      );
    }
  }
  useEffect(() => {
    function follow() {
      try {
        const hash = location.hash,
          saved = readLink(hash);
        if (!saved) {
          setPending(null);
          return;
        }
        if (!catalog.some((entry) => entry.id === saved.vehicleId))
          throw Error("The shared vehicle is unavailable.");
        setPending({ hash, build: saved });
        choose(saved.vehicleId);
        finish();
      } catch (error) {
        setPending(null);
        setMessage(
          error instanceof Error ? error.message : "Invalid build link.",
        );
      }
    }
    follow();
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, [finish]);
  const accept = useEffectEvent(restore);
  useEffect(() => {
    if (
      pending &&
      pending.hash === location.hash &&
      vehicle?.id === pending.build.vehicleId
    ) {
      accept(pending.build);
      setPending(null);
    }
  }, [pending, vehicle]);
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(""), 6500);
    return () => clearTimeout(timer);
  }, [message]);

  useEffect(() => {
    if (!preparingSeparation) return;
    let frame = 0;
    function checkView() {
      const view = access.current?.inspectionView();
      if (!view || view.preset !== subject?.view || view.moving) {
        frame = requestAnimationFrame(checkView);
        return;
      }
      if (view.inside) {
        inspect((old) => ({ ...old, amount: 0, playing: 0 }));
        setMessage("Move outside the cockpit to separate the vehicle.");
      }
      prepareSeparation(false);
    }
    frame = requestAnimationFrame(checkView);
    return () => cancelAnimationFrame(frame);
  }, [preparingSeparation, subject?.view]);
  useEffect(() => {
    if (!inspection.playing || preparingSeparation) return;
    const direction = inspection.playing;
    let frame = 0,
      previous = performance.now();
    function tick(now: number) {
      const delta = Math.min(0.1, Math.max(0, (now - previous) / 1000));
      previous = now;
      inspect((old) => {
        if (old.playing !== direction) return old;
        const limit = direction > 0 ? 1 : 0;
        const amount = reduced
          ? limit
          : Math.min(1, Math.max(0, old.amount + (direction * delta) / 1.85));
        return { ...old, amount, playing: amount === limit ? 0 : direction };
      });
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [inspection.playing, preparingSeparation, reduced]);

  function pick(
    part: Part | null,
    origin?: HTMLElement,
    source: PartSource = "vehicle",
  ) {
    if (source !== "nearby") partOrigin.current = origin ?? null;
    setPartSource(source);
    setSelection(part);
    if (source === "parts") setIndex(false);
    setNearbyIndex(false);
    if (part) setLastPart(part);
    if (part && !part.target && inspection.isolated)
      change({ isolated: false });
    if (part?.target)
      change({
        selected: part.target,
        isolated: inspection.isolated && inspection.selected === part.target,
      });
  }
  function backToParts() {
    setSelection(null);
    if (partSource === "nearby") setNearbyIndex(true);
    else setIndex(true);
  }
  function closePart() {
    setSelection(null);
    if (index) return;
    requestAnimationFrame(() => {
      const origin =
        partSource === "parts" ? controls.current : partOrigin.current;
      if (origin?.isConnected && !origin.hidden)
        origin.focus({ preventScroll: true });
      else
        (controls.current ?? scene.current?.querySelector("canvas"))?.focus({
          preventScroll: true,
        });
    });
  }
  function closeParts() {
    setIndex(false);
    if (!showPart && !nearbyIndex)
      requestAnimationFrame(() => controls.current?.focus());
  }
  function closeNearby() {
    setNearbyIndex(false);
    if (!index) requestAnimationFrame(() => controls.current?.focus());
  }
  function allParts() {
    setNearbyIndex(false);
    setIndex(true);
  }
  function changePresentation(active: boolean) {
    presentationFocus.current = true;
    showPresentationControls(true);
    setPresent(active);
  }
  function togglePresentationControls() {
    if (!present) return;
    const visible = !presentationControls;
    showPresentationControls(visible);
    requestAnimationFrame(() =>
      scene.current
        ?.querySelector<HTMLElement>(
          visible ? "[data-exit-presentation]" : "canvas",
        )
        ?.focus({ preventScroll: true }),
    );
  }
  useLayoutEffect(() => {
    if (!presentationFocus.current) return;
    presentationFocus.current = false;
    const focus = () =>
      scene.current
        ?.querySelector<HTMLButtonElement>(
          present ? "[data-exit-presentation]" : "[data-presentation]",
        )
        ?.focus({ preventScroll: true });
    if (present) focus();
    else requestAnimationFrame(focus);
  }, [present]);
  function closeTool() {
    if (tool === "Camera" && (photo.ev || photo.reflection !== 1)) blendScene();
    setCrossingDocks(false);
    if (tool === "Assemblies" && !partsBeforeAssemblies.current) {
      setIndex(false);
      setNearbyIndex(false);
      setSelection(null);
    }
    setTool(null);
    previewBuild(null);
    if (tool === "Active" && activeCount === 0)
      scene.current?.querySelector("canvas")?.focus({ preventScroll: true });
    else trigger.current?.focus();
  }
  function selectRoom(next: Environment) {
    if (pendingRoom.current === next || (!pendingRoom.current && room === next))
      return;
    preloadRoom(next, tier);
    if (reduced) {
      pendingRoom.current = null;
      setRequestedRoom(null);
    } else {
      if (!pendingRoom.current && holdScene(true)) setDissolvingRoom(true);
      pendingRoom.current = next;
      setRequestedRoom(next);
    }
    startTransition(() => setRoom(next));
    if (pendingRoom.current === next && renderedRoom.current === next)
      roomReady(next);
  }
  function open(next: Tool, from: HTMLButtonElement) {
    if (tool === next) {
      closeTool();
      return;
    }
    if (
      (tool === "Camera" || next === "Camera") &&
      (photo.ev || photo.reflection !== 1)
    )
      blendScene();
    if (drawer && next !== drawer) {
      const across = (drawer === "Location") !== (next === "Location");
      if (across) {
        setCrossingDocks(true);
      } else {
        const panel =
          drawerSurface.current?.querySelector<HTMLElement>(".drawer-body > *");
        drawerHeight.current = panel?.getBoundingClientRect().height ?? null;
      }
    } else if (next === "Location" && indexPresent) {
      setCrossingDocks(true);
    }
    setMessage("");
    trigger.current = from;
    if (next === "Active")
      setActiveEntries({
        xray: inspection.xray,
        airflow: airflowActive,
        doors: openDoors,
        cockpit: seatedView,
      });
    if (next === "Assemblies") partsBeforeAssemblies.current = index;
    else {
      setPartsExitAtTop(partsAtTop);
      setIndex(false);
    }
    setNearbyIndex(false);
    setSelection(null);
    previewBuild(null);
    setTool(next);
    if (next === "Assemblies") change({ area: "Assemblies" });
  }
  function resetInspection() {
    prepareSeparation(false);
    inspect({
      ...initialInspection(),
      area: tool === "Assemblies" ? "Assemblies" : "Explore",
    });
    setSelection(null);
    preset(tool === "Assemblies" ? vehicle?.guide?.overview : undefined);
  }
  function openIndex() {
    if (indexVisible || (index && waitingForAssemblyExit)) {
      closeParts();
      return;
    }
    if (compactTools) {
      setNearbyIndex(false);
      setSelection(null);
    }
    setIndex(true);
  }
  const recenterView = useEffectEvent(() => preset());
  const togglePresentation = useEffectEvent(() => togglePresentationControls());
  const dismissLayers = useEffectEvent(() => {
    if (present) changePresentation(false);
    else if (showPart) {
      if (partSource !== "vehicle") backToParts();
      else closePart();
    } else if (nearbyIndex) closeNearby();
    else if (index) closeParts();
    else if (tool) closeTool();
  });
  useEffect(() => {
    function key(event: KeyboardEvent) {
      if (event.key === "Home" && event.target instanceof HTMLCanvasElement) {
        event.preventDefault();
        recenterView();
      }
      if (
        event.key === "Escape" &&
        !event.defaultPrevented &&
        !scene.current?.querySelector("dialog[open]")
      )
        dismissLayers();
      if (
        event.key.toLowerCase() === "h" &&
        !event.repeat &&
        !event.defaultPrevented &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey
      )
        togglePresentation();
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const partDock = partSource === "parts" ? "left" : "right";
  const activePartKey = partVisible
    ? `${category?.id ?? ""}/${target?.id ?? ""}`
    : "";
  const focusedDrawer = useRef<Tool | null>(null);
  useEffect(() => {
    const previousDrawer = focusedDrawer.current;
    focusedDrawer.current = activeDrawer;
    if (activeDrawer && activeDrawer !== previousDrawer)
      drawerSurface.current?.focus({ preventScroll: true });
    else if (activePartKey)
      overlay.current
        ?.querySelector<HTMLElement>(".part-card h2")
        ?.focus({ preventScroll: true });
    else if (nearbyVisible || indexVisible) {
      const list = scene.current?.querySelector<HTMLElement>(
        nearbyVisible
          ? ".nearby-surface:not([inert]) .part-library"
          : ".parts-surface:not([inert]) .part-library",
      );
      const entry = list?.querySelector<HTMLElement>("[data-current-part]");
      (entry ?? list)?.focus({
        preventScroll: !!previousDrawer && !activeDrawer,
      });
    } else if (activeDrawer)
      drawerSurface.current?.focus({ preventScroll: true });
  }, [activeDrawer, indexVisible, nearbyVisible, activePartKey]);

  const configured =
    subject && history
      ? {
          ...subject,
          configuration:
            tool === "Garage" && preview ? preview : history.current,
          open: inspection.actions,
        }
      : subject;
  const view = free ? "" : (subject?.view.id ?? "");
  const cabin =
    vehicle && vehicleViews(vehicle).find((pose) => pose.firstPerson);
  const currentRooms = rooms.filter(
    (item) => !item.fixture || fixtures || item.id === room.id,
  );
  const assemblyContext = tool === "Assemblies" || inspection.amount > 0;
  // Prioritize individual exposed controls during exploration and assembly groups during disassembly.
  const hotspots = [
    ...targets
      .filter(
        (t) =>
          !t.assembly ||
          assemblyContext ||
          (!t.parent && !targets.some((child) => child.parent === t.id)),
      )
      .sort(
        (a, b) =>
          Number(!!b.assembly === assemblyContext) -
          Number(!!a.assembly === assemblyContext),
      )
      .map((t) => ({
        key: `target/${t.id}`,
        label: t.label,
        part: { target: t.id },
      })),
    ...(categories ?? []).map((c) => ({
      key: `category/${c.id}`,
      label: c.label,
      part: { category: c.id },
    })),
  ];
  const locationOpen = tool === "Location" && !present;
  const activeLeaving = drawer === "Active" && !tool;
  const showCarTitle =
    !present &&
    !activeLeaving &&
    (!tool || locationOpen) &&
    !showPart &&
    !index &&
    !nearbyIndex;
  return (
    <main
      className={`exhibition salon${present ? " clean-view" : ""}${tool === "Camera" ? " viewfinder-open" : ""}`}
    >
      <section
        className="exhibition-scene"
        aria-label={`${room.label} environment`}
        style={
          {
            "--active-rows":
              activeEntries.doors.length +
              Number(activeEntries.xray) +
              Number(activeEntries.airflow) +
              Number(!!activeEntries.cockpit),
          } as CSSProperties
        }
        data-parts-at-top={partsAtTop || undefined}
        data-parts-departing={partsDeparting || undefined}
        ref={scene}
      >
        {!failed && (
          <div
            className="canvas-layer"
            onPointerDownCapture={(event) => {
              if (present && !presentationControls && event.isPrimary)
                presentationPointer.current = {
                  id: event.pointerId,
                  x: event.clientX,
                  y: event.clientY,
                };
            }}
            onPointerUpCapture={(event) => {
              const start = presentationPointer.current;
              presentationPointer.current = null;
              if (
                present &&
                !presentationControls &&
                start?.id === event.pointerId &&
                Math.hypot(start.x - event.clientX, start.y - event.clientY) < 7
              )
                togglePresentationControls();
            }}
            onPointerCancelCapture={() => {
              presentationPointer.current = null;
            }}
          >
            <Stage
              key={attempt}
              tier={tier}
              spatial
              room={room}
              onRoomReady={roomReady}
              drawerFrame={drawerFrame}
              drawerOpen={drawerOpen}
              drawerDuration={drawerDuration}
              keepDrawerFraming={keepDrawerFraming}
              onDrawerTravel={drawDrawer}
              subject={configured}
              reduced={reduced}
              reveal={intro}
              onArrival={finish}
              onOrbit={orbit}
              onControlsReady={focusRecoveredView}
              measure={measure}
              failure={failure}
              studioCamera={{
                access,
                restored,
                fittedLens: setFittedLens,
                lensRange: setLensRange,
                lens: photo.lens,
                limitedLens: (lens) => setPhoto((old) => ({ ...old, lens })),
                followFraming: true,
                photo: tool === "Camera" ? photo : null,
              }}
              inspection={
                vehicle?.inspection.length
                  ? {
                      state: preparingSeparation
                        ? { ...inspection, amount: 0 }
                        : inspection,
                      change,
                      pick: (id) => pick({ target: id }),
                      camera,
                      focusWindow: () =>
                        scene.current ? focusWindow(scene.current) : undefined,
                    }
                  : undefined
              }
              componentInteraction={
                picking
                  ? {
                      part: partVisible ? part : null,
                      overlay,
                      select: pick,
                      safeFrame,
                      composing: showPart && part === focusOwner,
                      categoryPose,
                      markers: markerMode,
                      layoutKey: `${tool}/${indexVisible}/${nearbyVisible}/${partDock}/${message}`,
                      targets,
                    }
                  : undefined
              }
            />
          </div>
        )}

        <div aria-hidden="true" className="scene-dissolve" ref={mountBlend} />
        <div aria-hidden="true" className="shutter-plate" ref={shutterPlate} />
        {!present && <ControlHint />}
        {!present && (
          <header className="exhibition-header" data-scene-obstacle>
            <div className="exhibition-brand">
              <i aria-hidden="true" />
              <span>AVERENNE</span>
            </div>
            <nav aria-label="Exhibition tools">
              {(Object.keys(tools) as NavigationTool[]).map((name) => (
                <button
                  key={name}
                  type="button"
                  aria-expanded={tool === name}
                  disabled={
                    !interactive || (name === "Assemblies" && !targets.length)
                  }
                  onClick={(event) => open(name, event.currentTarget)}
                >
                  <Icon name={tools[name]} />
                  <span>{name}</span>
                </button>
              ))}
            </nav>
            <div className="header-end">
              {interactive && (activeCount > 0 || tool === "Active") && (
                <button
                  type="button"
                  className="active-trigger text-control"
                  aria-expanded={tool === "Active"}
                  aria-controls={
                    drawer === "Active" ? "active-inspection" : undefined
                  }
                  onClick={(event) => open("Active", event.currentTarget)}
                >
                  {activeCount} Active
                </button>
              )}
              <span className="header-model">{entry?.displayName}</span>
            </div>
          </header>
        )}

        {showCarTitle && (
          <div
            className="vehicle-title location-chrome"
            inert={locationOpen}
            data-scene-obstacle
          >
            <span className="vehicle-location">
              <Icon name="Pavilion" />
              {room.label}
            </span>
            <h1 aria-label={entry?.label}>{entry?.displayName}</h1>
          </div>
        )}
        {(!showCarTitle || locationOpen) && (
          <h1 className="sr-only">{entry?.label}</h1>
        )}

        {!present &&
          !activeLeaving &&
          (!showPart || (!compactTools && partDock === "right")) &&
          interactive &&
          (!tool || tool === "Assemblies" || tool === "Location") && (
            <div
              className={`discovery location-chrome${tool === "Assemblies" ? " assembly-discovery" : ""}`}
              inert={locationOpen || indexVisible}
              aria-hidden={locationOpen || indexVisible || undefined}
              data-parts-morphing={indexVisible || indexPresent || undefined}
              data-scene-obstacle
            >
              <button
                ref={controls}
                className="parts-trigger"
                type="button"
                aria-expanded={indexVisible}
                onClick={openIndex}
              >
                <Icon name="Parts" />
                <span>Parts</span>
              </button>
              {lineup.length > 1 && (
                <Selector
                  caption="Vehicle"
                  aria-label="Vehicle"
                  value={selected}
                  onChange={(event) => {
                    setPending(null);
                    setSelection(null);
                    setLastPart(null);
                    setTool(null);
                    setIndex(false);
                    setNearbyIndex(false);
                    setRestored(null);
                    previewBuild(null);
                    setFree(false);
                    setPhoto(neutral);
                    prepareSeparation(false);
                    inspect(initialInspection());
                    if (holdScene()) {
                      pendingRoom.current = room;
                      setRequestedRoom(room);
                    }
                    choose(event.target.value);
                  }}
                >
                  {lineup.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </Selector>
              )}
            </div>
          )}

        {!present && (
          <div className="part-overlay" data-part-dock={partDock} ref={overlay}>
            <div className="part-dock" aria-hidden="true" />
            {picking && <i aria-hidden="true" className="part-pin" />}
            {partVisible && (
              <i
                key={activePartKey}
                aria-hidden="true"
                className="part-leader"
              />
            )}
            {markerMode &&
              hotspots.map((item) => (
                <button
                  hidden
                  type="button"
                  className="discovery-pin"
                  key={item.key}
                  data-pin={item.key}
                  aria-label={item.label}
                  onClick={(event) => {
                    const members =
                      event.currentTarget.dataset.members?.split(" ") ?? [];
                    if (members.length > 1) {
                      partOrigin.current = event.currentTarget;
                      setCluster(members);
                      setNearbyIndex(true);
                    } else pick(item.part, event.currentTarget);
                  }}
                >
                  <span>{item.label}</span>
                </button>
              ))}
            <ToolSurface
              name="part-controls"
              active={partVisible}
              onPresence={setPartPresent}
              reduced={
                reduced ||
                nearbyVisible ||
                (indexVisible && partDock === "left")
              }
            >
              {vehicle && history && (category || target) && (
                <PartCard
                  key={category?.id ?? target?.id}
                  vehicle={vehicle}
                  category={category}
                  target={target}
                  categoryHeading={
                    !!part?.category &&
                    !vehicle.guide?.actions.some(
                      (a) => a.target === target?.id,
                    ) &&
                    !vehicle.motions.some((m) => m.pivot === target?.component)
                  }
                  history={history}
                  edit={edit}
                  close={closePart}
                  back={backToParts}
                  state={inspection}
                  change={change}
                  focus={() => {
                    if (target)
                      change({
                        selected: target.id,
                        frame: inspection.frame + 1,
                      });
                    else if (category && scene.current) {
                      const pose = [
                        ...vehicle.cameras,
                        ...(vehicle.detailViews ?? []),
                        ...(vehicle.studio?.views ?? []),
                      ].find((v) => v.id === category.view);
                      if (pose)
                        camera({
                          ...(categoryPose.current?.(pose, inspection.amount) ??
                            pose),
                          window: focusWindow(scene.current),
                        });
                    }
                  }}
                  operate={() => {
                    if (target)
                      change({
                        actions: {
                          ...inspection.actions,
                          [actionKey(vehicle, target)]: !isOn(
                            vehicle,
                            inspection,
                            target,
                          ),
                        },
                      });
                  }}
                  cockpit={
                    cockpitAvailable &&
                    cabin &&
                    (target?.interior ||
                      vehicle.motions.some(
                        (motion) =>
                          motion.operation === "door" &&
                          motion.pivot === target?.component,
                      ))
                      ? () => {
                          preset(cabin.id);
                          setSelection(null);
                        }
                      : undefined
                  }
                />
              )}
            </ToolSurface>
          </div>
        )}

        {(picking || partsDeparting) && (
          <div
            className="tool-surface parts-surface"
            inert={!indexVisible}
            aria-hidden={!indexVisible || undefined}
            data-expanded={indexVisible || undefined}
            data-moving={indexPresent || undefined}
            data-replaced={replaceParts || undefined}
            data-follow-assembly={partsAtTop || undefined}
          >
            <PartIndex
              active={indexVisible}
              nearby={false}
              categories={categories ?? []}
              targets={targets}
              allParts={undefined}
              showAssemblies
              selected={lastPart}
              choose={(part) =>
                pick(part, controls.current ?? undefined, "parts")
              }
              close={closeParts}
              markers={markers}
              setMarkers={setMarkers}
              reset={() => edit({ type: "reset" })}
            />
          </div>
        )}
        <ToolSurface
          name="nearby"
          active={!present && nearbyVisible}
          onPresence={setNearbyPresent}
          reduced={reduced || partVisible}
        >
          <PartIndex
            nearby
            categories={(categories ?? []).filter((c) =>
              cluster.includes(`category/${c.id}`),
            )}
            targets={targets.filter((t) => cluster.includes(`target/${t.id}`))}
            allParts={allParts}
            showAssemblies
            selected={lastPart}
            choose={(part) => pick(part, undefined, "nearby")}
            close={closeNearby}
            markers={markers}
            setMarkers={setMarkers}
            reset={() => edit({ type: "reset" })}
          />
        </ToolSurface>

        <div
          className="dock-measure"
          data-active-dock={framedDrawer === "Active" || undefined}
          data-paired-parts={
            (framedDrawer === "Assemblies" && pairedParts) || undefined
          }
          aria-hidden="true"
        >
          <div className="location-dock" ref={locationDock} />
          <div className="drawer-body" ref={toolDock} />
          <div className="parts-dock-measure" ref={partsDock} />
        </div>
        {drawer && (
          <div
            className={`tool-surface showroom-drawer ${drawer.toLowerCase()}-surface`}
            ref={drawerSurface}
            data-paired-parts={
              (drawer === "Assemblies" && pairedParts) || undefined
            }
            inert={!drawerOpen}
            aria-hidden={!drawerOpen || undefined}
            tabIndex={-1}
          >
            {drawer === "Location" ? (
              <section
                className="location-gallery"
                aria-label="Location gallery"
                ref={locationPanel}
              >
                <header className="instrument-head">
                  <h2>Location</h2>
                  <button
                    aria-label="Close location"
                    type="button"
                    className="icon-control"
                    onClick={closeTool}
                  >
                    <Icon name="Close" />
                  </button>
                </header>
                <div className="location-plates">
                  {currentRooms.map((item, index) => (
                    <button
                      type="button"
                      key={item.id}
                      style={{ "--location-index": index } as CSSProperties}
                      aria-pressed={room.id === item.id}
                      data-pending={
                        requestedRoom === item && room.id !== item.id
                          ? ""
                          : undefined
                      }
                      onClick={() => selectRoom(item)}
                    >
                      <img
                        src={item.exhibitionPreview ?? item.preview}
                        alt=""
                      />
                      <span>
                        {item.label}
                        <Icon
                          name={room.id === item.id ? "Check" : "Forward"}
                        />
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            ) : (
              <>
                <div className="drawer-body">
                  {drawer === "Active" && (
                    <ActiveInstrument
                      state={inspection}
                      entries={activeEntries}
                      change={change}
                      close={closeTool}
                      seated={!!seatedView}
                      cockpitAvailable={cockpitAvailable}
                      toggleCockpit={(view) => {
                        if (seatedView) preset();
                        else camera(view);
                      }}
                    />
                  )}
                  {drawer === "Assemblies" && vehicle && (
                    <AssemblyInstrument
                      vehicle={vehicle}
                      state={inspection}
                      change={change}
                      close={closeTool}
                      reset={resetInspection}
                    />
                  )}
                  {drawer === "Camera" && vehicle && (
                    <PhotoPanel
                      photo={photo}
                      change={setPhoto}
                      fittedLens={fittedLens}
                      lensRange={lensRange}
                      recenter={() => preset()}
                      freeComposition={() => {
                        preset();
                        setFree(true);
                      }}
                      shutterFeedback={pulseShutter}
                      captureFrame={captureFrame}
                      seated={!!subject?.view.firstPerson}
                      cockpitAvailable={cockpitAvailable}
                      vehicle={vehicle}
                      access={access}
                      preset={preset}
                      view={view}
                      reset={inert}
                      viewsOpen={false}
                      closeViews={inert}
                      exit={closeTool}
                    />
                  )}
                  {drawer === "Garage" && vehicle && history && (
                    <BuildPanel
                      vehicle={vehicle}
                      key={vehicleKey}
                      history={history}
                      edit={edit}
                      restore={restore}
                      preview={previewBuild}
                      thumbnail={buildThumbnail}
                      make={() =>
                        snapshot(
                          vehicle,
                          history.current,
                          room.id,
                          subject?.view.id ?? "",
                          access.current?.orbit() ?? null,
                        )
                      }
                      viewsOpen={false}
                      closeViews={inert}
                      exit={closeTool}
                    />
                  )}
                </div>
                {drawer === "Camera" && vehicle && (
                  <>
                    <div
                      className="viewfinder"
                      ref={viewfinder}
                      aria-hidden="true"
                    >
                      <i />
                      <i />
                      <i />
                      <i />
                    </div>
                    <button
                      className="clean-button"
                      data-scene-obstacle
                      data-presentation
                      type="button"
                      onClick={() => changePresentation(true)}
                    >
                      <Icon name="Present" />
                      Presentation
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        )}
        {present && (
          <div
            className="presentation-tools"
            data-scene-obstacle
            inert={!presentationControls}
            aria-hidden={!presentationControls || undefined}
          >
            <button
              type="button"
              className="text-control"
              title="Tap the scene or press H to show controls again"
              aria-description="Tap the scene or press H to show these controls again."
              onClick={togglePresentationControls}
            >
              Hide controls
            </button>
            <button
              type="button"
              className="text-control"
              data-exit-presentation
              onClick={() => changePresentation(false)}
            >
              Exit presentation
            </button>
          </div>
        )}
        {present && !presentationControls && (
          <button
            type="button"
            className="presentation-reveal text-control"
            onClick={togglePresentationControls}
          >
            Show presentation controls
          </button>
        )}
        <div role="status">
          {message && (
            <p className="exhibition-notice" data-scene-obstacle>
              {message}
            </p>
          )}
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
            {failed || error ? (
              <button
                type="button"
                onClick={() => {
                  retryFocus.current = true;
                  clearRoomLoad(room, tier);
                  setFailed(false);
                  retry((value) => value + 1);
                }}
              >
                Retry showroom
              </button>
            ) : (
              <button type="button" onClick={finish}>
                Skip introduction
              </button>
            )}
          </div>
        )}
      </section>
    </main>
  );
}
