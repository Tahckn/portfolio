import { Vector3 } from 'three/webgpu';
import type { AlicePose } from './alice';
import { avenueX, type P3 } from './grid';
import type { Key } from './math';
import { BED, DESK, SEAT } from './room';
import { spline, tangle, type Curve } from './thread';

/*
 * The story, beat by beat. One beat is one chapter, and what a chapter says happens while its words are on screen:
 * the text of beat n is readable from about n - 0.25 to n + 0.25.
 *
 * Every change of place is a blink. The eyes close, the camera is somewhere else, the eyes open.
 */

/** The nightmare is built far above the room, where none of its lamps reach. */
export const DREAM_Y = 80;
const Y = DREAM_Y;
/** Lying in bed, looking past one's own feet at the window. */
const PILLOW: P3 = [BED.x - 0.03, 1.08, 3.3];

/* Camera: position, target, field of view. Each shot is one unbroken move. */
export interface Shot { from: number; keys: Key<number[]>[] }
export const SHOTS: Shot[] = [
  // From the mountain in through the window, across the room and into bed.
  { from: 0, keys: [
    [0, [0, 1.78, -3.1, 1.2, 4.1, -30, 40]],
    [0.3, [0.05, 1.8, -2.75, 0.9, 3.6, -30, 40]],
    [0.58, [0.3, 1.86, -0.4, 0.3, 1.9, -12, 42]],
    [0.8, [0.8, 1.55, 1.7, 0.45, 1.4, -3, 45]],
    [1, [PILLOW[0], PILLOW[1], PILLOW[2], 0.98, 1.0, -2, 45]],
    [1.4, [PILLOW[0], 1.05, 3.33, 1.0, 0.98, -2, 45]],
  ] },
  // Inside the head: past all four, then on one's back underneath them.
  { from: 1.47, keys: [
    [1.47, [-0.6, Y + 0.2, 7, 1.0, Y - 0.2, -20, 54]],
    [2, [-0.5, Y + 0.1, -5, 1.5, Y - 0.1, -30, 56]],
    [2.5, [-0.3, Y - 0.1, -20, 1.2, Y + 0.8, -40, 58]],
    [2.85, [0, Y - 0.6, -26, 0.6, Y + 3.8, -36, 62]],
    [3.45, [0, Y - 1.0, -27, 0.3, Y + 6.2, -35, 70]],
  ] },
  // Eyes open.
  { from: 3.5, keys: [
    [3.5, [1.16, 1.26, 3.46, 1.0, 1.05, 2.3, 39]],
    [4.4, [1.12, 1.24, 3.38, 1.0, 1.05, 2.3, 37]],
  ] },
  // The next morning, at the desk, and around it as the weeks go by.
  { from: 4.43, keys: [
    [4.43, [1.55, 1.74, 1.75, 0.1, 1.14, -1.5, 38]],
    [5, [1.3, 1.66, 1.3, 0.1, 1.08, -1.45, 38]],
    [5.3, [1.2, 1.62, 1.05, 0.1, 1.05, -1.4, 38]],
    [6, [0.8, 1.44, 0.08, 0.08, 0.94, -1.2, 36]],
    [7, [0.3, 1.34, -0.02, 0.14, 0.98, -1.25, 40]],
    [8, [1.12, 1.24, -0.22, 0.06, 0.95, -1.2, 35]],
    [9, [0.66, 1.04, -0.08, 0.16, 1.06, -1.25, 40]],
    [9.4, [0.7, 1.2, 0.05, 0.2, 1.06, -1.4, 41]],
    [10, [0.64, 1.84, 0.5, 0.08, 1.12, -2, 47]],
    [10.45, [0.58, 1.88, 0.1, 0.16, 1.24, -2.6, 47]],
  ] },
  // Back in bed, on another night.
  { from: 10.5, keys: [
    [10.5, [PILLOW[0], 1.08, 3.33, 0.92, 1.0, -2, 44]],
    [11.45, [PILLOW[0], 1.05, 3.3, 0.94, 1.04, -2, 42]],
  ] },
  // First light.
  { from: 11.48, keys: [
    [11.48, [-0.5, 2.3, -3.6, 1.0, 3.2, -30, 43]],
    [12, [0, 1.78, -3.1, 1.2, 4.1, -30, 40]],
  ] },
];

/** The eyelids: 0 open, 1 shut. */
export const LIDS: Key<number>[] = [
  [1.28, 0], [1.42, 1], [1.5, 1], [1.64, 0], [3.38, 0], [3.45, 1], [3.68, 1], [3.77, 0.5], [3.83, 0.86], [3.93, 0], [4.33, 0], [4.41, 1], [4.46, 1], [4.6, 0],
  [10.36, 0], [10.46, 1], [10.53, 1], [10.66, 0], [11.16, 0], [11.26, 0.42], [11.31, 0.3], [11.44, 1], [11.5, 1], [11.68, 0],
];

/*
 * moon: colour and strength of what falls through the window. low/top: the sky.
 * key: the single pool of light that says where to look; everything else is left to the dark.
 */
export interface Mood {
  at: number; moon: string; power: number; top: string; low: string; ambient: number; lamp: number; bed: number; screen: number; night: number; glow: number; wind: number; flakes: number;
  /** The moon in the sky, daylight, and the sun on the summit. */
  disc: number; day: number; dawn: number;
  tint: string;
  /** x, y, z of the key light, then its target, strength and cone. */
  key: [number, number, number, number, number, number, number, number];
}
const WARM = '#ffd2a0', COOL = '#a9c8ea';
const DESKLIGHT: Mood['key'] = [0.9, 3.0, 0.3, 0.0, 0.85, -1.05, 24, 0.5];
const night: Omit<Mood, 'at'> = { moon: '#8fb8d8', power: 1.0, top: '#02060a', low: '#0c242d', ambient: 0.28, lamp: 0, bed: 0, screen: 0, night: 1, glow: 1.1, wind: 0.2, flakes: 0.7, disc: 1, day: 0, dawn: 0, tint: WARM, key: [2.4, 3.0, 2.2, 1.7, 0.4, 0.2, 0, 0.9] };
const dream: Omit<Mood, 'at'> = { ...night, moon: '#6d8fc4', power: 0.75, top: '#010206', low: '#05070d', ambient: 0.16, night: 0, glow: 1.2, disc: 0 };
const desk: Omit<Mood, 'at'> = { ...night, screen: 1.05, key: DESKLIGHT };
/** Evening by the bedside lamp; the moon and the snow light the rest of the room. */
const evening: Omit<Mood, 'at'> = { ...night, bed: 7, moon: '#9cc0e0', power: 4, ambient: 1.7, key: [1.7, 3.1, 1.6, 1.9, 0.5, -1.0, 34, 0.8] };
const quiet: Omit<Mood, 'at'> = { ...night, moon: '#b4cfe8', power: 4.5, ambient: 1.8, tint: '#f3ead9', key: [0.7, 2.7, 3.5, 1.05, 0.85, 2.3, 4.6, 0.46], night: 0.9, wind: 0.12, flakes: 0.5 };
const asleep: Omit<Mood, 'at'> = { ...night, moon: '#a4c0d8', power: 4.5, ambient: 1.9, low: '#12232b', night: 0.1, glow: 1.2, wind: 1.7, flakes: 1, tint: COOL, key: [1.7, 3.1, 1.4, 0.9, 0.5, -0.8, 26, 0.85] };
export const MOODS: Mood[] = [
  { ...night, at: 0 },
  { ...night, at: 0.45 },
  { ...evening, at: 0.75 },
  { ...evening, at: 1.2 },
  { ...evening, at: 1.31, bed: 0, power: 3, ambient: 0.9, key: [1.7, 3.1, 1.6, 1.9, 0.5, -1.0, 0, 0.8] },
  { ...dream, at: 1.47 },
  { ...dream, at: 2.7, low: '#0a0709' },
  { ...dream, at: 3.44, low: '#1c0608', top: '#080204', power: 1 },
  { ...quiet, at: 3.5 },
  { ...quiet, at: 4.41 },
  { ...desk, at: 4.44, moon: '#e6b594', power: 1.5, top: '#17273d', low: '#9a6654', ambient: 0.42, lamp: 1.3, night: 0.1, glow: 0.9, wind: 0.12, flakes: 0.25, disc: 0, day: 0.4, dawn: 1 },
  { ...desk, at: 5.3, moon: '#e6b594', power: 1.5, top: '#1d3049', low: '#a0705c', ambient: 0.42, lamp: 1.2, night: 0, glow: 0.85, wind: 0.12, flakes: 0.25, disc: 0, day: 0.5, dawn: 0.9 },
  { ...desk, at: 6.1, moon: '#d8d4cc', power: 1.3, top: '#2a4460', low: '#8d8580', ambient: 0.45, lamp: 0.9, night: 0, glow: 0.7, flakes: 0.35, disc: 0, day: 0.8 },
  { ...desk, at: 7, moon: '#d29a7a', power: 1.2, top: '#171734', low: '#7d463c', ambient: 0.34, lamp: 2.2, night: 0.1, glow: 1.05, flakes: 0.3, disc: 0, day: 0.25, dawn: 0.5 },
  { ...desk, at: 8, moon: '#8fb8d8', power: 1.1, top: '#03080d', low: '#10272f', ambient: 0.3, lamp: 2.8, glow: 1.15, night: 0.9 },
  { ...desk, at: 9, moon: '#e2c8ae', power: 1.2, top: '#22384f', low: '#94776a', ambient: 0.4, lamp: 1, night: 0, glow: 0.8, flakes: 0.2, disc: 0, day: 0.6, dawn: 0.6 },
  { ...desk, at: 9.75, moon: '#a8b4c4', power: 1.2, top: '#0a1220', low: '#2a3040', ambient: 0.32, lamp: 2.2, night: 0.6, glow: 1.15, flakes: 0.4, day: 0.1 },
  { ...desk, at: 10.46, moon: '#9cb4c8', power: 1.2, top: '#03080e', low: '#142832', ambient: 0.3, lamp: 2.2, night: 1, glow: 1.25 },
  { ...asleep, at: 10.5 },
  { ...asleep, at: 11.45, wind: 0.8 },
  { ...night, at: 11.5, top: '#0a1626', low: '#5a4240', night: 0.5, glow: 1.15, flakes: 0.35, wind: 0.14, disc: 0.9, dawn: 0.75 },
  { ...night, at: 12, top: '#0b1a2c', low: '#6a4a40', night: 0.4, glow: 1.15, flakes: 0.3, wind: 0.14, disc: 0.85, dawn: 1 },
];

/* The four problems --------------------------------------------------------------------- */
/** Trouble to order, one per chapter from the sixth on. */
export const SOLVE: Key<number>[][] = [5, 6, 7, 8].map((n) => [[n + 0.8, 0], [n + 1.2, 1]]);
/** The districts outside: at peace in the evening, wide awake at 03:47, and settling as each problem is solved. */
export const CALM: Key<number>[][] = [5, 6, 7, 8].map((n, i) => [[3.4, 1], [3.45, 0], [n + 0.95, 0], [n + 1.3, 1], ...(i % 2 ? [[10.86, 1], [10.93, 0.5], [10.98, 0.85], [11.03, 0.45], [11.14, 1]] as Key<number>[] : [])]);
export const EVENING: Key<number>[] = [[0, 1], [1.4, 0.8], [3.4, 0.8], [3.45, 0]];
export const PLAN: Key<number>[] = [[4.5, 0.02], [5.3, 1]];
/** When the others are on the line. */
export const CALL: Key<number>[] = [[5.55, 0], [5.68, 1], [6.35, 1], [6.5, 0], [8.55, 0], [8.68, 1], [9.4, 1], [9.55, 0]];

/** Where something is: position, rotation, size. */
export type Stand = [x: number, y: number, z: number, rx: number, ry: number, rz: number, size: number];
/** In the nightmare: along the way, then leaning over whoever lies there. */
export const GIANTS: [passing: Stand, leaning: Stand][] = [
  [[3.6, Y - 2.6, -10, 0, -0.45, 0, 8.5], [-3.6, Y + 5.2, -33.5, 1.0, 0.5, 1.0, 8]],
  [[3.4, Y - 2.8, -21, 0, -0.3, 0, 8.5], [5.4, Y + 9.2, -34, 1.5, 0, -0.9, 8]],
  [[6.6, Y - 2.6, -34, 0, -0.6, 0, 9], [6.2, Y + 0.6, -33.5, 0.5, -0.5, 0.55, 9]],
  [[0.2, Y - 5.5, -50, 0, 0.3, 0, 15], [0.6, Y - 3.5, -41.5, 0.5, 0.4, 0.08, 13]],
];
export const LEAN: Key<number>[] = [[2.55, 0], [3.05, 0.72], [3.45, 1]];
/** On the desk: in a row at the back, and one at a time in front of him. */
export const ROW: Stand[] = [0.07, 0.31, 0.55, 0.79].map((x) => [x, DESK.y, -1.57, 0, -0.12, 0, 0.205]);
export const BENCH: Stand = [0.12, DESK.y, -1.17, 0, 0.12, 0, 0.36];
/** In front of him from shortly before its chapter until shortly after. */
export const HELD: Key<number>[][] = [6, 7, 8, 9].map((n) => [[n - 0.42, 0], [n - 0.24, 1], [n + 0.3, 1], [n + 0.48, 0]]);
/** How low the upside-down city hangs over the nightmare. */
export const CEILING: Key<number>[] = [[1.5, 10], [2.5, 8.5], [3.45, 4.2]];

/* Sound follows the same clock ------------------------------------------------------------- */
export const CHAOS: Key<number>[] = [[1.46, 0], [1.75, 0.3], [2.5, 0.7], [3.1, 0.95], [3.4, 1], [3.44, 0]];
export const PURR: Key<number>[] = [[3.4, 0], [3.5, 1], [4.3, 0.85], [4.6, 0.16], [10.5, 0.2], [10.7, 0.4], [11.4, 0.5], [11.55, 0]];

export const WINDOW_OPEN: Key<number>[] = [[0, 1.75], [0.68, 1.75], [0.9, 0], [9.5, 0], [9.8, 1.25], [10.46, 1.25], [10.5, 0]];

/** How dark the shade behind the text is, and how far the picture steps aside for it. */
export const SHADE: Key<number>[] = [[0, 0], [0.45, 0], [0.85, 1], [11.44, 1], [11.5, 0]];

/* Alice: where she is, which way she faces, and what she is doing. `hop` arcs between two spots. */
export interface Cue { at: number; p: P3; h: number; pose: AlicePose; sleep?: number; hop?: number }
const SILL = 1.012, FEET: P3 = [BED.x + 0.3, 0.5, 1.4], CHEST: P3 = [BED.x - 0.1, BED.top - 0.03, 2.1];
/** The chair, left the way he got up from it. */
export const CHAIR = { x: SEAT[0] + 0.02, z: SEAT[2] + 0.25, turn: 0.55 };
export const ALICE: Cue[] = [
  { at: 0, p: FEET, h: 0.5, pose: 'curl', sleep: 1 },
  { at: 1.45, p: FEET, h: 0.5, pose: 'curl', sleep: 1 },
  { at: 1.46, p: CHEST, h: 0.3, pose: 'loaf' },
  { at: 4.42, p: CHEST, h: 0.3, pose: 'loaf' },
  { at: 4.43, p: [0.52, SILL, -1.97], h: 0.55, pose: 'curl', sleep: 1 },
  { at: 9.3, p: [0.52, SILL, -1.97], h: 0.55, pose: 'curl', sleep: 1 },
  { at: 9.6, p: [0.98, SILL, -1.93], h: 3.2, pose: 'sit' },
  { at: 10.48, p: [0.98, SILL, -1.93], h: 3.2, pose: 'sit' },
  { at: 10.49, p: [CHAIR.x, 0.494, CHAIR.z], h: 0.9, pose: 'curl', sleep: 1 },
  { at: 12, p: [CHAIR.x, 0.494, CHAIR.z], h: 0.9, pose: 'curl', sleep: 1 },
];

/* The lines ---------------------------------------------------------------------- */
const PEAK: P3 = [6, 24.6, -90];

/*
 * Outdoors the line is drawn as the opening camera sees it: x and y in half-screen heights from the centre,
 * then distance. Composing on screen keeps the loop round and the bends soft whatever the depth.
 */
const EYE = new Vector3(0, 1.78, -3.1), AHEAD = new Vector3(1.2, 4.1, -30).sub(EYE).normalize();
const RIGHT = new Vector3().crossVectors(AHEAD, new Vector3(0, 1, 0)).normalize(), UP = new Vector3().crossVectors(RIGHT, AHEAD);
const LENS = Math.tan((20 * Math.PI) / 180);
const seen = ([x, y, d]: P3): P3 => {
  const k = d * LENS;
  return [EYE.x + AHEAD.x * d + RIGHT.x * x * k + UP.x * y * k, EYE.y + AHEAD.y * d + RIGHT.y * x * k + UP.y * y * k, EYE.z + AHEAD.z * d + RIGHT.z * x * k + UP.z * y * k];
};
/** The inverse: where a world point sits on the opening screen. */
export const onScreen = (v: Vector3): P3 => {
  const p = v.clone().sub(EYE), d = Math.max(p.dot(AHEAD), 0.01);
  return [p.dot(RIGHT) / d / LENS, p.dot(UP) / d / LENS, d];
};
/** Narrow screens pull the loop towards the middle. */
export const frame = { squeeze: 1 };

/** From the summit, down the valley, once around in the air, then wherever `end` leads. */
export const valley = (end: P3[], indoors: P3[] = []): Curve => {
  const q = frame.squeeze;
  const air: P3[] = [[1.12, 0.06, 28], [1.36, 0.3, 22], [1.33, 0.62, 18], [1.04, 0.82, 15], [0.74, 0.68, 13], [0.64, 0.36, 11]];
  return spline([PEAK, ...([[-0.09, 0.33, 80], [0.2, 0.26, 72], [0.49, 0.2, 68], [-0.32, 0.11, 56], [0.72, 0.03, 38]] as P3[]).map(seen), ...air.map(([x, y, d]) => seen([x * q, y, d])), ...end.map(seen), ...indoors], 1);
};
/** The way in through his window and on towards the bed. */
export const arriving = () => valley([[0.68, 0.02, 8.5], [0.78, -0.32, 6], [0.94, -0.68, 3.8], [1.1, -1.15, 2.2]], [[0.34, 1.3, -2.9], [0.3, 1.2, -2.0], [0.6, 0.9, -0.4], [BED.x - 0.2, 0.7, 1.2]]);

/** Through the nightmare, around everything in it. */
const weaving: Curve = (u) => [1.8 + Math.sin(u * 37) * 4.4, Y + 0.6 + Math.cos(u * 29 + 1) * 3.1, 4 - u * 46, 1];
const snarl = tangle([1.0, Y + 5.4, -34.5], 5.6, 44, 4, 1);
/** On the desk: past each of the four, over the sill and down the avenue, all the way to the mountain. */
const stops: P3[] = [
  [-0.42, DESK.y + 0.04, -1.64], [-0.2, DESK.y + 0.012, -1.5], [ROW[0]![0], DESK.y + 0.012, -1.45], [ROW[1]![0], DESK.y + 0.012, -1.45], [ROW[2]![0], DESK.y + 0.012, -1.45], [ROW[3]![0], DESK.y + 0.012, -1.45],
  [0.97, DESK.y + 0.04, -1.58], [0.94, 1.045, -1.85], [0.7, 1.04, -2.3], [-1.2, -2.2, -9], [avenueX(-20), -4.9, -20], [avenueX(-42), -5, -42], [avenueX(-73), -5, -73],
];
const link = spline(stops, 0);
const reach = (i: number) => i / (stops.length - 1);
export interface Strand { at: number; over: number; curve: Curve }
/** Each strand settles at `at` and takes `over` beats to get there. */
export const STRANDS: Strand[] = [{ at: 1.47, over: 0.01, curve: weaving }, { at: 3.2, over: 0.7, curve: snarl }, { at: 3.5, over: 0.01, curve: link }];
/** How far the line has got: all of it in the nightmare; on the desk one stop per solved problem, and at last out into the city. */
export const DRAWN: Key<number>[] = [[1.5, 0], [2.3, 1], [3.45, 1], [3.5, 0], [6.1, 0], [6.4, reach(2)], [7.1, reach(2)], [7.4, reach(3)], [8.1, reach(3)], [8.4, reach(4)], [9.1, reach(4)], [9.4, reach(5)], [9.6, reach(6)], [10.2, 1]];

/** Sideways nudge that keeps the subject centred on tall, narrow screens, and a step back where two have to fit. */
export const TALL_X: Key<number>[] = [[0, 0], [12, 0]];
export const TALL_BACK: Key<number>[] = [[3.49, 0], [3.5, -0.3], [4.42, -0.3], [4.45, 0.35], [10.4, 0.2], [10.5, 0]];
export const POINTER_FROM = 11.5;
