import {
  BoxGeometry, BufferAttribute, CanvasTexture, CylinderGeometry, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, PlaneGeometry, SphereGeometry, SRGBColorSpace, type BufferGeometry,
} from 'three/webgpu';
import { attribute, cos, float, fract, hash, mix, normalLocal, positionGeometry, sin, step, texture, time, transformNormalToView, uniform, uv, varying, vec2, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { smoothstep } from './ease';
import { rim, type Node } from './felt';
import { clamp, lerp, rng, smooth } from './math';
import { uAccent } from './platform';

/*
 * The work that is built on the slab. In the head it is giant; on the desk the very same objects are small enough to hold.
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
  if (src.attributes.uv) g.setAttribute('uv', src.attributes.uv as BufferAttribute);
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

export interface Problem { group: Group; hit?: Mesh; solve: ReturnType<typeof uniform>; /** `s` is how solved it is, `c` how far it has been looked into, `near` whether it is what is being talked about. */ pose?(s: number, t: number, c: number, near: number): void }

/** Every lorry waits in one line for the one gate to the ship; then there are five, and nobody waits. */
function queue(): Problem {
  const group = new Group(), solve = uniform(0), s: Node = solve;
  plate(group, 1.05, 0.98);
  const lorry = mergeGeometries([
    new BoxGeometry(0.052, 0.052, 0.09).translate(0, 0.047, 0.02),
    new BoxGeometry(0.05, 0.043, 0.03).translate(0, 0.0355, -0.0465),
    new BoxGeometry(0.034, 0.008, 0.118).translate(0, 0.016, -0.001),
    ...[-0.046, 0.02, 0.046].map((z) => new CylinderGeometry(0.0115, 0.0115, 0.054, 12).rotateZ(Math.PI / 2).translate(0, 0.0115, z)),
  ].map((g) => { const flat = g.toNonIndexed(); flat.deleteAttribute('uv'); return flat; }))!;
  const n = 24, spot = new Float32Array(n * 3), lane = new Float32Array(n * 2), rand = rng(3);
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / 6), col = i % 6;
    spot.set([(row % 2 ? 5 - col : col) * 0.158 - 0.395, row + rand() * 0.98, -0.1 + row * 0.148], i * 3);
    lane.set([(i % 5) - 2, Math.floor(i / 5) / 5 + (i % 5) * 0.037], i * 2);
  }
  const g = many(lorry, n, { spot: [spot, 3], lane: [lane, 2] });
  const at: Node = attribute('spot', 'vec3'), to: Node = attribute('lane', 'vec2');
  // They stand nose to tail, one row this way and the next one back, and turn towards the ship when it is their turn.
  const luck = fract(at.y), way = at.y.floor().mod(2).mul(2).sub(1), go = smoothstep(luck.mul(0.5), luck.mul(0.5).add(0.5), s);
  const heading = way.mul(Math.PI / 2).mul(smoothstep(float(0), float(0.6), go).oneMinus());
  const run = fract(to.y.add(time.mul(0.06)));
  const waiting = vec3(at.x, sin(time.mul(17).add(luck.mul(40))).abs().mul(0.0016).add(0.03), at.z);
  const driving = vec3(to.x.mul(0.19), 0.03, float(0.42).sub(run.mul(0.82)));
  const there = smoothstep(float(0), float(0.03), run).mul(smoothstep(float(1), float(0.97), run));
  const p: Node = positionGeometry, cab = step(p.z, -0.03).mul(step(0.02, p.y)), low = step(p.y, 0.0201), glass = step(p.z, -0.05).mul(step(0.038, p.y)).mul(step(p.y, 0.053)), pale: Node = varying(hash(luck.mul(90)));
  const box = mix(vec3(0.5, 0.46, 0.4), vec3(0.32, 0.4, 0.42), step(0.5, pale)), eased: Node = varying(go);
  const m = matter(mix(mix(mix(box, vec3(0.62, 0.24, 0.07), cab), vec3(0.05, 0.09, 0.11), glass), vec3(0.02, 0.022, 0.025), low), mix(ALARM.mul(0.06), WARM.mul(0.05), eased));
  m.positionNode = spinY(p.mul(mix(float(1), there, go)), heading).add(mix(waiting, driving, go));
  m.normalNode = transformNormalToView(spinY(normalLocal, heading));
  instanced(g, m, group);

  // The ship, right behind the gates.
  const hull = matter(vec3(0.05, 0.13, 0.19)), u: Node = positionGeometry;
  const pane = step(0.35, fract(u.x.mul(26))).mul(step(u.y.abs(), 0.011)).mul(step(0.5, normalLocal.z)), upper = matter(vec3(0.55, 0.55, 0.52), vec3(1, 0.72, 0.4).mul(pane).mul(0.9));
  solid(new BoxGeometry(1.02, 0.12, 0.13), hull, group, 0, 0.09, -0.41);
  solid(new BoxGeometry(1.03, 0.012, 0.135), matter(vec3(0.6, 0.58, 0.54)), group, 0, 0.156, -0.41);
  solid(new BoxGeometry(0.84, 0.07, 0.1), upper, group, -0.03, 0.197, -0.415);
  solid(new BoxGeometry(0.2, 0.055, 0.09), upper, group, 0.25, 0.26, -0.415);
  solid(new CylinderGeometry(0.034, 0.04, 0.11, 18), matter((uAccent as Node).mul(0.7), (uAccent as Node).mul(0.12)), group, -0.26, 0.285, -0.415);
  const hold = new MeshStandardNodeMaterial({ color: '#020303' });
  hold.emissiveNode = mix(vec3(0.004, 0.006, 0.008), vec3(1, 0.6, 0.28).mul(0.55), s);

  const lamp = new MeshStandardNodeMaterial({ color: '#000' });
  lamp.emissiveNode = mix(ALARM.mul(sin(time.mul(5)).mul(0.6).add(2)), (uAccent as Node).mul(2.4), s);
  const gates = [0, -2, -1, 1, 2].map((k) => {
    const gate = new Group(), frame = matter(vec3(0.16, 0.2, 0.22));
    for (const side of [-1, 1]) solid(new BoxGeometry(0.018, 0.15, 0.03), frame, gate, side * 0.072, 0.075, 0);
    solid(new BoxGeometry(0.162, 0.03, 0.036), frame, gate, 0, 0.16, 0);
    solid(new BoxGeometry(0.1, 0.012, 0.004), lamp, gate, 0, 0.16, 0.02);
    // The way in, on the ship's side.
    solid(new BoxGeometry(0.118, 0.092, 0.004), hold, gate, 0, 0.049, -0.082).castShadow = false;
    gate.position.set(k * 0.19, 0.03, -0.262);
    group.add(gate);
    return gate;
  });
  return { group, solve, pose(v) { gates.forEach((o, i) => { if (!i) return; const k = smooth(clamp(v * 2 - i * 0.2)); o.position.y = lerp(-0.22, 0.03, k); o.visible = k > 0.01; }); } };
}

/** Where the six desks stand, in the order the work goes round them. */
const RING: [x: number, z: number][] = [[-0.21, 0.31], [0.21, 0.31], [0.4, 0.06], [0.21, -0.17], [-0.21, -0.17], [-0.4, 0.06]];
/** Days a job lay on each desk before anybody took it. An example, not a measurement. */
const DAYS = [3, 5, 2, 6, 4, 5];
/** Which of the notes that said "waiting for papers" turn out to say something else. */
const TURNS = [true, true, false, true, true, false];
const TOP = 0.15, BACK = -0.37, PILE = TOP + 0.03 + 5 * 0.0105;

/** A small note on a pin: one thing on the front, another on the back. */
function note(text: string, back: boolean) {
  const c = document.createElement('canvas'), g = c.getContext('2d')!;
  c.width = 512; c.height = 160;
  g.fillStyle = back ? '#ff9a4a' : '#e9dcc0'; g.beginPath(); g.roundRect(4, 4, 504, 152, 26); g.fill();
  g.fillStyle = '#2a160c'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = 78; do g.font = `700 ${size}px "Hanken Grotesk Variable", sans-serif`; while (g.measureText(text).width > 450 && --size > 30);
  g.fillText(text, 256, 84);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
  const m = new MeshStandardNodeMaterial({ transparent: true, roughness: 0.8 }), k: Node = texture(t);
  m.colorNode = k.rgb.mul(0.8); m.opacityNode = k.a; m.emissiveNode = k.rgb.mul(back ? 0.42 : 0.2);
  return m;
}

/**
 * One job goes round six desks and nobody can say whose it is. First the days it lay around are counted; then those
 * same days stand up behind the desks as a board that says who has it.
 */
function relay(papers: string, vehicle: string): Problem {
  const group = new Group(), solve = uniform(0), counted = uniform(0), s: Node = solve, d: Node = counted;
  plate(group, 1.08, 0.98);
  const wood = matter(vec3(0.3, 0.19, 0.11)), metal = matter(vec3(0.16, 0.2, 0.22));
  const table = mergeGeometries([
    new BoxGeometry(0.23, 0.016, 0.15).translate(0, TOP - 0.038, 0),
    ...[-1, 1].map((k) => new BoxGeometry(0.014, TOP - 0.046, 0.13).translate(k * 0.1, (TOP - 0.046) / 2, 0)),
  ])!;
  // A small lamp on every desk: lit on the one that has the job.
  const has = RING.map(([x, z]) => {
    const on = uniform(0), bulb = new MeshStandardNodeMaterial({ color: '#141414', roughness: 0.4 });
    bulb.emissiveNode = (uAccent as Node).mul(on).mul(3).add(ALARM.mul(d.oneMinus()).mul(sin(time.mul(4).add(x * 20)).mul(0.25).add(0.3)));
    solid(table, wood, group, x, 0.03, z);
    solid(new CylinderGeometry(0.004, 0.004, 0.07, 8), metal, group, x + 0.09, 0.03 + TOP, z - 0.045);
    solid(new SphereGeometry(0.017, 14, 10), bulb, group, x + 0.09, 0.03 + TOP + 0.04, z - 0.045);
    return on;
  });

  // Folders: thrown from desk to desk, half of them on the floor in between. Later each lies on somebody's desk.
  const n = 30, from = new Float32Array(n * 4), to = new Float32Array(n * 4), rand = rng(23);
  for (let i = 0; i < n; i++) {
    const a = RING[i % 6]!, b = RING[(i * 5 + 2 + Math.floor(i / 6)) % 6]!;
    from.set([a[0], a[1], rand(), i], i * 4);
    to.set([b[0], b[1], rand(), rand()], i * 4);
  }
  const g = many(new BoxGeometry(0.115, 0.009, 0.082), n, { origin: [from, 4], goal: [to, 4] });
  const A: Node = attribute('origin', 'vec4'), B: Node = attribute('goal', 'vec4');
  const dropped = A.w.mod(5).lessThan(2).select(1, 0), hop = fract(A.z.add(time.mul(B.z.mul(0.08).add(0.13))));
  const across = smoothstep(float(0.12), float(0.88), hop);
  const height: Node = sin(across.mul(Math.PI)).mul(B.w.mul(0.3).add(0.16)).add(TOP + 0.03);
  const thrown = mix(vec3(A.x, 0, A.y), vec3(B.x, 0, B.y), across).add(vec3(0, height, 0));
  const lost = vec3(B.z.sub(0.5).mul(0.5), A.w.mul(0.0012).add(0.036), B.w.sub(0.5).mul(0.36).add(0.07));
  const loose: Node = mix(thrown, lost, dropped);
  const tidy = vec3(A.x.sub(0.03), A.w.div(6).floor().mul(0.0105).add(TOP + 0.007), A.y.add(0.01));
  // They are put down as soon as somebody starts to look into it.
  const calm = d.mul(2.2).min(1), go = smoothstep(A.z.mul(0.4), A.z.mul(0.4).add(0.6), calm);
  const turn = B.w.mul(6.3).add(mix(sin(across.mul(Math.PI)).mul(2), float(0), dropped)).mul(go.oneMinus()), tilt = sin(across.mul(Math.PI)).mul(B.z.sub(0.5)).mul(1.6).mul(dropped.oneMinus()).mul(go.oneMinus());
  const settled: Node = varying(go), astray: Node = varying(dropped);
  const flat = step(0.5, normalLocal.y), p: Node = positionGeometry;
  const label = step(p.x.sub(-0.022).abs(), 0.022).mul(step(p.z.add(0.018).abs(), 0.009)).mul(flat);
  const card: Node = mix(mix(vec3(0.44, 0.36, 0.25), vec3(0.42, 0.13, 0.09), astray), vec3(0.46, 0.38, 0.27), settled);
  const m = matter(mix(card, vec3(0.75, 0.7, 0.6), label), ALARM.mul(astray).mul(settled.oneMinus()).mul(0.05));
  m.positionNode = spinY(spinX(p, tilt), turn).add(mix(loose, tidy, go));
  m.normalNode = transformNormalToView(spinY(spinX(normalLocal, tilt), turn));
  instanced(g, m, group);

  // The board, lying on its back until then.
  const board = new Group(), at = uniform(0), W = 0.86, H = 0.46;
  for (const side of [-1, 1]) solid(new BoxGeometry(0.02, 0.64, 0.02), metal, board, side * (W / 2 + 0.004), 0.32, 0);
  solid(new BoxGeometry(W + 0.03, H + 0.03, 0.016), metal, board, 0, 0.41, -0.004);
  const face = new MeshStandardNodeMaterial({ color: '#04090b', roughness: 0.5 });
  {
    const u: Node = uv(), x: Node = u.x.mul(6), cx: Node = fract(x).sub(0.5), mine: Node = x.floor().sub(at).abs().lessThan(0.5).select(1, 0);
    const tab = step(cx.abs(), 0.4).mul(step(u.y.sub(0.925).abs(), 0.032)), head: Node = mix(vec3(0.16, 0.34, 0.35), (uAccent as Node).mul(1.3), mine);
    face.emissiveNode = head.mul(tab).add(vec3(0.006, 0.014, 0.016)).mul(smoothstep(float(0.4), float(0.7), s));
  }
  const screen = solid(new PlaneGeometry(W, H), face, board, 0, 0.41, 0.0055);
  screen.castShadow = screen.receiveShadow = false;
  board.position.set(0, 0.03, BACK);
  group.add(board);

  // One tile for every day. They pile up on the desks, and then each finds its place on the board.
  const total = DAYS.reduce((a, b) => a + b, 0), spot = new Float32Array(total * 4), cell = new Float32Array(total * 4), more = rng(41);
  let k = 0;
  DAYS.forEach((count, i) => { for (let j = 0; j < count; j++, k++) { spot.set([RING[i]![0] - 0.03, RING[i]![1] + 0.01, j, more()], k * 4); cell.set([(i + 0.5) * (W / 6) - W / 2, 0.03 + 0.41 + H / 2 - 0.105 - j * 0.0605, BACK + 0.012, i], k * 4); } });
  const tiles = many(new BoxGeometry(0.112, 0.013, 0.078), total, { spot: [spot, 4], cell: [cell, 4] });
  {
    const P: Node = attribute('spot', 'vec4'), C: Node = attribute('cell', 'vec4');
    const grown = smoothstep(P.z.mul(0.085).add(0.12), P.z.mul(0.085).add(0.24), d), move = smoothstep(P.w.mul(0.16).add(0.42), P.w.mul(0.16).add(0.8), s);
    const stack = vec3(P.x, P.z.mul(0.0165).add(PILE).add(grown.oneMinus().mul(0.05)), P.y);
    const q: Node = positionGeometry, up = move.mul(Math.PI / 2), size = mix(vec3(1, 1, 1), vec3(1.03, 0.35, 0.6), move).mul(grown);
    const first: Node = varying(P.z.lessThan(0.5).select(1, 0)), whose: Node = varying(C.w.sub(at).abs().lessThan(0.5).select(1, 0)), home: Node = varying(move);
    const day = matter(mix(vec3(0.62, 0.33, 0.12), vec3(0.09, 0.2, 0.21), home), mix(vec3(1, 0.42, 0.1).mul(0.22), mix(vec3(0.1, 0.21, 0.22), (uAccent as Node).mul(1.7), first.mul(whose)), home));
    day.positionNode = spinX(q.mul(size), up).add(mix(stack, C.xyz, move)).add(vec3(0, sin(move.mul(Math.PI)).mul(0.1), 0));
    day.normalNode = transformNormalToView(spinX(normalLocal, up));
    instanced(tiles, day, group);
  }

  // What the system said each one was waiting for, and what it was really waiting for.
  const front = note(papers, false), behind = note(vehicle, true), sheet = new PlaneGeometry(0.25, 0.078), pins = RING.map(([x, z], i) => {
    const pin = new Group();
    pin.position.set(x - 0.03, PILE + DAYS[i]! * 0.0165 + 0.062, z + 0.012);
    const a = new Mesh(sheet, front), b = new Mesh(sheet, behind);
    b.rotation.y = Math.PI; a.position.z = 0.001; b.position.z = -0.001;
    pin.add(a, b);
    group.add(pin);
    return pin;
  });

  // The one everybody is asking about. Once the board is up it can be followed.
  const hot = matter((uAccent as Node).mul(0.85), (uAccent as Node).mul(s.mul(0.9).add(0.12)));
  const job = solid(new BoxGeometry(0.125, 0.014, 0.09), hot, group);

  return {
    group, solve,
    pose(v, t, c) {
      counted.value = c;
      board.rotation.x = -(1 - smooth(clamp(v / 0.62))) * 1.5;
      pins.forEach((pin, i) => {
        const shown = smooth(clamp((c - 0.34 - i * 0.03) / 0.14)) * (1 - smooth(clamp(v / 0.3)));
        pin.visible = shown > 0.01;
        pin.scale.setScalar(Math.max(shown, 0.001));
        pin.rotation.y = TURNS[i] ? smooth(clamp((c - 0.62 - i * 0.045) / 0.16)) * Math.PI : 0;
      });
      // Two breaths on a desk, one in the air.
      const beat = t / 1.5, i = Math.floor(beat) % 6, k = smooth(clamp(((beat % 1) - 0.62) / 0.38)), [ax, az] = RING[i]!, [bx, bz] = RING[(i + 1) % 6]!;
      const who = k > 0.5 ? (i + 1) % 6 : i, live = smooth(clamp(v * 3 - 2));
      at.value = who;
      has.forEach((on, n) => { on.value = n === who ? live : 0; });
      // Until then it lies under everything else, in the middle of the floor.
      job.position.set(lerp(0.05, lerp(ax, bx, k) - 0.03, live), lerp(0.05, PILE + 0.012 + Math.sin(k * Math.PI) * 0.14, live), lerp(0.12, lerp(az, bz, k) + 0.01, live));
      job.rotation.set(0, lerp(0.7, 0, live), 0);
    },
  };
}

const STOREY = 0.108, FRONT = 0.42;
/**
 * Every floor turned its own way; then a line of light runs up beside them and they swing round to meet it. Each floor
 * turns out to be a step, and a card climbs past them, one after the other, the way a piece of work does.
 */
function tower(steps: string[]): Problem {
  const group = new Group(), solve = uniform(0), at = uniform(-1), told = uniform(1), s: Node = solve, n = steps.length;
  plate(group, 0.8, 0.8);
  const c = document.createElement('canvas'), pen = c.getContext('2d')!;
  c.width = 512; c.height = 128 * n;
  pen.fillStyle = '#000'; pen.fillRect(0, 0, c.width, c.height);
  pen.fillStyle = '#fff'; pen.font = '700 104px "Handjet Variable", sans-serif'; pen.textBaseline = 'middle'; pen.textAlign = 'left';
  steps.forEach((step, k) => pen.fillText(step, 44, (n - 1 - k) * 128 + 68));
  const sheet = new CanvasTexture(c); sheet.anisotropy = 8;

  const level = new Float32Array(n);
  for (let k = 0; k < n; k++) level[k] = k;
  const g = many(new BoxGeometry(FRONT, STOREY - 0.014, FRONT), n, { level: [level, 1] });
  const i: Node = attribute('level', 'float');
  const go = smoothstep(i.mul(0.085).add(0.05), i.mul(0.085).add(0.42), s);
  const turn = sin(i.mul(2.3).add(0.6)).mul(0.85).add(sin(time.mul(0.8).add(i.mul(1.3))).mul(0.07)).mul(go.oneMinus());
  const slip = vec3(sin(i.mul(1.7)).mul(0.1), 0, cos(i.mul(2.9)).mul(0.09)).mul(go.oneMinus());
  const calm: Node = varying(go), floor: Node = varying(i), now: Node = varying(i.sub(at).abs().lessThan(0.5).select(1, 0));
  const p: Node = positionGeometry, u: Node = uv(), front = step(0.5, normalLocal.z), side = step(normalLocal.y.abs(), 0.5).mul(front.oneMinus());
  const pane = step(0.25, fract(p.x.add(p.z).mul(16))).mul(step(p.y.abs(), 0.017)).mul(step(0.4, hash(p.x.add(p.z).mul(16).floor().add(floor.mul(31)).add(300))));
  // The name is only there once the floor has found its place.
  const word = texture(sheet, vec2(u.x, floor.add(u.y).div(n))).r.mul(front).mul(smoothstep(float(0.7), float(1), calm)).mul(told);
  const inset = step(u.x.sub(0.5).abs(), 0.478).mul(step(u.y.sub(0.5).abs(), 0.4)).mul(front);
  const wall = mix(vec3(0.2, 0.24, 0.27), vec3(0.36, 0.32, 0.27), calm), plaque = mix(vec3(0.03, 0.05, 0.055), (uAccent as Node).mul(0.85), now);
  const windows = mix(vec3(0.3, 0.55, 0.9).mul(sin(time.mul(7).add(floor.mul(9))).mul(0.4).add(0.6)), WARM.mul(0.7), calm).mul(pane);
  const m = matter(
    mix(mix(wall, plaque, inset.mul(calm)), mix(vec3(0.8, 0.76, 0.68), vec3(0.06, 0.02, 0.01), now), word),
    windows.mul(side.add(front.mul(calm.oneMinus()))).add((uAccent as Node).mul(now).mul(inset).mul(word.oneMinus()).mul(0.5)).add(vec3(0.9, 0.84, 0.72).mul(word).mul(now.oneMinus()).mul(0.55)),
  );
  m.positionNode = spinY(p, turn).add(slip).add(vec3(0, i.mul(STOREY).add(STOREY / 2 + 0.03), 0));
  m.normalNode = transformNormalToView(spinY(normalLocal, turn));
  instanced(g, m, group);

  const beam = new MeshStandardNodeMaterial({ color: '#000' });
  beam.emissiveNode = (uAccent as Node).mul(2.6);
  const rule = solid(new CylinderGeometry(0.005, 0.005, 1, 8).translate(0, 0.5, 0), beam, group, 0.225, 0.03, 0.225);
  rule.castShadow = false;

  // The card from the project board: it moves on by itself as the work does.
  const card = new Group(), paper = matter(vec3(0.78, 0.76, 0.72), vec3(1, 0.95, 0.86).mul(0.22)), line = matter(vec3(0.2, 0.15, 0.1)), dot = new MeshStandardNodeMaterial({ color: '#000' });
  dot.emissiveNode = (uAccent as Node).mul(1.6);
  solid(new BoxGeometry(0.17, 0.1, 0.008), paper, card);
  solid(new BoxGeometry(0.075, 0.009, 0.003), line, card, 0.018, 0.018, 0.005);
  solid(new BoxGeometry(0.092, 0.009, 0.003), line, card, 0.0095, -0.004, 0.005);
  solid(new BoxGeometry(0.05, 0.009, 0.003), line, card, -0.0115, -0.026, 0.005);
  solid(new BoxGeometry(0.016, 0.016, 0.004), dot, card, -0.052, 0.018, 0.005);
  group.add(card);
  return {
    group, solve,
    pose(v, t, _c, near) {
      // Half cut off at the edge of somebody else's chapter, the names would only be in the way.
      told.value = near;
      const k = smooth(clamp(v * 2.4)), gone = smooth(clamp(v * 5 - 4));
      rule.scale.y = Math.max(k * STOREY * n, 0.001); rule.scale.x = rule.scale.z = 1 - gone; rule.visible = k > 0.01 && gone < 0.99;
      // A breath on every step, a short hop to the next, and a pause before the next piece of work comes in.
      const live = smooth(clamp(v * 6 - 5)) * near, beat = (t / 0.95) % (n + 1.2), on = Math.min(Math.floor(beat), n - 1), hop = on < n - 1 ? smooth(clamp((beat - on - 0.6) / 0.4)) : 0;
      const shown = live * smooth(clamp(beat / 0.25)) * (1 - smooth(clamp((beat - n) / 0.35)));
      at.value = live > 0.5 && beat < n + 0.2 ? (hop > 0.5 ? on + 1 : on) : -1;
      card.visible = shown > 0.01;
      card.scale.setScalar(Math.max(shown, 0.001));
      card.position.set(FRONT / 2 + 0.095, 0.03 + STOREY * (on + hop + 0.5), FRONT / 2 - 0.02 + Math.sin(hop * Math.PI) * 0.03);
      card.rotation.set(0, -0.12, Math.sin(t * 1.3) * 0.03);
    },
  };
}

/** What stands on the slab, in the order it is put there. */
export class Problems {
  readonly group = new Group();
  readonly all: Problem[];
  constructor(papers: string, vehicle: string, steps: string[]) {
    this.all = [queue(), tower(steps), relay(papers, vehicle)];
    for (const p of this.all) {
      const hit = (p.hit = new Mesh(new BoxGeometry(1.05, 1.1, 0.95), new MeshBasicNodeMaterial()));
      hit.position.y = 0.5;
      hit.visible = false;
      p.group.add(hit);
      this.group.add(p.group);
    }
  }
  update(solved: number[], counted: number, t: number, near: number[]) {
    this.all.forEach((p, i) => { p.solve.value = solved[i]!; p.pose?.(solved[i]!, t, counted, near[i]!); });
  }
}
