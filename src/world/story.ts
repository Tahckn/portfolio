import type { P3 } from './grid';
import type { Key } from './math';
import { BED, DESK, SEAT } from './room';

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
  // The city at night. One window is still lit; `Window` below takes the camera the rest of the way in.
  { from: 0, keys: [
    [0, [0, 1.78, -3.1, -2.4, 4.3, -30, 40]],
    [0.6, [0.6, 1.7, -6.0, -1.0, 2.6, -30, 38]],
  ] },
  // In bed.
  { from: 0.61, keys: [
    [0.61, [PILLOW[0], 1.1, 3.24, 0.98, 1.0, -2, 45]],
    [1.4, [PILLOW[0], 1.05, 3.33, 1.0, 0.98, -2, 45]],
  ] },
  // Inside the head: past all four, then on one's back underneath them.
  { from: 1.47, keys: [
    [1.47, [-0.6, Y + 0.2, 7, 1.0, Y - 0.2, -20, 54]],
    [2, [-0.7, Y + 0.3, -1.5, 2.5, Y - 0.4, -30, 54]],
    [2.5, [-0.4, Y - 0.1, -19, 1.4, Y + 0.8, -40, 57]],
    [2.85, [0, Y - 0.6, -26, 0.6, Y + 3.8, -36, 62]],
    [3.45, [0, Y - 1.0, -27, 0.3, Y + 6.2, -35, 70]],
  ] },
  // Eyes open.
  { from: 3.5, keys: [
    [3.5, [1.2, 1.06, 3.42, 1.02, 0.97, 2.3, 42]],
    [4.4, [1.16, 1.05, 3.36, 1.02, 0.97, 2.3, 40]],
  ] },
  // The next morning, at the desk, and from one problem to the next.
  { from: 4.43, keys: [
    // Only a door, as big as in the dream; then the room around it.
    [4.43, [0.62, 0.9, -1.12, 0.655, 0.875, -1.47, 42]],
    [4.68, [0.66, 0.94, -1.03, 0.645, 0.87, -1.47, 42]],
    [5.04, [1.36, 1.62, 1.15, 0.16, 1.04, -1.45, 38]],
    [5.3, [1.28, 1.58, 0.92, 0.17, 1.02, -1.45, 38]],
    [6, [0.86, 1.46, 0.0, 0.04, 0.93, -1.36, 35]],
    [6.4, [0.84, 1.44, -0.04, 0.05, 0.93, -1.36, 35]],
    [7, [0.62, 1.12, -0.7, 0.42, 0.87, -1.47, 36]],
    [7.4, [0.6, 1.1, -0.72, 0.42, 0.87, -1.47, 36]],
    [8, [0.46, 1.08, -0.72, 0.63, 0.88, -1.47, 36]],
    [8.4, [0.47, 1.07, -0.73, 0.63, 0.88, -1.47, 36]],
    [9, [0.8, 1.02, -0.68, 0.86, 0.885, -1.47, 36]],
    [9.4, [0.8, 1.02, -0.7, 0.86, 0.885, -1.47, 36]],
    [10, [1.12, 1.6, 0.3, 0.34, 1.08, -1.7, 43]],
    [10.45, [1.06, 1.6, 0.1, 0.36, 1.12, -1.8, 43]],
  ] },
  // Back in bed, on another night.
  { from: 10.5, keys: [
    [10.5, [PILLOW[0], 1.08, 3.33, 0.92, 1.0, -2, 44]],
    [11.45, [PILLOW[0], 1.05, 3.3, 0.94, 1.04, -2, 42]],
  ] },
  // First light.
  { from: 11.48, keys: [
    [11.48, [0.6, 1.7, -6.0, -1.0, 2.6, -30, 38]],
    [12, [0, 1.78, -3.1, -2.4, 4.1, -30, 40]],
  ] },
];

/** How far the camera has gone from the city to the lit window: all the way in at first, and out of it at the end. */
export const TO_WINDOW: Key<number>[] = [[0.12, 0], [0.6, 1], [11.47, 1], [11.86, 0]];
/** Its light fills the picture for a moment on the way in. */
export const FLASH: Key<number>[] = [[0.5, 0], [0.595, 1], [0.625, 1], [0.76, 0]];

/** The eyelids: 0 open, 1 shut. */
export const LIDS: Key<number>[] = [
  [1.33, 0], [1.445, 1], [1.485, 1], [1.59, 0], [3.38, 0], [3.45, 1], [3.6, 1], [3.68, 0.5], [3.735, 0.86], [3.84, 0], [4.33, 0], [4.415, 1], [4.445, 1], [4.55, 0],
  [10.38, 0], [10.48, 1], [10.515, 1], [10.62, 0], [11.18, 0], [11.27, 0.42], [11.32, 0.3], [11.45, 1], [11.49, 1], [11.6, 0],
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
  { ...night, at: 0.6 },
  { ...evening, at: 0.61 },
  { ...evening, at: 1.2 },
  { ...evening, at: 1.31, bed: 0, power: 3, ambient: 0.9, key: [1.7, 3.1, 1.6, 1.9, 0.5, -1.0, 0, 0.8] },
  { ...dream, at: 1.47 },
  { ...dream, at: 2.7, low: '#0a0709' },
  { ...dream, at: 3.44, low: '#1c0608', top: '#080204', power: 1 },
  { ...quiet, at: 3.5 },
  { ...quiet, at: 4.41 },
  { ...desk, at: 4.44, moon: '#ffdcb8', power: 2.6, top: '#5580ad', low: '#f0bd92', ambient: 1.9, lamp: 0.2, night: 0, glow: 0.8, wind: 0.12, flakes: 0.2, disc: 0, day: 0.85, dawn: 1, key: [1.4, 3.0, 0.4, 0.2, 0.8, -1.2, 26, 0.62] },
  { ...desk, at: 5.3, moon: '#ffe9cc', power: 4.2, top: '#6d9ccb', low: '#ecd2b4', ambient: 2.2, lamp: 0, night: 0, glow: 0.8, wind: 0.12, flakes: 0.2, disc: 0, day: 1, dawn: 0.5, key: [1.4, 3.0, 0.4, 0.2, 0.8, -1.2, 26, 0.62] },
  { ...desk, at: 9.4, moon: '#ffeed8', power: 4, top: '#6d9ccb', low: '#e6d3bd', ambient: 2.2, lamp: 0, night: 0, glow: 0.8, wind: 0.12, flakes: 0.2, disc: 0, day: 1, dawn: 0.3, key: [1.4, 3.0, 0.4, 0.4, 0.8, -1.3, 26, 0.62] },
  { ...desk, at: 9.82, moon: '#8f9cc0', power: 0.35, top: '#0c1628', low: '#3c3a50', ambient: 0.42, lamp: 4.4, night: 0.5, glow: 1.2, flakes: 0.4, day: 0.04, key: [-0.3, 2.6, 0.2, 0.1, 0.8, -1.3, 16, 0.6] },
  { ...desk, at: 10.48, moon: '#8f9cc0', power: 0.35, top: '#060c18', low: '#222c3c', ambient: 0.36, lamp: 4.4, night: 0.9, glow: 1.25, day: 0, key: [-0.3, 2.6, 0.2, 0.1, 0.8, -1.3, 14, 0.6] },
  { ...asleep, at: 10.5 },
  { ...asleep, at: 11.45, wind: 0.8 },
  { ...night, at: 11.5, top: '#12233a', low: '#7a5648', night: 0.25, glow: 1.05, flakes: 0.3, wind: 0.14, disc: 0, dawn: 0.8, day: 0.12 },
  { ...night, at: 12, top: '#24426a', low: '#c08468', night: 0.1, glow: 0.95, flakes: 0.25, wind: 0.14, disc: 0, dawn: 1, day: 0.3 },
];

/* The four problems --------------------------------------------------------------------- */
/** Trouble to order, one per chapter from the sixth on, for those who scroll past without touching anything. */
export const SOLVE: Key<number>[][] = [6, 7, 8, 9].map((n) => [[n - 0.02, 0], [n + 0.24, 1]]);
/** The districts outside: at peace in the evening, wide awake at 03:47, and settling as each problem is solved. */
export const CALM: Key<number>[][] = [5, 6, 7, 8].map((n, i) => [[3.4, 1], [3.45, 0], [n + 1, 0], [n + 1.32, 1], ...(i % 2 ? [[10.86, 1], [10.93, 0.5], [10.98, 0.85], [11.03, 0.45], [11.14, 1]] as Key<number>[] : [])]);
/** One after the other they go to bed, until a single window is left. */
export const EVENING: Key<number>[] = [[0, 1], [0.1, 1], [0.5, 0], [0.62, 0.35], [3.4, 0.35], [3.45, 0]];
export const PLAN: Key<number>[] = [[4.5, 0.02], [5.3, 1]];
/** When the others are on the line. */
export const CALL: Key<number>[] = [[5.55, 0], [5.68, 1], [6.35, 1], [6.5, 0], [8.55, 0], [8.68, 1], [9.4, 1], [9.55, 0]];

/** Where something is: position, rotation, size. */
export type Stand = [x: number, y: number, z: number, rx: number, ry: number, rz: number, size: number];
/** In the nightmare: along the way, then leaning over whoever lies there. */
export const GIANTS: [passing: Stand, leaning: Stand][] = [
  [[4.2, Y - 3.4, -15, 0, -0.3, 0, 8], [-3.6, Y + 5.2, -33.5, 1.0, 0.5, 1.0, 8]],
  [[3.0, Y - 1.6, -26, 0, -0.3, 0, 8], [5.4, Y + 9.2, -34, 1.5, 0, -0.9, 8]],
  [[6.6, Y - 2.6, -34, 0, -0.6, 0, 9], [6.2, Y + 0.6, -33.5, 0.5, -0.5, 0.55, 9]],
  [[0.2, Y - 5.5, -50, 0, 0.3, 0, 15], [0.6, Y - 3.5, -41.5, 0.5, 0.4, 0.08, 13]],
];
export const LEAN: Key<number>[] = [[2.55, 0], [3.05, 0.72], [3.45, 1]];
/** On the desk: side by side, to the right of the keyboard. */
export const SPOTS: Stand[] = [0.15, 0.4, 0.65, 0.89].map((x) => [x, DESK.y, -1.47, 0, -0.08, 0, 0.235]);
/** How low the upside-down city hangs over the nightmare. */
export const CEILING: Key<number>[] = [[1.5, 10], [2.5, 8.5], [3.45, 4.2]];

/* Sound follows the same clock ------------------------------------------------------------- */
export const CHAOS: Key<number>[] = [[1.46, 0], [1.75, 0.3], [2.5, 0.7], [3.1, 0.95], [3.4, 1], [3.44, 0]];
export const PURR: Key<number>[] = [[3.55, 0], [3.63, 1], [4.3, 0.85], [4.44, 0.1], [9.6, 0.1], [9.8, 0], [10.5, 0], [10.75, 0.22], [11.4, 0.26], [11.5, 0]];

/** How dark the shade behind the text is, and how far the picture steps aside for it. */
export const SHADE: Key<number>[] = [[0, 0], [0.58, 0], [0.61, 1], [11.44, 1], [11.5, 0]];

/* Alice: where she is, which way she faces, and whether she is asleep. She only ever moves while nobody is looking. */
export interface Cue { at: number; p: P3; h: number; asleep: boolean }
/** The chair, left the way he got up from it. */
export const CHAIR = { x: SEAT[0] + 0.02, z: SEAT[2] + 0.25, turn: 0.55 };
const ON_CHAIR: P3 = [CHAIR.x, 0.496, CHAIR.z];
export const ALICE: Cue[] = [
  { at: 0, p: ON_CHAIR, h: 0.35, asleep: true },
  { at: 1.47, p: [BED.x - 0.09, BED.top - 0.03, 2.22], h: 0.28, asleep: false },
  { at: 4.43, p: [-0.02, 1.013, -1.9], h: 0.42, asleep: true },
  // Out of the picture while he works on the last one; when the room comes back she is up, watching the snow.
  { at: 9.3, p: [0.22, 1.0, -1.96], h: 1.72, asleep: false },
  // And at night she has come to him.
  { at: 10.5, p: [BED.x - 0.02, 0.5, 1.62], h: 0.25, asleep: true },
];

/** Sideways nudge that keeps the subject centred on tall, narrow screens, and a step back where two have to fit. */
export const TALL_X: Key<number>[] = [[0.6, 0], [0.61, -0.42], [1.46, -0.42], [1.47, 0], [4.42, 0], [4.43, -0.12], [10.49, -0.12], [10.5, -0.42], [11.46, -0.42], [11.48, 0]];
export const TALL_BACK: Key<number>[] = [[3.49, 0], [3.5, -0.3], [4.42, -0.3], [4.45, 0.35], [10.4, 0.2], [10.5, 0]];
export const POINTER_FROM = 11.5;
