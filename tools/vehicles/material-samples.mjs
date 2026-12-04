// Bake neutral lighting for the small CSS material previews.
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const size = 160;
const directory = new URL("../../src/showroom/swatches/", import.meta.url);

function softbox(
  longitude,
  latitude,
  azimuth,
  elevation,
  width,
  height,
  power,
) {
  return Math.exp(
    -(((longitude - azimuth) / width) ** power) -
      ((latitude - elevation) / height) ** power,
  );
}

for (const finish of ["soft", "polished"]) {
  const pixels = Buffer.alloc(size * size * 3);
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      // Sample the reflected view direction on the front hemisphere.
      const x = (2 * (column + 0.5)) / size - 1;
      const y = 1 - (2 * (row + 0.5)) / size;
      const z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
      const longitude = Math.atan2(2 * x * z, 2 * z * z - 1);
      const latitude = Math.asin(Math.min(1, Math.max(-1, 2 * y * z)));
      const diffuse = Math.max(0, -0.45 * x + 0.68 * y + 0.5 * z);
      const floor =
        1 / (1 + Math.exp(16 * (latitude + 0.14 * Math.sin(longitude) + 0.13)));
      const reflections =
        66 * softbox(longitude, latitude, -0.83, 0.96, 0.64, 0.21, 4) +
        88 * softbox(longitude, latitude, -0.95, 0.91, 0.23, 0.14, 2) +
        42 * softbox(longitude, latitude, 1.9, 0.35, 0.21, 0.8, 4);
      const light =
        finish === "soft"
          ? 78 + 76 * diffuse + reflections * 0.12
          : 67 +
            43 * diffuse +
            34 * (1 - floor) +
            reflections +
            37 * (1 - z) ** 4;
      const start = 3 * (row * size + column);
      pixels.fill(Math.round(Math.min(255, light)), start, start + 3);
    }
  }
  const file = new URL(`${finish}-sample.webp`, directory);
  await sharp(pixels, { raw: { width: size, height: size, channels: 3 } })
    .webp({ quality: 94 })
    .toFile(fileURLToPath(file));
}
