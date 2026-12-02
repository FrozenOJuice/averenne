import { registerEnvironments, type Environment } from "./contract";
import { prepareRoom } from "./prepared";
import architecture from "../showroom/swatches/architectural.webp";
import gallery from "../showroom/swatches/gallery.webp";
import blackbox from "../showroom/swatches/blackbox.webp";
import concrete from "../engine/room-assets/board-cast.webp";
import floor from "../engine/room-assets/honed-slab.webp";
import landscape from "../engine/room-assets/cape-hill.webp";
import compactLandscape from "../engine/room-assets/cape-hill-compact.webp";

const base = {
  version: 1,
  camera: { minDistance: 0.4, maxDistance: 2.2, polarLimit: Math.PI * 0.494 },
  placement: { referenceLength: 4.6, referenceDistance: 9 },
  shadows: { radius: 3, strength: 0.89 },
  tiers: {
    standard: { images: [], reflectionSize: 256, shadowSize: 2048 },
    compact: { images: [], reflectionSize: 128, shadowSize: 1024 },
  },
} satisfies Partial<Environment>;
export const rooms = registerEnvironments(
  {
    ...base,
    id: "pavilion",
    label: "Architectural",
    preview: architecture,
    lighting: {
      sky: "#b7c6cd",
      key: "#ffebcf",
      power: 2.75,
      reflection: 0.9,
      exposure: 1,
    },
    shadows: { radius: 3.4, strength: 0.78 },
    tiers: {
      standard: {
        ...base.tiers.standard,
        images: [landscape, concrete, floor],
      },
      compact: {
        ...base.tiers.compact,
        images: [compactLandscape, concrete, floor],
      },
    },
    build: prepareRoom("arcade"),
  },
  {
    ...base,
    id: "gallery",
    label: "Gallery",
    preview: gallery,
    lighting: {
      sky: "#bebcb5",
      key: "#fffaf3",
      power: 1.15,
      reflection: 0.88,
      exposure: 1,
    },
    build: prepareRoom("rotunda"),
  },
  {
    ...base,
    id: "blackbox",
    label: "Blackbox",
    preview: blackbox,
    lighting: {
      sky: "#06070a",
      key: "#d8e3fa",
      power: 0.44,
      reflection: 1.04,
      exposure: 1,
    },
    build: prepareRoom("sweep"),
  },
);
