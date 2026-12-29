import type { P3 } from './grid';
import type { Key } from './math';
import { ACT_AT } from './chapters';
import { SLAB } from './platform';
import { BED, SEAT } from './room';

/*
 * The story, beat by beat. One beat is one chapter, and what a chapter says happens while its words are on screen:
 * the text of beat n is readable from about n - 0.25 to n + 0.25.
 *
 * First he looks for what is behind it all, then he builds something to stand on, then he builds on it. Every change of place or season is a blink: the eyes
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
    [1.36, [0.84, 1.56, -0.3, 0.53, 0.84, -1.45, 40]],
    // The board comes off the wall and stands up in front of him.
    [1.84, [0.7, 1.3, -0.02, 0.66, 1.0, -1.6, 40]],
    [2.26, [0.66, 1.24, 0.0, 0.66, 1.0, -1.6, 40]],
    [2.51, [0.62, 1.52, -0.34, 0.57, 0.84, -1.44, 40]],
  ] },
  { from: 2.52, place: 'desk', keys: [
    [2.52, [1.02, 1.55, 0.02, 0.34, 0.93, -1.45, 39]],
    [2.8, [1.06, 1.54, 0.1, 0.3, 0.94, -1.45, 39]],
    [3.02, [1.04, 1.52, 0.0, 0.42, 0.9, -1.44, 39]],
    [3.4, [0.92, 1.5, -0.2, 0.58, 0.85, -1.42, 39]],
    [4, [0.78, 1.45, -0.3, 0.59, 0.85, -1.41, 39]],
    [4.42, [0.72, 1.42, -0.36, 0.58, 0.85, -1.41, 39]],
    [5, [0.5, 1.12, -0.8, 0.25, 0.905, -1.36, 37]],
    [5.48, [0.44, 1.08, -0.84, 0.23, 0.905, -1.36, 37]],
  ] },
  // Down at the edge of the desk, to see what it all rests on.
  { from: 5.5, place: 'desk', keys: [
    [5.5, [0.74, 1.05, -0.12, 0.57, 0.875, -1.4, 38]],
    [6, [0.62, 1.0, -0.16, 0.57, 0.87, -1.4, 38]],
    [6.48, [0.57, 0.98, -0.18, 0.57, 0.87, -1.4, 38]],
  ] },
  // What is outside comes up to its back edge; beyond it is the window, and everybody who is waiting to hear.
  { from: 6.5, place: 'desk', keys: [
    [6.5, [0.76, 1.34, -0.36, 0.42, 0.93, -1.64, 40]],
    [7, [0.64, 1.26, -0.6, 0.37, 1.015, -1.7, 40]],
    [7.22, [0.62, 1.24, -0.61, 0.37, 1.04, -1.7, 40]],
    [7.48, [0.6, 1.22, -0.62, 0.37, 1.06, -1.72, 40]],
  ] },
  // And then what is put on top of it.
  { from: 7.5, place: 'desk', keys: [
    [7.5, [0.86, 1.46, -0.3, 0.46, 0.89, -1.44, 38]],
    [8, [0.52, 1.26, -0.72, 0.34, 0.9, -1.44, 37]],
    [8.4, [0.48, 1.2, -0.78, 0.33, 0.9, -1.44, 37]],
    // There in good time: some press the button as soon as they see it.
    [8.76, [0.97, 1.17, -0.89, 0.925, 0.95, -1.45, 36]],
    [9.4, [0.95, 1.12, -0.93, 0.92, 0.948, -1.45, 36]],
    [10, [0.7, 1.19, -0.84, 0.65, 0.92, -1.45, 37]],
    [10.22, [0.69, 1.19, -0.84, 0.65, 0.92, -1.45, 37]],
  ] },
  // In bed.
  { from: 10.24, place: 'bed', keys: [
    [10.24, [PILLOW[0], 1.1, 3.24, 0.98, 1.0, -2, 45]],
    [10.46, [PILLOW[0], 1.05, 3.33, 1.0, 0.98, -2, 45]],
  ] },
  // Inside the head: past all of it, then on one's back underneath.
  { from: 10.47, place: 'dream', keys: [
    [10.47, [-0.6, Y + 0.2, 7, 1.0, Y - 0.2, -20, 54]],
    [10.739, [-0.7, Y + 0.3, -1.5, 2.5, Y - 0.4, -30, 54]],
    [10.993, [-0.4, Y - 0.1, -19, 1.4, Y + 0.8, -40, 57]],
    [11.17, [0, Y - 0.6, -26, 0.6, Y + 3.8, -36, 62]],
    [11.475, [0, Y - 1.0, -27, 0.3, Y + 6.2, -35, 70]],
  ] },
  // Eyes open.
  { from: 11.5, place: 'bed', keys: [
    [11.5, [1.2, 1.06, 3.42, 1.02, 0.97, 2.3, 42]],
    [12.4, [1.16, 1.05, 3.36, 1.02, 0.97, 2.3, 40]],
  ] },
  // The next morning, back at the six desks; and in the end, all of it.
  { from: 12.43, place: 'desk', keys: [
    [12.43, [0.96, 1.4, -0.4, 0.6, 0.92, -1.45, 38]],
    [13, [0.68, 1.16, -0.86, 0.635, 0.925, -1.45, 35]],
    [13.42, [0.66, 1.14, -0.88, 0.635, 0.925, -1.45, 35]],
    [14, [0.65, 1.17, -0.82, 0.635, 0.915, -1.46, 36]],
    [14.42, [0.65, 1.16, -0.82, 0.635, 0.915, -1.46, 36]],
    [15, [0.92, 1.45, -0.08, 0.5, 1.03, -1.6, 44]],
    [15.45, [0.84, 1.45, -0.14, 0.5, 1.05, -1.65, 44]],
  ] },
  // First light.
  { from: 15.48, place: 'city', keys: [
    [15.48, [0.6, 1.7, -6.0, -1.0, 2.6, -30, 38]],
    [16, [0, 1.78, -3.1, -2.4, 4.1, -30, 40]],
  ] },
];
/** Which shot is on. */
export const shotAt = (b: number) => { let i = 0; while (i < SHOTS.length - 1 && b >= SHOTS[i + 1]!.from) i++; return i; };

/** How far the camera has gone from the city to the lit window: all the way in at first, and out of it at the end. */
export const TO_WINDOW: Key<number>[] = [[0.12, 0], [0.6, 1], [15.47, 1], [15.86, 0]];
/** Its light fills the picture for a moment on the way in. */
export const FLASH: Key<number>[] = [[0.5, 0], [0.595, 1], [0.625, 1], [0.76, 0]];

/** The eyelids: 0 open, 1 shut. */
export const LIDS: Key<number>[] = [
  [2.47, 0], [2.512, 1], [2.528, 1], [2.58, 0],
  [5.45, 0], [5.492, 1], [5.508, 1], [5.56, 0], [6.45, 0], [6.492, 1], [6.508, 1], [6.56, 0], [7.45, 0], [7.492, 1], [7.508, 1], [7.56, 0],
  [10.19, 0], [10.232, 1], [10.248, 1], [10.29, 0], [10.41, 0], [10.458, 1], [10.476, 1], [10.515, 0],
  [11.439, 0], [11.475, 1], [11.53, 1], [11.6, 0.5], [11.64, 0.84], [11.72, 0], [12.37, 0], [12.42, 1], [12.44, 1], [12.5, 0], [15.38, 0], [15.46, 1], [15.49, 1], [15.6, 0],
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
  { ...late, at: 3.42 },
  { ...early, at: 3.72 },
  { ...day, at: 4.2 },
  { ...day, at: 5.49 },
  { ...late, at: 5.5, ambient: 0.7, key: [0.75, 1.75, 0.3, 0.55, 0.82, -1.4, 15, 0.5] },
  { ...late, at: 6.49, ambient: 0.7, key: [0.75, 1.75, 0.3, 0.55, 0.82, -1.4, 15, 0.5] },
  { ...late, at: 6.5, ambient: 0.62, night: 1, glow: 1.35, key: [0.7, 2.1, -0.2, 0.42, 0.84, -1.6, 15, 0.52] },
  { ...late, at: 7.49, ambient: 0.62, night: 1, glow: 1.35, key: [0.7, 2.1, -0.2, 0.42, 0.84, -1.6, 15, 0.52] },
  { ...early, at: 7.5 },
  { ...day, at: 8 },
  { ...day, at: 9.4, dawn: 0.3 },
  { ...late, at: 9.95, ambient: 0.6 },
  { ...late, at: 10.23, ambient: 0.6 },
  { ...evening, at: 10.24 },
  { ...evening, at: 10.32 },
  { ...evening, at: 10.38, bed: 0, power: 3, ambient: 0.9, key: [1.7, 3.1, 1.6, 1.9, 0.5, -1.0, 0, 0.8] },
  { ...dream, at: 10.47 },
  { ...dream, at: 11.094, low: '#0a0709' },
  { ...dream, at: 11.47, low: '#1c0608', top: '#080204', power: 1 },
  { ...quiet, at: 11.5 },
  { ...quiet, at: 12.41 },
  { ...early, at: 12.44 },
  { ...day, at: 13.1 },
  { ...day, at: 14.4, dawn: 0.3 },
  { ...late, at: 14.84 },
  { ...late, at: 15.46 },
  { ...night, at: 15.5, top: '#12233a', low: '#7a5648', night: 0.25, glow: 1.05, flakes: 0.3, wind: 0.14, disc: 0, dawn: 0.8, day: 0.12 },
  { ...night, at: 16, top: '#24426a', low: '#c08468', night: 0.1, glow: 0.95, flakes: 0.25, wind: 0.14, disc: 0, dawn: 1, day: 0.3 },
];

/* What gets done --------------------------------------------------------------------- */
/** From trouble to order, once per act, for those who scroll past without touching anything. */
export const SOLVE: Key<number>[][] = ACT_AT.map((n) => [[n - 0.02, 0], [n + 0.24, 1]]);
/** The two pages leave the monitor and lie down. */
export const OUT: Key<number>[] = [[2.72, 0], [2.96, 1]];
/** When each piece of work is set down on the slab: the queue, the tower, the six desks. */
export const ARRIVE: [number, number][] = [[7.56, 7.84], [8.5, 8.78], [9.5, 9.8]];
/** The outside systems stand behind the slab when the eyes open; what happens is that they get connected. */
export const DOCK: Key<number>[] = [[6.495, 0], [6.506, 1]];
/** The sheets stand up as a wall before they are turned over, and lie down as a plan once they are one. */
export const WALL: Key<number>[] = [[1.46, 0], [1.86, 1], [2.519, 1], [2.52, 0]];
export const LAID: Key<number>[] = [[2.28, 0], [2.47, 1], [2.519, 1], [2.52, 0]];
/** The controls on the slab sink back in behind closed eyes. */
export const SUNK: Key<number>[] = [[5.46, 0], [5.5, 1]];
/** The city outside: at peace on most evenings, wide awake at 03:47. */
export const CALM: Key<number>[] = [[11.449, 1], [11.475, 0], [12.9, 0], [14.6, 1]];
/** One after the other they go to bed, until a single window is left. */
export const EVENING: Key<number>[] = [[0, 1], [0.1, 1], [0.5, 0], [0.62, 0.35], [11.449, 0.35], [11.475, 0]];
/** When the others are on the line. */
export const CALL: Key<number>[] = [[5.5, 0], [5.52, 1], [8.45, 1], [8.6, 0], [8.7, 0], [8.85, 1], [9.4, 1], [9.55, 0]];

/** Where something is: position, rotation, size. */
export type Stand = [x: number, y: number, z: number, rx: number, ry: number, rz: number, size: number];
/** In the nightmare: along the way, then leaning over whoever lies there. */
export const GIANTS: [passing: Stand, leaning: Stand][] = [
  [[4.2, Y - 3.4, -15, 0, -0.3, 0, 8], [-3.6, Y + 5.2, -33.5, 1.0, 0.5, 1.0, 8]],
  [[0.2, Y - 5.5, -50, 0, 0.3, 0, 15], [0.6, Y - 3.5, -41.5, 0.5, 0.4, 0.08, 13]],
  [[3.0, Y - 1.6, -26, 0.35, -0.3, 0, 8], [4.6, Y + 5.6, -34, 1.15, -0.25, -0.5, 9]],
];
export const LEAN: Key<number>[] = [[11.018, 0], [11.272, 0.72], [11.475, 1]];
/** On the slab, side by side: the ship on the left, the tower at the far end, the six desks between them. */
export const SPOTS: Stand[] = [0.3, 0.894, 0.612].map((x) => [x, SLAB.top, -1.452, 0, -0.05, 0, 0.235]);
/** How low the upside-down city hangs over the nightmare. */
export const CEILING: Key<number>[] = [[10.485, 10], [10.993, 8.5], [11.475, 4.2]];

/* Sound follows the same clock ------------------------------------------------------------- */
export const CHAOS: Key<number>[] = [[10.46, 0], [10.612, 0.3], [10.993, 0.7], [11.297, 0.95], [11.449, 1], [11.47, 0]];
/** Paper in the air: the notes over the roofs, the folders that go from desk to desk. The notifications add their own. */
export const PAPER: Key<number>[] = [[0, 0.3], [0.5, 0.3], [0.58, 0], [9.6, 0], [9.8, 0.75], [10.16, 0.75], [10.22, 0], [14.6, 0], [14.8, 0.2], [15.4, 0.2], [15.46, 0]];
/** In front of the window, or out in the open. */
export const OUTSIDE: Key<number>[] = [[0.42, 1], [0.6, 0], [15.46, 0], [15.6, 1]];
export const PURR: Key<number>[] = [[0.7, 0], [5.5, 0], [5.55, 0.16], [6.42, 0.16], [6.5, 0.05], [7.5, 0], [11.485, 0], [11.54, 1], [12.34, 0.85], [12.44, 0.08], [14.4, 0.08], [14.7, 0]];

/** How dark the shade behind the text is, and how far the picture steps aside for it. */
export const SHADE: Key<number>[] = [[0, 0], [0.58, 0], [0.61, 1], [15.44, 1], [15.5, 0]];

/* Alice: where she is, which way she faces, and whether she is asleep. She only ever moves while nobody is looking. */
export interface Cue { at: number; p: P3; h: number; asleep: boolean }
/** The chair, left the way he got up from it. */
export const CHAIR = { x: SEAT[0] + 0.02, z: SEAT[2] + 0.25, turn: 0.55 };
const ON_CHAIR: P3 = [CHAIR.x, 0.496, CHAIR.z], ON_SILL: P3 = [-0.02, 1.013, -1.9];
export const ALICE: Cue[] = [
  { at: 0, p: ON_SILL, h: 0.42, asleep: true },
  // On top of everything, while it is being changed underneath her.
  { at: 5.5, p: [0.6, SLAB.top + 0.012, -1.47], h: 0.42, asleep: true },
  { at: 6.5, p: ON_SILL, h: 0.42, asleep: true },
  { at: 10.24, p: ON_CHAIR, h: 0.35, asleep: true },
  { at: 10.47, p: [BED.x - 0.09, BED.top - 0.03, 2.22], h: 0.28, asleep: false },
  { at: 12.43, p: ON_SILL, h: 0.42, asleep: true },
  // Out of the picture while he works on the last one; when the room comes back she is up, watching the snow.
  { at: 14.2, p: [0.22, 1.0, -1.96], h: 1.72, asleep: false },
];

/** Sideways nudge that keeps the subject centred on tall, narrow screens, and a step back where two have to fit. */
export const TALL_X: Key<number>[] = [[10.23, 0], [10.24, -0.42], [10.46, -0.42], [10.47, 0], [12.42, 0], [12.43, 0.02], [14.5, 0.02], [15, -0.1], [15.46, -0.1], [15.48, 0]];
export const TALL_BACK: Key<number>[] = [[0.6, 0], [0.61, 0.3], [1.5, 0.3], [1.9, 0.12], [2.51, 0.12], [2.52, 0.3], [4.5, 0.34], [5, 0.05], [5.49, 0.05], [5.5, 0.4], [6.49, 0.4], [6.5, 0.36], [7.49, 0.36], [7.5, 0.1], [10.23, 0.1], [10.24, 0], [11.495, 0], [11.5, -0.3], [12.42, -0.3], [12.43, 0.12], [14.5, 0.12], [15, 0.2], [15.46, 0.2], [15.48, 0]];
export const POINTER_FROM = 15.5;
