// Authoring only. Render the registered room with the same Three implementation
// as the showroom, then store the actual filtered mip levels as linear RGBA16F.
import {
  AgXToneMapping,
  DataTexture,
  DataUtils,
  HalfFloatType,
  ImageLoader,
  LinearSRGBColorSpace,
  RGBAFormat,
  Scene,
  WebGLRenderer,
} from "three";
import { KTX2Exporter } from "three/addons/exporters/KTX2Exporter.js";
import { read, write, KHR_SUPERCOMPRESSION_ZLIB } from "ktx-parse";
import { rooms } from "../../src/environments/catalog.ts";
import catalog from "../../src/vehicles/catalog.json";

export async function bake(id, tier) {
  const room = rooms.find((r) => r.id === id);
  if (!room) throw Error("Unknown environment");
  const quality = room.tiers[tier];
  const images = await Promise.all(
    quality.images.map((url) => new ImageLoader().loadAsync(url)),
  );
  const vehicle = await (await fetch(catalog[0].definition)).json();
  const gl = new WebGLRenderer({ antialias: true, alpha: false });
  gl.toneMapping = AgXToneMapping;
  const scene = new Scene();
  const instance = room.build({ room, vehicle, tier, gl, scene, images });
  const gpu = gl.getContext(),
    target = gpu.createFramebuffer();
  try {
    const probe = scene.environment;
    if (!probe?.isPMREMTexture)
      throw Error("Room did not generate a filtered cube");
    // The pinned PMREMGenerator can round a requested tier up to its minimum.
    const size = probe.mipmaps[0].width;
    const descriptor = new DataTexture(
      new Uint16Array(4),
      1,
      1,
      RGBAFormat,
      HalfFloatType,
    );
    descriptor.colorSpace = LinearSRGBColorSpace;
    const file = read(await new KTX2Exporter().parse(descriptor));
    Object.assign(file, {
      pixelWidth: size,
      pixelHeight: size,
      faceCount: 6,
      levelCount: probe.mipmaps.length,
      supercompressionScheme: KHR_SUPERCOMPRESSION_ZLIB,
      levels: [],
    });
    const texture = gl.properties.get(probe).__webglTexture;
    gpu.bindFramebuffer(gpu.FRAMEBUFFER, target);
    for (let level = 0; level < file.levelCount; level++) {
      const width = size >> level,
        faceWords = width * width * 4;
      const output = new Uint16Array(faceWords * 6);
      for (let face = 0; face < 6; face++) {
        // Three samples a file cube with an X reflection relative to a GPU cube.
        const sourceFace = face === 0 ? 1 : face === 1 ? 0 : face;
        gpu.framebufferTexture2D(
          gpu.FRAMEBUFFER,
          gpu.COLOR_ATTACHMENT0,
          gpu.TEXTURE_CUBE_MAP_POSITIVE_X + sourceFace,
          texture,
          level,
        );
        if (
          gpu.checkFramebufferStatus(gpu.FRAMEBUFFER) !==
          gpu.FRAMEBUFFER_COMPLETE
        )
          throw Error("Incomplete probe face");
        const nativeHalf =
          gpu.getParameter(gpu.IMPLEMENTATION_COLOR_READ_TYPE) ===
          gpu.HALF_FLOAT;
        const pixels = nativeHalf
          ? new Uint16Array(faceWords)
          : new Float32Array(faceWords);
        gpu.readPixels(
          0,
          0,
          width,
          width,
          gpu.RGBA,
          nativeHalf ? gpu.HALF_FLOAT : gpu.FLOAT,
          pixels,
        );
        if (gpu.getError() !== gpu.NO_ERROR)
          throw Error("Could not read HDR probe face");
        for (let y = 0; y < width; y++)
          for (let x = 0; x < width; x++)
            for (let c = 0; c < 4; c++) {
              const value = pixels[(y * width + width - 1 - x) * 4 + c];
              output[face * faceWords + (y * width + x) * 4 + c] = nativeHalf
                ? value
                : DataUtils.toHalfFloat(value);
            }
      }
      const stream = new Blob([output.buffer])
        .stream()
        .pipeThrough(new CompressionStream("deflate"));
      file.levels.push({
        levelData: new Uint8Array(await new Response(stream).arrayBuffer()),
        uncompressedByteLength: output.byteLength,
      });
    }
    const bytes = write(file);
    const url = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(new Blob([bytes]));
    });
    return url.slice(url.indexOf(",") + 1);
  } finally {
    gpu.bindFramebuffer(gpu.FRAMEBUFFER, null);
    gpu.deleteFramebuffer(target);
    instance.dispose();
    gl.dispose();
    gl.forceContextLoss();
  }
}
