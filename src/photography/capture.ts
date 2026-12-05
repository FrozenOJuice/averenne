import {
  Matrix4,
  type PerspectiveCamera,
  Vector2,
  Vector3,
  type Scene,
  type WebGLRenderer,
} from "three";
import type { RefObject } from "react";
export type Photo = {
  lens: number | null;
  ev: number;
  reflection: number;
  aperture: boolean;
};
export const neutral: Photo = {
  lens: null,
  ev: 0,
  reflection: 1,
  aperture: false,
};
export type CaptureFrame = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export function captureWindow(
  frame: HTMLElement,
  viewport: HTMLElement,
): CaptureFrame | undefined {
  const rect = frame.getBoundingClientRect();
  const view = viewport.getBoundingClientRect();
  if (!rect.width || !rect.height || !view.width || !view.height) return;
  return {
    x: (rect.left - view.left) / view.width,
    y: (rect.top - view.top) / view.height,
    width: rect.width / view.width,
    height: rect.height / view.height,
  };
}
export async function capture(
  gl: WebGLRenderer,
  scene: Scene,
  cam: PerspectiveCamera,
  focus: Vector3,
  shallow: boolean,
  edge: number,
  frame?: CaptureFrame,
) {
  const size = gl.getSize(new Vector2()),
    ratio = gl.getPixelRatio();
  const width = size.x * (frame?.width ?? 1),
    height = size.y * (frame?.height ?? 1),
    scale = edge / Math.max(width, height),
    w = Math.max(1, Math.round(width * scale)),
    h = Math.max(1, Math.round(height * scale));
  const out = document.createElement("canvas");
  out.width = w;
  out.height = h;
  const ctx = out.getContext("2d");
  if (!ctx) throw Error("Image export unavailable.");
  const lens = cam.clone(),
    samples = shallow ? 12 : 1;
  const projection = cam.projectionMatrix.clone();
  if (frame) {
    // Reproject the visible viewfinder rectangle to fill the output buffer.
    const { x, y, width, height } = frame;
    const centerX = 2 * x + width - 1;
    const centerY = 1 - 2 * y - height;
    projection.premultiply(
      new Matrix4().set(
        1 / width,
        0,
        0,
        -centerX / width,
        0,
        1 / height,
        0,
        -centerY / height,
        0,
        0,
        1,
        0,
        0,
        0,
        0,
        1,
      ),
    );
  }
  lens.projectionMatrix.copy(projection);
  lens.projectionMatrixInverse.copy(projection).invert();
  const right = new Vector3(1, 0, 0).applyQuaternion(cam.quaternion),
    up = new Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
  const focusDepth = Math.max(cam.near, -cam.worldToLocal(focus.clone()).z);
  const radius = focusDepth * 0.008;
  try {
    try {
      gl.setDrawingBufferSize(w, h, 1);
      for (let i = 0; i < samples; i++) {
        if (shallow) {
          const a = i * 2.39996,
            r = radius * Math.sqrt((i + 0.5) / samples);
          lens.position
            .copy(cam.position)
            .addScaledVector(right, r * Math.cos(a))
            .addScaledVector(up, r * Math.sin(a));
          // Parallel lens samples meet at the focus plane. Toe-in would shear a
          // focused door or wheel sideways at the edges of a wide photograph.
          lens.projectionMatrix.copy(projection);
          const shifted = lens.projectionMatrix.elements;
          shifted[8] -= (shifted[0] * r * Math.cos(a)) / focusDepth;
          shifted[9] -= (shifted[5] * r * Math.sin(a)) / focusDepth;
          lens.projectionMatrixInverse.copy(lens.projectionMatrix).invert();
        }
        gl.render(scene, lens);
        ctx.globalAlpha = 1 / (i + 1);
        ctx.drawImage(gl.domElement, 0, 0, w, h);
      }
    } finally {
      gl.setDrawingBufferSize(size.x, size.y, ratio);
      gl.render(scene, cam);
    }
    return await new Promise<Blob>((resolve, reject) =>
      out.toBlob(
        (b) => (b ? resolve(b) : reject(Error("Image encoding failed."))),
        "image/jpeg",
        0.96,
      ),
    );
  } finally {
    // Release the large 2D backing store after encoding, including failed exports.
    out.width = out.height = 0;
  }
}
export interface CameraAccess {
  orbit(): import("../builds/records").OrbitPose;
  inspectionView(): {
    preset: import("../vehicles/contract").View | null;
    moving: boolean;
    inside: boolean;
  };

  holdFrame?(
    canvas: HTMLCanvasElement,
    previousOpacity: number,
    roomChange: boolean,
    maskProgress: number | null,
  ): boolean;

  still(shallow: boolean, edge: number, frame?: CaptureFrame): Promise<Blob>;
}
export interface StudioCamera {
  access: RefObject<CameraAccess | null>;
  photo: Photo | null;
  viewfinder?: RefObject<HTMLDivElement | null> | undefined;
  fitViewfinder?: boolean;
  followFraming?: boolean;
  lens?: number | null;
  limitedLens?: (mm: number) => void;
  lensRange?: (range: [number, number]) => void;
  fittedLens: ((mm: number) => void) | undefined;
  restored: import("../builds/records").OrbitPose | null;
}
