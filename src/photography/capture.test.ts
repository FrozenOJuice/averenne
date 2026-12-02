import { afterEach, expect, it, vi } from "vitest";
import { PerspectiveCamera, Scene, Vector3, type WebGLRenderer } from "three";
import { capture } from "./capture";

afterEach(() => vi.unstubAllGlobals());

it("holds the whole focus plane still across aperture samples with a shifted framing", async () => {
  const camera = new PerspectiveCamera(31, 1.5, 0.05, 100);
  camera.position.set(4, 2.2, 5);
  const focus = new Vector3(0, 0.55, 0);
  camera.lookAt(focus);
  camera.setViewOffset(900, 600, -22, -16, 900, 600);
  camera.updateMatrixWorld();
  const right = new Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
  const edge = focus.clone().addScaledVector(right, 1.3);
  const background = focus.clone().lerp(camera.position, -0.7);
  const nearPixels: number[] = [];
  const render = vi.fn((_scene: Scene, lens: PerspectiveCamera) => {
    lens.updateMatrixWorld();
    for (const point of [focus, edge]) {
      const a = point.clone().project(camera),
        b = point.clone().project(lens);
      expect(b.x).toBeCloseTo(a.x, 10);
      expect(b.y).toBeCloseTo(a.y, 10);
    }
    nearPixels.push(background.clone().project(lens).x);
  });
  const gl = {
    getSize: () => ({ x: 900, y: 600 }),
    getPixelRatio: () => 1.5,
    setDrawingBufferSize: vi.fn(),
    render,
    domElement: {},
  };
  const output = {
    width: 0,
    height: 0,
    getContext: () => ({ drawImage: vi.fn() }),
    toBlob: (callback: (b: Blob) => void) => callback(new Blob(["image"])),
  };
  vi.stubGlobal("document", { createElement: () => output });
  await capture(
    gl as unknown as WebGLRenderer,
    new Scene(),
    camera,
    focus,
    true,
    2048,
  );
  expect([output.width, output.height]).toEqual([0, 0]);
  output.toBlob = () => {
    throw Error("Encoder unavailable");
  };
  await expect(
    capture(
      gl as unknown as WebGLRenderer,
      new Scene(),
      camera,
      focus,
      false,
      2048,
    ),
  ).rejects.toThrow("Encoder unavailable");
  expect([output.width, output.height]).toEqual([0, 0]);
  expect(new Set(nearPixels.slice(0, 12)).size).toBe(12);
  expect(render).toHaveBeenCalledTimes(15);
  expect(render.mock.lastCall?.[1]).toBe(camera);
  expect(gl.setDrawingBufferSize).toHaveBeenLastCalledWith(900, 600, 1.5);
});
