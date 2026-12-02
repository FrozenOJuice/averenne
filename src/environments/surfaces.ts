import {
  BufferGeometry,
  CanvasTexture,
  Float32BufferAttribute,
  RepeatWrapping,
  SRGBColorSpace,
} from "three";

// Ground and polish compress the aggregate into small, low-contrast flecks.
export function limestone() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("Stone texture canvas unavailable");
  const pixels = ctx.createImageData(256, 256);
  let seed = 3957;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  for (let i = 0; i < pixels.data.length; i += 4) {
    const base = 223 + random() * 15;
    pixels.data[i] = base;
    pixels.data[i + 1] = base - 1;
    pixels.data[i + 2] = base - 4;
    pixels.data[i + 3] = 255;
  }
  ctx.putImageData(pixels, 0, 0);
  for (let i = 0; i < 2400; i++) {
    const x = random() * 256,
      y = random() * 256;
    const r = 0.28 + random() ** 3 * 1.7;
    ctx.fillStyle =
      random() > 0.58 ? "rgba(109,105,96,0.32)" : "rgba(254,252,242,0.72)";
    ctx.beginPath();
    ctx.moveTo(x - r, y);
    ctx.lineTo(x, y - r * 0.64);
    ctx.lineTo(x + r * 1.4, y + r * 0.22);
    ctx.lineTo(x + r * 0.28, y + r * 0.71);
    ctx.closePath();
    ctx.fill();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  return texture;
}

// Backlit, curved opal-glass bays. The deep jamb and head return turn the wall wash
// away from the lens. The reveal and the interior face share a continuous section.
export function galleryBays() {
  const pos: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const sections = 64;
  for (const center of [-2.6, -0.4, 1.64]) {
    const start = pos.length / 3;
    for (let i = 0; i <= sections; i++) {
      const u = i / sections,
        a = center + (u - 0.5) * 1.28;
      const edge = Math.min(1, Math.min(u, 1 - u) * 13);
      const jamb = 1 - edge;
      const grazing = (0.5 + 0.5 * Math.cos(4.3 * (u - 0.24))) ** 2;
      // Each bay has four glass leaves. Recess the three joints so that the
      // divisions show up in both the camera view and the reflection probe.
      const joint = i > 0 && i < sections && i % 16 === 0;
      const leaf = 0.5 + 0.5 * Math.cos(u * Math.PI * 8);

      // Radiance in scene-linear units. A soft vertical gradient runs into a recessed brass sill.
      for (const [r, y, l] of [
        [10.54, 0.14, 0.18],
        [10.72, 0.2, 0.43],
        [10.74, 0.36, 0.76],
        [10.74, 1.12, 0.65],
        [10.74, 2.05, 0.63],
        [10.74, 2.39, 0.93],
        [10.74, 2.52, 1.52],
        [10.51, 2.61, 0.24],
      ] as const) {
        const radius = r - jamb * 0.25 - (joint ? 0.055 : 0);
        const value =
          l *
          (0.55 + 0.42 * grazing + 0.06 * leaf) *
          (0.56 + 0.44 * edge) *
          (joint ? 0.8 : 1.0);
        pos.push(radius * Math.sin(a), y, radius * Math.cos(a));
        colors.push(value * 1.06, value * 0.98, value * 0.84);
      }
    }
    for (let i = 0; i < sections; i++)
      for (let j = 0; j < 7; j++) {
        const k = start + i * 8 + j;
        indices.push(k, k + 1, k + 8, k + 8, k + 1, k + 9);
      }
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  return geo;
}
