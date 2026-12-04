import { BufferGeometry, Float32BufferAttribute } from "three";

// Backlit, curved opal-glass bays. The deep jamb and head return turn the wall wash
// away from the lens. The reveal and the interior face share a continuous section.
export function galleryBays() {
  const pos: number[] = [],
    colors: number[] = [],
    uv: number[] = [],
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
        uv.push(u * 3.4, y / 3.2);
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
  geo.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  return geo;
}
