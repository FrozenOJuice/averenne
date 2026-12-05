import {
  capture,
  captureWindow,
  type StudioCamera,
} from "../photography/capture";
import { OrbitControls } from "@react-three/drei/core/OrbitControls.js";
import { useFrame, useThree } from "@react-three/fiber";
import {
  useLayoutEffect,
  useCallback,
  useRef,
  type ComponentRef,
  type RefObject,
} from "react";
import {
  Box3,
  type Box2,
  Ray,
  MathUtils,
  PerspectiveCamera,
  Spherical,
  Vector3,
  Mesh,
  type Object3D,
} from "three";
import type { FrameWindow, Vehicle, View } from "../vehicles/contract";
import type { Environment } from "../environments/contract";
import { lensLimits } from "./lens";
import { fitPhotoWindow, frameVehicle, projectBounds } from "./framing";
export type DrawerFrame = FrameWindow & { scale: number };

export function CameraRig({
  vehicle,
  contextFrame,
  drawerFrame,
  drawerOpen,
  drawerDuration,
  keepDrawerFraming,
  onDrawerTravel,
  preset,
  model,
  reduced,
  environment,
  reveal,
  onArrival,
  onOrbit,
  onControlsReady,
  studioCamera,
}: {
  contextFrame: RefObject<FrameWindow | null> | undefined;
  drawerFrame: DrawerFrame | null | undefined;
  drawerOpen: boolean | undefined;
  drawerDuration: number | undefined;
  keepDrawerFraming: boolean | undefined;
  onDrawerTravel: ((travel: number) => void) | undefined;
  studioCamera?: StudioCamera | undefined;
  vehicle: Vehicle;
  preset: View;
  model: Object3D;
  reduced: boolean;
  environment: Environment | undefined;
  reveal: boolean;
  onArrival: (() => void) | undefined;
  onOrbit: (() => void) | undefined;
  onControlsReady: ((canvas: HTMLCanvasElement) => void) | undefined;
}) {
  const fittedLens = studioCamera?.fittedLens;
  const followFraming = studioCamera?.followFraming;
  const restored = studioCamera?.restored;
  const appliedLens = useRef<{
    shot: View;
    request: number | null;
    fitted: number;
  } | null>(null);
  const authoredLens = useRef(50);
  const showroom = !!environment,
    exposure = environment?.lighting.exposure ?? 1,
    min = environment?.camera.minDistance ?? 0.4,
    max = environment?.camera.maxDistance ?? 8;
  const { camera, size, invalidate, gl, scene } = useThree();
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const introTime = useRef(0);
  const previousPreset = useRef<View | null>(null);
  const detailOrbit = useRef<{
    offset: Vector3;
    near: number;
    far: number;
    goal: number;
    applied: number;
    manualZoom: boolean;
  } | null>(null);
  const last = useRef("");
  const presetBounds = useRef<Box2 | null>(null);
  const photoWindow = useRef<FrameWindow | null>(null);
  const viewfinder = studioCamera?.viewfinder;
  const photoDock = Boolean(viewfinder && studioCamera?.fitViewfinder);
  useLayoutEffect(() => {
    const element = viewfinder?.current;
    if (!element) return;
    const readViewfinder = () => {
      const frame = captureWindow(element, gl.domElement);
      if (!frame) return;
      photoWindow.current = {
        ...frame,
        x: frame.x + frame.width / 2,
        y: frame.y + frame.height / 2,
      };
      invalidate();
    };
    const observer = new ResizeObserver(readViewfinder);
    observer.observe(element);
    observer.observe(gl.domElement);
    readViewfinder();
    return () => {
      observer.disconnect();
      photoWindow.current = null;
    };
  }, [viewfinder, gl, invalidate]);
  const transition = useRef<{
    fovFrom: number;
    fovTo: number;
    pivot?: Vector3;
    clearance?: { bounds: Box3; ray: Ray };
    limits?: [number, number];
    from: Spherical;
    to: Spherical;
    target: Vector3;
    start: Vector3;
    time: number;
  } | null>(null);
  const interrupt = useCallback(() => {
    const travel = transition.current;
    const orbit = controls.current;
    if (!travel || !orbit || !(camera instanceof PerspectiveCamera)) return;
    authoredLens.current = camera.getFocalLength();
    fittedLens?.(Math.round(authoredLens.current));
    if (travel.limits) {
      const radius = camera.position.distanceTo(orbit.target);
      orbit.minDistance = Math.min(travel.limits[0], radius);
      orbit.maxDistance = Math.max(travel.limits[1], radius);
    }
    transition.current = null;
  }, [camera, fittedLens]);
  useLayoutEffect(() => {
    const orbit = controls.current;
    if (!(camera instanceof PerspectiveCamera) || !orbit) return;
    const aspect = size.width / size.height;
    const pose = frameVehicle(
      vehicle,
      preset,
      showroom ? Math.max(1.6, aspect) : aspect,
    );
    if (preset.detail) {
      pose.offset = new Spherical().setFromVector3(
        new Vector3(...preset.eye).sub(pose.target),
      );
      pose.fov = MathUtils.radToDeg(
        2 * Math.atan(18 / (preset.focalLength * Math.max(0.82, aspect))),
      );
    }
    if (showroom && !preset.detail)
      pose.offset.phi = Math.PI / 2 - (Math.PI / 2 - pose.offset.phi) * 0.79;
    if (showroom && !preset.detail && aspect < 1.6) {
      let horizontal = Math.tan(MathUtils.degToRad(pose.fov) / 2) * 1.6;
      if (aspect < 1.15) {
        // Measure the visible mesh at the authored angle. A diagonal bounding box
        // includes empty space beyond the nose and tail of a tapered vehicle.
        const lens = new PerspectiveCamera();
        lens.position.setFromSpherical(pose.offset).add(pose.target);
        lens.lookAt(pose.target);
        lens.updateMatrixWorld();
        model.updateWorldMatrix(true, true);
        let required = 0;
        const p = new Vector3();
        model.traverseVisible((node) => {
          if (!(node instanceof Mesh)) return;
          const positions = node.geometry.getAttribute("position");
          if (!positions) return;
          const toCamera = lens.matrixWorldInverse
            .clone()
            .multiply(node.matrixWorld);
          const stride = Math.max(1, Math.floor(positions.count / 640));
          for (let i = 0; i < positions.count; i += stride) {
            p.fromBufferAttribute(positions, i).applyMatrix4(toCamera);
            if (p.z < 0) required = Math.max(required, Math.abs(p.x) / -p.z);
          }
        });
        horizontal = MathUtils.lerp(
          horizontal,
          Math.max(horizontal * 0.77, required / 0.9),
          MathUtils.smoothstep(1.15 - aspect, 0, 0.38),
        );
      }
      pose.fov = MathUtils.radToDeg(2 * Math.atan(horizontal / aspect));
    }
    if (preset.window && !preset.detail) {
      // Keep the authored eye inside the room. Widen the lens to fit beside the panel.
      const fit = Math.min(
        preset.window.width,
        preset.window.height * Math.max(1, 1 / aspect),
      );
      pose.fov = MathUtils.radToDeg(
        2 * Math.atan(Math.tan(MathUtils.degToRad(pose.fov) / 2) / fit),
      );
    }
    if (
      followFraming &&
      vehicle.cameras.some((view) => view.id === preset.id) &&
      !preset.firstPerson
    ) {
      const frame = new PerspectiveCamera(pose.fov, aspect);
      frame.position.setFromSpherical(pose.offset).add(pose.target);
      frame.lookAt(pose.target);
      frame.updateMatrixWorld();
      presetBounds.current = projectBounds(vehicle.bounds, frame);
    } else presetBounds.current = null;
    const frameKey = [
      vehicle.id,
      vehicle.assetVersion,
      size.width,
      size.height,
    ].join("/");
    const fovFrom = camera.fov;
    const sameShot =
      previousPreset.current === preset && last.current === frameKey;
    if (!followFraming || !sameShot || reveal) {
      appliedLens.current = null;
      camera.fov = pose.fov;
      authoredLens.current = camera.getFocalLength();
      fittedLens?.(Math.round(authoredLens.current));
    }
    if (followFraming && restored) {
      pose.target.fromArray(restored.target);
      pose.offset.setFromVector3(new Vector3(...restored.eye).sub(pose.target));
      if (restored.lens) {
        camera.setFocalLength(restored.lens);
        pose.fov = camera.fov;
      }
    }
    const extent = Math.max(...vehicle.dimensions);
    if (previousPreset.current !== preset) {
      const overview = vehicle.cameras[0];
      detailOrbit.current =
        followFraming &&
        preset.window &&
        !preset.firstPerson &&
        overview &&
        !restored
          ? {
              offset: new Vector3(...overview.target).sub(pose.target),
              near: Math.max(pose.offset.radius * 1.15, extent * 0.48),
              far: Math.max(pose.offset.radius + extent * 0.62, extent * 1.2),
              goal: 0,
              applied: 0,
              manualZoom: false,
            }
          : null;
    }
    camera.near = extent * (preset.detail ? 0.001 : 0.012);
    camera.far = extent * 100;
    camera.updateProjectionMatrix();
    orbit.minDistance = extent * (preset.detail ? 0.035 : min);
    orbit.maxDistance = Math.max(extent * 8, pose.offset.radius * 1.5);
    if (showroom)
      orbit.maxDistance = Math.max(pose.offset.radius * 1.12, extent * max);
    if (
      showroom &&
      previousPreset.current === preset &&
      introTime.current === 0 &&
      !reveal
    ) {
      // A presentation or responsive resize changes the lens while keeping the visitor’s orbit.
      transition.current = null;
      orbit.update();
    } else if (reveal && !reduced) {
      const from = pose.offset.clone();
      from.theta -= 0.47;
      from.radius *= 1.1;
      from.phi -= 0.08;
      orbit.target.copy(pose.target);
      camera.position.setFromSpherical(from).add(pose.target);
      orbit.update();
      transition.current = {
        fovFrom: pose.fov,
        fovTo: pose.fov,
        from,
        to: pose.offset,
        start: pose.target,
        target: pose.target,
        time: 0,
      };
      introTime.current = 0;
      gl.toneMappingExposure = 0.25;
    } else if (reduced || last.current !== frameKey || introTime.current > 0) {
      introTime.current = 0;
      gl.toneMappingExposure = exposure;
      transition.current = null;
      orbit.target.copy(pose.target);
      camera.position.setFromSpherical(pose.offset).add(pose.target);
      orbit.update();
    } else {
      // Travel around the vehicle, independently of the changing look-at point.
      // Otherwise a short orbit about opposing light strips cuts across the cabin.
      const pivot =
        preset.window || previousPreset.current?.window
          ? new Vector3(...vehicle.bounds.min).lerp(
              new Vector3(...vehicle.bounds.max),
              0.5,
            )
          : undefined;
      const from = new Spherical().setFromVector3(
        camera.position.clone().sub(pivot ?? orbit.target),
      );
      const to = pivot
        ? new Spherical().setFromVector3(
            new Vector3()
              .setFromSpherical(pose.offset)
              .add(pose.target)
              .sub(pivot),
          )
        : pose.offset;
      const bounds = new Box3(
        new Vector3(...vehicle.bounds.min),
        new Vector3(...vehicle.bounds.max),
      ).expandByScalar(extent * 0.012);
      const endEye = new Vector3()
        .setFromSpherical(pose.offset)
        .add(pose.target);
      const clearance =
        pivot &&
        !bounds.containsPoint(camera.position) &&
        !bounds.containsPoint(endEye)
          ? { bounds, ray: new Ray(pivot.clone()) }
          : undefined;
      const angle = to.theta - from.theta;
      to.theta = from.theta + Math.atan2(Math.sin(angle), Math.cos(angle));
      const limits: [number, number] = [orbit.minDistance, orbit.maxDistance];
      // OrbitControls clamps even programmatic updates. A close-up may have a shorter
      // travel limit than the current shot; apply its limits only after arrival.
      orbit.minDistance = Math.min(
        limits[0],
        camera.position.distanceTo(orbit.target),
        pose.offset.radius,
      );
      orbit.maxDistance = Math.max(
        limits[1],
        from.radius + orbit.target.distanceTo(pivot ?? orbit.target),
        to.radius + pose.target.distanceTo(pivot ?? pose.target),
      );
      camera.fov = fovFrom;
      camera.updateProjectionMatrix();
      transition.current = {
        fovFrom,
        fovTo: pose.fov,
        limits,
        ...(pivot ? { pivot } : {}),
        ...(clearance ? { clearance } : {}),
        from,
        to,
        target: pose.target,
        start: orbit.target.clone(),
        time: 0,
      };
    }
    previousPreset.current = preset;
    last.current = frameKey;
    invalidate();
  }, [
    camera,
    followFraming,
    fittedLens,
    size.width,
    size.height,
    model,
    preset,
    vehicle,
    reduced,
    invalidate,
    reveal,
    showroom,
    restored,
    min,
    max,
    exposure,
    gl,
  ]);
  const access = studioCamera?.access,
    photo = studioCamera?.photo;
  const composing = Boolean(photo);
  useLayoutEffect(() => {
    if (followFraming || !composing || !(camera instanceof PerspectiveCamera))
      return;
    const { width, height } = size;
    // Give the nose a little room in the frame while preserving the chosen orbit.
    // A narrow phone frame keeps its full horizontal margin.
    const lateral = new Vector3(...preset.eye)
      .sub(new Vector3(...preset.target))
      .normalize().x;
    const lead = width > height ? -0.042 * lateral * width : 0;
    camera.setViewOffset(width, height, lead, -0.028 * height, width, height);
    invalidate();
    return () => {
      camera.clearViewOffset();
      invalidate();
    };
  }, [followFraming, composing, camera, size, preset, invalidate]);
  const held = useRef<{
    layer: HTMLCanvasElement;
    camera: PerspectiveCamera;
  } | null>(null);
  useLayoutEffect(() => {
    const orbit = controls.current;
    if (!access || !orbit || !(camera instanceof PerspectiveCamera)) return;
    const vehicleBounds = new Box3(
      new Vector3(...vehicle.bounds.min),
      new Vector3(...vehicle.bounds.max),
    );
    access.current = {
      inspectionView: () => ({
        preset: previousPreset.current,
        moving: transition.current !== null,
        inside: vehicleBounds.containsPoint(camera.position),
      }),
      orbit: () => ({
        eye: camera.position.toArray(),
        target: orbit.target.toArray(),
        ...(followFraming &&
        Math.abs(camera.getFocalLength() - authoredLens.current) > 0.00001
          ? { lens: camera.getFocalLength() }
          : {}),
      }),

      holdFrame: (canvas, previousOpacity, roomChange, maskProgress) => {
        const source = gl.domElement;
        if (
          source.width < 1 ||
          source.height < 1 ||
          gl.getContext().isContextLost()
        )
          return false;
        const scale = Math.min(1, 1440 / Math.max(source.width, source.height));
        const width = Math.round(source.width * scale);
        const height = Math.round(source.height * scale);
        // Read a fresh render before the WebGL drawing buffer is released.
        const frame = document.createElement("canvas");
        frame.width = width;
        frame.height = height;
        const copy = frame.getContext("2d");
        const target = canvas.getContext("2d");
        if (!copy || !target) return false;
        // The room plate covers both ends of the drawer travel. The live camera
        // can then reframe the held room while the incoming assets are loading.
        const plate = camera.clone();
        const widen = roomChange && drawerFrame;
        if (widen) {
          plate.zoom = Math.min(plate.zoom, drawerFrame.scale);
          plate.setViewOffset(
            size.width,
            size.height,
            size.width * (0.5 - drawerFrame.x),
            size.height * (0.5 - drawerFrame.y),
            size.width,
            size.height,
          );
        }
        try {
          gl.render(scene, widen ? plate : camera);
          copy.drawImage(source, 0, 0, width, height);
        } finally {
          if (widen) gl.render(scene, camera);
        }
        const previous = held.current;
        if (previousOpacity > 0 && previous && canvas.width && canvas.height) {
          // Bake the visible feather into the outgoing plate when another
          // choice interrupts a reveal. The mask lives in viewport coordinates.
          if (maskProgress !== null) {
            const view = platePlacement(camera, previous.camera);
            const left = (view.x + (1 - view.scale) / 2) * canvas.width;
            const span = view.scale * canvas.width;
            const edge = left + (2 * maskProgress - 1) * span;
            const mask = target.createLinearGradient(edge, 0, edge + span, 0);
            mask.addColorStop(0, "transparent");
            mask.addColorStop(1, "black");
            target.globalCompositeOperation = "destination-in";
            target.fillStyle = mask;
            target.fillRect(0, 0, canvas.width, canvas.height);
            target.globalCompositeOperation = "source-over";
          }
          const { scale, x, y } = platePlacement(previous.camera, plate);
          copy.globalAlpha = previousOpacity;
          copy.drawImage(
            canvas,
            (x + (1 - scale) / 2) * width,
            (y + (1 - scale) / 2) * height,
            width * scale,
            height * scale,
          );
        }
        canvas.width = width;
        canvas.height = height;
        target.drawImage(frame, 0, 0);
        held.current = { layer: canvas, camera: plate };
        alignPlate(canvas, plate, camera);
        return true;
      },
      still: (shallow, edge, frame) =>
        capture(gl, scene, camera, orbit.target, shallow, edge, frame),
    };
    return () => {
      access.current = null;
    };
  }, [
    access,
    drawerFrame,
    size.width,
    size.height,
    gl,
    scene,
    camera,
    followFraming,
    vehicle.bounds,
  ]);
  useLayoutEffect(() => {
    const orbit = controls.current;
    if (followFraming || !restored || !orbit) return;
    transition.current = null;
    if (restored.lens && camera instanceof PerspectiveCamera)
      camera.setFocalLength(restored.lens);
    camera.position.fromArray(restored.eye);
    orbit.target.fromArray(restored.target);
    orbit.update();
    invalidate();
  }, [restored, camera, followFraming, invalidate]);
  useLayoutEffect(() => {
    if (followFraming && preset.window && !contextFrame) interrupt();
  }, [contextFrame, followFraming, preset, interrupt]);
  // Animate the optical centre into the usable part of the viewport without moving the orbit pivot.
  const base = useRef({ x: 0, y: 0, zoom: 1 });
  const travel = useRef(0);
  const framingTravel = useRef(0);
  const dock = useRef({ x: 0, y: 0, scale: 1 });
  const dockMotion = useRef<{
    from: typeof dock.current;
    elapsed: number;
  } | null>(null);
  const requestedDock = useRef({
    frame: drawerFrame,
    photo: photoDock,
    preset,
  });
  useLayoutEffect(() => {
    const previous = requestedDock.current;
    requestedDock.current = { frame: drawerFrame, photo: photoDock, preset };
    if (
      drawerFrame === previous.frame &&
      photoDock === previous.photo &&
      (!photoDock || preset === previous.preset)
    )
      return;
    if (drawerFrame && framingTravel.current > 0) {
      dockMotion.current = {
        from: { ...dock.current },
        elapsed: 0,
      };
      invalidate();
    }
  }, [drawerFrame, photoDock, preset, invalidate]);
  const firstTravelFrame = useRef(true);
  const drawerGoal = useRef(0);
  useLayoutEffect(() => {
    drawerGoal.current = drawerOpen && drawerFrame ? 1 : 0;
    // The render loop is already active when the next drawer takes over.
    firstTravelFrame.current = !dockMotion.current?.elapsed;
    invalidate();
  }, [drawerOpen, drawerFrame, invalidate]);
  useLayoutEffect(() => {
    if (keepDrawerFraming || framingTravel.current > 0) invalidate();
  }, [keepDrawerFraming, invalidate]);
  useFrame((_, dt) => {
    if (!followFraming || !(camera instanceof PerspectiveCamera)) return;
    // A demand renderer's first delta includes all the time spent at rest.
    // Advance only on displayed frames, including after a stalled asset upload.
    const step = Math.min(dt, 1 / 30);
    const endpoint = drawerGoal.current;
    const previous = travel.current;
    const waking = firstTravelFrame.current;
    const advance = waking ? 0 : step / (drawerDuration ?? 0.29);
    firstTravelFrame.current = false;
    travel.current = reduced
      ? endpoint
      : MathUtils.clamp(
          previous + Math.sign(endpoint - previous) * advance,
          0,
          1,
        );
    if (previous !== travel.current)
      onDrawerTravel?.(MathUtils.smoothstep(travel.current, 0, 1));
    // Frame toward the requested dock while the outgoing panel is still moving.
    const framingGoal = keepDrawerFraming ? 1 : endpoint;
    framingTravel.current = reduced
      ? framingGoal
      : MathUtils.clamp(
          framingTravel.current +
            Math.sign(framingGoal - framingTravel.current) * advance,
          0,
          1,
        );
    const amount = MathUtils.smoothstep(framingTravel.current, 0, 1);
    if (travel.current !== endpoint || framingTravel.current !== framingGoal)
      invalidate();

    const frame =
      contextFrame && preset.window
        ? (contextFrame.current ?? preset.window)
        : null;
    const fit =
      frame && preset.window
        ? Math.min(
            1,
            frame.width / preset.window.width,
            frame.height / preset.window.height,
          )
        : 1;
    const smooth = (value: number, goal: number) =>
      reduced || Math.abs(value - goal) < 0.0001
        ? goal
        : MathUtils.damp(value, goal, 12, step);
    const resting = base.current;
    const baseX = 0.5 - (frame?.x ?? 0.5),
      baseY = 0.5 - (frame?.y ?? 0.5);
    resting.x = smooth(resting.x, baseX);
    resting.y = smooth(resting.y, baseY);
    resting.zoom = smooth(resting.zoom, fit);
    if (resting.x !== baseX || resting.y !== baseY || resting.zoom !== fit)
      invalidate();

    const photoFit =
      photoDock && photoWindow.current && presetBounds.current && drawerFrame
        ? fitPhotoWindow(
            photoWindow.current,
            presetBounds.current,
            drawerFrame.scale,
          )
        : null;
    const dockX = 0.5 - (photoFit?.x ?? drawerFrame?.x ?? 0.5);
    const dockY = 0.5 - (photoFit?.y ?? drawerFrame?.y ?? 0.5);
    const dockScale = photoFit?.scale ?? drawerFrame?.scale ?? 1;
    const motion = dockMotion.current;
    if (motion && !reduced && amount > 0) {
      if (!waking) motion.elapsed += step;
      const u = MathUtils.smoothstep(motion.elapsed, 0, 0.245);
      dock.current.x = MathUtils.lerp(motion.from.x, dockX, u);
      dock.current.y = MathUtils.lerp(motion.from.y, dockY, u);
      dock.current.scale = MathUtils.lerp(motion.from.scale, dockScale, u);
      if (u === 1) dockMotion.current = null;
      else invalidate();
    } else {
      dockMotion.current = null;
      dock.current = { x: dockX, y: dockY, scale: dockScale };
    }

    const zoom = MathUtils.lerp(resting.zoom, dock.current.scale, amount);
    const x = size.width * MathUtils.lerp(resting.x, dock.current.x, amount);
    const y = size.height * MathUtils.lerp(resting.y, dock.current.y, amount);
    const view = camera.view;
    const changed = camera.zoom !== zoom;
    camera.zoom = zoom;
    if (x || y) {
      if (
        changed ||
        !view?.enabled ||
        view.offsetX !== x ||
        view.offsetY !== y ||
        view.fullWidth !== size.width ||
        view.fullHeight !== size.height
      )
        camera.setViewOffset(
          size.width,
          size.height,
          x,
          y,
          size.width,
          size.height,
        );
    } else if (view?.enabled) camera.clearViewOffset();
    else if (changed) camera.updateProjectionMatrix();

    const plate = held.current;
    if (plate?.layer.width) alignPlate(plate.layer, plate.camera, camera);
  });
  const requestedLens = followFraming
    ? (studioCamera?.lens ?? null)
    : (photo?.lens ?? null);
  const reportedRange = useRef<[number, number] | null>(null);
  useLayoutEffect(() => {
    if (
      followFraming &&
      requestedLens !== null &&
      requestedLens !== restored?.lens
    )
      interrupt();
    if (followFraming) invalidate();
  }, [followFraming, requestedLens, restored, invalidate, interrupt]);
  useLayoutEffect(() => {
    if (!photo || !(camera instanceof PerspectiveCamera) || !environment)
      return;
    invalidate();
    return () => {
      gl.toneMappingExposure = environment.lighting.exposure;
      scene.environmentIntensity = environment.lighting.reflection;
    };
  }, [photo, camera, environment, invalidate, gl, scene]);
  useFrame(() => {
    if (
      camera instanceof PerspectiveCamera &&
      followFraming &&
      !transition.current
    ) {
      const orbit = controls.current;
      const previous = camera.getFocalLength();
      const radius = orbit ? camera.position.distanceTo(orbit.target) : 0;
      const fitted = authoredLens.current;
      const range: [number, number] =
        orbit && radius > 0 && !preset.firstPerson
          ? lensLimits(
              previous,
              radius,
              orbit.minDistance,
              orbit.maxDistance,
              fitted,
            )
          : [
              Math.min(12, Math.round(fitted)),
              Math.max(120, Math.round(fitted)),
            ];
      if (
        photo &&
        (reportedRange.current?.[0] !== range[0] ||
          reportedRange.current?.[1] !== range[1])
      ) {
        reportedRange.current = range;
        studioCamera?.lensRange?.(range);
      }
      const lastLens = appliedLens.current;
      if (
        lastLens?.shot !== preset ||
        lastLens.request !== requestedLens ||
        lastLens.fitted !== fitted
      ) {
        const requested = requestedLens ?? Math.round(fitted);
        const dial = MathUtils.clamp(requested, ...range);
        const lens = dial === Math.round(fitted) ? fitted : dial;
        appliedLens.current = { shot: preset, request: requestedLens, fitted };
        if (Math.abs(lens - previous) > 0.000001) {
          if (orbit && !preset.firstPerson)
            moveDistance(camera, orbit, (radius * lens) / previous);
          camera.setFocalLength(lens);
          invalidate();
        }
        // A reset after independent dollying can put the original lens outside this
        // shot's range. Adopt the reachable setting so later pans/dollies stay manual.
        if (dial !== requested) studioCamera?.limitedLens?.(dial);
      }
    }
    if (photo && environment && camera instanceof PerspectiveCamera) {
      if (
        !followFraming &&
        requestedLens !== null &&
        Math.abs(camera.getFocalLength() - requestedLens) > 0.001
      )
        camera.setFocalLength(requestedLens);
      gl.toneMappingExposure = environment.lighting.exposure * 2 ** photo.ev;
      scene.environmentIntensity =
        environment.lighting.reflection * photo.reflection;
    }
  });
  useLayoutEffect(() => {
    const canvas = gl.domElement;
    canvas.tabIndex = 0;
    canvas.setAttribute("role", "group");
    canvas.setAttribute(
      "aria-label",
      preset.firstPerson
        ? "Cockpit view. Use the arrow keys to look around."
        : followFraming
          ? "Vehicle view. Arrow keys orbit, Shift and arrows pan, plus and minus change distance, and Home recenters."
          : "Vehicle view. Use arrow keys to orbit and plus or minus to zoom.",
    );
    function move(key: string, pan = false) {
      const orbit = controls.current;
      if (!orbit?.enabled) return;
      onOrbit?.();
      interrupt();
      if (followFraming && pan && key.startsWith("Arrow")) {
        const offset = new Vector3().setFromMatrixColumn(
          camera.matrixWorld,
          key === "ArrowLeft" || key === "ArrowRight" ? 0 : 1,
        );
        const sign = key === "ArrowLeft" || key === "ArrowDown" ? -1 : 1;
        offset.multiplyScalar(
          sign * camera.position.distanceTo(orbit.target) * 0.035,
        );
        orbit.target.add(offset);
        camera.position.add(offset);
        orbit.update();
        invalidate();
        return;
      }
      const pos = new Spherical().setFromVector3(
        camera.position.clone().sub(orbit.target),
      );
      if (key === "ArrowLeft") pos.theta -= 0.12;
      if (key === "ArrowRight") pos.theta += 0.12;
      if (key === "ArrowUp") pos.phi -= 0.1;
      if (key === "ArrowDown") pos.phi += 0.1;
      if (key === "+" || key === "=") pos.radius *= 0.88;
      if (key === "-") pos.radius /= 0.88;
      if (detailOrbit.current && ["+", "=", "-"].includes(key))
        detailOrbit.current.manualZoom = true;
      pos.radius = MathUtils.clamp(
        pos.radius,
        orbit.minDistance,
        orbit.maxDistance,
      );
      pos.phi = MathUtils.clamp(pos.phi, 0.06, orbit.maxPolarAngle);
      camera.position.setFromSpherical(pos).add(orbit.target);
      orbit.update();
      invalidate();
    }
    function keyboard(event: KeyboardEvent) {
      if (
        controls.current?.enabled &&
        [
          "ArrowLeft",
          "ArrowRight",
          "ArrowUp",
          "ArrowDown",
          "+",
          "=",
          "-",
        ].includes(event.key)
      ) {
        event.preventDefault();
        move(event.key, event.shiftKey);
      }
    }
    canvas.addEventListener("keydown", keyboard);
    onControlsReady?.(canvas);
    return () => {
      canvas.removeEventListener("keydown", keyboard);
    };
  }, [
    gl,
    camera,
    followFraming,
    interrupt,
    invalidate,
    onOrbit,
    onControlsReady,
    preset.firstPerson,
  ]);
  useLayoutEffect(() => {
    if (!preset.firstPerson) return;
    const canvas = gl.domElement,
      eye = new Vector3(...preset.eye),
      heading = new Vector3(...preset.target).sub(eye).normalize();
    let initialYaw = Math.atan2(heading.x, heading.z),
      initialPitch = Math.asin(heading.y);
    let yaw = 0,
      pitch = 0,
      drag: { id: number; x: number; y: number } | null = null;
    function look(dx: number, dy: number) {
      const orbit = controls.current;
      if (!orbit) return;
      if (transition.current) {
        eye.copy(camera.position);
        camera.getWorldDirection(heading);
        initialYaw = Math.atan2(heading.x, heading.z);
        initialPitch = Math.asin(heading.y);
        if (camera instanceof PerspectiveCamera)
          authoredLens.current = camera.getFocalLength();
        transition.current = null;
      }
      yaw = MathUtils.clamp(yaw + dx, -1.38, 1.38);
      pitch = MathUtils.clamp(pitch + dy, -0.82, 0.7);
      const h = initialYaw + yaw,
        v = initialPitch + pitch;
      camera.position.copy(eye);
      orbit.target
        .set(Math.sin(h) * Math.cos(v), Math.sin(v), Math.cos(h) * Math.cos(v))
        .add(eye);
      camera.lookAt(orbit.target);
      invalidate();
    }
    function down(e: PointerEvent) {
      if (!e.isPrimary) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
      canvas.setPointerCapture(e.pointerId);
    }
    function move(e: PointerEvent) {
      if (drag?.id !== e.pointerId) return;
      look((e.clientX - drag.x) * 0.005, (e.clientY - drag.y) * 0.005);
      drag.x = e.clientX;
      drag.y = e.clientY;
    }
    function up() {
      drag = null;
    }
    const directions: Record<string, [number, number]> = {
      ArrowLeft: [0.1, 0],
      ArrowRight: [-0.1, 0],
      ArrowUp: [0, 0.08],
      ArrowDown: [0, -0.08],
    };
    function key(e: KeyboardEvent) {
      const d = directions[e.key];
      if (d) {
        e.preventDefault();
        look(...d);
      }
    }
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    canvas.addEventListener("keydown", key);
    return () => {
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      canvas.removeEventListener("keydown", key);
    };
  }, [preset, gl, camera, invalidate]);
  useFrame((_, delta) => {
    if (reveal) {
      introTime.current += Math.min(delta, 0.1);
      const u = Math.min(1, introTime.current / 1.75);
      gl.toneMappingExposure = exposure * (0.25 + 0.75 * u * u * (3 - 2 * u));
      if (u === 1) onArrival?.();
      else invalidate();
    }
    const t = transition.current,
      orbit = controls.current;
    const detail = detailOrbit.current;
    if (!t && orbit && detail?.manualZoom && detail.applied < 1) {
      // Shift the eye and pivot together to retain the current orbit and any
      // deliberate pan as the visitor zooms back to a whole-vehicle view.
      const distance = camera.position.distanceTo(orbit.target);
      detail.goal = Math.max(
        detail.goal,
        MathUtils.smoothstep(distance, detail.near, detail.far),
      );
      const next =
        reduced || detail.goal - detail.applied < 0.0001
          ? detail.goal
          : MathUtils.damp(
              detail.applied,
              detail.goal,
              15,
              Math.min(delta, 1 / 30),
            );
      const change = next - detail.applied;
      if (change > 0) {
        orbit.target.addScaledVector(detail.offset, change);
        camera.position.addScaledVector(detail.offset, change);
        detail.applied = next;
        orbit.update();
        invalidate();
      }
    }
    if (!t || !orbit) return;
    t.time += Math.min(delta, 0.1);
    const u = Math.min(1, t.time / (reveal ? 1.75 : 0.65)),
      ease = u * u * (3 - 2 * u);
    orbit.target.lerpVectors(t.start, t.target, ease);
    camera.position
      .setFromSphericalCoords(
        MathUtils.lerp(t.from.radius, t.to.radius, ease),
        MathUtils.lerp(t.from.phi, t.to.phi, ease),
        MathUtils.lerp(t.from.theta, t.to.theta, ease),
      )
      .add(t.pivot ?? orbit.target);
    if (t.clearance?.bounds.containsPoint(camera.position)) {
      const { ray, bounds } = t.clearance;
      ray.direction.copy(camera.position).sub(ray.origin).normalize();
      ray.intersectBox(bounds, camera.position);
    }
    if (camera instanceof PerspectiveCamera && camera.fov !== t.fovTo) {
      camera.fov = MathUtils.lerp(t.fovFrom, t.fovTo, ease);
      camera.updateProjectionMatrix();
    }
    orbit.update();
    if (u === 1) {
      if (t.limits) [orbit.minDistance, orbit.maxDistance] = t.limits;
      transition.current = null;
      if (followFraming) invalidate();
    } else invalidate();
  });
  useLayoutEffect(() => {
    if (!followFraming || preset.firstPerson) return;
    const canvas = gl.domElement;
    let down: { x: number; y: number } | null = null;
    const touches = new Set<number>();
    function start(e: PointerEvent) {
      if (e.pointerType === "touch") {
        touches.add(e.pointerId);
        if (touches.size > 1 && detailOrbit.current)
          detailOrbit.current.manualZoom = true;
      }
      down = { x: e.clientX, y: e.clientY };
    }
    function manual() {
      if (!controls.current?.enabled) return;
      interrupt();
      onOrbit?.();
    }
    function move(e: PointerEvent) {
      if (
        down &&
        e.buttons &&
        Math.hypot(e.clientX - down.x, e.clientY - down.y) > 1
      ) {
        manual();
        down = null;
      }
    }
    function end(e: PointerEvent) {
      touches.delete(e.pointerId);
      down = null;
    }
    function wheel() {
      if (detailOrbit.current) detailOrbit.current.manualZoom = true;
      manual();
    }
    canvas.addEventListener("pointerdown", start, true);
    canvas.addEventListener("pointermove", move, true);
    canvas.addEventListener("pointerup", end, true);
    canvas.addEventListener("pointercancel", end, true);
    canvas.addEventListener("wheel", wheel, { capture: true, passive: true });
    return () => {
      canvas.removeEventListener("pointerdown", start, true);
      canvas.removeEventListener("pointermove", move, true);
      canvas.removeEventListener("pointerup", end, true);
      canvas.removeEventListener("pointercancel", end, true);
      canvas.removeEventListener("wheel", wheel, true);
    };
  }, [gl, followFraming, preset.firstPerson, onOrbit, interrupt]);
  return (
    <OrbitControls
      ref={controls}
      domElement={gl.domElement}
      enablePan={!!followFraming && !preset.firstPerson}
      enabled={!reveal && !preset.firstPerson}
      enableDamping={showroom && !followFraming && !reduced}
      dampingFactor={0.14}
      maxPolarAngle={environment?.camera.polarLimit ?? Math.PI * 0.494}
      onStart={() => {
        if (!followFraming) {
          interrupt();
          onOrbit?.();
        }
      }}
    />
  );
}

function moveDistance(
  camera: PerspectiveCamera,
  orbit: ComponentRef<typeof OrbitControls>,
  distance: number,
) {
  const radius = MathUtils.clamp(
    distance,
    orbit.minDistance,
    orbit.maxDistance,
  );
  camera.position.sub(orbit.target).setLength(radius).add(orbit.target);
  orbit.update();
}

// The two perspective projections share an eye and orientation. Their screen
// coordinates differ only by a scale and a displacement about the image centre.
function platePlacement(
  source: PerspectiveCamera,
  destination: PerspectiveCamera,
) {
  const a = source.projectionMatrix.elements;
  const b = destination.projectionMatrix.elements;
  const scale = b[0] / a[0];
  return { scale, x: (scale * a[8] - b[8]) / 2, y: (b[9] - scale * a[9]) / 2 };
}

function alignPlate(
  layer: HTMLCanvasElement,
  source: PerspectiveCamera,
  destination: PerspectiveCamera,
) {
  const { scale, x, y } = platePlacement(source, destination);
  layer.style.transform = `translate(${x * 100}%, ${y * 100}%) scale(${scale})`;
}
