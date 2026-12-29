import {
  AdditiveBlending, BoxGeometry, BufferAttribute, CanvasTexture, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, PlaneGeometry, Shape, SRGBColorSpace, Vector2, Vector3,
  type BufferGeometry, type Object3D,
} from 'three/webgpu';
import { attribute, cos, float, fract, mix, normalLocal, positionGeometry, sin, step, texture, transformNormalToView, uniform, uv, varying, vec2, vec3 } from 'three/tsl';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { smoothstep } from './ease';
import type { Node } from './felt';
import { GROUND } from './grid';
import { clamp, lerp, ramp, rng, smooth } from './math';
import { SLAB, uAccent } from './platform';
import { WINDOW } from './room';

/*
 * What is not ours but has to be talked to: the port, the companies we work with, the ERP. They are set down behind the
 * slab, each lets down a short bridge onto its edge, and from then on things cross over by themselves. Whoever waits for
 * news gets it: small lit notes leave the slab and go out of the window, the way the first ones once came in.
 */

export interface LinksState {
  /** 0: not there yet, 1: standing on the desk behind the slab. */
  down: number;
  /** 0: bridges up, 1: all of them down and in use. */
  joined: number;
  /** 0 … 1: whether this is what is being talked about. Only then do the notes fly. */
  near: number;
}

/** Where the port, the company and the ERP stand, left to right, and where the bridge of each comes out of it. */
/** How high the name of each stands. */
const ROOF = [0.258, 0.236, 0.25];
const X = [0.148, 0.336, 0.522], GATE = [0.0, -0.026, 0], Z = -1.686;
/** The hinge of a bridge, seen from the middle of its model, and the line on the slab where its far end comes down. */
const HINGE = { y: 0.122, z: 0.0535 }, TIP = -1.572, WIDE = 0.046;
const FALL = SLAB.base + HINGE.y - SLAB.top - 0.001, RUN = TIP - Z - HINGE.z, SLOPE = Math.atan2(FALL, RUN), LONG = Math.hypot(FALL, RUN);
/** When each bridge starts to come down and how long that takes, in parts of the whole. */
const FIRST = 0.03, APART = 0.16, TAKES = 0.24;
/** And when each of them touches the slab. */
export const LANDS = [0, 1, 2].map((i) => FIRST + i * APART + TAKES * 0.8);

type V3 = [number, number, number];
const METAL: V3 = [0.16, 0.2, 0.22], DARK: V3 = [0.035, 0.045, 0.052], CREAM: V3 = [0.56, 0.53, 0.46], STONE: V3 = [0.2, 0.195, 0.18], CRANE: V3 = [0.62, 0.25, 0.06];
const TEAL: V3 = [0.05, 0.2, 0.22], RUST: V3 = [0.42, 0.1, 0.05], BLUE: V3 = [0.07, 0.14, 0.3], OAK: V3 = [0.27, 0.155, 0.08], BRASS: V3 = [0.5, 0.34, 0.12], PANE: V3 = [0.03, 0.05, 0.06];

interface Look {
  /** How brightly it shines once somebody is there, when it is switched on (0 … 1), and whether in the visitor's colour. */
  glow?: number; seed?: number; accent?: boolean;
  /** Folds in sheet metal, per metre. */
  ribs?: number;
  /** Where it goes and back again by itself, and when; with a time below zero it goes once, as the lights come on. */
  move?: [x: number, y: number, z: number, at: number];
  /** Part of the bridge: measured from its hinge, lying down. */
  bridge?: boolean;
}

/** Paints parts and puts them all together: however much there is to see, it is drawn in one go. */
class Workshop {
  private parts: BufferGeometry[] = [];
  which = 0;
  add(g: BufferGeometry, paint: V3, x: number, y: number, z: number, look: Look = {}) {
    const p = g.index ? g.toNonIndexed() : g.clone(), n = p.attributes.position!.count;
    for (const name of Object.keys(p.attributes)) if (name !== 'position' && name !== 'normal') p.deleteAttribute(name);
    p.translate(x, y, z);
    const fill = (name: string, v: number[]) => { const a = new Float32Array(n * v.length); for (let i = 0; i < n; i++) a.set(v, i * v.length); p.setAttribute(name, new BufferAttribute(a, v.length)); };
    fill('paint', paint);
    fill('light', [look.glow ?? 0, look.seed ?? 0, look.accent ? 1 : 0, look.ribs ?? 0]);
    fill('travel', look.move ?? [0, 0, 0, 0]);
    fill('who', [0, 1, 2].map((i) => (i === this.which ? 1 : 0)).concat(look.bridge ? 1 : 0));
    this.parts.push(p);
  }
  box(w: number, h: number, d: number, paint: V3, x: number, y: number, z: number, look?: Look) { this.add(new BoxGeometry(w, h, d), paint, x, y, z, look); }
  /** The same with its edges broken, for whatever is large enough to catch the light. */
  block(w: number, h: number, d: number, paint: V3, x: number, y: number, z: number, look?: Look, r = 0.002) { this.add(new RoundedBoxGeometry(w, h, d, 1, r), paint, x, y, z, look); }
  /** A bar from one point to another, seen from the front. */
  bar(ax: number, ay: number, bx: number, by: number, z: number, thick: number, paint: V3) { this.add(new BoxGeometry(Math.hypot(bx - ax, by - ay), thick, thick).rotateZ(Math.atan2(by - ay, bx - ax)), paint, (ax + bx) / 2, (ay + by) / 2, z); }
  done() { return mergeGeometries(this.parts)!; }
}

/** A quay with a crane on it, and the containers it has to do with. */
function port(w: Workshop) {
  const Q = HINGE.y, boom = Q + 0.079;
  w.block(0.158, Q - 0.006, 0.1, STONE, 0, (Q - 0.006) / 2, 0);
  w.block(0.162, 0.007, 0.104, CREAM, 0, Q - 0.0035, 0);
  for (const x of [-0.066, -0.043, 0.043, 0.066]) w.add(new CylinderGeometry(0.0055, 0.0055, 0.05, 10), DARK, x, Q - 0.036, 0.053);
  // The crane: four legs, a long arm out to one side, and what holds it up.
  const cx = 0.004;
  for (const z of [-0.031, 0.031]) {
    for (const s of [-1, 1]) { w.box(0.0062, 0.078, 0.0062, CRANE, cx + s * 0.028, Q + 0.041, z); w.box(0.013, 0.0055, 0.0075, DARK, cx + s * 0.028, Q + 0.0028, z); }
    w.box(0.0625, 0.005, 0.005, CRANE, cx, Q + 0.047, z);
    w.bar(cx - 0.027, Q + 0.049, cx, Q + 0.076, z, 0.0036, CRANE);
    w.bar(cx + 0.027, Q + 0.049, cx, Q + 0.076, z, 0.0036, CRANE);
    w.box(0.066, 0.0065, 0.0065, CRANE, cx, boom - 0.001, z);
  }
  for (const s of [-1, 1]) w.box(0.0055, 0.0055, 0.062, CRANE, cx + s * 0.028, boom - 0.001, 0);
  for (const z of [-0.0095, 0.0095]) {
    w.box(0.152, 0.0068, 0.0042, CRANE, -0.007, boom + 0.005, z);
    w.bar(cx - 0.012, boom + 0.006, cx - 0.004, boom + 0.036, z, 0.004, CRANE);
    w.bar(cx + 0.012, boom + 0.006, cx - 0.004, boom + 0.036, z, 0.004, CRANE);
    w.bar(cx - 0.004, boom + 0.035, -0.077, boom + 0.008, z, 0.0026, CRANE);
    w.bar(cx - 0.004, boom + 0.035, 0.06, boom + 0.008, z, 0.0026, CRANE);
  }
  for (let i = 0; i < 7; i++) w.box(0.003, 0.004, 0.018, CRANE, -0.08 + i * 0.024, boom + 0.005, 0);
  w.box(0.006, 0.005, 0.024, CRANE, cx - 0.004, boom + 0.036, 0);
  w.box(0.005, 0.005, 0.005, DARK, cx - 0.004, boom + 0.041, 0, { glow: 3, seed: 0.1, accent: true });
  w.block(0.03, 0.016, 0.026, CREAM, 0.048, boom + 0.0165, 0, {}, 0.0015);
  w.box(0.02, 0.005, 0.001, PANE, 0.048, boom + 0.0185, 0.0135, { glow: 1.1, seed: 0.35 });
  // What it is lifting goes along the arm and back.
  const go: Look['move'] = [0.036, 0, 0, 0.25];
  w.box(0.016, 0.005, 0.024, DARK, -0.063, boom - 0.0015, 0, { move: go });
  w.block(0.0125, 0.013, 0.013, CREAM, -0.044, boom - 0.0085, 0.004, { move: go }, 0.001);
  w.box(0.009, 0.0065, 0.001, PANE, -0.044, boom - 0.0085, 0.0112, { glow: 1.6, seed: 0.05, move: go });
  for (const x of [-0.011, 0.011]) for (const z of [-0.005, 0.005]) w.box(0.0017, 0.02, 0.0017, DARK, -0.063 + x, boom - 0.014, z, { move: go });
  w.box(0.034, 0.0028, 0.015, CRANE, -0.063, boom - 0.0245, 0, { move: go });
  const container = (paint: V3, x: number, y: number, z: number, look: Look = {}) => { w.box(0.0385, 0.0168, 0.0158, paint, x, y + 0.0084, z, { ribs: 330, ...look }); for (const s of [-1, 1]) w.box(0.0016, 0.0176, 0.0166, paint, x + s * 0.019, y + 0.0084, z, look); };
  container(TEAL, -0.063, boom - 0.0428, 0, { move: go });
  // And what is waiting: next to it, underneath, at the back.
  const at = (x: number, z: number, ...paints: V3[]) => paints.forEach((p, i) => container(p, x, Q + i * 0.0174, z));
  at(0.0565, 0.03, RUST, CREAM);
  at(0.0565, 0.011, BLUE, TEAL, RUST);
  at(0.0565, -0.03, CREAM, BLUE, TEAL);
  at(-0.056, -0.034, RUST, BLUE);
  at(0.004, -0.012, BLUE);
  w.box(0.0024, 0.072, 0.0024, METAL, -0.075, Q + 0.036, -0.043);
  w.box(0.013, 0.0036, 0.005, PANE, -0.071, Q + 0.073, -0.043, { glow: 2.6, seed: 0.5 });
}

/** Another company: a hall with a gate for the lorries, and the office next to it, where there is still light. */
function company(w: Workshop) {
  const Q = HINGE.y, x = GATE[1]!, hall = 0.108, wall = 0.05, peak = 0.027, slope = Math.atan2(peak, hall / 2);
  w.block(0.158, Q - 0.004, 0.1, STONE, 0, (Q - 0.004) / 2, 0);
  w.block(0.162, 0.006, 0.105, METAL, 0, Q - 0.003, 0);
  for (const s of [-1, 1]) w.block(0.01, 0.022, 0.006, DARK, x + s * 0.034, Q - 0.019, 0.053);
  const front = new Shape([new Vector2(-hall / 2, 0), new Vector2(hall / 2, 0), new Vector2(hall / 2, wall), new Vector2(0, wall + peak), new Vector2(-hall / 2, wall)]);
  w.add(new ExtrudeGeometry(front, { depth: 0.086, bevelEnabled: false }), CREAM, x, Q, -0.046, { ribs: 190 });
  for (const s of [-1, 1]) w.add(new BoxGeometry(Math.hypot(hall / 2, peak) + 0.007, 0.0045, 0.096).rotateZ(-s * slope), [0.09, 0.115, 0.125], x + s * (hall / 4 + 0.001), Q + wall + peak / 2 + 0.0025, -0.003);
  // The way in, and the shutter in front of it.
  w.box(0.05, 0.041, 0.001, PANE, x, Q + 0.0205, 0.0402, { glow: 0.6, seed: 0.1 });
  w.box(0.048, 0.0405, 0.0014, METAL, x, Q + 0.0205, 0.0412, { ribs: 0, move: [0, 0.034, -0.0035, -1] });
  for (let i = 0; i < 6; i++) w.box(0.048, 0.0009, 0.0018, DARK, x, Q + 0.004 + i * 0.0066, 0.0413, { move: [0, 0.034, -0.0035, -1] });
  for (const s of [-1, 1]) w.box(0.0045, 0.044, 0.0045, CRANE, x + s * 0.0265, Q + 0.022, 0.0415);
  w.box(0.0575, 0.008, 0.0065, CRANE, x, Q + 0.0465, 0.042);
  w.box(0.022, 0.0062, 0.001, PANE, x, Q + 0.0625, 0.0405, { glow: 1.1, seed: 0.55 });
  for (const s of [-1, 1]) { w.box(0.0105, 0.012, 0.001, PANE, x + s * 0.041, Q + 0.026, 0.0405, { glow: 1, seed: 0.3 + s * 0.2 }); w.box(0.0125, 0.0018, 0.0025, METAL, x + s * 0.041, Q + 0.0195, 0.041); }
  // The office.
  const ox = 0.0535, tall = 0.102, rand = rng(19);
  w.block(0.05, tall, 0.074, [0.055, 0.1, 0.115], ox, Q + tall / 2, -0.006, {}, 0.0015);
  w.block(0.054, 0.005, 0.078, METAL, ox, Q + tall + 0.0015, -0.006, {}, 0.001);
  for (let r = 0; r < 6; r++) for (let c = 0; c < 3; c++) {
    const lit = rand() < 0.66;
    if (r || c !== 1) w.box(0.0104, 0.0088, 0.001, lit ? PANE : [0.02, 0.032, 0.038], ox + (c - 1) * 0.0142, Q + 0.0115 + r * 0.0156, 0.0314, { glow: lit ? 0.75 + rand() * 0.7 : 0, seed: rand() });
  }
  w.box(0.012, 0.0155, 0.001, PANE, ox, Q + 0.008, 0.0315, { glow: 1.3, seed: 0.1 });
  w.box(0.017, 0.0016, 0.008, CRANE, ox, Q + 0.0172, 0.035);
  w.box(0.018, 0.008, 0.02, METAL, ox - 0.01, Q + tall + 0.008, -0.018);
  w.box(0.0018, 0.022, 0.0018, METAL, ox + 0.014, Q + tall + 0.0145, -0.02);
  w.box(0.0035, 0.0035, 0.0035, DARK, ox + 0.014, Q + tall + 0.027, -0.02, { glow: 3, seed: 0.8, accent: true });
}

/** The ERP: solid, heavy, a drawer for everything, and in the middle the one place where something goes in and out. */
function erp(w: Workshop) {
  const wide = 0.15, high = 0.232, deep = 0.092, face = deep / 2, rand = rng(4), side: V3 = [0.17, 0.095, 0.05];
  w.block(wide + 0.008, 0.012, deep + 0.008, side, 0, 0.006, 0);
  w.block(wide, high - 0.012, deep, side, 0, high / 2, 0);
  w.block(wide + 0.01, 0.008, deep + 0.011, OAK, 0, high - 0.002, 0.0005);
  const drawer = (x: number, y: number, dw: number, dh: number) => {
    const seed = rand(), out = rand(), lit = rand() < 0.3, moves = lit && out > 0.35, by: Look = moves ? { move: [0, 0, 0.016, out * 5] } : {}, z = face + 0.0018 + (lit ? 0.004 : 0);
    const tone = 0.86 + rand() * 0.3;
    w.block(dw, dh, 0.0042, [OAK[0] * tone, OAK[1] * tone, OAK[2] * tone], x, y, z, by, 0.0011);
    if (lit) { w.box(dw - 0.003, dh - 0.004, 0.02, side, x, y - 0.001, z - 0.012, by); w.box(dw - 0.0045, 0.0014, 0.0165, PANE, x, y + dh / 2 - 0.0024, z - 0.0108, { glow: 2.4, seed, ...by }); }
    w.box(0.0148, 0.0082, 0.0012, BRASS, x, y + dh * 0.17, z + 0.0023, by);
    w.box(0.0124, 0.0058, 0.0012, lit ? PANE : CREAM, x, y + dh * 0.17, z + 0.0028, { glow: lit ? 1.25 : 0, seed, ...by });
    w.box(0.0075, 0.0026, 0.0034, BRASS, x, y - dh * 0.24, z + 0.0032, by);
  };
  const row = 0.0268, first = 0.027;
  for (let r = 0; r < 8; r++) {
    const y = first + r * row;
    for (const x of [-0.0595, -0.0365, 0.0365, 0.0595]) drawer(x, y, 0.0212, row - 0.0028);
    // Where the bridge folds down from there is an opening instead.
    if (r < 3 || r > 6) drawer(0, y, 0.0478, row - 0.0028);
  }
  const low = HINGE.y - 0.002, top = low + 0.0635;
  w.box(0.047, top - low, 0.001, PANE, 0, (low + top) / 2, face + 0.0002, { glow: 0.5, seed: 0 });
  for (const s of [-1, 1]) w.box(0.0032, top - low + 0.004, 0.0075, BRASS, s * 0.0243, (low + top) / 2, face + 0.003);
  w.box(0.052, 0.0036, 0.0075, BRASS, 0, top + 0.001, face + 0.003);
  for (let i = 0; i < 3; i++) w.box(0.044, 0.0022, 0.004, side, 0, low + 0.018 + i * 0.0155, face + 0.0012);
}

/** A short deck that hangs on a hinge, with a lamp on its far edge. */
function bridge(w: Workshop, x: number) {
  const on: Look = { bridge: true };
  w.block(WIDE, 0.0034, LONG, METAL, x, 0.0017, LONG / 2, on, 0.0008);
  for (let i = 0; i < 7; i++) w.box(WIDE - 0.007, 0.0008, 0.0056, [0.3, 0.26, 0.2], x, 0.0036, 0.006 + i * 0.0088, on);
  for (const s of [-1, 1]) { w.box(0.0032, 0.0072, LONG, CRANE, x + s * (WIDE / 2 - 0.0014), 0.0036, LONG / 2, on); w.box(0.0045, 0.0045, LONG - 0.01, DARK, x + s * 0.011, -0.0018, LONG / 2 - 0.006, on); }
  for (let i = 0; i < 3; i++) w.box(WIDE - 0.006, 0.003, 0.0045, DARK, x, -0.001, 0.008 + i * 0.022, on);
  w.box(WIDE - 0.005, 0.0044, 0.0042, DARK, x, 0.0022, LONG - 0.001, { glow: 2.4, seed: 0, accent: true, bridge: true });
}

const spinX = (v: Node, a: Node): Node => vec3(v.x, v.y.mul(cos(a)).sub(v.z.mul(sin(a))), v.y.mul(sin(a)).add(v.z.mul(cos(a))));
const spinY = (v: Node, a: Node): Node => vec3(v.x.mul(cos(a)).add(v.z.mul(sin(a))), v.y, v.z.mul(cos(a)).sub(v.x.mul(sin(a))));
const spinZ = (v: Node, a: Node): Node => vec3(v.x.mul(cos(a)).sub(v.y.mul(sin(a))), v.x.mul(sin(a)).add(v.y.mul(cos(a))), v.z);

function many(src: BufferGeometry, count: number, attrs: Record<string, InstancedBufferAttribute>) {
  const g = new InstancedBufferGeometry();
  g.index = src.index;
  for (const name of ['position', 'normal', 'uv']) g.setAttribute(name, src.attributes[name] as BufferAttribute);
  for (const name in attrs) g.setAttribute(name, attrs[name]!);
  g.instanceCount = count;
  return g;
}

/** Things on their way over a bridge, for each of the three. */
const PARCELS = 8;
/** Sheets in the air at once. */
const NEWS = 320;
/** What the paths of the notes are planned for: about where the camera is while they fly. They hold from everywhere else, too. */
const EYE = new Vector3(0.61, 1.23, -0.61);
/** Where they may pass the window: the two panes on this side, clear of the bars and of the plant. */
const PANES = [{ x0: WINDOW.x0 + 1.58, x1: 0.415, y0: 1.33, y1: 1.445 }, { x0: 0.51, x1: 0.68, y0: 1.31, y1: 1.4 }], OUT = WINDOW.z - 0.15;

/** The hash of the city's shader, to know behind which of its windows there is light. */
const hash = (seed: number) => {
  const s = (Math.imul(Math.trunc(seed), 747796405) + 2891336453) >>> 0, w = Math.imul((s >>> ((s >>> 28) + 4)) ^ s, 277803737) >>> 0;
  return (((w >>> 22) ^ w) >>> 0) / 4294967296;
};

/**
 * The lit windows that can be seen from the desk through one of the panes: the middle of each, just in front of the wall.
 * It reads the buildings off the city itself, so it holds for every size of city.
 */
function litWindows(root: Object3D) {
  let spot: BufferAttribute | undefined, size: BufferAttribute | undefined;
  root.traverse((o) => { const at = o instanceof Mesh && (o.geometry as BufferGeometry).attributes; if (at && at.zone && at.spot && at.size && !spot) { spot = at.spot as BufferAttribute; size = at.size as BufferAttribute; } });
  const found: { p: Vector3; pane: number }[] = [];
  if (!spot || !size) return found;
  const all = Array.from({ length: spot.count }, (_, i) => ({ x: spot!.getX(i), z: spot!.getY(i), id: spot!.getZ(i), w: size!.getX(i), h: size!.getY(i), d: size!.getZ(i) }));
  const at = (p: Vector3, z: number) => (z - EYE.z) / (p.z - EYE.z);
  for (const b of all) {
    if (b.w < 0.8) continue;
    const z = b.z + b.d / 2;
    for (let c = Math.ceil((50 - b.w / 2) / 0.36 - 0.2); c * 0.36 + 0.288 < 50 + b.w / 2; c++) for (let r = 0; r * 0.46 + 0.37 < b.h; r++) {
      // As many as are up on such an evening.
      if (hash(c * 7.13 + r * 31.7 + b.id * 911 + 405.3) > 0.155 * (b.id * 0.8 + 0.6)) continue;
      const p = new Vector3(b.x + c * 0.36 + 0.18 - 50, GROUND + r * 0.46 + 0.239, z + 0.03), k = at(p, OUT), x = lerp(EYE.x, p.x, k), y = lerp(EYE.y, p.y, k);
      const pane = PANES.findIndex((q) => x > q.x0 && x < q.x1 + 0.03);
      if (pane < 0 || y < WINDOW.y0 + 0.1) continue;
      // Nothing may stand in between.
      const hidden = all.some((o) => {
        if (o === b || o.z + o.d / 2 < p.z) return false;
        const a = at(p, o.z + o.d / 2), e = at(p, Math.max(o.z - o.d / 2, p.z)), xa = lerp(EYE.x, p.x, a) - o.x, xe = lerp(EYE.x, p.x, e) - o.x;
        return Math.min(lerp(EYE.y, p.y, a), lerp(EYE.y, p.y, e)) < GROUND + o.h && Math.min(xa, xe) < o.w / 2 && Math.max(xa, xe) > -o.w / 2;
      });
      if (!hidden) found.push({ p, pane });
    }
  }
  return found;
}

export class Links {
  readonly group = new Group();
  readonly hit: Mesh;
  private uT = uniform(0);
  /** For each of the three: how high above its place, how far its bridge is down, whether it is awake, and the light where the bridge lands. */
  private uLift = uniform(new Vector3());
  private uTurn = uniform(new Vector3());
  private uWake = uniform(new Vector3());
  private uSpark = uniform(new Vector3());
  private uBusy = uniform(0);
  /** How far out the first of the notes have got, and how many of them there are. */
  private uFront = uniform(0);
  private uShare = uniform(0);
  private news: Mesh;
  private ways: InstancedBufferAttribute[];
  private planned = false;

  private signs: Mesh[] = [];

  /** `names` is what is written over each of the three. */
  constructor(names: string[]) {
    names.forEach((name) => {
      const c = document.createElement('canvas'), g = c.getContext('2d')!, font = '700 88px "Handjet Variable", sans-serif';
      g.font = font;
      c.width = Math.ceil(g.measureText(name).width) + 64; c.height = 120;
      g.font = font; g.fillStyle = '#0d1a1e'; g.fillRect(0, 0, c.width, c.height);
      g.fillStyle = '#f2e6cb'; g.textBaseline = 'middle'; g.fillText(name, 32, 64);
      const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
      const m = new MeshBasicNodeMaterial(), h = 0.026, board = new Mesh(new PlaneGeometry((h * c.width) / c.height, h), m);
      m.colorNode = texture(t).rgb;
      this.signs.push(board);
      this.group.add(board);
    });
    this.group.add(this.buildModels(), this.buildSparks(), this.buildParcels());
    this.ways = [0, 1, 2].map(() => new InstancedBufferAttribute(new Float32Array(NEWS * 4).fill(0.5), 4));
    this.group.add((this.news = this.buildNews()));
    this.hit = new Mesh(new BoxGeometry(0.56, 0.26, 0.16), new MeshBasicNodeMaterial());
    this.hit.position.set(X[1]!, SLAB.base + 0.13, Z);
    this.hit.visible = false;
    this.group.add(this.hit);
  }

  private buildModels() {
    const w = new Workshop();
    [port, company, erp].forEach((build, i) => { w.which = i; build(w); bridge(w, GATE[i]!); });
    const p: Node = positionGeometry, who: Node = attribute('who', 'vec4'), move: Node = attribute('travel', 'vec4'), light: Node = varying(attribute('light', 'vec4'));
    const of = (v: Node): Node => v.dot(who.xyz), awake: Node = of(this.uWake), angle = of(this.uTurn), hinged = who.w;
    const sway = smoothstep(float(0.2), float(0.8), sin((this.uT as Node).mul(0.42).add(move.w.mul(6.28))).mul(0.5).add(0.5)).mul(this.uBusy);
    const gone = move.w.lessThan(0).select(float(1), sway).mul(awake);
    const m = new MeshStandardNodeMaterial({ roughness: 0.6 });
    const still: Node = p.add(move.xyz.mul(gone)), swung: Node = spinX(p, angle).add(vec3(0, HINGE.y, HINGE.z));
    m.positionNode = mix(still, swung, hinged).add(vec3(who.xyz.dot(vec3(...(X as V3))), of(this.uLift).add(SLAB.base), Z));
    m.normalNode = transformNormalToView(mix(normalLocal, spinX(normalLocal, angle), hinged));
    const fold = smoothstep(float(0.2), float(0.45), sin(p.x.mul(light.w).mul(6.283)).mul(0.5).add(0.5)).mul(0.34).add(0.7);
    // Once something else is being talked about they step back, so that what is put on the slab stands out in front of them.
    m.colorNode = (varying(attribute('paint', 'vec3')) as Node).mul(light.w.greaterThan(1).select(fold, float(1))).mul((this.uBusy as Node).mul(0.5).add(0.5));
    const on = smoothstep(light.y.mul(0.65), light.y.mul(0.65).add(0.3), varying(awake));
    const warm = mix(vec3(1, 0.5, 0.18), vec3(1, 0.7, 0.38), light.y);
    m.emissiveNode = mix(warm, uAccent, light.z).mul(light.x).mul(on).mul((this.uBusy as Node).mul(0.65).add(0.35));
    const mesh = new Mesh(w.done(), m);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    return mesh;
  }

  /** A moment of light on the slab, where the end of a bridge comes down. */
  private buildSparks() {
    const glow = mergeGeometries([0, 1, 2].map((i) => {
      const g = new PlaneGeometry(0.15, 0.1).rotateX(-Math.PI / 2).translate(X[i]! + GATE[i]!, SLAB.top + 0.0016, TIP + 0.004), n = g.attributes.position!.count, who = new Float32Array(n * 3);
      for (let k = 0; k < n; k++) who[k * 3 + i] = 1;
      g.setAttribute('who', new BufferAttribute(who, 3));
      return g;
    }))!;
    const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending }), at: Node = (uv() as Node).sub(0.5).mul(2);
    const wide = smoothstep(float(1), float(0), at.mul(vec2(1.05, 1)).length());
    m.colorNode = (uAccent as Node).mul(wide.mul(wide)).mul(varying((attribute('who', 'vec3') as Node).dot(this.uSpark)));
    const mesh = new Mesh(glow, m);
    mesh.frustumCulled = false;
    mesh.renderOrder = 1;
    return mesh;
  }

  /** Small lit things that go across by themselves, on one side of each bridge in and on the other out. */
  private buildParcels() {
    const n = PARCELS * 3, way = new Float32Array(n * 4), who = new Float32Array(n * 3), rand = rng(31);
    for (let i = 0; i < n; i++) {
      const k = Math.floor(i / PARCELS), j = i % PARCELS, back = j % 2;
      way.set([X[k]! + GATE[k]! + (back ? 0.0108 : -0.0108), (Math.floor(j / 2) + rand() * 0.45) / (PARCELS / 2), back, rand()], i * 4);
      who[i * 3 + k] = 1;
    }
    const g = many(new BoxGeometry(0.0145, 0.0095, 0.0145), n, { way: new InstancedBufferAttribute(way, 4), who: new InstancedBufferAttribute(who, 3) });
    const A: Node = attribute('way', 'vec4'), awake: Node = (attribute('who', 'vec3') as Node).dot(this.uWake), run = fract(A.y.add((this.uT as Node).mul(0.135))), v = mix(run, run.oneMinus(), A.z);
    const from = Z + 0.034, hinge = Z + HINGE.z, z = mix(float(from), mix(float(TIP + 0.012), float(-1.462), this.uBusy), v), over = z.sub(hinge).div(TIP - hinge).clamp(0, 1);
    const y = mix(float(SLAB.base + HINGE.y + 0.0042), float(SLAB.top + 0.0012), over).add(0.0048), tilt = smoothstep(float(0), float(0.12), over).mul(smoothstep(float(1), float(0.88), over)).mul(SLOPE);
    const size = smoothstep(float(0), float(0.1), v).mul(smoothstep(float(1), float(0.86), v)).mul(smoothstep(float(0.55), float(1), awake)).mul(smoothstep(float(0.1), float(0.45), this.uBusy));
    const m = new MeshStandardNodeMaterial({ roughness: 0.5 }), back: Node = varying(A.z), lit: Node = mix(vec3(1, 0.74, 0.42), uAccent, back);
    m.colorNode = lit.mul(0.5);
    m.positionNode = spinX((positionGeometry as Node).mul(size), tilt).add(vec3(A.x, y, z));
    m.normalNode = transformNormalToView(spinX(normalLocal, tilt));
    m.emissiveNode = lit.mul(mix(float(0.75), float(1.15), back)).mul(step(0.5, normalLocal.y).mul(0.4).add(0.6));
    const mesh = new Mesh(g, m);
    mesh.frustumCulled = false;
    return mesh;
  }

  /**
   * The notes that go out. A path is laid out the way it is seen: across the picture it is one curve through three points
   * (the slab, a pane, somebody's window), and in depth every sheet gets smaller at an even pace.
   */
  private buildNews() {
    const src = new PlaneGeometry(1, 1, 4, 1), bent = src.attributes.position!;
    for (let i = 0; i < bent.count; i++) bent.setZ(i, bent.getX(i) ** 2 * 0.3);
    const [start, pane, end] = this.ways as [InstancedBufferAttribute, InstancedBufferAttribute, InstancedBufferAttribute];
    const g = many(src, NEWS, { start, pane, end });
    const S: Node = attribute('start', 'vec4'), P: Node = attribute('pane', 'vec4'), E: Node = attribute('end', 'vec4'), t: Node = this.uT;
    const u = fract(t.mul(0.07).add(S.w)), fly = u.div(0.88).min(1), k = fly.mul(1.3).sub(fly.mul(fly).mul(0.3)), kp = P.z;
    // Sideways it is one bend; upwards it is over the sill at once, highest at the window, and then comes down over the roofs.
    const x = S.x.mul(k.sub(kp).mul(k.sub(1)).div(kp)).add(P.x.mul(k.mul(k.sub(1)).div(kp.mul(kp.sub(1))))).add(E.x.mul(k.mul(k.sub(kp)).div(kp.oneMinus())));
    const rise = k.div(kp).min(1).oneMinus(), y = mix(mix(P.y, S.y, rise.mul(rise)), E.y, smoothstep(kp, float(1), k));
    const depth = mix(S.z, E.z, k).reciprocal(), away = smoothstep(kp, float(1), k), loose = away.oneMinus();
    // From about the size of a card to that of the window it goes to.
    const wide: Node = mix(E.z.mul(0.216), float(0.031), k.oneMinus().max(0).pow(2.2)).mul(depth), tall: Node = wide.mul(mix(float(0.74), float(1.19), away.mul(away)));
    const shown = smoothstep(float(0), float(0.06), u).mul(smoothstep(float(1), float(0.975), u)).mul(smoothstep(this.uFront, (this.uFront as Node).sub(0.05), u)).mul(smoothstep(P.w, P.w.add(0.04), this.uShare));
    const up = smoothstep(float(0), float(0.09), u), r = P.w.mul(40).add(S.w.mul(17));
    const pitch = mix(float(-1.45), sin(t.mul(1.1).add(r)).mul(0.42).sub(0.12).mul(loose), up), yaw = sin(t.mul(0.8).add(r.mul(1.7))).mul(0.62).mul(loose), roll = sin(t.mul(0.6).add(r.mul(2.3))).mul(0.34).mul(loose);
    const turned = (v: Node): Node => spinY(spinX(spinZ(v, roll), pitch), yaw), q: Node = positionGeometry;
    const m = new MeshBasicNodeMaterial({ side: DoubleSide });
    const size: Node = vec3(wide, tall, wide.mul(loose)), moved: Node = vec3(x.mul(depth).add(EYE.x), y.mul(depth).add(EYE.y), depth.negate().add(EYE.z));
    m.positionNode = turned(q.mul(size).mul(shown)).add(moved);
    const far: Node = varying(away), c: Node = uv(), facing: Node = varying(turned(vec3(q.x.mul(-0.6), 0, 1)).z.abs());
    // In the visitor's colour, so that nobody takes them for the notes people wrote: a mark and two lines of something.
    const line = step(c.y.sub(0.62).abs(), 0.055).mul(step(c.x.sub(0.61).abs(), 0.27)).add(step(c.y.sub(0.38).abs(), 0.055).mul(step(c.x.sub(0.53).abs(), 0.19)));
    const dot = step(c.sub(vec2(0.19, 0.5)).mul(vec2(1, 0.74)).length(), 0.09), near = smoothstep(float(0.55), float(0.2), far);
    const sheet = mix(mix(mix(vec3(1, 0.86, 0.68), uAccent, 0.55), vec3(0.12, 0.07, 0.05), line.mul(near)), vec3(1, 0.95, 0.86), dot.mul(near));
    const arrived: Node = varying(smoothstep(float(0.87), float(0.9), u).mul(smoothstep(float(1), float(0.91), u)));
    m.colorNode = mix(sheet.mul(facing.mul(0.45).add(0.6)), vec3(1, 0.66, 0.34).mul(1.05), far).mul(arrived.mul(0.9).add(1));
    const mesh = new Mesh(g, m);
    mesh.frustumCulled = false;
    return mesh;
  }

  /** Finds somebody to tell for every note, as soon as the city is there. */
  private plan(root: Object3D) {
    const windows = litWindows(root), rand = rng(52), [start, pane, end] = this.ways as [InstancedBufferAttribute, InstancedBufferAttribute, InstancedBufferAttribute];
    if (!windows.length) return;
    this.planned = true;
    const behind = PANES.map((_, k) => windows.filter((w) => w.pane === k).map((w) => ({ w, at: rand() })).sort((a, b) => a.at - b.at).map(({ w }) => w.p));
    for (let i = 0; i < NEWS; i++) {
      const side = behind[1]!.length && (i % 4 === 3 || !behind[0]!.length) ? 1 : 0, p = behind[side]![i % behind[side]!.length]!, { x0, x1, y0, y1 } = PANES[side]!, x = 0.55 + rand() * 0.18, z = -1.53 + rand() * 0.18, d0 = EYE.z - z, d1 = EYE.z - OUT, d2 = EYE.z - p.z;
      const sx = (x - EYE.x) / d0, tx = (p.x - EYE.x) / d2, gx = lerp(clamp(lerp(sx, tx, 0.7) * d1 + EYE.x, x0, x1), lerp(x0, x1, rand() * 0.9), 0.7), gy = lerp(y0, y1, rand());
      start.setXYZW(i, sx, (SLAB.top + 0.004 - EYE.y) / d0, 1 / d0, i / NEWS + rand() * 0.004);
      // In the evening at the end only a few go, and those keep clear of whoever sits at the window.
      pane.setXYZW(i, (gx - EYE.x) / d1, (gy - EYE.y) / d1, (1 / d0 - 1 / d1) / (1 / d0 - 1 / d2), side ? rand() * 0.3 : 0.3 + rand() * 0.66);
      end.setXYZW(i, tx, (p.y - EYE.y) / d2, 1 / d2, rand());
    }
    for (const a of this.ways) a.needsUpdate = true;
  }

  /** `still`: reduced motion, one picture that shows how it ends. */
  update(s: LinksState, t: number, still: boolean) {
    this.group.visible = s.down > 0.001;
    if (!this.planned && this.group.parent) this.plan(this.group.parent);
    if (!this.group.visible) return;
    this.uT.value = still ? 6 : t % 6000;
    [0, 1, 2].forEach((i) => {
      const high = 1 - clamp((s.down - i * 0.19) / 0.62), k = clamp((s.joined - FIRST - i * APART) / TAKES), land = LANDS[i]!;
      // It falls the last bit by its own weight, and settles.
      const fall = k < 0.8 ? (k / 0.8) ** 2.1 : 1 - Math.sin(((k - 0.8) / 0.2) * Math.PI) * 0.05;
      const since = s.joined - land, spark = smooth(clamp(since / 0.02 + 1)) * lerp(1.5, 0.2, smooth(clamp(since / 0.13)));
      // From above the picture, quickly at first and then with care.
      this.uLift.value.setComponent(i, high ** 2.4 * 1.15);
      const sign = this.signs[i]!, up = smooth(clamp((s.down - 0.5 - i * 0.14) / 0.2)) * smooth(clamp(s.near * 1.4 - 0.4));
      sign.position.set(X[i]! + (i === 1 ? -0.012 : 0), SLAB.base + ROOF[i]!, Z + 0.05);
      sign.scale.setScalar(Math.max(up, 0.001));
      sign.visible = up > 0.01;
      this.uTurn.value.setComponent(i, lerp(-Math.PI / 2, SLOPE, fall));
      this.uSpark.value.setComponent(i, spark * lerp(0.35, 1, s.near));
      this.uWake.value.setComponent(i, ramp(s.joined, land, land + 0.2));
    });
    this.uBusy.value = s.near;
    this.uFront.value = ramp(s.joined, 0.56, 1) * 1.06;
    this.uShare.value = s.near ** 2.2 * 1.05;
    this.news.visible = this.planned && s.joined > 0.56 && s.near > 0.01;
  }
}
