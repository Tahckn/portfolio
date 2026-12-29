import type { Foley } from '../ui/foley';
import type { Hit } from '../ui/sound';
import { GROUPS, type Act } from './chapters';
import { LANDS } from './links';
import { rng } from './math';
import { turnsAt } from './notes';
import { OLD } from './platform';
import { ARRIVE, OUT } from './story';

/*
 * What can be heard, and at which moment of a movement. A cue sits on the clock of the thing that moves: how far an act
 * has got, or the beat itself. So it comes when the thing gets there, however fast somebody scrolls.
 */
export interface Cue { act?: Act; at: number; sound: Foley | 'chord'; how?: Hit }

/** When a movement that eases in and out has got to `s`. */
const eased = (s: number) => 0.5 - Math.sin(Math.asin(1 - 2 * s) / 3);
/** The same for acts that wait for a hand to get there first. */
const byHand = (s: number) => 0.27 + 0.5 * eased(s);
const rand = rng(29), some = (from: number, to: number) => from + rand() * (to - from);
const row = (n: number, f: (i: number) => Cue): Cue[] => Array.from({ length: n }, (_, i) => f(i));

export const CUES: Cue[] = [
  // Down onto the desk, one here and one there.
  ...row(15, (i) => ({ at: 0.79 + i * 0.0115, sound: 'land', how: { pan: some(-0.1, 0.75), gain: some(0.35, 0.8), rate: some(0.9, 1.2) } })),
  { act: 'notes', at: 0.24, sound: 'rustle', how: { pan: 0.35 } },
  { act: 'notes', at: 0.52, sound: 'rustle', how: { pan: 0.15, gain: 0.7, rate: 1.12 } },
  ...row(6, (i) => ({ act: 'notes', at: 0.62 + i * 0.05, sound: 'land', how: { pan: 0.05 + i * 0.11, gain: 0.5, rate: 1.25 } })),
  // Up off the board, over, and every one that follows; from the hand outwards.
  { at: 1.5, sound: 'rustle', how: { pan: 0.25, gain: 0.8, rate: 0.9 } },
  { at: 1.68, sound: 'rustle', how: { pan: 0.4, gain: 0.45, rate: 1.1 } },
  ...GROUPS.flatMap((_, k) => row(4, (j) => {
    const { from, first } = turnsAt(k, j);
    return { act: 'root', at: from + 0.1, sound: 'flick', how: { pan: 0.2 + (k - 3.5) * 0.14, gain: first ? 1.25 : some(0.45, 0.85), rate: first ? 0.92 : some(0.95, 1.25), wet: 0.4 } };
  })),
  { act: 'root', at: 0.93, sound: 'land', how: { pan: 0.25, gain: 1.1, rate: 0.75, wet: 0.5 } },
  { at: 2.36, sound: 'sheet', how: { pan: 0.2 } },
  // Two pages come off the monitor.
  { at: OUT[0]![0] + 0.04, sound: 'flick', how: { pan: -0.2, rate: 0.62, gain: 0.9 } },
  { at: OUT[1]![0] - 0.07, sound: 'set', how: { pan: 0.05, gain: 0.7, rate: 1.1 } },
  { at: OUT[1]![0] - 0.012, sound: 'set', how: { pan: 0.45, gain: 0.7, rate: 1.04 } },
  { act: 'pages', at: 0.32, sound: 'drag', how: { pan: 0.4, gain: 0.7, rate: 1.1 } },
  { act: 'pages', at: 0.75, sound: 'knock', how: { pan: 0.25, gain: 1.2, rate: 0.8 } },
  { act: 'pages', at: 0.765, sound: 'latch', how: { pan: 0.25, gain: 0.8 } },
  // The die, and what stands up where it was.
  { act: 'kit', at: 0.395, sound: 'stamp', how: { pan: 0.2, wet: 0.4 } },
  { act: 'kit', at: 0.58, sound: 'lift', how: { pan: 0.2 } },
  ...row(7, (i) => ({ act: 'kit', at: 0.62 + i * 0.034, sound: 'tile', how: { pan: -0.1 + ((i * 3) % 7) * 0.1, gain: 0.3, rate: 0.9 + i * 0.07, wet: 0.45 } })),
  { act: 'gate', at: 0.3, sound: 'drag', how: { pan: 0.1, gain: 0.75, rate: 1.35 } },
  { act: 'gate', at: 0.85, sound: 'fall', how: { pan: -0.2, wet: 0.45 } },
  { act: 'gate', at: 0.95, sound: 'latch', how: { pan: 0, wet: 0.4 } },
  // Out with a big one, in with three small ones, under a cat that must not wake up.
  ...OLD.slice(0, 3).flatMap((x, i): Cue[] => {
    const at = (q: number) => 0.12 + i * 0.24 + q * 0.3, pan = 0.15 + x;
    return [
      { act: 'under', at: at(0.03), sound: 'drag', how: { pan, rate: 0.86 + i * 0.05 } },
      ...row(3, (n) => ({ act: 'under', at: at(0.74 + n * 0.1), sound: 'tile', how: { pan: pan + (n - 1) * 0.08, gain: 0.95, rate: 0.86 + n * 0.07 } } satisfies Cue)),
    ];
  }),
  ...LANDS.map((s, i): Cue => ({ act: 'link', at: eased(s), sound: 'bridge', how: { pan: -0.05 + i * 0.25, rate: 1.08 - i * 0.08 } })),
  { act: 'link', at: eased(0.6), sound: 'flock', how: { pan: 0.35, wet: 0.5 } },
  // What is set down on it, and what that then does.
  ...ARRIVE.map(([, end], i): Cue => ({ at: end - 0.012, sound: 'set', how: { pan: [-0.05, 0.3, 0.2][i]!, rate: [1, 0.92, 1.05][i]! } })),
  ...row(4, (i) => ({ act: 'ship', at: eased(0.56 + i * 0.1), sound: 'latch', how: { pan: 0.3 - ((i * 2) % 5) * 0.1, gain: 0.45, rate: 0.8 + i * 0.05 } })),
  { act: 'ship', at: eased(0.93), sound: 'horn', how: { pan: 0.1, wet: 1.1 } },
  ...row(7, (i) => ({ act: 'rules', at: byHand(0.4 + i * 0.085), sound: 'knock', how: { pan: 0.3, gain: 0.8, rate: 0.82 + i * 0.075 } })),
  // The days, one on top of the other on every desk; then what they were really waiting for.
  ...row(12, (i) => ({ act: 'records', at: 0.2 + i * 0.036, sound: 'tile', how: { pan: 0.2 + Math.sin(i * 2.4) * 0.4, gain: 0.32, rate: 0.8 + (i % 6) * 0.05 } })),
  ...row(4, (i) => ({ act: 'records', at: 0.7 + i * 0.05, sound: 'flick', how: { pan: -0.05 + i * 0.16, gain: 0.7, rate: 1.1 } })),
  { act: 'board', at: byHand(0.1), sound: 'drag', how: { pan: 0.25, gain: 0.45, rate: 1.5 } },
  { act: 'board', at: byHand(0.61), sound: 'knock', how: { pan: 0.2, gain: 1.3, rate: 0.72 } },
  ...row(9, (i) => ({ act: 'board', at: byHand(0.63 + i * 0.036), sound: 'tile', how: { pan: -0.1 + ((i * 4) % 9) * 0.08, gain: 0.38, rate: 1.05 + i * 0.03 } })),
  { at: 14.72, sound: 'chord' },
];
