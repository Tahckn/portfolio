/*
 * What things sound like when they are touched, as samples. Nothing here is a tone with an envelope: a thing is struck
 * (a few milliseconds of noise that say how hard it is), its body rings in its own uneven modes and dies away, and
 * something small goes on after it. Paper is hundreds of tiny cracks. Every maker returns one mono take.
 */

type Rand = () => number;
/** Frequency, strength, and how fast it dies away. */
type Mode = readonly [hz: number, amp: number, decay: number];

const take = (rate: number, seconds: number) => new Float32Array(Math.ceil(rate * seconds));

/** Lets a body ring from `at`. `drop` is how much higher it starts, the way a heavy thing gives under its own weight. */
function ring(out: Float32Array, rate: number, at: number, modes: readonly Mode[], amp: number, random: Rand, drop = 0, soft = 0.0008) {
  const from = Math.round(at * rate);
  for (const [hz, a, d] of modes) {
    const f = hz * (0.985 + random() * 0.03), g = amp * a * (0.85 + random() * 0.3), n = Math.min(out.length - from, Math.ceil((6.5 / d) * rate));
    let phase = 0;
    for (let i = 0; i < n; i++) {
      const t = i / rate;
      phase += (2 * Math.PI * f * (1 + drop * Math.exp(-t * 45))) / rate;
      out[from + i]! += Math.sin(phase) * g * Math.exp(-d * t) * Math.min(1, t / soft);
    }
  }
}

/** Noise between two frequencies, shaped by `level` over its length. Two gentle slopes on either side. */
function air(out: Float32Array, rate: number, at: number, seconds: number, low: number, high: number, amp: number, level: (u: number) => number, random: Rand) {
  const from = Math.round(at * rate), n = Math.min(out.length - from, Math.ceil(seconds * rate));
  const up = 1 - Math.exp((-2 * Math.PI * high) / rate), down = 1 - Math.exp((-2 * Math.PI * low) / rate);
  let a = 0, b = 0, c = 0, e = 0;
  for (let i = 0; i < n; i++) {
    a += (random() * 2 - 1 - a) * up; b += (a - b) * up;
    c += (b - c) * down; e += (b - c - e) * down;
    out[from + i]! += (b - c - e) * amp * level(i / n);
  }
}

/** Paper, sand, anything that is many small cracks: each one a fraction of a millisecond, brighter or duller by chance. */
function crackle(out: Float32Array, rate: number, at: number, seconds: number, perSecond: number, amp: number, level: (u: number) => number, random: Rand, bright = 1) {
  const count = Math.round(seconds * perSecond);
  for (let k = 0; k < count; k++) {
    const u = random(), loud = level(u) * (0.15 + random() ** 3 * 0.85) * amp;
    if (loud < 1e-4) continue;
    const from = Math.round((at + u * seconds) * rate), long = Math.round(rate * (0.0004 + random() * 0.0022)), f = (1400 + random() * 5200) * bright, p = random() * 6.28;
    for (let i = 0; i < long && from + i < out.length; i++) out[from + i]! += Math.sin(p + (2 * Math.PI * f * i) / rate) * loud * (1 - i / long) ** 2 * (0.6 + random() * 0.8);
  }
}

const hump = (u: number) => Math.sin(Math.PI * u) ** 1.4, fade = (u: number) => (1 - u) ** 2, late = (u: number) => u ** 2.2 * Math.min(1, (1 - u) * 9);

const WOOD: Mode[] = [[92, 0.9, 26], [184, 1, 30], [331, 0.62, 44], [527, 0.4, 60], [868, 0.24, 85], [1370, 0.12, 120], [2210, 0.06, 170]];
const SLATE: Mode[] = [[118, 0.5, 38], [412, 0.5, 60], [1185, 0.6, 95], [1930, 0.5, 120], [2760, 0.32, 150], [4120, 0.18, 210]];
const IRON: Mode[] = [[83, 0.8, 24], [237, 0.7, 20], [419, 0.55, 17], [688, 0.42, 19], [1093, 0.3, 24], [1621, 0.2, 31], [2489, 0.12, 44], [3710, 0.06, 62]];
const CLAY: Mode[] = [[147, 0.5, 40], [835, 0.55, 48], [1712, 0.4, 60], [2874, 0.22, 85], [4310, 0.1, 120]];
/** The two gongs of an old desk telephone. */
const GONG: Mode[] = [[1174, 1, 9], [1402, 0.85, 8], [2790, 0.32, 14], [3518, 0.24, 17], [5230, 0.09, 26]];

export const FOLEY = {
  /** One sheet turned over: air under it, then it snaps flat. */
  flick(rate: number, r: Rand) {
    const o = take(rate, 0.3);
    air(o, rate, 0, 0.17, 900, 4200, 0.5, late, r);
    crackle(o, rate, 0.02, 0.17, 900, 0.32, late, r);
    air(o, rate, 0.15, 0.03, 1600, 6500, 0.8, fade, r);
    crackle(o, rate, 0.15, 0.1, 700, 0.3, fade, r);
    ring(o, rate, 0.15, [[210, 0.12, 70], [390, 0.06, 90]], 1, r);
    return o;
  },
  /** A sheet that comes down on the desk by itself. */
  land(rate: number, r: Rand) {
    const o = take(rate, 0.32);
    air(o, rate, 0, 0.09, 500, 2600, 0.22, late, r);
    ring(o, rate, 0.08, [[128, 0.3, 55], [236, 0.16, 75]], 1, r);
    air(o, rate, 0.08, 0.045, 900, 4800, 0.4, fade, r);
    crackle(o, rate, 0.08, 0.16, 420, 0.2, fade, r);
    return o;
  },
  /** An arm that goes over a desk full of them. */
  rustle(rate: number, r: Rand) {
    const o = take(rate, 1.05), sway = (u: number) => hump(u) * (0.45 + 0.55 * Math.abs(Math.sin(u * 17 + Math.sin(u * 43)))) ;
    air(o, rate, 0, 1, 700, 3600, 0.24, sway, r);
    crackle(o, rate, 0, 1, 1500, 0.34, sway, r);
    crackle(o, rate, 0.1, 0.8, 160, 0.5, hump, r, 0.6);
    return o;
  },
  /** A very large sheet: it billows once and lies down. */
  sheet(rate: number, r: Rand) {
    const o = take(rate, 1.1);
    air(o, rate, 0, 0.55, 90, 420, 0.9, hump, r);
    air(o, rate, 0.05, 0.5, 600, 2800, 0.3, late, r);
    crackle(o, rate, 0.05, 0.5, 900, 0.26, late, r, 0.8);
    ring(o, rate, 0.53, [[74, 0.8, 26], [139, 0.5, 34], [262, 0.2, 60]], 0.7, r, 0.25);
    air(o, rate, 0.53, 0.09, 500, 3800, 0.6, fade, r);
    crackle(o, rate, 0.55, 0.4, 500, 0.2, fade, r);
    return o;
  },
  /** Knuckles, or a floor of the tower finding its place. */
  knock(rate: number, r: Rand) {
    const o = take(rate, 0.42);
    air(o, rate, 0, 0.012, 1500, 5200, 0.9, fade, r);
    ring(o, rate, 0.001, WOOD, 0.34, r, 0.12);
    ring(o, rate, 0.031 + r() * 0.012, WOOD, 0.06, r);
    return o;
  },
  /** Something with weight is put down on the slab. */
  set(rate: number, r: Rand) {
    const o = take(rate, 0.75);
    air(o, rate, 0, 0.016, 900, 4200, 0.8, fade, r);
    ring(o, rate, 0.001, [[58, 1, 17], [97, 0.8, 22], [171, 0.5, 34], [338, 0.26, 52], [702, 0.12, 80], [1420, 0.05, 130]], 0.5, r, 0.35);
    // One corner a moment after the other, and what stands on it settles.
    ring(o, rate, 0.052, WOOD, 0.1, r);
    for (let i = 0; i < 5; i++) ring(o, rate, 0.09 + i * 0.045 + r() * 0.03, SLATE, 0.028 * (1 - i / 6), r);
    crackle(o, rate, 0.02, 0.35, 260, 0.1, fade, r, 0.5);
    return o;
  },
  /** Stone over wood: it grabs and lets go, dozens of times a second, never evenly. */
  drag(rate: number, r: Rand) {
    const o = take(rate, 0.72), grab = take(rate, 0.72);
    air(grab, rate, 0, 0.7, 240, 1500, 1, () => 1, r);
    air(o, rate, 0, 0.7, 45, 170, 0.9, hump, r);
    let hold = 0;
    for (let i = 0, next = 0; i < grab.length; i++) {
      if (i >= next) { hold = 0.35 + r() * 0.65; next = i + Math.round(rate * (0.011 + r() * 0.021)); }
      hold *= 1 - 55 / rate;
      o[i]! += grab[i]! * hold * hump(Math.min(1, i / grab.length)) * 0.85;
    }
    crackle(o, rate, 0.04, 0.6, 320, 0.13, hump, r, 0.55);
    return o;
  },
  /** A small part clicks into the row. */
  tile(rate: number, r: Rand) {
    const o = take(rate, 0.2);
    air(o, rate, 0, 0.006, 2600, 8200, 0.7, fade, r);
    ring(o, rate, 0.0004, SLATE, 0.24, r, 0.05, 0.0003);
    return o;
  },
  /** The die comes down with the whole arm behind it. */
  stamp(rate: number, r: Rand) {
    const o = take(rate, 0.8);
    air(o, rate, 0, 0.02, 700, 3600, 1, fade, r);
    ring(o, rate, 0.001, [[54, 1.2, 11], [88, 0.6, 19], [152, 0.32, 34]], 0.62, r, 0.9, 0.002);
    ring(o, rate, 0.002, IRON, 0.07, r);
    ring(o, rate, 0.004, WOOD, 0.13, r);
    air(o, rate, 0.02, 0.24, 160, 900, 0.3, fade, r);
    return o;
  },
  /** And lets go of what it has printed. */
  lift(rate: number, r: Rand) {
    const o = take(rate, 0.2);
    air(o, rate, 0, 0.07, 500, 2400, 0.32, late, r);
    ring(o, rate, 0.066, [[430, 0.3, 90], [910, 0.18, 130]], 0.5, r, 0.4);
    ring(o, rate, 0.07, IRON.slice(3), 0.05, r);
    return o;
  },
  /** The old door goes over the edge with all of its locks. */
  fall(rate: number, r: Rand) {
    const o = take(rate, 1.15);
    for (const [at, how] of [[0, 1], [0.21, 0.42], [0.33, 0.2], [0.4, 0.1]] as const) {
      air(o, rate, at, 0.022, 700, 4600, 0.85 * how, fade, r);
      ring(o, rate, at + 0.001, [[71, 1, 20], ...WOOD], 0.36 * how, r, 0.2);
      for (let i = 0; i < 4; i++) ring(o, rate, at + 0.012 + r() * 0.07, IRON.slice(4).map(([f, a, d]) => [f * (1.3 + i * 0.22), a, d * 1.6] as const), 0.16 * how * r(), r);
    }
    crackle(o, rate, 0.02, 0.5, 300, 0.12, fade, r, 0.6);
    return o;
  },
  /** A bolt goes home. */
  latch(rate: number, r: Rand) {
    const o = take(rate, 0.32);
    for (const [at, how] of [[0, 0.45], [0.047, 1]] as const) {
      air(o, rate, at, 0.005, 2200, 7600, 0.75 * how, fade, r);
      ring(o, rate, at, [[318, 0.5, 60], [742, 0.45, 62], [1516, 0.4, 70], [2653, 0.26, 95], [4020, 0.12, 130]], 0.26 * how, r, 0, 0.0004);
    }
    return o;
  },
  /** A bridge comes down on the edge of the slab: plates, a hinge, and the weight behind them. */
  bridge(rate: number, r: Rand) {
    const o = take(rate, 1.0);
    air(o, rate, 0, 0.014, 1100, 5600, 0.8, fade, r);
    ring(o, rate, 0.001, IRON, 0.3, r, 0.06);
    ring(o, rate, 0.002, [[62, 1, 19], [109, 0.5, 28]], 0.4, r, 0.4);
    ring(o, rate, 0.083, IRON, 0.1, r);
    for (let i = 0; i < 3; i++) ring(o, rate, 0.13 + i * 0.05 + r() * 0.02, IRON.slice(3), 0.035, r);
    return o;
  },
  /** A cup is put back on the desk. */
  mug(rate: number, r: Rand) {
    const o = take(rate, 0.35);
    air(o, rate, 0, 0.006, 1500, 5200, 0.5, fade, r);
    ring(o, rate, 0, CLAY, 0.24, r, 0.04, 0.0005);
    ring(o, rate, 0.038 + r() * 0.01, CLAY, 0.08, r);
    return o;
  },
  /** One key of a keyboard: down to the plate, and a lighter way back. */
  key(rate: number, r: Rand) {
    const o = take(rate, 0.16), up = 0.058 + r() * 0.03;
    air(o, rate, 0, 0.003, 2400, 7000, 0.42, fade, r);
    ring(o, rate, 0.004, [[168, 0.6, 85], [342, 0.5, 105], [905, 0.3, 160], [2140, 0.16, 260]], 0.32, r, 0.1, 0.0004);
    air(o, rate, 0.004, 0.012, 700, 3600, 0.35, fade, r);
    air(o, rate, up, 0.003, 2800, 7800, 0.2, fade, r);
    ring(o, rate, up, [[520, 0.3, 140], [1480, 0.2, 220]], 0.14, r);
    return o;
  },
  /** A great many small sheets take off at once. */
  flock(rate: number, r: Rand) {
    const o = take(rate, 2.9), wings = (u: number) => Math.min(1, u * 7) * (1 - u) ** 1.3;
    air(o, rate, 0, 2.8, 420, 1900, 0.2, wings, r);
    for (let i = 0; i < 90; i++) { const at = r() ** 1.5 * 2.3; crackle(o, rate, at, 0.09 + r() * 0.08, 380, 0.24 * (1 - at / 2.9), late, r, 0.8 + r() * 0.5); }
    return o;
  },
  /** An old telephone in another room: a hammer between two gongs. */
  phone(rate: number, r: Rand) {
    const o = take(rate, 1.75);
    // Each gong is struck once and then heard again and again, never twice at the same strength.
    const gongs = [0, 1].map((side) => {
      const g = take(rate, 0.7);
      air(g, rate, 0, 0.003, 2600, 7000, 0.12, fade, r);
      ring(g, rate, 0, GONG.map(([f, a, d], k) => [f, a * (k % 2 === side ? 1 : 0.35), d] as const), 0.085, r, 0, 0.0004);
      return g;
    });
    for (const start of [0, 0.62]) for (let i = 0; i < 11; i++) {
      const g = gongs[i % 2]!, from = Math.round((start + i * 0.0385 + r() * 0.002) * rate), loud = 0.8 + r() * 0.35;
      for (let k = 0; k < g.length && from + k < o.length; k++) o[from + k]! += g[k]! * loud;
    }
    return o;
  },
  /** Far down at the harbour. */
  horn(rate: number, r: Rand) {
    const o = take(rate, 2.7);
    for (const [f, a] of [[116.5, 1], [146.8, 0.8], [174.6, 0.5]] as const) for (let h = 1; h < 8; h++) {
      let p = r() * 6.28, slow = 0;
      for (let i = 0; i < o.length; i++) {
        const t = i / rate, lip = Math.min(1, t / 0.24) * Math.min(1, Math.max(0, 1.75 - t) / 0.5);
        slow += (r() - 0.5 - slow) * 0.0006;
        p += (2 * Math.PI * f * h * (1 + slow * 0.5 - 0.012 * Math.exp(-t * 7))) / rate;
        if (lip > 0) o[i]! += Math.sin(p) * (a / h ** 1.55) * lip ** (0.7 + h * 0.22) * 0.13;
      }
    }
    return o;
  },
  /** One beat of a heart that has had enough: two soft blows. */
  heart(rate: number, r: Rand) {
    const o = take(rate, 0.6);
    ring(o, rate, 0, [[44, 1, 17], [71, 0.4, 28]], 0.8, r, 0.5, 0.006);
    ring(o, rate, 0.19, [[52, 1, 24], [84, 0.35, 36]], 0.55, r, 0.4, 0.005);
    air(o, rate, 0, 0.05, 60, 300, 0.5, fade, r);
    return o;
  },
  /** A felt hammer on a string, at 293.66 Hz: what every finished step leaves behind. */
  note(rate: number, r: Rand) {
    const o = take(rate, 4.2), f = 293.66;
    air(o, rate, 0, 0.03, 160, 900, 0.16, fade, r);
    // Two strings that are not quite in tune, so that it breathes.
    for (const off of [0.9993, 1.0009]) ring(o, rate, 0, [1, 2, 3, 4, 5, 6].map((h) => [f * h * off * (1 + 0.00035 * h * h), 1 / h ** 2.1, 0.95 + h * 0.75] as const), 0.3, () => 0.5, 0, 0.006);
    return o;
  },
} satisfies Record<string, (rate: number, random: Rand) => Float32Array>;
export type Foley = keyof typeof FOLEY;

/** How often each is recorded: whatever comes in rows must never be the same take twice in a row. */
export const TAKES: Partial<Record<Foley, number>> = { flick: 5, land: 4, tile: 5, key: 6, knock: 4, bridge: 3, set: 2, latch: 2 };

/**
 * What a place adds to a sound: the first few walls one by one, then a cloud that gets darker as it dies. Two channels,
 * each with its own chance, so that it is around the listener and not in front.
 */
export function space(rate: number, seconds: number, dark: number, walls: readonly number[], random: Rand = Math.random): [Float32Array, Float32Array] {
  const side = () => {
    const o = take(rate, seconds);
    let a = 0, b = 0;
    for (let i = 0; i < o.length; i++) {
      const u = i / o.length, k = 1 - Math.exp((-2 * Math.PI * (dark * (1 - u) ** 1.6 + 260)) / rate);
      a += (random() * 2 - 1 - a) * k; b += (a - b) * k;
      o[i] = b * Math.exp(-6.2 * u) * Math.min(1, i / (rate * 0.012));
    }
    for (const w of walls) o[Math.round((w * (0.9 + random() * 0.2) * rate) / 1000)]! += (random() < 0.5 ? -1 : 1) * (0.34 - w * 0.006);
    let power = 0;
    for (const v of o) power += v * v;
    const g = 1 / Math.sqrt(power);
    return o.map((v) => v * g);
  };
  return [side(), side()];
}
