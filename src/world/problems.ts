import {
  AdditiveBlending, BoxGeometry, BufferAttribute, CylinderGeometry, Group, InstancedBufferAttribute, InstancedBufferGeometry, LatheGeometry, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, PlaneGeometry, SphereGeometry, Vector2, type BufferGeometry,
} from 'three/webgpu';
import { attribute, cos, float, fract, hash, max, mix, normalLocal, positionGeometry, sin, step, time, transformNormalToView, uniform, uv, varying, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { smoothstep } from './ease';
import { rim, type Node } from './felt';
import { clamp, lerp, rng, smooth } from './math';

/*
 * The four problems. In the head they are giants; on the desk the very same objects are small enough to hold.
 * Each is about one unit wide and goes from trouble to order with its own `solve`, 0 … 1.
 */

/** How much of the nightmare is still on them: they glow at the edges and hardly catch any light. */
export const uFear = uniform(0);

const WARM = vec3(1, 0.56, 0.22), ALARM = vec3(1, 0.07, 0.04);

/** Matt, slightly luminous stuff that reads both under a desk lamp and in the dark of a dream. */
function matter(color: Node, glow: Node = vec3(0)) {
  const m = new MeshStandardNodeMaterial({ roughness: 0.62 });
  m.colorNode = color.mul(float(1).sub((uFear as Node).mul(0.72)));
  const edge = mix(vec3(0.16, 0.34, 0.6), vec3(0.75, 0.1, 0.08), sin(time.mul(1.9)).mul(0.5).add(0.5));
  m.emissiveNode = glow.add(edge.mul(rim(2)).mul(uFear).mul(1.1)).add(color.mul(uFear).mul(0.02));
  return m;
}
const spinY = (v: Node, a: Node): Node => vec3(v.x.mul(cos(a)).add(v.z.mul(sin(a))), v.y, v.z.mul(cos(a)).sub(v.x.mul(sin(a))));
const spinX = (v: Node, a: Node): Node => vec3(v.x, v.y.mul(cos(a)).sub(v.z.mul(sin(a))), v.y.mul(sin(a)).add(v.z.mul(cos(a))));

function many(src: BufferGeometry, count: number, attrs: Record<string, [Float32Array, number]>) {
  const g = new InstancedBufferGeometry();
  g.index = src.index;
  g.setAttribute('position', src.attributes.position as BufferAttribute);
  g.setAttribute('normal', src.attributes.normal as BufferAttribute);
  for (const k in attrs) g.setAttribute(k, new InstancedBufferAttribute(attrs[k]![0], attrs[k]![1]));
  g.instanceCount = count;
  return g;
}
const solid = (g: BufferGeometry, m: MeshStandardNodeMaterial, parent: Group, x = 0, y = 0, z = 0) => {
  const o = new Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  parent.add(o);
  return o;
};
const instanced = (g: BufferGeometry, m: MeshStandardNodeMaterial, parent: Group) => { const o = solid(g, m, parent); o.frustumCulled = false; return o; };
const plate = (parent: Group, w = 1, d = 0.8) => solid(new BoxGeometry(w, 0.03, d), matter(vec3(0.035, 0.05, 0.058)), parent, 0, 0.015, 0);

export interface Problem { group: Group; hit?: Mesh; solve: ReturnType<typeof uniform>; /** `s` is how solved it is, `u` how far the hand that does it has got. */ pose?(s: number, t: number, u: number): void }

/** Everybody waits in one line for one gate; then there are five, and nobody waits. */
function queue(): Problem {
  const group = new Group(), solve = uniform(0), s: Node = solve;
  plate(group, 1.05, 0.95);
  const pawn = mergeGeometries([
    new LatheGeometry([[0, 0], [0.03, 0], [0.032, 0.012], [0.017, 0.04], [0.013, 0.078], [0, 0.084]].map(([x, y]) => new Vector2(x, y)), 12).toNonIndexed(),
    new SphereGeometry(0.0205, 12, 9).translate(0, 0.095, 0).toNonIndexed(),
  ].map((g) => { g.deleteAttribute('uv'); return g; }))!;
  const n = 45, spot = new Float32Array(n * 3), lane = new Float32Array(n * 2), rand = rng(3);
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / 9), col = i % 9;
    spot.set([(row % 2 ? 8 - col : col) * 0.1 - 0.4, rand(), -0.12 + row * 0.125], i * 3);
    lane.set([(i % 5) - 2, Math.floor(i / 5) / 9 + rand() * 0.05], i * 2);
  }
  const g = many(pawn, n, { spot: [spot, 3], lane: [lane, 2] });
  const at: Node = attribute('spot', 'vec3'), to: Node = attribute('lane', 'vec2');
  const go = smoothstep(at.y.mul(0.5), at.y.mul(0.5).add(0.5), s);
  const run = fract(to.y.add(time.mul(0.075)));
  const waiting = vec3(at.x.add(sin(time.mul(2.1).add(at.y.mul(40))).mul(0.006)), 0.03, at.z);
  const walking = vec3(to.x.mul(0.19), sin(time.mul(9).add(at.y.mul(30))).abs().mul(0.006).add(0.03), float(0.43).sub(run.mul(0.88)));
  const fade = smoothstep(float(0), float(0.08), run).mul(smoothstep(float(1), float(0.92), run));
  const m = matter(varying(mix(vec3(0.34, 0.32, 0.31), vec3(0.75, 0.55, 0.36), go)), varying(mix(ALARM.mul(0.07), WARM.mul(0.1), go)));
  m.positionNode = positionGeometry.mul(mix(float(1), fade, go)).add(mix(waiting, walking, go));
  instanced(g, m, group);

  const lamp = new MeshStandardNodeMaterial({ color: '#000' });
  lamp.emissiveNode = mix(ALARM.mul(sin(time.mul(5)).mul(0.6).add(2)), WARM.mul(2.4), s);
  const gates = [0, -2, -1, 1, 2].map((k) => {
    const gate = new Group(), frame = matter(vec3(0.16, 0.2, 0.22));
    for (const side of [-1, 1]) solid(new BoxGeometry(0.022, 0.24, 0.04), frame, gate, side * 0.075, 0.12, 0);
    solid(new BoxGeometry(0.172, 0.035, 0.05), frame, gate, 0, 0.255, 0);
    solid(new BoxGeometry(0.1, 0.012, 0.004), lamp, gate, 0, 0.255, 0.027);
    gate.position.set(k * 0.19, 0.03, -0.26);
    group.add(gate);
    return gate;
  });
  return { group, solve, pose(v) { gates.forEach((o, i) => { if (!i) return; const k = smooth(clamp(v * 2 - i * 0.2)); o.position.y = lerp(-0.3, 0.03, k); o.visible = k > 0.01; }); } };
}

/** Envelopes nobody saw coming; then a lamp lights up first, and they land in a tidy pile. */
function mail(): Problem {
  const group = new Group(), solve = uniform(0), s: Node = solve;
  plate(group, 0.95, 0.75);
  const n = 34, seed = new Float32Array(n * 4), rand = rng(17);
  for (let i = 0; i < n; i++) seed.set([rand(), rand(), rand(), i], i * 4);
  const src = new BoxGeometry(0.22, 0.01, 0.145);
  const g = many(src, n, { seed: [seed, 4] });
  const r: Node = attribute('seed', 'vec4');
  const pile = r.w.lessThan(15).select(1, 0);
  const fall = fract(r.x.add(time.mul(0.13).mul(r.y.mul(0.5).add(0.75))));
  const y = mix(float(1.25).sub(fall.mul(1.22)), r.w.mul(0.011).add(0.04), pile);
  const turn = r.z.mul(6.3).add(mix(time.mul(0.8), 0, pile)), tilt = mix(time.mul(r.y.add(0.7)).add(r.x.mul(6)), r.y.sub(0.5).mul(0.25), pile);
  const go = smoothstep(r.x.mul(0.45), r.x.mul(0.45).add(0.55), s);
  const stack = r.w.mod(2), level = r.w.mul(0.5).floor();
  // They fade in and out at the ends of the fall, so none of them ever pops.
  const whole = mix(smoothstep(float(0), float(0.08), fall).mul(smoothstep(float(1), float(0.93), fall)), float(1), pile);
  const loose = spinY(spinX(positionGeometry.mul(whole), tilt), turn).add(vec3(r.x.sub(0.5).mul(0.62), y, r.z.sub(0.5).mul(0.46)));
  const tidy = positionGeometry.add(vec3(stack.sub(0.5).mul(0.3), level.mul(0.0125).add(0.038), 0));
  const p: Node = positionGeometry, up = step(0.5, normalLocal.y), settled: Node = varying(go);
  // A flap, and a red stamp that is no longer needed once somebody has looked in time.
  const flap = smoothstep(float(0.0035), float(0.0015), p.z.add(0.0725).sub(float(0.11).sub(p.x.abs()).mul(0.62)).abs());
  const ring = p.xz.sub(vec3(0.045, 0, 0).xy).length(), stamp = max(smoothstep(float(0.007), float(0.004), ring.sub(0.036).abs()), smoothstep(float(0.02), float(0.016), ring).mul(0.8)).mul(up).mul(settled.oneMinus());
  const paper = mix(vec3(0.5, 0.45, 0.37), vec3(0.27, 0.22, 0.17), flap.mul(up).mul(0.7));
  const m = matter(mix(paper, vec3(0.7, 0.05, 0.03), stamp), ALARM.mul(stamp).mul(0.5));
  m.positionNode = mix(loose, tidy, go);
  m.normalNode = transformNormalToView(mix(spinY(spinX(normalLocal, tilt), turn), normalLocal, go));
  instanced(g, m, group);
  // A small warning lamp on a post. It is set down first; from then on it is lit before anything lands.
  const glow = new MeshStandardNodeMaterial({ color: '#2a1204', roughness: 0.35 });
  glow.emissiveNode = vec3(1, 0.4, 0.05).mul(sin(time.mul(3.2)).mul(0.5).add(1.9)).mul(s.mul(1.6).min(1));
  const post = new Group(), metal = matter(vec3(0.16, 0.2, 0.22));
  solid(new CylinderGeometry(0.055, 0.062, 0.02, 20), metal, post, 0, 0.01, 0);
  solid(new CylinderGeometry(0.0095, 0.0095, 0.46, 10), metal, post, 0, 0.24, 0);
  solid(new CylinderGeometry(0.04, 0.04, 0.022, 20), metal, post, 0, 0.475, 0);
  solid(new SphereGeometry(0.037, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.35, 1), glow, post, 0, 0.485, 0);
  post.position.set(0.36, 0.03, 0.2);
  group.add(post);
  return { group, solve, pose(_v, _t, u) { const far = 1 - smooth(clamp(u / 0.24)), above = 1 - smooth(clamp((u - 0.2) / 0.07)); post.position.set(0.36 + far * 1.5, 0.03 + above * 0.07 + far * 0.1, 0.2 + far * 2.2); post.visible = u > 0.02; } };
}

/** Five doors, five keys; then one, standing open. */
function doors(): Problem {
  const group = new Group(), solve = uniform(0), s: Node = solve;
  plate(group, 1.05, 0.8);
  const colors: [number, number, number][] = [[0.05, 0.42, 0.36], [0.5, 0.06, 0.14], [0.26, 0.4, 0.06], [0.2, 0.12, 0.55], [0.05, 0.22, 0.55]];
  const from: [x: number, z: number, turn: number, lean: number][] = [[-0.38, 0.12, 0.55, 0.05], [-0.17, -0.2, -0.4, -0.07], [0.06, 0.14, 0.95, 0.04], [0.25, -0.16, -0.75, -0.04], [0.42, 0.16, 0.2, 0.08]];
  const all = colors.map((c) => {
    const door = new Group(), leaf = new Group();
    const color = mix(vec3(...c).mul(0.7), vec3(0.4, 0.25, 0.13), s), glow = mix(vec3(...c).mul(0.12), WARM.mul(0.02), s);
    const wood = matter(color, glow);
    for (const side of [-1, 1]) solid(new BoxGeometry(0.03, 0.56, 0.05), wood, door, side * 0.145, 0.28, 0);
    solid(new BoxGeometry(0.32, 0.03, 0.05), wood, door, 0, 0.575, 0);
    solid(new BoxGeometry(0.258, 0.54, 0.018), wood, leaf, 0.129, 0.275, 0);
    solid(new SphereGeometry(0.012, 10, 8), matter(vec3(0.8, 0.6, 0.3), WARM.mul(0.3)), leaf, 0.232, 0.27, 0.018);
    leaf.position.x = -0.13;
    door.add(leaf);
    group.add(door);
    return { door, leaf };
  });
  const light = new MeshStandardNodeMaterial({ color: '#000' });
  light.emissiveNode = WARM.mul(s.mul(1.15));
  const beyond = solid(new PlaneGeometry(0.27, 0.585), light, group, 0, 0.385, -0.02);
  beyond.castShadow = false;
  // Light falls out of the open door onto the ground in front of it.
  const fallen = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending });
  { const u: Node = uv(), away: Node = u.y.oneMinus(); fallen.colorNode = WARM.mul(smoothstep(float(0.5), float(0.1), u.x.sub(0.5).abs().div(away.mul(0.55).add(0.45)))).mul(away.oneMinus().pow(1.6)).mul(s).mul(0.55); }
  const pool = new Mesh(new PlaneGeometry(0.62, 0.36), fallen);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(0, 0.034, 0.2);
  group.add(pool);
  return {
    group, solve,
    pose(v, t) {
      all.forEach(({ door, leaf }, i) => {
        const [x, z, turn, lean] = from[i]!, k = smooth(clamp(v * 1.5 - i * 0.1));
        door.position.set(lerp(x, 0, k), 0.03, lerp(z, -i * 0.004, k));
        door.rotation.set(0, lerp(turn, 0, k), lerp(lean + Math.sin(t * 1.3 + i * 2) * 0.02, 0, k));
        door.scale.setScalar(lerp(1, 1.25 - i * 0.002, k));
        // Locked doors rattle; the one that is left opens.
        leaf.rotation.y = lerp(Math.max(0, Math.sin(t * 11 + i * 1.7)) * 0.03, 0, k) - smooth(clamp(v * 3 - 2)) * 1.9;
      });
      beyond.visible = v > 0.75;
      beyond.scale.setScalar(1.25);
    },
  };
}

const FLOORS = 13;
/** Every floor turned its own way; then a line of light runs up beside them and they swing round to meet it. */
function tower(): Problem {
  const group = new Group(), solve = uniform(0), s: Node = solve;
  plate(group, 0.8, 0.8);
  const level = new Float32Array(FLOORS);
  for (let i = 0; i < FLOORS; i++) level[i] = i;
  const g = many(new BoxGeometry(0.36, 0.05, 0.36), FLOORS, { level: [level, 1] });
  const i: Node = attribute('level', 'float');
  const go = smoothstep(i.mul(0.042).add(0.06), i.mul(0.042).add(0.42), s);
  const turn = sin(i.mul(2.3)).mul(0.85).add(sin(time.mul(0.8).add(i.mul(1.3))).mul(0.07)).mul(go.oneMinus());
  const slip = vec3(sin(i.mul(1.7)).mul(0.1), 0, cos(i.mul(2.9)).mul(0.09)).mul(go.oneMinus());
  const calm: Node = varying(go), n: Node = varying(i);
  const p: Node = positionGeometry, pane = step(0.25, fract(p.x.add(p.z).mul(19))).mul(step(p.y.abs(), 0.013)).mul(step(normalLocal.y.abs(), 0.5));
  const lit = step(0.4, hash(p.x.add(p.z).mul(19).floor().add(n.mul(31)).add(300)));
  const m = matter(mix(vec3(0.2, 0.24, 0.27), vec3(0.34, 0.3, 0.26), calm), mix(vec3(0.3, 0.55, 0.9).mul(sin(time.mul(7).add(n.mul(9))).mul(0.4).add(0.6)), WARM.mul(0.8), calm).mul(pane).mul(lit));
  m.positionNode = spinY(p, turn).add(slip).add(vec3(0, i.mul(0.058).add(0.058), 0));
  m.normalNode = transformNormalToView(spinY(normalLocal, turn));
  instanced(g, m, group);
  const beam = new MeshStandardNodeMaterial({ color: '#000' });
  beam.emissiveNode = WARM.mul(2.6);
  const rule = solid(new CylinderGeometry(0.005, 0.005, 1, 8).translate(0, 0.5, 0), beam, group, 0.2, 0.03, 0.2);
  rule.castShadow = false;
  return { group, solve, pose(v) { const k = smooth(clamp(v * 2.4)), gone = smooth(clamp(v * 5 - 4)); rule.scale.y = Math.max(k * 0.83, 0.001); rule.scale.x = rule.scale.z = 1 - gone; rule.visible = k > 0.01 && gone < 0.99; } };
}

export class Problems {
  readonly group = new Group();
  readonly all: Problem[] = [queue(), mail(), doors(), tower()];
  constructor() {
    for (const p of this.all) {
      const hit = (p.hit = new Mesh(new BoxGeometry(1.05, 1.1, 0.95), new MeshBasicNodeMaterial()));
      hit.position.y = 0.5;
      hit.visible = false;
      p.group.add(hit);
      this.group.add(p.group);
    }
  }
  update(solved: number[], reached: number[], t: number) {
    this.all.forEach((p, i) => { p.solve.value = solved[i]!; p.pose?.(solved[i]!, t, reached[i]!); });
  }
}
