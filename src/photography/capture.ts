import {
  type PerspectiveCamera,
  Vector2,
  Vector3,
  type Scene,
  type WebGLRenderer,
} from "three";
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
export async function capture(
  gl: WebGLRenderer,
  scene: Scene,
  cam: PerspectiveCamera,
  focus: Vector3,
  shallow: boolean,
  edge: number,
) {
  const size = gl.getSize(new Vector2()),
    ratio = gl.getPixelRatio();
  const scale = edge / Math.max(size.x, size.y),
    w = Math.max(1, Math.round(size.x * scale)),
    h = Math.max(1, Math.round(size.y * scale));
  const out = document.createElement("canvas");
  out.width = w;
  out.height = h;
  const ctx = out.getContext("2d");
  if (!ctx) throw Error("Image export unavailable.");
  const lens = cam.clone(),
    samples = shallow ? 12 : 1;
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
          lens.projectionMatrix.copy(cam.projectionMatrix);
          const projection = lens.projectionMatrix.elements;
          projection[8] -= (projection[0] * r * Math.cos(a)) / focusDepth;
          projection[9] -= (projection[5] * r * Math.sin(a)) / focusDepth;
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

  still(shallow: boolean, edge: number): Promise<Blob>;
}
export interface StudioCamera {
  access: import("react").RefObject<CameraAccess | null>;
  photo: Photo | null;
  fittedLens: ((mm: number) => void) | undefined;
  restored: import("../builds/records").OrbitPose | null;
}
