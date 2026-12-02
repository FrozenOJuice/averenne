import { readFileSync } from "node:fs";
import {
  BoxGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  Vector3,
} from "three";
import { expect, it, vi } from "vitest";
import type { LoadedVehicle } from "../engine/asset";
import catalog from "../vehicles/catalog.json";
import { parseVehicle } from "../vehicles/contract";
import { mountRig } from "./rig";
import { initialInspection } from "./state";

it("composes parent-space offsets and restores materials, visibility and actuator rest poses", () => {
  const v = parseVehicle(
    JSON.parse(
      readFileSync(
        `public${catalog.find((entry) => entry.id === "sr1")?.definition}`,
        "utf8",
      ),
    ),
  );
  const scene = new Group(),
    nodes = new Map<string, Object3D>();
  for (const key of Object.keys(v.components)) {
    const n = new Group();
    nodes.set(key, n);
    scene.add(n);
  }
  const part = (id: string) => {
    const n = nodes.get(id);
    if (!n) throw Error(id);
    return n;
  };
  part("body").add(part("door_left"), part("headlights"));
  const mat = new MeshStandardMaterial({
    emissive: 0xffffff,
    emissiveIntensity: 2,
  });
  mat.name = "mat_lamp_emitter";
  const lamp = new Mesh(new BoxGeometry(), mat);
  part("headlights").add(lamp);
  const base = part("door_left").position.set(0.9, 0.52, 0.84).clone();
  const asset = {
    scene,
    nodes,
    motions: [],
    mixer: { update: vi.fn() },
  } as unknown as LoadedVehicle;
  const rig = mountRig(asset, v);
  let s = initialInspection();
  for (let i = 0; i < 20; i++) {
    rig.separate(0.5);
    rig.separate(1);
    expect(
      part("door_left")
        .getWorldPosition(new Vector3())
        .distanceTo(new Vector3(base.x + 0.8, base.y + 1.68 + 0.12, base.z)),
    ).toBeLessThan(1e-12);
    rig.separate(0);
    expect(part("door_left").getWorldPosition(new Vector3()).toArray()).toEqual(
      base.toArray(),
    );
  }
  s = {
    ...s,
    actions: { headlights: false, helm: true },
    selected: "body",
    xray: true,
  };
  rig.appearance(s, "", v.defaults);
  expect(lamp.material.opacity).toBeLessThan(0.2);
  expect(lamp.material.emissiveIntensity).toBe(0);
  const dispose = vi.spyOn(lamp.material, "dispose");
  rig.drive(s, 0.1, false);
  expect(part("helm").quaternion.z).not.toBe(0);
  rig.drive({ ...s, actions: {} }, 0.1, false);
  expect(part("helm").quaternion.z).toBe(0);
  rig.appearance({ ...s, selected: "chassis", isolated: true }, "", v.defaults);
  expect(lamp.visible).toBe(false);
  rig.dispose();
  expect(lamp.material).toBe(mat);
  expect(lamp.visible).toBe(true);
  expect(dispose).toHaveBeenCalledOnce();
  expect(part("door_left").parent).toBe(part("body"));
  lamp.geometry.dispose();
  mat.dispose();
});
