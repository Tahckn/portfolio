export const clamp = (v: number, lo = 0, hi = 1) => Math.min(Math.max(v, lo), hi);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (t: number) => {
  const c = clamp(t);
  return c * c * (3 - 2 * c);
};
/** 0 before `a`, 1 after `b`, smooth in between. */
export const ramp = (v: number, a: number, b: number) => smooth((v - a) / (b - a));
/** 1 inside [a, b] with soft edges of width `e`. */
export const pulse = (v: number, a: number, b: number, e = 0.25) => ramp(v, a - e, a) * (1 - ramp(v, b, b + e));
/** Frame-rate independent damping. */
export const damp = (from: number, to: number, lambda: number, dt: number) => lerp(from, to, 1 - Math.exp(-lambda * dt));

/** Deterministic random, so the world looks the same on every visit. */
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Cheap smooth pseudo-noise in [-1, 1]. */
export const wobble = (t: number, seed = 0) =>
  (Math.sin(t * 1.13 + seed * 7.1) + Math.sin(t * 2.17 + seed * 3.7) * 0.6 + Math.sin(t * 3.91 + seed * 1.3) * 0.35) / 1.95;

export type Key<T> = [at: number, value: T];

/** Samples numeric keyframes with a smooth curve between neighbours. */
export function track(keys: Key<number>[], at: number): number {
  const first = keys[0]!;
  if (at <= first[0]) return first[1];
  for (let i = 1; i < keys.length; i++) {
    const b = keys[i]!;
    if (at <= b[0]) {
      const a = keys[i - 1]!;
      return lerp(a[1], b[1], smooth((at - a[0]) / (b[0] - a[0])));
    }
  }
  return keys[keys.length - 1]![1];
}

/**
 * One unbroken move through all keyframes: a monotone cubic, so it never stops at a key it only passes and never
 * overshoots one it turns at.
 */
export function glide(keys: Key<number[]>[], at: number, out: number[] = []): number[] {
  const last = keys.length - 1;
  let i = 0;
  while (i < last - 1 && keys[i + 1]![0] <= at) i++;
  const span = (k: number) => keys[k + 1]![0] - keys[k]![0];
  const h = span(i), t = clamp((at - keys[i]![0]) / h), t2 = t * t, t3 = t2 * t;
  for (let c = 0; c < keys[0]![1].length; c++) {
    const slope = (k: number) => (keys[k + 1]![1][c]! - keys[k]![1][c]!) / span(k);
    const tangent = (k: number) => {
      if (k === 0 || k === last) return 0;
      const p = slope(k - 1), q = slope(k);
      if (p * q <= 0) return 0;
      const u = 2 * span(k) + span(k - 1), v = span(k) + 2 * span(k - 1);
      return (u + v) / (u / p + v / q);
    };
    const a = keys[i]![1][c]!, b = keys[i + 1]![1][c]!;
    out[c] = (2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * h * tangent(i) + (3 * t2 - 2 * t3) * b + (t3 - t2) * h * tangent(i + 1);
  }
  return out;
}
