import { useRef, useLayoutEffect } from "react";
import { useThree, useLoader, useFrame } from "@react-three/fiber";
import { ImageLoader } from "three";
import type { Environment, RoomInstance } from "../environments/contract";
import type { Tier, Vehicle } from "../vehicles/contract";
import { mountEnvironment } from "../environments/lifecycle";

export function preloadRoom(room: Environment, tier: Tier) {
  if (room.tiers[tier].images.length)
    useLoader.preload(ImageLoader, room.tiers[tier].images);
}
export function clearRoomLoad(room: Environment, tier: Tier) {
  useLoader.clear(ImageLoader, room.tiers[tier].images);
}
interface Props {
  room: Environment;
  vehicle: Vehicle;
  tier: Tier;
  reveal: boolean;
}
const noImages: HTMLImageElement[] = [];
export function ShowroomRoom(props: Props) {
  return props.room.tiers[props.tier].images.length ? (
    <RoomWithImages {...props} />
  ) : (
    <Room {...props} images={noImages} />
  );
}
function RoomWithImages(props: Props) {
  const images = useLoader(ImageLoader, props.room.tiers[props.tier].images);
  return <Room {...props} images={images} />;
}
function Room({
  room,
  vehicle,
  tier,
  reveal,
  images,
}: Props & { images: HTMLImageElement[] }) {
  const { gl, scene, invalidate } = useThree();
  const instance = useRef<RoomInstance | null>(null);
  useLayoutEffect(() => {
    const lighting = mountEnvironment({
      room,
      vehicle,
      tier,
      images,
      gl,
      scene,
    });
    instance.current = lighting;
    invalidate();
    return () => {
      instance.current = null;
      lighting.dispose();
    };
  }, [room, vehicle, tier, images, gl, scene, invalidate]);
  useFrame(({ camera }, dt) => instance.current?.frame?.(camera, dt, reveal));
  return null;
}
