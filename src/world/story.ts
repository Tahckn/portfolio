import type { P3 } from './grid';
import type { Key } from './math';
import { ACT_AT } from './chapters';
import { SLAB } from './platform';
import { BED, SEAT } from './room';

/*
 * The story, beat by beat. One beat is one chapter, and what a chapter says happens while its words are on screen:
 * the text of beat n is readable from about n - 0.25 to n + 0.25.
 *
 * First he builds something to stand on, then he builds on it. Every change of place or season is a blink: the eyes
 * close, the camera is somewhere else, the eyes open.
 */

/** The nightmare is built far above the room, where none of its lamps reach. */
export const DREAM_Y = 80;
const Y = DREAM_Y;
/** Lying in bed, looking past one's own feet at the window. */
const PILLOW: P3 = [BED.x - 0.03, 1.08, 3.3];

/* Camera: position, target, field of view. Each shot is one unbroken move. */
export interface Shot { from: number; place: 'city' | 'desk' | 'bed' | 'dream'; keys: Key<number[]>[] }
export const SHOTS: Shot[] = [
  // The city at night. One window is still lit; `Window` below takes the camera the rest of the way in.
  { from: 0, place: 'city', keys: [
    [0, [0, 1.78, -3.1, -2.4, 4.3, -30, 40]],
    [0.6, [0.6, 1.7, -6.0, -1.0, 2.6, -30, 38]],
  ] },
  // Behind that window somebody is still working. What is on his monitor comes down onto the desk.
  { from: 0.61, place: 'desk', keys: [
    [0.61, [1.3, 1.62, 1.1, -0.12, 1.08, -1.45, 40]],
    [0.78, [1.12, 1.56, 0.5, 0.14, 0.96, -1.44, 39]],
    // What has landed on the desk.
    [1, [0.82, 1.6, -0.36, 0.53, 0.8, -1.4, 40]],
    [1.42, [0.84, 1.56, -0.3, 0.53, 0.84, -1.45, 40]],
    [1.8, [1.06, 1.54, 0.1, 0.3, 0.94, -1.45, 39]],
    [2.02, [1.04, 1.52, 0.0, 0.42, 0.9, -1.44, 39]],
    [2.4, [0.92, 1.5, -0.2, 0.58, 0.85, -1.42, 39]],
    [3, [0.78, 1.45, -0.3, 0.59, 0.85, -1.41, 39]],
    [3.42, [0.72, 1.42, -0.36, 0.58, 0.85, -1.41, 39]],
    [4, [0.5, 1.12, -0.8, 0.25, 0.905, -1.36, 37]],
    [4.48, [0.44, 1.08, -0.84, 0.23, 0.905, -1.36, 37]],
  ] },
  // Down at the edge of the desk, to see what it all rests on.
  { from: 4.5, place: 'desk', keys: [
    [4.5, [0.74, 1.05, -0.12, 0.57, 0.875, -1.4, 38]],
    [5, [0.62, 1.0, -0.16, 0.57, 0.87, -1.4, 38]],
    [5.48, [0.57, 0.98, -0.18, 0.57, 0.87, -1.4, 38]],
  ] },
  // And then what is put on top of it.
  { from: 5.5, place: 'desk', keys: [
    [5.5, [0.86, 1.46, -0.3, 0.46, 0.89, -1.44, 38]],
    [6, [0.52, 1.26, -0.72, 0.34, 0.9, -1.44, 37]],
    [6.4, [0.48, 1.2, -0.78, 0.33, 0.9, -1.44, 37]],
    [7, [0.95, 1.16, -0.9, 0.885, 0.95, -1.45, 36]],
    [7.4, [0.94, 1.12, -0.93, 0.89, 0.948, -1.45, 36]],
    [8, [0.7, 1.19, -0.84, 0.65, 0.92, -1.45, 37]],
    [8.22, [0.69, 1.19, -0.84, 0.65, 0.92, -1.45, 37]],
  ] },
  // In bed.
  { from: 8.24, place: 'bed', keys: [
    [8.24, [PILLOW[0], 1.1, 3.24, 0.98, 1.0, -2, 45]],
    [8.46, [PILLOW[0], 1.05, 3.33, 1.0, 0.98, -2, 45]],
  ] },
  // Inside the head: past all of it, then on one's back underneath.
  { from: 8.47, place: 'dream', keys: [
    [8.47, [-0.6, Y + 0.2, 7, 1.0, Y - 0.2, -20, 54]],
    [9, [-0.7, Y + 0.3, -1.5, 2.5, Y - 0.4, -30, 54]],
    [9.5, [-0.4, Y - 0.1, -19, 1.4, Y + 0.8, -40, 57]],
    [9.85, [0, Y - 0.6, -26, 0.6, Y + 3.8, -36, 62]],
    [10.45, [0, Y - 1.0, -27, 0.3, Y + 6.2, -35, 70]],
  ] },
  // Eyes open.
  { from: 10.5, place: 'bed', keys: [
    [10.5, [1.2, 1.06, 3.42, 1.02, 0.97, 2.3, 42]],
    [11.4, [1.16, 1.05, 3.36, 1.02, 0.97, 2.3, 40]],
  ] },
  // The next morning, back at the six desks; and in the end, all of it.
  { from: 11.43, place: 'desk', keys: [
    [11.43, [0.96, 1.4, -0.4, 0.6, 0.92, -1.45, 38]],
    [12, [0.68, 1.16, -0.86, 0.635, 0.925, -1.45, 35]],
    [12.42, [0.66, 1.14, -0.88, 0.635, 0.925, -1.45, 35]],
    [13, [0.65, 1.17, -0.82, 0.635, 0.915, -1.46, 36]],
    [13.42, [0.65, 1.16, -0.82, 0.635, 0.915, -1.46, 36]],
    [14, [0.92, 1.45, -0.08, 0.5, 1.03, -1.6, 44]],
    [14.45, [0.84, 1.45, -0.14, 0.5, 1.05, -1.65, 44]],
  ] },
  // First light.
  { from: 14.48, place: 'city', keys: [
    [14.48, [0.6, 1.7, -6.0, -1.0, 2.6, -30, 38]],
    [15, [0, 1.78, -3.1, -2.4, 4.1, -30, 40]],
  ] },
];
/** Which shot is on. */
export const shotAt = (b: number) => { let i = 0; while (i < SHOTS.length - 1 && b >= SHOTS[i + 1]!.from) i++; return i; };

/** How far the camera has gone from the city to the lit window: all the way in at first, and out of it at the end. */
export const TO_WINDOW: Key<number>[] = [[0.12, 0], [0.6, 1], [14.47, 1], [14.86, 0]];
/** Its light fills the picture for a moment on the way in. */
export const FLASH: Key<number>[] = [[0.5, 0], [0.595, 1], [0.625, 1], [0.76, 0]];

/** The eyelids: 0 open, 1 shut. */
export const LIDS: Key<number>[] = [
  [1.45, 0], [1.52, 1], [1.54, 1], [1.62, 0],
  [4.43, 0], [4.488, 1], [4.512, 1], [4.59, 0], [5.42, 0], [5.488, 1], [5.512, 1], [5.6, 0],
  [8.16, 0], [8.23, 1], [8.25, 1], [8.31, 0], [8.37, 0], [8.445, 1], [8.485, 1], [8.59, 0],
  [10.38, 0], [10.45, 1], [10.53, 1], [10.6, 0.5], [10.64, 0.84], [10.72, 0], [11.37, 0], [11.42, 1], [11.44, 1], [11.5, 0], [14.38, 0], [14.46, 1], [14.49, 1], [14.6, 0],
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
const WARM = '#ffd2a0';
const night: Omit<Mood, 'at'> = { moon: '#8fb8d8', power: 1.0, top: '#02060a', low: '#0c242d', ambient: 0.28, lamp: 0, bed: 0, screen: 0, night: 1, glow: 1.1, wind: 0.2, flakes: 0.7, disc: 1, day: 0, dawn: 0, tint: WARM, key: [2.4, 3.0, 2.2, 1.7, 0.4, 0.2, 0, 0.9] };
const dream: Omit<Mood, 'at'> = { ...night, moon: '#6d8fc4', power: 0.75, top: '#010206', low: '#05070d', ambient: 0.16, night: 0, glow: 1.2, disc: 0 };
/** Working late, by the lamp on the desk. */
const late: Omit<Mood, 'at'> = { ...night, screen: 1.05, moon: '#8f9cc0', power: 0.35, top: '#060c18', low: '#222c3c', ambient: 0.42, lamp: 4.4, night: 0.9, glow: 1.25, key: [0.5, 2.3, 0.3, 0.5, 0.8, -1.4, 17, 0.55] };
const day: Omit<Mood, 'at'> = { ...night, screen: 1.05, moon: '#ffe9cc', power: 4.2, top: '#6d9ccb', low: '#ecd2b4', ambient: 2.2, night: 0, glow: 0.8, wind: 0.12, flakes: 0.2, disc: 0, day: 1, dawn: 0.5, key: [1.4, 3.0, 0.4, 0.4, 0.8, -1.3, 26, 0.62] };
const early: Omit<Mood, 'at'> = { ...day, moon: '#ffdcb8', power: 2.6, top: '#5580ad', low: '#f0bd92', ambient: 1.9, day: 0.85, dawn: 1 };
/** Evening by the bedside lamp; the moon and the snow light the rest of the room. */
const evening: Omit<Mood, 'at'> = { ...night, bed: 7, moon: '#9cc0e0', power: 4, ambient: 1.7, key: [1.7, 3.1, 1.6, 1.9, 0.5, -1.0, 34, 0.8] };
const quiet: Omit<Mood, 'at'> = { ...night, moon: '#b4cfe8', power: 4.5, ambient: 1.8, tint: '#f3ead9', key: [0.7, 2.7, 3.5, 1.05, 0.85, 2.3, 4.6, 0.46], night: 0.9, wind: 0.12, flakes: 0.5 };
export const MOODS: Mood[] = [
  { ...night, at: 0 },
  { ...night, at: 0.6 },
  { ...late, at: 0.61 },
  { ...late, at: 2.42 },
  { ...early, at: 2.72 },
  { ...day, at: 3.2 },
  { ...day, at: 4.49 },
  { ...late, at: 4.5, ambient: 0.7, key: [0.75, 1.75, 0.3, 0.55, 0.82, -1.4, 15, 0.5] },
  { ...late, at: 5.49, ambient: 0.7, key: [0.75, 1.75, 0.3, 0.55, 0.82, -1.4, 15, 0.5] },
  { ...early, at: 5.5 },
  { ...day, at: 6 },
  { ...day, at: 7.4, dawn: 0.3 },
  { ...late, at: 7.95, ambient: 0.6 },
  { ...late, at: 8.23, ambient: 0.6 },
  { ...evening, at: 8.24 },
  { ...evening, at: 8.32 },
  { ...evening, at: 8.38, bed: 0, power: 3, ambient: 0.9, key: [1.7, 3.1, 1.6, 1.9, 0.5, -1.0, 0, 0.8] },
  { ...dream, at: 8.47 },
  { ...dream, at: 9.7, low: '#0a0709' },
  { ...dream, at: 10.44, low: '#1c0608', top: '#080204', power: 1 },
  { ...quiet, at: 10.5 },
  { ...quiet, at: 11.41 },
  { ...early, at: 11.44 },
  { ...day, at: 12.1 },
  { ...day, at: 13.4, dawn: 0.3 },
  { ...late, at: 13.84 },
  { ...late, at: 14.46 },
  { ...night, at: 14.5, top: '#12233a', low: '#7a5648', night: 0.25, glow: 1.05, flakes: 0.3, wind: 0.14, disc: 0, dawn: 0.8, day: 0.12 },
  { ...night, at: 15, top: '#24426a', low: '#c08468', night: 0.1, glow: 0.95, flakes: 0.25, wind: 0.14, disc: 0, dawn: 1, day: 0.3 },
];

/* What gets done --------------------------------------------------------------------- */
/** From trouble to order, once per act, for those who scroll past without touching anything. */
export const SOLVE: Key<number>[][] = ACT_AT.map((n) => [[n - 0.02, 0], [n + 0.24, 1]]);
/** The two pages leave the monitor and lie down. */
export const OUT: Key<number>[] = [[1.72, 0], [1.96, 1]];
/** When each piece of work is set down on the slab: the queue, the tower, the six desks. */
export const ARRIVE: [number, number][] = [[5.56, 5.84], [6.5, 6.78], [7.5, 7.8]];
/** The controls on the slab sink back in behind closed eyes. */
export const SUNK: Key<number>[] = [[4.46, 0], [4.5, 1]];
/** The city outside: at peace on most evenings, wide awake at 03:47. */
export const CALM: Key<number>[] = [[10.4, 1], [10.45, 0], [11.9, 0], [13.6, 1]];
/** One after the other they go to bed, until a single window is left. */
export const EVENING: Key<number>[] = [[0, 1], [0.1, 1], [0.5, 0], [0.62, 0.35], [10.4, 0.35], [10.45, 0]];
/** When the others are on the line. */
export const CALL: Key<number>[] = [[4.5, 0], [4.52, 1], [6.45, 1], [6.6, 0], [6.7, 0], [6.85, 1], [7.4, 1], [7.55, 0]];

/** Where something is: position, rotation, size. */
export type Stand = [x: number, y: number, z: number, rx: number, ry: number, rz: number, size: number];
/** In the nightmare: along the way, then leaning over whoever lies there. */
export const GIANTS: [passing: Stand, leaning: Stand][] = [
  [[4.2, Y - 3.4, -15, 0, -0.3, 0, 8], [-3.6, Y + 5.2, -33.5, 1.0, 0.5, 1.0, 8]],
  [[0.2, Y - 5.5, -50, 0, 0.3, 0, 15], [0.6, Y - 3.5, -41.5, 0.5, 0.4, 0.08, 13]],
  [[3.0, Y - 1.6, -26, 0.35, -0.3, 0, 8], [4.6, Y + 5.6, -34, 1.15, -0.25, -0.5, 9]],
];
export const LEAN: Key<number>[] = [[9.55, 0], [10.05, 0.72], [10.45, 1]];
/** On the slab, side by side: the ship on the left, the tower at the far end, the six desks between them. */
export const SPOTS: Stand[] = [0.3, 0.894, 0.612].map((x) => [x, SLAB.top, -1.452, 0, -0.05, 0, 0.235]);
/** How low the upside-down city hangs over the nightmare. */
export const CEILING: Key<number>[] = [[8.5, 10], [9.5, 8.5], [10.45, 4.2]];

/* Sound follows the same clock ------------------------------------------------------------- */
export const CHAOS: Key<number>[] = [[8.46, 0], [8.75, 0.3], [9.5, 0.7], [10.1, 0.95], [10.4, 1], [10.44, 0]];
export const PURR: Key<number>[] = [[0.7, 0], [4.5, 0], [4.55, 0.16], [5.42, 0.16], [5.5, 0], [10.47, 0], [10.54, 1], [11.34, 0.85], [11.44, 0.08], [13.4, 0.08], [13.7, 0]];

/** How dark the shade behind the text is, and how far the picture steps aside for it. */
export const SHADE: Key<number>[] = [[0, 0], [0.58, 0], [0.61, 1], [14.44, 1], [14.5, 0]];

/* Alice: where she is, which way she faces, and whether she is asleep. She only ever moves while nobody is looking. */
export interface Cue { at: number; p: P3; h: number; asleep: boolean }
/** The chair, left the way he got up from it. */
export const CHAIR = { x: SEAT[0] + 0.02, z: SEAT[2] + 0.25, turn: 0.55 };
const ON_CHAIR: P3 = [CHAIR.x, 0.496, CHAIR.z], ON_SILL: P3 = [-0.02, 1.013, -1.9];
export const ALICE: Cue[] = [
  { at: 0, p: ON_SILL, h: 0.42, asleep: true },
  // On top of everything, while it is being changed underneath her.
  { at: 4.5, p: [0.6, SLAB.top + 0.012, -1.47], h: 0.42, asleep: true },
  { at: 5.5, p: ON_SILL, h: 0.42, asleep: true },
  { at: 8.24, p: ON_CHAIR, h: 0.35, asleep: true },
  { at: 8.47, p: [BED.x - 0.09, BED.top - 0.03, 2.22], h: 0.28, asleep: false },
  { at: 11.43, p: ON_SILL, h: 0.42, asleep: true },
  // Out of the picture while he works on the last one; when the room comes back she is up, watching the snow.
  { at: 13.2, p: [0.22, 1.0, -1.96], h: 1.72, asleep: false },
];

/** Sideways nudge that keeps the subject centred on tall, narrow screens, and a step back where two have to fit. */
export const TALL_X: Key<number>[] = [[8.23, 0], [8.24, -0.42], [8.46, -0.42], [8.47, 0], [11.42, 0], [11.43, 0.02], [13.5, 0.02], [14, -0.1], [14.46, -0.1], [14.48, 0]];
export const TALL_BACK: Key<number>[] = [[0.6, 0], [0.61, 0.3], [3.5, 0.34], [4, 0.05], [4.49, 0.05], [4.5, 0.4], [5.49, 0.4], [5.5, 0.1], [8.23, 0.1], [8.24, 0], [10.49, 0], [10.5, -0.3], [11.42, -0.3], [11.43, 0.12], [13.5, 0.12], [14, 0.2], [14.46, 0.2], [14.48, 0]];
export const POINTER_FROM = 14.5;
