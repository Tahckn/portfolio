import { CanvasTexture, DoubleSide, Euler, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshStandardNodeMaterial, PlaneGeometry, Quaternion, SRGBColorSpace, Vector3, type PerspectiveCamera } from 'three/webgpu';
import { attribute, float, frontFacing, mix, texture, uniform, uv, varying, vec2, vec3 } from 'three/tsl';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { felt, type Node } from './felt';
import { clamp, lerp, ramp, rng, smooth } from './math';
import { DIE, GATE, SLAB } from './platform';

/*
 * What makes people's work harder, one thing to a sheet. They leave the lit windows of the city, land on his desk, are put side by side, and
 * turned over, and it shows that one and the same thing is behind all of them. Then one group after the other goes into what is being
 * built. The last sheet is the visitor's own.
 */

const PER = 4, W = 0.128, H = 0.096;
const PAPERS = ['#f3e3ad', '#f2e8cf', '#ecd3a4', '#dfe5d2'];
const INK = '#2b2119';

/** Writes `text` on a sheet, as large as it will go in at most three lines. */
function write(g: CanvasRenderingContext2D, text: string, w: number, h: number, paper: string, most = 0.27) {
  g.fillStyle = paper; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgb(120 84 40 / 0.16)'; g.fillRect(0, 0, w, h * 0.13);
  g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = h * most, lines: string[] = [];
  for (; size > 14; size *= 0.92) {
    g.font = `640 ${size}px "Handjet Variable", sans-serif`;
    lines = [];
    let line = '';
    for (const word of text.split(' ')) { const next = line ? `${line} ${word}` : word; if (line && g.measureText(next).width > w * 0.86) { lines.push(line); line = word; } else line = next; }
    lines.push(line);
    if (lines.length * size * 1.02 < h * 0.78 && lines.every((l) => g.measureText(l).width < w * 0.88)) break;
  }
  lines.forEach((l, i) => g.fillText(l, w / 2, h * 0.565 + (i - (lines.length - 1) / 2) * size * 1.02));
}

/** What is behind all of them, so large that every sheet only has a piece of it. */
function writeCause(lines: string[], cols: number, rows: number) {
  const c = document.createElement('canvas'), g = c.getContext('2d')!, w = (c.width = 2048), h = (c.height = Math.round((2048 * rows * H) / (cols * W)));
  g.fillStyle = '#efe0b4'; g.fillRect(0, 0, w, h);
  // The paper is not all from one pad.
  const rand = rng(5);
  for (let i = 0; i < cols * rows; i++) { g.fillStyle = `rgb(120 84 40 / ${(rand() * 0.09).toFixed(3)})`; g.fillRect(((i % cols) * w) / cols, (Math.floor(i / cols) * h) / rows, w / cols, h / rows); }
  let size = (h * 0.98) / lines.length;
  const font = () => { g.font = `800 ${size}px "Handjet Variable", sans-serif`; };
  for (font(); lines.some((l) => g.measureText(l).width > w * 0.93); font()) size *= 0.97;
  g.fillStyle = '#1c120a'; g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((l, i) => g.fillText(l, w / 2, h * 0.52 + (i - (lines.length - 1) / 2) * Math.min(size * 0.92, (h * 0.96) / lines.length)));
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
  return t;
}

/** The same sheet once it lies on the desk: where the slab will be, and what will go under it, on it and up against it. */
function drawPlan(cols: number, rows: number) {
  const c = document.createElement('canvas'), g = c.getContext('2d')!, w = (c.width = 1536), h = (c.height = Math.round((1536 * rows * H) / (cols * W)));
  g.fillStyle = '#efe0b4'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgb(96 66 30 / 0.16)'; g.lineWidth = 2;
  for (let x = 0; x < w; x += w / 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  for (let y = 0; y < h; y += w / 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  g.strokeStyle = INK; g.lineWidth = 7; g.lineJoin = 'round';
  const box = (x: number, y: number, bw: number, bh: number, dash: number[] = []) => { g.setLineDash(dash); g.strokeRect(x * w, y * h, bw * w, bh * h); };
  box(0.05, 0.12, 0.9, 0.76);
  g.lineWidth = 5;
  g.setLineDash([]); g.beginPath(); g.moveTo(0.5 * w, 0.12 * h); g.lineTo(0.5 * w, 0.88 * h); g.stroke();
  for (let i = 0; i < 4; i++) box(0.075 + i * 0.217, 0.2, 0.2, 0.6, [18, 14]);
  for (let i = 0; i < 3; i++) box(0.09 + i * 0.2, 0.015, 0.12, 0.09);
  box(0.09, 0.62, 0.09, 0.14);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
  return t;
}

/** A sheet that does not lie quite flat. */
function sheet(w: number, h: number) {
  const g = new PlaneGeometry(w, h, 8, 1), p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) p.setZ(i, (p.getX(i) / w) ** 2 * w * 0.16);
  g.computeVertexNormals();
  return g;
}

export interface NotesState {
  beat: number;
  /** 0: strewn over the desk, 1: side by side on the board. */
  sorted: number;
  /** How far each group's own chapter has got. */
  solved: number[];
  /** Which group is being talked about, or -1. */
  now: number;
  /** 1: standing up in front of him as a wall; how far they have been turned over; 1: lying on the desk as one sheet. */
  wall: number; turned: number; laid: number;
  /** Where the lit window is. */
  window: Vector3;
  city: boolean;
}

/** Where the wall of sheets stands, and where the one sheet it turns into lies down: right where the slab is going to be. */
const WALL = { x: 0.7, y: 1.02, z: -1.6, size: 0.88 }, LIES = { x: SLAB.x, z: SLAB.z };
/** The one he turns over: its column and its row. */
const FIRST = { k: 6, j: 2 };
/** When a sheet starts to turn and how long it takes, in parts of the chapter: his own first, the rest from there outwards. */
export function turnsAt(k: number, j: number) {
  const first = k === FIRST.k && j === FIRST.j;
  return { first, from: first ? 0.14 : 0.26 + (Math.hypot(k - FIRST.k, (j - FIRST.j) * 0.8) / 8) * 0.38, long: first ? 0.16 : 0.18 };
}

export class Notes {
  readonly group = new Group();
  readonly hit: Mesh;
  /** The wall of sheets, for the pointer. */
  readonly face: Mesh;
  private rows: number;
  private uPlan = uniform(0);
  private plan: Mesh;
  private papers: InstancedMesh;
  private glow: InstancedBufferAttribute;
  private seeds: { r: number[]; from: Vector3; lie: Vector3; turn: number; k: number; j: number }[] = [];
  private spots: Vector3[];
  private m = new Matrix4();
  private q = new Quaternion();
  private q2 = new Quaternion();
  private e = new Euler();
  private p = new Vector3();
  private a = new Vector3();
  private s = new Vector3();

  /** `words` holds four sheets for every group, in the order in which the groups are dealt with; `places` is where each group ends up. */
  constructor(words: string[][], cause: string[], works: Vector3[]) {
    const flat = words.flat(), n = flat.length, cols = PER, rows = (this.rows = words.length), cw = 384, ch = 288, rand = rng(77);
    const c = document.createElement('canvas'), g = c.getContext('2d')!;
    c.width = cols * cw; c.height = rows * ch;
    flat.forEach((text, i) => { g.save(); g.translate((i % cols) * cw, Math.floor(i / cols) * ch); g.beginPath(); g.rect(0, 0, cw, ch); g.clip(); write(g, text, cw, ch, PAPERS[Math.floor(rand() * PAPERS.length)]!); g.restore(); });
    const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8;

    // Four numbers for every sheet: where its own words are, and which piece of the big ones is on its back.
    const geometry = sheet(W, H), cell = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) cell.set([(i % cols) / cols, 1 - (Math.floor(i / cols) + 1) / rows, Math.floor(i / PER) / rows, 1 - ((i % PER) + 1) / PER], i * 4);
    this.glow = new InstancedBufferAttribute(new Float32Array(n), 1);
    geometry.setAttribute('cell', new InstancedBufferAttribute(cell, 4));
    geometry.setAttribute('glow', this.glow);
    const m = new MeshStandardNodeMaterial({ roughness: 0.92, side: DoubleSide });
    const at: Node = attribute('cell', 'vec4'), big = writeCause(cause, rows, PER), plan = drawPlan(rows, PER);
    const said: Node = texture(t, varying((uv() as Node).mul(vec2(1 / cols, 1 / rows)).add(at.xy))).rgb, lit: Node = varying(attribute('glow', 'float'));
    // Seen from behind, a sheet runs the other way.
    const piece: Node = varying(vec2((uv() as Node).x.oneMinus().div(rows), (uv() as Node).y.div(PER)).add(at.zw));
    const ink: Node = mix(mix(texture(big, piece).rgb, texture(plan, piece).rgb, this.uPlan), said, (frontFacing as Node).select(1, 0));
    m.colorNode = ink.mul(0.82);
    m.emissiveNode = mix(ink.mul(0.1), ink.mul(vec3(1, 0.78, 0.5)).mul(1.15), lit.clamp(0, 1)).mul(lit.sub(1).max(0).add(float(1)));
    this.papers = new InstancedMesh(geometry, m, n);
    this.papers.frustumCulled = false;
    this.papers.castShadow = this.papers.receiveShadow = true;
    this.group.add(this.papers);

    for (let i = 0; i < n; i++) {
      // Somebody's window, a place on the desk, and a group it will turn out to belong to.
      const place = (i * 5) % n, col = place % 8, row = Math.floor(place / 8);
      this.seeds.push({
        r: [rand(), rand(), rand(), rand()], k: Math.floor(i / PER), j: i % PER,
        from: new Vector3(-22 + rand() * 38, -3.4 + rand() * 4.6, -46 + rand() * 27),
        lie: new Vector3(0.1 + col * 0.122 + (rand() - 0.5) * 0.07, SLAB.base + 0.004 + i * 0.0006, -1.66 + row * 0.165 + (rand() - 0.5) * 0.06),
        turn: (rand() - 0.5) * 1.1,
      });
    }
    this.spots = [new Vector3(SLAB.x, SLAB.top, SLAB.z), new Vector3(SLAB.x + DIE.x, SLAB.top, SLAB.z + DIE.z), new Vector3(SLAB.x + GATE.x, SLAB.top + 0.08, SLAB.z + GATE.z), new Vector3(SLAB.x, SLAB.base + 0.03, SLAB.z + 0.15), new Vector3(0.64, SLAB.top + 0.004, SLAB.z - 0.04), ...works];

    // The board they are put on, at the back of the desk.
    const cork = new Mesh(new RoundedBoxGeometry(1.0, 0.2, 0.014, 3, 0.005), felt('#3a4a48', { scale: 3, contrast: 0.5, fuzz: 0.4, roughness: 0.95 }));
    cork.position.set(0.55, SLAB.base + 0.108, -1.766);
    cork.castShadow = cork.receiveShadow = true;
    this.group.add(cork);
    this.hit = new Mesh(new PlaneGeometry(1.0, 0.72).rotateX(-Math.PI / 2), m);
    this.hit.position.set(0.55, SLAB.base + 0.01, -1.4);
    this.hit.visible = false;
    this.group.add(this.hit);
    this.face = new Mesh(new PlaneGeometry(rows * W * 0.92, PER * H * 0.92), m);
    this.face.position.set(WALL.x, WALL.y, WALL.z + 0.01);
    this.face.visible = false;
    this.group.add(this.face);
    // It stays under what is built on it.
    const drawn = new MeshStandardNodeMaterial({ roughness: 0.95 });
    drawn.colorNode = (texture(plan).rgb as Node).mul(0.5);
    this.plan = new Mesh(new PlaneGeometry(rows * W, PER * H).rotateX(-Math.PI / 2), drawn);
    this.plan.position.set(LIES.x, SLAB.base + 0.0012, LIES.z);
    this.plan.receiveShadow = true;
    this.group.add(this.plan);
  }

  /** The sheet he turns over himself, by its lower edge. */
  first(out: Vector3) { return this.standing(FIRST.k, FIRST.j, 1, out); }
  /** Where a sheet is in the wall; `open` is how much air there is between them. */
  private standing(k: number, j: number, open: number, out: Vector3, size = WALL.size) {
    const step = size * (1 + open * 0.05);
    return out.set(WALL.x + (k - (this.rows - 1) / 2) * W * step, WALL.y - (j - (PER - 1) / 2) * H * step, WALL.z);
  }

  update(s: NotesState, t: number) {
    const { q, q2, e, p, a } = this;
    this.group.children[1]!.visible = !s.city;
    this.plan.visible = !s.city && s.beat >= 2.52;
    const flat = smooth(clamp((s.turned - 0.86) / 0.14)), lean = s.laid * (Math.PI / 2);
    this.uPlan.value = smooth(clamp((s.laid - 0.45) / 0.5));
    this.seeds.forEach((d, i) => {
      const [r0, r1, r2, r3] = d.r as [number, number, number, number];
      let size = 1, glow = 0;
      if (s.city) {
        // Out of a window, up over the roofs and down to the one that is still lit.
        const u = (t * (0.035 + r1 * 0.02) + r0) % 1, k = smooth(u), up = Math.sin(u * Math.PI);
        p.lerpVectors(d.from, s.window, k);
        p.y += up * (3.2 + r2 * 3.4);
        p.x += Math.sin(t * 0.9 + r3 * 9) * 0.5 * up;
        q.setFromEuler(e.set(Math.sin(t * 1.7 + r0 * 9) * 0.7, Math.sin(t * 1.1 + r1 * 9) * 0.9, Math.sin(t * 0.8 + r2 * 9) * 0.6));
        size = lerp(6.2, 1.8, k) * smooth(clamp(u / 0.08)) * smooth(clamp((1 - u) / 0.06));
        glow = 1.25;
      } else {
        // Down onto the desk, each in its own time.
        const fall = clamp((s.beat - 0.66 - r0 * 0.13) / 0.17), down = smooth(fall), sway = (1 - down) * 0.16;
        p.copy(d.lie);
        p.y += (1 - down) * (0.75 + r1 * 0.35);
        p.x += Math.sin(fall * 7 + r2 * 9) * sway;
        p.z += Math.cos(fall * 6 + r3 * 9) * sway;
        q.setFromEuler(e.set(-Math.PI / 2 + Math.sin(fall * 8 + r1 * 9) * (1 - down) * 0.8, 0, d.turn + (1 - down) * 2.5, 'YXZ'));
        size = smooth(clamp(fall * 6));
        // Next to the others like it.
        const g = smooth(clamp(s.sorted * 1.55 - ((i * 11) % this.seeds.length) / this.seeds.length * 0.55));
        const x = 0.55 + (d.k - (this.rows - 1) / 2) * 0.12 + [-0.026, 0.027, -0.018, 0.002][d.j]!, y = SLAB.base + 0.126 + [0.024, 0.027, -0.026, -0.001][d.j]!;
        const chosen = s.now === d.k ? 1 : 0;
        a.set(x, y, -1.757 + d.j * 0.0022 + chosen * 0.004);
        p.lerp(a, g);
        p.y += Math.sin(g * Math.PI) * 0.1;
        q2.setFromEuler(e.set(-0.03, 0, (r2 - 0.5) * (d.j === PER - 1 ? 0.1 : 0.34)));
        q.slerp(q2, g);
        size *= lerp(1, d.j === PER - 1 ? 0.76 : 0.64, g) * (1 + chosen * 0.1 * (d.j === PER - 1 ? 1 : 0.4));
        glow = chosen * 0.13;
        // Up off the board, so that every one of them can be read; then over, from the one he touches outwards.
        const up = smooth(clamp(s.wall * 1.4 - r0 * 0.4));
        if (up > 0) {
          const { from, long } = turnsAt(d.k, d.j), over = ramp(s.turned, from, from + long), breath = (1 - flat) * (1 - s.laid);
          const full = lerp(WALL.size, 1, s.laid);
          this.standing(d.k, d.j, 1 - flat, a, full);
          a.z += Math.sin(over * Math.PI) * 0.07 + Math.sin(t * 0.9 + r1 * 9) * 0.004 * breath;
          a.y += Math.sin(t * 0.7 + r2 * 9) * 0.003 * breath;
          // Back onto the desk: the lower edge slides forward while the upper one comes down.
          const low = (PER * H * full) / 2, high = a.y - (WALL.y - low), foot = lerp(WALL.z, LIES.z + low, s.laid);
          if (s.laid > 0) a.set(a.x + (LIES.x - WALL.x) * s.laid, lerp(WALL.y - low, SLAB.base + 0.004, s.laid) + high * Math.cos(lean), foot - high * Math.sin(lean));
          p.lerp(a, up);
          p.y += Math.sin(up * Math.PI) * 0.05;
          q2.setFromEuler(e.set(-lean + Math.sin(t * 0.8 + r3 * 9) * 0.03 * breath, over * Math.PI, (r2 - 0.5) * 0.05 * breath, 'XYZ'));
          q.slerp(q2, up);
          size = lerp(size, full, up);
          glow = lerp(glow, 0.1 + Math.sin(over * Math.PI) * 0.3 + over * 0.04 - s.laid * 0.1, up);
        }
        // Dealt with: off the board and into the thing itself.
        const off = smooth(clamp(((s.solved[d.k] ?? 0) - 0.5 - d.j * 0.06) / 0.32)), to = this.spots[d.k]!;
        if (off > 0) {
          a.set(to.x + (r1 - 0.5) * 0.1, to.y, to.z + (r3 - 0.5) * 0.06);
          p.lerp(a, off);
          p.y += Math.sin(off * Math.PI) * 0.12;
          q2.setFromEuler(e.set(-Math.PI / 2, 0, r0 * 4));
          q.slerp(q2, off);
          size *= 1 - smooth(clamp((off - 0.55) / 0.45));
          glow = Math.max(glow, Math.sin(off * Math.PI) * 0.7);
        }
      }
      this.papers.setMatrixAt(i, this.m.compose(p, q, this.s.setScalar(Math.max(size, 0.0001))));
      this.glow.setX(i, glow);
    });
    this.papers.instanceMatrix.needsUpdate = true;
    this.glow.needsUpdate = true;
  }
}

/** The visitor's own sheet: it fills in while they type, and leaves for the lit window when they send it. */
export class Letter {
  readonly mesh: Mesh;
  private c = document.createElement('canvas');
  private t: CanvasTexture;
  private hint: string;
  private from = new Vector3();
  private off = new Vector3();
  private q = new Quaternion();
  private e = new Euler();
  private left = 0;
  sent = 0;

  constructor(hint: string) {
    this.hint = hint;
    this.c.width = 768; this.c.height = 576;
    this.t = new CanvasTexture(this.c); this.t.colorSpace = SRGBColorSpace; this.t.anisotropy = 8;
    const m = new MeshStandardNodeMaterial({ roughness: 0.95, side: DoubleSide }), ink = texture(this.t).rgb as Node;
    m.colorNode = ink.mul(0.35); m.emissiveNode = ink.mul(vec3(1, 0.86, 0.66)).mul(0.72);
    this.mesh = new Mesh(sheet(1, 0.75), m);
    this.mesh.visible = false;
    this.write('');
  }

  write(text: string) {
    // One has already gone: this is a new sheet.
    if (this.sent >= 1) { this.left = 0; this.sent = 0; }
    const g = this.c.getContext('2d')!;
    write(g, text || this.hint, this.c.width, this.c.height, '#f3e3ad', 0.2);
    // Nobody has written anything yet: only a faint suggestion.
    if (!text) { g.fillStyle = 'rgb(243 227 173 / 0.62)'; g.fillRect(0, 0, this.c.width, this.c.height); }
    this.t.needsUpdate = true;
  }

  send() { this.left = 1; }
  /** `shown` is how much of the last chapter is on. */
  update(shown: number, camera: PerspectiveCamera, window: Vector3, dt: number, t: number, still: boolean) {
    if (shown < 0.02) { this.left = 0; this.sent = 0; }
    this.sent = this.left ? Math.min(1, this.sent + (still ? 1 : dt / 1.7)) : 0;
    const k = this.sent * this.sent * (3 - 2 * this.sent), d = 3.2, half = Math.tan((camera.fov * Math.PI) / 360) * d, tall = camera.aspect < 1.2;
    this.mesh.visible = shown > 0.02 && this.sent < 0.999;
    if (!this.mesh.visible) return;
    const sway = still ? 0 : 1;
    this.off.set(half * camera.aspect * (tall ? -0.28 : 0.12) + Math.sin(t * 0.6) * 0.03 * sway, half * (tall ? 0.52 : 0.12) + Math.sin(t * 0.83) * 0.03 * sway - (1 - shown) * half * 0.8, -d);
    this.from.copy(this.off).applyQuaternion(camera.quaternion).add(camera.position);
    this.mesh.position.lerpVectors(this.from, window, k);
    this.mesh.position.y += Math.sin(k * Math.PI) * 1.1;
    this.q.setFromEuler(this.e.set(Math.sin(t * 0.7) * 0.08 * sway + Math.sin(k * 9) * 0.55, Math.sin(t * 0.5) * 0.16 * sway - 0.16 * (1 - k) + Math.sin(k * 7) * 0.5, -0.05 + Math.sin(t * 0.4) * 0.03 * sway - k * Math.PI * 2));
    this.mesh.quaternion.copy(camera.quaternion).multiply(this.q);
    this.mesh.scale.setScalar(lerp(tall ? 0.62 : 0.92, 0.62, ramp(k, 0, 0.9)) * (1 - ramp(this.sent, 0.94, 1)) * (tall ? half * 0.8 : 1));
  }
}
