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
  version: 2,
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
      sky: "#829aa7",
      key: "#ffead0",
      power: 3.15,
      reflection: 0.98,
      exposure: 1.035,
    },
    shadows: { radius: 2.2, strength: 0.87 },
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
      sky: "#767979",
      key: "#fffcf5",
      power: 1.6,
      reflection: 1.0,
      exposure: 1.04,
    },
    shadows: { radius: 4.2, strength: 0.42 },
    build: prepareRoom("rotunda"),
  },
  {
    ...base,
    id: "blackbox",
    label: "Blackbox",
    preview: blackbox,
    lighting: {
      sky: "#141921",
      key: "#e6eef8",
      power: 0.72,
      reflection: 1.12,
      exposure: 1.015,
    },
    shadows: { radius: 4.8, strength: 0.32 },
    build: prepareRoom("sweep"),
  },
);
