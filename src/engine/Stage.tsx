import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  Component,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  AgXToneMapping,
  Mesh,
  PCFShadowMap,
  PerspectiveCamera,
  Quaternion,
  Scene,
  SRGBColorSpace,
} from "three";
import type { Configuration, Tier, Vehicle, View } from "../vehicles/contract";
import type { LoadedVehicle } from "./asset";
import { ContactPatch } from "./ContactPatch";
import type { Environment } from "../environments/contract";
import { CameraRig, type DrawerFrame } from "./CameraRig";
import { RoomTransitionResources, ShowroomRoom } from "./ShowroomRoom";
import { Studio } from "./Studio";

import { InspectionScene } from "../inspection/Scene";
import type { InspectionControls } from "../inspection/state";

import {
  ComponentPicking,
  type ComponentInteraction,
} from "./ComponentPicking";

export interface Subject {
  definition: Vehicle;
  asset: LoadedVehicle;
  configuration: Configuration;
  open: Record<string, boolean>;
  view: View;
}
export interface Reading {
  id: string;
  tier: Tier;
  frames: number;
  draws: number;
  triangles: number;
  geometries: number;
  textures: number;
  programs: number;
  geometryBytes: number;
  dpr: number;
  position: number[];
  focalLength: number;
  cameraTarget: number[] | null;
  foregroundCutaways: number;
  projection: number[];
  airflow: Record<string, number>;
  centers: Record<string, number[]>;
  downloadMs: number;
  decodeMs: number;
  firstFrameMs: number;
  assetBytes: number;
  finishes: Record<string, Record<string, string | number>>;
  colors: Record<string, string>;
  angles: Record<string, number>;
  visible: Record<string, boolean>;
}
declare global {
  interface Window {
    vehicleReading?: () => Reading;
  }
}
type ShowroomOptions = {
  spatial?: boolean;
  componentInteraction?: ComponentInteraction | undefined;
  studioCamera?: import("../photography/capture").StudioCamera | undefined;
  inspection?: InspectionControls | undefined;
  room?: Environment;
  onRoomReady?: (room: Environment) => void;
  drawerFrame?: DrawerFrame | null;
  drawerOpen?: boolean;
  drawerDuration?: number;
  keepDrawerFraming?: boolean;
  onDrawerTravel?: (travel: number) => void;
  reveal?: boolean;
  onArrival?: () => void;
  onOrbit?: () => void;
  onControlsReady?: (canvas: HTMLCanvasElement) => void;
};
type SceneProps = ShowroomOptions & {
  subject: Subject;
  tier: Tier;
  reduced: boolean;
  measure: boolean;
  changePixelRatio: ((dpr: number) => void) | undefined;
};
function Car({
  subject,
  tier,
  reduced,
  measure,
  room,
  onRoomReady,
  drawerFrame,
  drawerOpen,
  drawerDuration,
  keepDrawerFraming,
  onDrawerTravel,
  reveal,
  onArrival,
  onOrbit,
  onControlsReady,
  inspection,
  studioCamera,
  spatial,
  componentInteraction,
  changePixelRatio,
}: SceneProps) {
  const { asset, definition, configuration, open, view } = subject;
  const cameraAccess = studioCamera?.access;
  const { gl, scene, camera, invalidate, setDpr } = useThree();
  const adaptation = useRef({ slow: 0, fast: 0, settle: 0 });
  const cutawayCount = useRef(0);
  const ceiling = density(tier, Boolean(spatial));
  const scale = changePixelRatio ?? setDpr;
  useLayoutEffect(() => {
    asset.apply(configuration);
    invalidate();
  }, [asset, configuration, invalidate]);
  const variants = configuration.variants;
  useLayoutEffect(() => {
    asset.applyVariants(variants);
    gl.shadowMap.needsUpdate = true;
    invalidate();
  }, [asset, variants, gl, invalidate]);
  useEffect(() => {
    if (
      asset.motions.some((m) => m.action.time !== (open[m.id] ? m.duration : 0))
    )
      invalidate();
  }, [asset, open, invalidate]);
  useLayoutEffect(() => {
    scale(ceiling);
    const history = adaptation.current;
    history.slow = 0;
    history.fast = 0;
    return () => window.clearTimeout(history.settle);
  }, [ceiling, scale]);
  useLayoutEffect(() => {
    // Submit the installed materials together before a draw requests the first
    // program's uniforms. The driver can queue links against the actual room.
    // Borrow visible renderables only; the live scene retains ownership.
    const visible = new Scene();
    scene.traverseVisible((object) => {
      if ("isMesh" in object) visible.children.push(object);
    });
    gl.compile(visible, camera, scene);
  }, [gl, scene, camera]);
  useFrame((_, dt) => {
    let moved = false;
    for (const m of asset.motions) {
      const end = open[m.id] ? m.duration : 0;
      const step = reduced ? m.duration : Math.min(0.1, dt) * 2;
      const distance = end - m.action.time;
      if (distance !== 0) {
        m.action.time +=
          Math.sign(distance) * Math.min(Math.abs(distance), step);
        moved = true;
      }
    }
    if (moved) {
      asset.mixer.update(0);
      gl.shadowMap.needsUpdate = true;
      invalidate();
    }
    const history = adaptation.current,
      goal = spatial || tier === "compact" ? 1 / 30 : 1 / 60;
    history.slow = dt > goal * 1.3 && dt < 0.5 ? history.slow + 1 : 0;
    history.fast = dt > 0 && dt < goal * 1.09 ? history.fast + 1 : 0;
    const current = gl.getPixelRatio(),
      floor = Math.min(spatial ? 1.25 : 0.75, ceiling);
    if (spatial && current < ceiling) {
      window.clearTimeout(history.settle);
      history.settle = window.setTimeout(() => {
        history.slow = 0;
        history.fast = 0;
        scale(ceiling);
        invalidate();
      }, 300);
    }
    if (history.slow >= 18 && current > floor) {
      scale(Math.max(floor, current - 0.25));
      history.slow = 0;
    } else if (history.fast >= 150 && current < ceiling) {
      scale(Math.min(ceiling, current + 0.25));
      history.fast = 0;
    }
  });
  useLayoutEffect(() => {
    if (!measure) return;
    const original = scene.onAfterRender;
    let frames = 0,
      first = 0;
    scene.onAfterRender = (renderer, _scene, activeCamera) => {
      if (activeCamera === camera && renderer.getRenderTarget() === null) {
        frames++;
        first ||= performance.now();
      }
    };
    window.vehicleReading = () => ({
      id: definition.id,
      tier,
      frames,
      draws: gl.info.render.calls,
      triangles: gl.info.render.triangles,
      geometries: gl.info.memory.geometries,
      textures: gl.info.memory.textures,
      programs: gl.info.programs?.length ?? 0,
      geometryBytes: asset.geometryBytes,
      dpr: gl.getPixelRatio(),
      position: camera.position.toArray(),
      focalLength:
        camera instanceof PerspectiveCamera ? camera.getFocalLength() : 0,
      projection: camera.projectionMatrix.toArray(),
      airflow: (() => {
        const mesh = scene.getObjectByName("Inspection airflow");
        return mesh instanceof Mesh
          ? Object.fromEntries(
              Object.entries(mesh.morphTargetDictionary ?? {}).map(
                ([name, i]) => [name, mesh.morphTargetInfluences?.[i] ?? 0],
              ),
            )
          : {};
      })(),
      cameraTarget: cameraAccess?.current?.orbit().target ?? null,
      foregroundCutaways: cutawayCount.current,
      centers: Object.fromEntries(
        [...asset.nodes].map(([id, n]) => [
          id,
          n.matrixWorld.elements.slice(12, 15),
        ]),
      ),
      assetBytes: asset.bytes,
      downloadMs: asset.download,
      decodeMs: asset.decode,
      firstFrameMs: first,
      finishes: Object.fromEntries(
        definition.materials.map((slot) => {
          const mat = asset.slots.get(slot.id)?.[0];
          return [
            slot.id,
            Object.fromEntries(
              slot.properties.map((p) => [
                p,
                p === "color"
                  ? mat?.color.getHexString()
                  : p === "surface"
                    ? mat?.userData.surface
                    : mat && Reflect.get(mat, p),
              ]),
            ),
          ];
        }),
      ),
      colors: Object.fromEntries(
        [...asset.slots].map(([id, m]) => [
          id,
          m[0]?.color.getHexString() ?? "",
        ]),
      ),
      angles: Object.fromEntries(
        asset.motions.map((m) => [m.id, m.pivot.quaternion.angleTo(identity)]),
      ),
      visible: Object.fromEntries(
        [...asset.nodes].map(([id, n]) => [id, n.visible]),
      ),
    });
    // A demand-rendered vehicle may already be at rest when the observer mounts.
    invalidate();
    return () => {
      delete window.vehicleReading;
      scene.onAfterRender = original;
    };
  }, [
    asset,
    gl,
    scene,
    camera,
    cameraAccess,
    measure,
    definition,
    tier,
    invalidate,
  ]);
  return (
    <>
      {inspection ? (
        <InspectionScene
          asset={asset}
          v={definition}
          config={configuration}
          controls={inspection}
          reduced={reduced}
          interactive={!spatial}
        />
      ) : (
        <primitive object={asset.scene} dispose={null} />
      )}
      {(!inspection ||
        !(
          inspection.state.amount ||
          inspection.state.isolated ||
          inspection.state.hidden.length
        )) && (
        <ContactPatch
          variants={variants}
          vehicle={definition}
          asset={asset}
          tier={tier}
        />
      )}
      <CameraRig
        drawerFrame={drawerFrame}
        drawerOpen={drawerOpen}
        drawerDuration={drawerDuration}
        keepDrawerFraming={keepDrawerFraming}
        onDrawerTravel={onDrawerTravel}
        contextFrame={
          componentInteraction?.composing
            ? componentInteraction.safeFrame
            : undefined
        }
        studioCamera={studioCamera}
        model={asset.scene}
        vehicle={definition}
        preset={view}
        reduced={reduced}
        environment={room}
        reveal={Boolean(reveal)}
        onArrival={onArrival}
        onOrbit={onOrbit}
        onControlsReady={onControlsReady}
      />
      {room ? (
        <ShowroomRoom
          vehicle={definition}
          tier={tier}
          reveal={Boolean(reveal)}
          room={room}
          onRoomReady={onRoomReady}
          clearForeground={spatial}
          reduced={reduced}
          cutawayCount={measure ? cutawayCount : undefined}
        />
      ) : (
        <Studio vehicle={definition} tier={tier} />
      )}
      {componentInteraction && (
        <ComponentPicking
          asset={asset}
          vehicle={definition}
          interaction={componentInteraction}
        />
      )}
    </>
  );
}

const identity = new Quaternion();

class GraphicsBoundary extends Component<
  { children: ReactNode; failure: () => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.failure();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
function ContextGuard({ lost }: { lost: () => void }) {
  const { gl, invalidate, setFrameloop } = useThree();
  useEffect(() => {
    const el = gl.domElement;
    const onLoss = (e: Event) => {
      e.preventDefault();
      lost();
    };
    const visibility = () => {
      setFrameloop(document.hidden ? "never" : "demand");
      if (!document.hidden) invalidate();
    };
    el.addEventListener("webglcontextlost", onLoss);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      el.removeEventListener("webglcontextlost", onLoss);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [gl, lost, setFrameloop, invalidate]);
  return null;
}
function density(tier: Tier, spatial: boolean) {
  const limit = spatial
    ? tier === "compact"
      ? 2
      : 2.25
    : tier === "compact"
      ? 1
      : 1.5;
  return Math.min(window.devicePixelRatio, limit);
}

export function Stage({
  subject,
  tier,
  measure,
  reduced,
  failure,
  spatial,
  ...showroom
}: ShowroomOptions & {
  subject: Subject | null;
  tier: Tier;
  measure: boolean;
  reduced: boolean;
  failure: () => void;
}) {
  const firstRoom = useRef(showroom.room);
  const [pixelRatio, setPixelRatio] = useState(() =>
    density(tier, Boolean(spatial)),
  );
  return (
    <GraphicsBoundary failure={failure}>
      {showroom.room && showroom.room !== firstRoom.current && (
        <RoomTransitionResources room={showroom.room} tier={tier} />
      )}
      <Canvas
        resize={{ debounce: 0 }}
        frameloop="demand"
        shadows={{ type: PCFShadowMap }}
        dpr={spatial ? pixelRatio : 1}
        gl={{
          antialias: true,
          alpha: false,
          powerPreference: "high-performance",
          toneMapping: AgXToneMapping,
          outputColorSpace: SRGBColorSpace,
        }}
        onCreated={({ gl }) => {
          gl.toneMapping = AgXToneMapping;
          gl.toneMappingExposure = 1;
        }}
      >
        <ContextGuard lost={failure} />
        {subject && (
          <Car
            key={subject.definition.id + subject.definition.assetVersion}
            subject={subject}
            tier={tier}
            {...showroom}
            spatial={spatial ?? false}
            changePixelRatio={spatial ? setPixelRatio : undefined}
            measure={measure}
            reduced={reduced}
          />
        )}
      </Canvas>
    </GraphicsBoundary>
  );
}
