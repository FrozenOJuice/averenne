import {
  read,
  KHR_SUPERCOMPRESSION_ZLIB,
  VK_FORMAT_R16G16B16A16_SFLOAT,
} from "ktx-parse";
import {
  CompressedCubeTexture,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  LinearSRGBColorSpace,
  Loader,
  type Texture,
} from "three";

export type PreparedReflection = () => Texture;

async function loadReflection(url: string): Promise<PreparedReflection> {
  const response = await fetch(url);
  if (!response.ok)
    throw Error(`Reflection request failed (HTTP ${response.status}).`);
  const cube = read(new Uint8Array(await response.arrayBuffer()));
  const size = cube.pixelWidth;
  if (
    cube.vkFormat !== VK_FORMAT_R16G16B16A16_SFLOAT ||
    cube.supercompressionScheme !== KHR_SUPERCOMPRESSION_ZLIB ||
    cube.faceCount !== 6 ||
    cube.layerCount !== 0 ||
    cube.pixelDepth !== 0 ||
    cube.typeSize !== 2 ||
    size !== cube.pixelHeight ||
    size < 8 ||
    size > 1024 ||
    (size & (size - 1)) !== 0 ||
    cube.levelCount !== Math.log2(size) - 2
  )
    throw Error(
      "Expected a linear RGBA16F reflection cube filtered down to 8 px.",
    );
  const levels = await Promise.all(
    cube.levels.map(async (level, index) => {
      const width = size >> index,
        bytes = width * width * 8 * 6;
      if (level.uncompressedByteLength !== bytes)
        throw Error("Invalid reflection mip dimensions.");
      const stream = new Blob([new Uint8Array(level.levelData)])
        .stream()
        .pipeThrough(new DecompressionStream("deflate"));
      const data = new Uint16Array(await new Response(stream).arrayBuffer());
      if (data.byteLength !== bytes) throw Error("Incomplete reflection data.");
      return { width, data };
    }),
  );
  const faces = Array.from({ length: 6 }, (_, face) => ({
    width: size,
    height: size,
    mipmaps: levels.map(({ width, data }) => {
      const stride = width * width * 4;
      return {
        width,
        height: width,
        data: data.subarray(face * stride, (face + 1) * stride),
      };
    }),
  }));
  // Share decoded pixels across revisits, but each mounted room owns its GPU texture.
  return () => {
    const texture = new CompressedCubeTexture(faces, undefined, HalfFloatType);
    texture.colorSpace = LinearSRGBColorSpace;
    texture.minFilter = LinearMipmapLinearFilter;
    texture.magFilter = LinearFilter;
    texture.isPMREMTexture = true;
    texture.needsUpdate = true;
    return texture;
  };
}
export class ReflectionLoader extends Loader<PreparedReflection> {
  load(
    url: string,
    onLoad: (result: PreparedReflection) => void,
    _progress?: (event: ProgressEvent) => void,
    onError?: (error: unknown) => void,
  ) {
    void loadReflection(url).then(onLoad, onError);
  }
}
