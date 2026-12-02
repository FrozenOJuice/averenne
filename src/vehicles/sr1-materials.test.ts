import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import { expect, it } from "vitest";

it.each(["standard", "compact"])(
  "preserves the seat dyes and independently coloured surfaces in the %s SR1 export",
  async (tier) => {
    await MeshoptDecoder.ready;
    const doc = await new NodeIO()
      .registerExtensions(ALL_EXTENSIONS)
      .registerDependencies({ "meshopt.decoder": MeshoptDecoder })
      .read(`public/models/sr1/1.4.0/${tier}.glb`);
    const nodes = doc.getRoot().listNodes();
    for (const group of [
      "seat_touring",
      "seat_club",
      "door_left",
      "door_right",
      "cockpit",
    ]) {
      const mesh = nodes
        .find((n) => n.getName() === `${group}_surfaces`)
        ?.getMesh();
      if (!mesh) throw Error(`Missing ${group}`);
      for (const part of mesh.listPrimitives()) {
        const colors = part.getAttribute("COLOR_0");
        const hasInsert =
          group.startsWith("seat_") &&
          part.getMaterial()?.getName() === "mat_seat_upholstery";
        if (hasInsert) {
          if (!colors) throw Error(`Missing upholstery dye in ${group}`);
          expect(colors.getMin([])[0]).toBeCloseTo(
            group === "seat_club" ? 0.58 : 0.79,
            2,
          );
          expect(colors.getMax([]).slice(0, 3)).toEqual([1, 1, 1]);
        } else if (colors) {
          // A black default from Blender's mesh join would cancel the user's swatch.
          expect(colors.getMin([]).slice(0, 3)).toEqual([1, 1, 1]);
          expect(colors.getMax([]).slice(0, 3)).toEqual([1, 1, 1]);
        }
      }
    }
  },
);
