import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Mesh, MeshStandardNodeMaterial, Vector3 } from 'three/webgpu';
import { attribute, fract, mix, normalView, positionViewDirection, saturate, time, uniform, vec3 } from 'three/tsl';
import type { Node } from './felt';
import { clamp, rng, smooth } from './math';

export type Shape = Float32Array;

/** A glowing line. Shapes are arrays of `count` points; the tube is rebuilt from their blend every frame. */
export class Thread {
  readonly mesh: Mesh;
  /** x, y, z and looseness (how much wind moves the point). */
  readonly points: Float32Array;
  /** Visible portion, 0 … 1. */
  head = 1;
  tail = 0;
  radius = 0.0082;
  /** Brightness; falters when something is wrong. */
  readonly uPower = uniform(1);
  private pos: Float32Array;
  private nor: Float32Array;
  private geometry = new BufferGeometry();
  private ring: Float32Array;

  constructor(readonly count: number, private sides = 7) {
    this.points = new Float32Array(count * 4);
    this.ring = new Float32Array((sides + 1) * 2);
    for (let j = 0; j <= sides; j++) this.ring.set([Math.cos((j / sides) * Math.PI * 2), Math.sin((j / sides) * Math.PI * 2)], j * 2);
    const n = count * (sides + 1);
    this.pos = new Float32Array(n * 3);
    this.nor = new Float32Array(n * 3);
    const st = new Float32Array(n * 2);
    const index = new Uint32Array((count - 1) * sides * 6);
    let k = 0;
    for (let i = 0; i < count; i++)
      for (let j = 0; j <= sides; j++) {
        st.set([i / 3, j / sides], (i * (sides + 1) + j) * 2);
        if (i < count - 1 && j < sides) {
          const a = i * (sides + 1) + j, b = a + sides + 1;
          index.set([a, a + 1, b, b, a + 1, b + 1], k);
          k += 6;
        }
      }
    const dyn = (a: Float32Array) => { const at = new BufferAttribute(a, 3); at.setUsage(DynamicDrawUsage); return at; };
    this.geometry.setAttribute('position', dyn(this.pos));
    this.geometry.setAttribute('normal', dyn(this.nor));
    this.geometry.setAttribute('st', new BufferAttribute(st, 2));
    this.geometry.setIndex(new BufferAttribute(index, 1));

    // A strand of light: hot in the middle, amber at the rim, with signals running along it.
    const m = new MeshStandardNodeMaterial({ color: '#2a0d04', roughness: 0.45 });
    const w: Node = attribute('st', 'vec2');
    const core: Node = saturate(normalView.dot(positionViewDirection));
    const run = (speed: number, every: number): Node => { const f: Node = fract(w.x.div(every).sub(time.mul(speed))); return f.pow(14).add(f.oneMinus().pow(40)); };
    const signal = run(0.42, 38).add(run(0.27, 61).mul(0.7));
    const body = mix(vec3(0.2, 0.018, 0.002), vec3(1.05, 0.36, 0.07), core.pow(2.4));
    m.emissiveNode = body.mul(0.92).add(vec3(1, 0.68, 0.36).mul(core.pow(3)).mul(signal.mul(3.4).add(0.34))).mul(this.uPower);
    this.mesh = new Mesh(this.geometry, m);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
  }

  /** Blends shape `a` into `b`; the change travels along the thread instead of happening everywhere at once. */
  blend(a: Shape, b: Shape, t: number, lag = 0.6) {
    const { count, points } = this;
    if (t <= 0) return void points.set(a);
    if (t >= 1) return void points.set(b);
    for (let i = 0; i < count; i++) {
      const u = i / (count - 1);
      const k = smooth(clamp(t * (1 + lag) - u * lag));
      const o = i * 4;
      for (let c = 0; c < 4; c++) points[o + c] = a[o + c]! + (b[o + c]! - a[o + c]!) * k;
    }
  }

  /** Wind plus a soft push away from the pointer ray. */
  stir(t: number, wind: number, ray: { origin: Vector3; direction: Vector3 }, push: number) {
    const p = this.points, { origin: o, direction: d } = ray;
    for (let i = 0; i < this.count; i++) {
      const k = i * 4, loose = p[k + 3]!;
      if (loose <= 0.001) continue;
      const ax = p[k]! - o.x, ay = p[k + 1]! - o.y, az = p[k + 2]! - o.z;
      const away = Math.sqrt(ax * ax + ay * ay + az * az);
      const s = i * 0.021, w = loose * wind * Math.min(1, away / 5);
      p[k] = p[k]! + Math.sin(t * 1.7 + s) * 0.05 * w;
      p[k + 1] = p[k + 1]! + Math.sin(t * 1.3 + s * 1.31 + 1) * 0.045 * w;
      p[k + 2] = p[k + 2]! + Math.cos(t * 1.5 + s * 0.83) * 0.05 * w;
      if (push > 0.001) {
        const x = p[k]! - o.x, y = p[k + 1]! - o.y, z = p[k + 2]! - o.z;
        const h = x * d.x + y * d.y + z * d.z;
        const ex = x - d.x * h, ey = y - d.y * h, ez = z - d.z * h;
        const l = Math.sqrt(ex * ex + ey * ey + ez * ez);
        const f = (push * loose * 0.16 * Math.exp((-l * l) / 0.035)) / (l + 0.05);
        p[k] = p[k]! + ex * f * 1.6; p[k + 1] = p[k + 1]! + ey * f * 1.6; p[k + 2] = p[k + 2]! + ez * f * 1.6;
      }
    }
  }

  at(u: number, out: Vector3) {
    const i = Math.round(clamp(u) * (this.count - 1)) * 4;
    return out.set(this.points[i]!, this.points[i + 1]!, this.points[i + 2]!);
  }

  /** Rebuilds the tube. Distant parts are drawn thicker so the line never breaks up. */
  update(eye: Vector3) {
    const { count, sides, points: p, pos, nor, ring } = this;
    let nx = 0, ny = 1, nz = 0;
    let v = 0;
    for (let i = 0; i < count; i++) {
      const a = Math.max(i - 1, 0) * 4, b = Math.min(i + 1, count - 1) * 4, o = i * 4;
      let tx = p[b]! - p[a]!, ty = p[b + 1]! - p[a + 1]!, tz = p[b + 2]! - p[a + 2]!;
      const l = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1;
      tx /= l; ty /= l; tz /= l;
      // Carry the frame along the curve so the twist never flips.
      const d = nx * tx + ny * ty + nz * tz;
      nx -= tx * d; ny -= ty * d; nz -= tz * d;
      let nl = Math.sqrt(nx * nx + ny * ny + nz * nz);
      if (nl < 1e-3) { nx = tz; ny = tx; nz = ty; nl = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; }
      nx /= nl; ny /= nl; nz /= nl;
      const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;
      const u = i / (count - 1);
      const qx = p[o]! - eye.x, qy = p[o + 1]! - eye.y, qz = p[o + 2]! - eye.z;
      const away = Math.sqrt(qx * qx + qy * qy + qz * qz);
      const r = this.radius * Math.max(1, away / 5.5) * clamp((this.head - u) * 90) * clamp((u - this.tail) * 90 + (this.tail <= 0 ? 1 : 0));
      for (let j = 0; j <= sides; j++) {
        const c = ring[j * 2]!, s = ring[j * 2 + 1]!;
        const x = nx * c + bx * s, y = ny * c + by * s, z = nz * c + bz * s;
        nor[v] = x; nor[v + 1] = y; nor[v + 2] = z;
        pos[v] = p[o]! + x * r; pos[v + 1] = p[o + 1]! + y * r; pos[v + 2] = p[o + 2]! + z * r;
        v += 3;
      }
    }
    this.geometry.attributes.position!.needsUpdate = true;
    this.geometry.attributes.normal!.needsUpdate = true;
  }
}

export type Point = [x: number, y: number, z: number, loose?: number];
export type Curve = (u: number) => Point;

/** Samples a curve into `out` (four values per point). */
export function sample(count: number, f: Curve, out: Shape = new Float32Array(count * 4)): Shape {
  for (let i = 0; i < count; i++) {
    const [x, y, z, w = 0] = f(i / (count - 1));
    const o = i * 4;
    out[o] = x; out[o + 1] = y; out[o + 2] = z; out[o + 3] = w;
  }
  return out;
}

/** Catmull-Rom through control points, evaluated by u. */
export function spline(pts: [number, number, number][], loose = 1): Curve {
  return (u) => {
    const f = clamp(u) * (pts.length - 1), i = Math.min(Math.floor(f), pts.length - 2), t = f - i;
    const p = (k: number) => pts[clamp(k, 0, pts.length - 1)]!;
    const [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
    const q = (k: 0 | 1 | 2) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t);
    return [q(0), q(1), q(2), loose];
  };
}

/** A knotted mess: a wandering path folded back into a ball. */
export function tangle(c: [number, number, number], r: number, turns: number, seed: number, loose = 0.6): Curve {
  const rand = rng(seed);
  const w = Array.from({ length: 9 }, () => [turns * (0.55 + rand()), rand() * 6.28, 0.5 + rand() * 0.6] as const);
  const axis = (u: number, k: number) => (Math.sin(u * w[k]![0] + w[k]![1]) * w[k]![2] + Math.sin(u * w[k + 3]![0] * 2.3 + w[k + 3]![1]) * 0.5 * w[k + 3]![2] + Math.sin(u * w[k + 6]![0] * 0.6 + w[k + 6]![1]) * 0.7);
  return (u) => {
    const x = axis(u, 0), y = axis(u, 1), z = axis(u, 2), l = Math.hypot(x, y, z) || 1;
    const k = (r * Math.pow(Math.min(l / 1.35, 1), 0.55)) / l;
    return [c[0] + x * k * 1.12, c[1] + y * k * 0.86, c[2] + z * k * 0.8, loose];
  };
}
