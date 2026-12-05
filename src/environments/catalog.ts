import { buildOverlook, buildPass } from "./pass";
import pass from "../showroom/swatches/pass.webp";
import { registerEnvironments, type Environment } from "./contract";
import { prepareRoom } from "./prepared";
import architecturalPlate from "../showroom/swatches/architectural-plate.webp";
import galleryPlate from "../showroom/swatches/gallery-plate.webp";
import coastalPlate from "../showroom/swatches/coastal-plate.webp";
import architecture from "../showroom/swatches/architectural.webp";
import gallery from "../showroom/swatches/gallery.webp";

import concrete from "../engine/room-assets/ashlar.webp";
import floor from "../engine/room-assets/veined-stone.webp";
import landscape from "../engine/room-assets/cape-hill.webp";
import compactLandscape from "../engine/room-assets/cape-hill-compact.webp";
import garden from "../engine/room-assets/pavilion-horizon.webp";
import compactGarden from "../engine/room-assets/pavilion-horizon-compact.webp";
import coast from "../engine/room-assets/coastal-horizon.webp";
import compactCoast from "../engine/room-assets/coastal-horizon-compact.webp";
import asphalt from "../engine/room-assets/road-surface.webp";
import pine from "../engine/room-assets/pine-spray.webp";
import cliff from "../engine/room-assets/cliff-strata.webp";
import compactReflection from "../engine/room-assets/pavilion-compact.ktx2?url";
import standardReflection from "../engine/room-assets/pavilion-standard.ktx2?url";

const base = {
  version: 3,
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
    version: 4,
    label: "Architectural",
    camera: { ...base.camera, maxDistance: 4.4 },
    preview: architecture,
    exhibitionPreview: architecturalPlate,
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
        images: [garden, floor, pine],
        reflectionMap: standardReflection,
      },
      compact: {
        ...base.tiers.compact,
        images: [compactGarden, floor, pine],
        reflectionMap: compactReflection,
      },
    },
    build: prepareRoom("arcade"),
  },
  {
    ...base,
    id: "gallery",
    version: 4,
    label: "Gallery",
    camera: { ...base.camera, maxDistance: 2.65 },
    preview: gallery,
    exhibitionPreview: galleryPlate,
    lighting: {
      sky: "#767979",
      key: "#fffcf5",
      power: 1.6,
      reflection: 1.0,
      exposure: 1.04,
    },
    shadows: { radius: 4.2, strength: 0.42 },
    tiers: {
      standard: { ...base.tiers.standard, images: [floor] },
      compact: { ...base.tiers.compact, images: [floor] },
    },
    build: prepareRoom("rotunda"),
  },
  {
    ...base,
    id: "blackbox",
    version: 5,
    label: "Coastal Overlook",
    camera: { ...base.camera, maxDistance: 4.4 },
    preview: coastalPlate,
    exhibitionPreview: coastalPlate,
    lighting: {
      sky: "#aec1d0",
      key: "#ffdfb3",
      power: 2.5,
      reflection: 1.04,
      exposure: 1.015,
    },
    shadows: { radius: 2.6, strength: 0.72 },
    tiers: {
      standard: {
        ...base.tiers.standard,
        images: [coast, asphalt, cliff, concrete, pine],
      },
      compact: {
        ...base.tiers.compact,
        images: [compactCoast, asphalt, cliff, concrete, pine],
      },
    },
    build: buildOverlook,
  },
  {
    ...base,
    version: 2,
    tiers: {
      standard: { ...base.tiers.standard, images: [landscape] },
      compact: { ...base.tiers.compact, images: [compactLandscape] },
    },
    id: "high_pass",
    fixture: true,
    label: "Cape Road",
    preview: pass,
    lighting: {
      sky: "#87adcb",
      key: "#ffe0b2",
      power: 2.4,
      reflection: 1.08,
      exposure: 1.0,
    },
    shadows: { strength: 0.81, radius: 2 },
    camera: { minDistance: 0.42, maxDistance: 2.6, polarLimit: 1.54 },
    build: buildPass,
  },
);
