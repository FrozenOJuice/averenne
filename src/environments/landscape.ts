// Seeded coastal pines. Branches and needle sprays share one indexed mesh per grove.
import { BufferGeometry, Color, Float32BufferAttribute, Vector3 } from "three";

export function pineGrove(
  positions: readonly (readonly [number, number, number, number])[],
  coastal = false,
) {
  const uv: number[] = [],
    vertices: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  let seed = 9321;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const vertex = (point: Vector3, color: Color, u = 0.966, v = 0.025) => {
    uv.push(u, v);
    vertices.push(point.x, point.y, point.z);
    colors.push(color.r, color.g, color.b);
    return vertices.length / 3 - 1;
  };
  const wood = new Color("#695342");
  function limb(a: Vector3, b: Vector3, ra: number, rb: number) {
    const axis = b.clone().sub(a).normalize();
    const u = new Vector3(0, 0, 1).cross(axis).normalize(),
      v = axis.clone().cross(u);
    const start = vertices.length / 3;
    for (const [p, r] of [
      [a, ra],
      [b, rb],
    ] as const)
      for (let k = 0; k < 6; k++) {
        const angle = (k * Math.PI) / 3;
        vertex(
          p
            .clone()
            .addScaledVector(u, r * Math.cos(angle))
            .addScaledVector(v, r * Math.sin(angle)),
          wood,
        );
      }
    for (let k = 0; k < 6; k++) {
      const i = start + k,
        j = start + ((k + 1) % 6);
      indices.push(i, j, j + 6, i, j + 6, i + 6);
    }
  }
  for (const [x, y, z, h] of positions) {
    const base = new Vector3(x, y, z),
      top = base.clone().add(new Vector3(h * 0.09, h, -h * 0.04));
    if (coastal) {
      const shoulder = base.clone().lerp(top, 0.47);
      shoulder.x -= h * 0.037;
      shoulder.z += h * 0.026;
      limb(base, shoulder, h * 0.031, h * 0.017);
      limb(shoulder, top, h * 0.017, h * 0.003);
    } else limb(base, top, h * 0.043, h * 0.008);
    const rotation = random() * Math.PI * 2;
    const limbs = coastal && h < 2 ? 14 : 30;
    for (let i = 0; i < limbs; i++) {
      const t = (i + 0.5) / limbs,
        angle = i * 2.39996 + rotation + random() * 0.2;
      const start = base.clone().lerp(top, (coastal ? 0.27 : 0.36) + t * 0.61);
      if (coastal) {
        start.x -= h * 0.037 * Math.sin(Math.PI * t);
        start.z += h * 0.026 * Math.sin(Math.PI * t);
      }
      const reach =
        h * (0.3 * (1 - t) ** 0.55 + 0.035) * (0.65 + random() * 0.55);
      const tip = start
        .clone()
        .add(
          new Vector3(
            Math.cos(angle) * reach,
            reach * (coastal ? 0.16 + 0.5 * t : 0.45),
            Math.sin(angle) * reach,
          ),
        );
      limb(start, tip, h * (0.013 - 0.007 * t), h * 0.004);
      const sprays = coastal ? (h < 2 ? 18 : 42) : 48;
      for (let j = 0; j < sprays; j++) {
        const az = angle + (random() - 0.5) * 2.9,
          fraction = 0.32 + 0.68 * random();
        const p = start.clone().lerp(tip, fraction);
        const spread = (random() - 0.5) * reach * 0.78;
        p.x -= Math.sin(angle) * spread;
        p.z += Math.cos(angle) * spread;
        const size = h * (0.073 + 0.068 * random()) * (coastal ? 0.78 : 1);
        const axis = new Vector3(
          Math.cos(az),
          0.26 + random() * 0.7,
          Math.sin(az),
        )
          .normalize()
          .multiplyScalar(size);
        const across = new Vector3(
          -Math.sin(az),
          0.43 * (random() - 0.5),
          Math.cos(az),
        ).multiplyScalar(size * 0.34);
        const tint = new Color().setScalar(0.69 + 0.28 * random());
        if (coastal) {
          tint.r *= 0.9 - t * 0.08;
          tint.g *= 1.03;
          tint.b *= 0.98 + t * 0.16;
        }
        const a = vertex(p.clone().sub(across), tint, 0, 0.046);
        vertex(p.clone().add(across), tint, 0.89, 0.046);
        vertex(p.clone().add(axis).sub(across), tint, 0, 0.985);
        vertex(p.clone().add(axis).add(across), tint, 0.89, 0.985);
        indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
      }
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  geo.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geo.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export const roadBend = (z: number) => 0.00019 * z * z * z + 0.004 * z * z;
export function vergeHeight(offset: number, z: number) {
  const d = Math.max(0, Math.abs(offset) - 5.3);
  const crag =
    Math.sin(z * 0.51 + d * 0.91) * 0.3 +
    Math.sin(z * 0.17 - d * 0.47) * 0.6 +
    Math.sin(z * 0.085 + d * 0.13) * 0.9;
  const height =
    offset > 0
      ? Math.min(13, d * 0.72) *
        (0.78 + 0.29 * Math.sin(z * 0.091) + 0.12 * Math.sin(d * 0.39))
      : -Math.min(15, d * 0.4);
  return -0.11 + height + crag * Math.min(1, d / 4);
}
export function roadside(side: number) {
  const vertices: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const rows = 128,
    cols = 44;
  for (let j = 0; j <= rows; j++) {
    const z = -56 + (j * 112) / rows;
    for (let i = 0; i <= cols; i++) {
      const offset = side * (5.26 + (i / cols) ** 1.35 * 47);
      const x = roadBend(z) + offset,
        y = vergeHeight(offset, z);
      vertices.push(x, y, z);
      uv.push((x + y * 0.6) / 4, z / 4);
      if (i < cols && j < rows) {
        const a = j * (cols + 1) + i,
          b = a + cols + 1;
        if (side > 0) indices.push(a, b, a + 1, a + 1, b, b + 1);
        else indices.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  geo.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
