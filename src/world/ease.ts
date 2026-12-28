import type { Node } from './felt';

/** Smoothstep that is also defined when `a` is larger than `b`; the built-in one is not on every GPU. */
export const smoothstep = (a: Node, b: Node, x: Node): Node => {
  const t: Node = x.sub(a).div(b.sub(a)).clamp(0, 1);
  return t.mul(t).mul(t.mul(-2).add(3));
};
