import { useRef, useLayoutEffect } from "react";
import { useThree, useLoader, useFrame } from "@react-three/fiber";
import { ImageLoader } from "three";
import type { Environment, RoomInstance } from "../environments/contract";
import type { Tier, Vehicle } from "../vehicles/contract";
import { mountEnvironment } from "../environments/lifecycle";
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
interface Props {
  room: Environment;
  vehicle: Vehicle;
  tier: Tier;
  reveal: boolean;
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
}: PreparedProps & { images: HTMLImageElement[] }) {
  const { gl, scene, invalidate } = useThree();
  const instance = useRef<RoomInstance | null>(null);
  useLayoutEffect(() => {
    const lighting = mountEnvironment({
      room,
      vehicle,
      tier,
      images,
      reflection,
      gl,
      scene,
    });
    instance.current = lighting;
    invalidate();
    return () => {
      instance.current = null;
      lighting.dispose();
    };
  }, [room, vehicle, tier, images, reflection, gl, scene, invalidate]);
  useFrame(({ camera }, dt) => instance.current?.frame?.(camera, dt, reveal));
  return null;
}
