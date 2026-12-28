import { BufferAttribute, BufferGeometry } from 'three/webgpu';
import { lerp } from './math';

export type V3 = readonly [number, number, number];
export type Sdf = (x: number, y: number, z: number) => number;

export const sphere = (c: V3, r: number): Sdf => (x, y, z) => Math.hypot(x - c[0], y - c[1], z - c[2]) - r;

/** Approximate ellipsoid distance, good enough for meshing. */
export const ellipsoid = (c: V3, r: V3): Sdf => (x, y, z) => {
  const px = x - c[0], py = y - c[1], pz = z - c[2];
  const k0 = Math.hypot(px / r[0], py / r[1], pz / r[2]);
  const k1 = Math.hypot(px / (r[0] * r[0]), py / (r[1] * r[1]), pz / (r[2] * r[2]));
  return k1 < 1e-6 ? -Math.min(r[0], r[1], r[2]) : (k0 * (k0 - 1)) / k1;
};

/** Capsule whose radius changes from `ra` to `rb`. */
export const capsule = (a: V3, b: V3, ra: number, rb = ra): Sdf => {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const len2 = dx * dx + dy * dy + dz * dz || 1e-9;
  return (x, y, z) => {
    const h = Math.min(Math.max(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / len2, 0), 1);
    return Math.hypot(x - a[0] - dx * h, y - a[1] - dy * h, z - a[2] - dz * h) - lerp(ra, rb, h);
  };
};

export const roundBox = (c: V3, half: V3, r: number): Sdf => (x, y, z) => {
  const qx = Math.abs(x - c[0]) - half[0] + r;
  const qy = Math.abs(y - c[1]) - half[1] + r;
  const qz = Math.abs(z - c[2]) - half[2] + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r;
};

const smin = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - (h * h * k) / 4;
};
export const blend = (k: number, ...parts: Sdf[]): Sdf => (x, y, z) => {
  let d = parts[0]!(x, y, z);
  for (let i = 1; i < parts.length; i++) d = smin(d, parts[i]!(x, y, z), k);
  return d;
};
export const carve = (base: Sdf, cut: Sdf, k = 0.01): Sdf => (x, y, z) => -smin(-base(x, y, z), cut(x, y, z), k);

/** Surface-nets mesher: turns a distance field into a smooth indexed geometry. */
export function mesh(sdf: Sdf, min: V3, max: V3, cell: number): BufferGeometry {
  const nx = Math.ceil((max[0] - min[0]) / cell) + 1;
  const ny = Math.ceil((max[1] - min[1]) / cell) + 1;
  const nz = Math.ceil((max[2] - min[2]) / cell) + 1;
  const field = new Float32Array(nx * ny * nz);
  const id = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  // Most of the box is empty: one look at the middle of a 4³ block tells whether the surface can be near.
  const B = 4, reach = Math.hypot(B, B, B) * 0.5 * cell * 1.9;
  for (let bk = 0; bk < nz; bk += B)
    for (let bj = 0; bj < ny; bj += B)
      for (let bi = 0; bi < nx; bi += B) {
        const mid = sdf(min[0] + (bi + 1.5) * cell, min[1] + (bj + 1.5) * cell, min[2] + (bk + 1.5) * cell);
        const far = Math.abs(mid) > reach;
        for (let k = bk; k < Math.min(bk + B, nz); k++)
          for (let j = bj; j < Math.min(bj + B, ny); j++)
            for (let i = bi; i < Math.min(bi + B, nx); i++) field[id(i, j, k)] = far ? mid : sdf(min[0] + i * cell, min[1] + j * cell, min[2] + k * cell);
      }

  const vert = new Int32Array(nx * ny * nz).fill(-1);
  const pos: number[] = [];
  const nor: number[] = [];
  const e = cell * 0.5;
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        let n = 0, sx = 0, sy = 0, sz = 0;
        const corner = (c: number) => field[id(i + (c & 1), j + ((c >> 1) & 1), k + ((c >> 2) & 1))]!;
        for (let c = 0; c < 8; c++)
          for (let axis = 1; axis < 8; axis <<= 1) {
            if (c & axis) continue;
            const a = corner(c), b = corner(c | axis);
            if (a < 0 === b < 0) continue;
            const t = a / (a - b);
            sx += (c & 1) + (axis === 1 ? t : 0);
            sy += ((c >> 1) & 1) + (axis === 2 ? t : 0);
            sz += ((c >> 2) & 1) + (axis === 4 ? t : 0);
            n++;
          }
        if (!n) continue;
        const x = min[0] + (i + sx / n) * cell, y = min[1] + (j + sy / n) * cell, z = min[2] + (k + sz / n) * cell;
        vert[id(i, j, k)] = pos.length / 3;
        pos.push(x, y, z);
        const gx = sdf(x + e, y, z) - sdf(x - e, y, z);
        const gy = sdf(x, y + e, z) - sdf(x, y - e, z);
        const gz = sdf(x, y, z + e) - sdf(x, y, z - e);
        const l = Math.hypot(gx, gy, gz) || 1;
        nor.push(gx / l, gy / l, gz / l);
      }

  const index: number[] = [];
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) index.push(a, c, b, a, d, c);
    else index.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const s = field[id(i, j, k)]! < 0;
        if (s !== field[id(i + 1, j, k)]! < 0)
          quad(vert[id(i, j - 1, k - 1)]!, vert[id(i, j, k - 1)]!, vert[id(i, j, k)]!, vert[id(i, j - 1, k)]!, !s);
        if (s !== field[id(i, j + 1, k)]! < 0)
          quad(vert[id(i - 1, j, k - 1)]!, vert[id(i - 1, j, k)]!, vert[id(i, j, k)]!, vert[id(i, j, k - 1)]!, !s);
        if (s !== field[id(i, j, k + 1)]! < 0)
          quad(vert[id(i - 1, j - 1, k)]!, vert[id(i, j - 1, k)]!, vert[id(i, j, k)]!, vert[id(i - 1, j, k)]!, !s);
      }

  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  g.setIndex(pos.length / 3 > 65535 ? new BufferAttribute(new Uint32Array(index), 1) : new BufferAttribute(new Uint16Array(index), 1));
  return g;
}
