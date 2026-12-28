import { Vector4 } from 'three/webgpu';
import { uniform, vec4 } from 'three/tsl';
import type { Node } from './felt';
import { clamp } from './math';

/*
 * What the window looks out on. Every restless window is somebody kept awake; four districts settle down one after
 * the other, as the problem that kept them up is solved on the desk.
 */
export type P3 = [x: number, y: number, z: number];

export const GROUND = -5.2;

/** How settled each district is: the avenue, east of it, the far side, west of it. */
export const uCalm = uniform(new Vector4(0, 0, 0, 0));
/** The avenue: how far the cars have rolled, in metres. */
export const uRoll = uniform(0);
/** Late evening, when people are still up because they want to be. */
export const uEvening = uniform(0);

/** Picks the value of one district out of a vec4. `zone` is 1 … 4; anything else gives 0. */
export const ofZone = (v: Node, zone: Node): Node => {
  const is = (k: number): Node => zone.sub(k).abs().lessThan(0.5).select(1, 0);
  return v.dot(vec4(is(1), is(2), is(3), is(4)));
};

/** The avenue runs from below the window towards the mountain. */
export const AVENUE = { near: -9, far: -74, half: 1.7, gate: -31 };
export const avenueX = (z: number) => -4.2 + (-z - 10) * 0.075;

export interface Place { zone: number; rank: number }
/** Which district a building stands in, and how late it settles (0 … 1). */
export function place(x: number, z: number): Place {
  const side = x - avenueX(z);
  if (z < -39) return { zone: 3, rank: clamp(Math.abs(side) / 34) };
  if (Math.abs(side) < 4.4) return { zone: 1, rank: clamp((-z - 13) / 26) };
  return { zone: side > 0 ? 2 : 4, rank: clamp((Math.abs(side) - 4.4) / 18) };
}
