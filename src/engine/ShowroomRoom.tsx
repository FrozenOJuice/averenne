import { useRef, useLayoutEffect, type RefObject } from "react";
import { useThree, useLoader, useFrame } from "@react-three/fiber";
import { ImageLoader } from "three";
import type { Environment, RoomInstance } from "../environments/contract";
import type { Tier, Vehicle } from "../vehicles/contract";
import { mountEnvironment } from "../environments/lifecycle";
import { foregroundCutaway } from "../environments/foreground";
import {
  ReflectionLoader,
  type PreparedReflection,
} from "../environments/reflection";

export function preloadRoom(room: Environment, tier: Tier) {
  const probe = room.tiers[tier].reflectionMap;
  if (probe) useLoader.preload(ReflectionLoader, probe);
  if (room.tiers[tier].images.length)
    useLoader.preload(ImageLoader, room.tiers[tier].images);
}
export function clearRoomLoad(room: Environment, tier: Tier) {
  const probe = room.tiers[tier].reflectionMap;
  if (probe) useLoader.clear(ReflectionLoader, probe);
  useLoader.clear(ImageLoader, room.tiers[tier].images);
}
// Read the destination in the DOM transition before React Three Fiber updates its
// independent render root. A slow image decode then leaves the old canvas visible.
export function RoomTransitionResources({
  room,
  tier,
}: {
  room: Environment;
  tier: Tier;
}) {
  const resources = room.tiers[tier];
  useLoader(ImageLoader, resources.images);
  useLoader(
    ReflectionLoader,
    resources.reflectionMap ? [resources.reflectionMap] : [],
  );
  return null;
}
interface Props {
  room: Environment;
  vehicle: Vehicle;
  tier: Tier;
  reveal: boolean;
  clearForeground?: boolean | undefined;
  reduced?: boolean | undefined;
  cutawayCount?: RefObject<number> | undefined;
  detail?: boolean | undefined;
  onRoomReady?: ((room: Environment) => void) | undefined;
}
type PreparedProps = Props & { reflection?: PreparedReflection };
const noImages: HTMLImageElement[] = [];
export function ShowroomRoom(props: Props) {
  const url = props.room.tiers[props.tier].reflectionMap;
  return url ? (
    <RoomWithReflection {...props} url={url} />
  ) : (
    <RoomImages {...props} />
  );
}
function RoomWithReflection({ url, ...props }: Props & { url: string }) {
  const reflection = useLoader(ReflectionLoader, url);
  return <RoomImages {...props} reflection={reflection} />;
}
function RoomImages(props: PreparedProps) {
  return props.room.tiers[props.tier].images.length ? (
    <RoomWithImages {...props} />
  ) : (
    <Room {...props} images={noImages} />
  );
}
function RoomWithImages(props: PreparedProps) {
  const images = useLoader(ImageLoader, props.room.tiers[props.tier].images);
  return <Room {...props} images={images} />;
}
function Room({
  room,
  vehicle,
  tier,
  reveal,
  images,
  reflection,
  detail,
  clearForeground,
  reduced,
  cutawayCount,
  onRoomReady,
}: PreparedProps & { images: HTMLImageElement[] }) {
  const { gl, scene, invalidate } = useThree();
  const instance = useRef<RoomInstance | null>(null);
  const cutaway = useRef<ReturnType<typeof foregroundCutaway> | null>(null);
  const awaitingFrame = useRef(false);
  const readyFrame = useRef(0);
  useLayoutEffect(() => {
    const lighting = mountEnvironment({
      room,
      vehicle,
      tier,
      images,
      reflection,
      detail,
      gl,
      scene,
    });
    instance.current = lighting;
    if (clearForeground && lighting.foreground?.length) {
      cutaway.current = foregroundCutaway(lighting.foreground, vehicle.bounds);
    }
    awaitingFrame.current = true;
    invalidate();
    return () => {
      cancelAnimationFrame(readyFrame.current);
      instance.current = null;
      cutaway.current?.dispose();
      cutaway.current = null;
      if (cutawayCount) cutawayCount.current = 0;
      lighting.dispose();
    };
  }, [
    room,
    vehicle,
    tier,
    images,
    reflection,
    detail,
    clearForeground,
    cutawayCount,
    gl,
    scene,
    invalidate,
  ]);
  useFrame(({ camera }, dt) => {
    instance.current?.frame?.(camera, reduced ? 0 : dt, reveal);
    if (cutaway.current?.update(camera, dt, !!reduced)) invalidate();
    if (cutawayCount) cutawayCount.current = cutaway.current?.count ?? 0;
    if (instance.current && awaitingFrame.current) {
      awaitingFrame.current = false;
      // useFrame runs before the draw. Keep the outgoing image through that
      // paint, including any first-use shader compilation for the new room.
      if (onRoomReady)
        readyFrame.current = requestAnimationFrame(() => onRoomReady(room));
    }
  });
  return null;
}
