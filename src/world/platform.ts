import {
  BoxGeometry, CanvasTexture, Color, CylinderGeometry, Euler, Group, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, PlaneGeometry, Quaternion, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector3, type BufferGeometry, type Material,
} from 'three/webgpu';
import { float, mix, mx_noise_float, positionGeometry, sin, step, texture, time, uniform, uv, vec2, vec3 } from 'three/tsl';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { ICONS, type Icon } from '../content/icons';
import { smoothstep } from './ease';
import type { Node } from './felt';
import { clamp, lerp, ramp, smooth } from './math';
import { DESK } from './room';

/*
 * What he builds before he builds anything on it. Two plain web pages come off the monitor and lie down on the desk;
 * joined, they are one thick slab. It gets its look, then its door, then new parts underneath. Everything later in
 * the story stands on top of it.
 */

/** The one colour that belongs to whoever is using it. The page around the picture wears it too. */
export const uAccent = uniform(new Color('#ff6a2b'));

const W = 0.9, D = 0.34, THICK = 0.02, BASE = 0.075;
export const SLAB = { x: 0.55, z: -1.43, base: DESK.y, top: DESK.y + BASE + THICK };
/** Where the die comes down, and where the door stands, on the slab. */
export const DIE = { x: 0, z: 0.078 }, GATE = { x: -0.388, z: 0.13 };
/** The middles of the four old blocks that carry everything. The last one is still there at the end. */
export const OLD = [-0.338, -0.113, 0.113, 0.338];
const REPLACED = 3;
/** How far the work on old block `i` has got, for 0 … 1 of the whole chapter. */
export const turnOf = (u: number, i: number) => clamp((u - 0.12 - i * 0.24) / 0.3);

export interface Signs { staff: string; customers: string }

const canvas = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d')!);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
  return t;
};
const PW = 880, PH = 664;

/** A page nobody has styled yet, the way a browser shows it. */
const plainPage = (title: string) => canvas(PW, PH, (g) => {
  g.fillStyle = '#e9e5da'; g.fillRect(0, 0, PW, PH);
  g.fillStyle = '#15130f'; g.font = '700 104px "Times New Roman", Times, serif'; g.fillText(title, 40, 128);
  g.strokeStyle = '#6d685c'; g.lineWidth = 3; g.beginPath(); g.moveTo(40, 164); g.lineTo(PW - 40, 164); g.stroke();
  g.fillStyle = '#1b2fbf'; for (const [x, w] of [[40, 130], [200, 176], [406, 118]] as const) { g.fillRect(x, 200, w, 13); g.fillRect(x, 222, w, 3); }
  g.strokeStyle = '#3f3b33'; g.lineWidth = 4;
  for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) { g.strokeRect(40 + c * 170, 268 + r * 62, 170, 62); g.fillStyle = r ? '#5b564b' : '#15130f'; g.fillRect(58 + c * 170, 292 + r * 62, 60 + ((r * 5 + c * 3) % 5) * 16, r ? 11 : 15); }
  g.fillStyle = '#c9c5bb'; g.strokeStyle = '#4c483f';
  for (const y of [560, 268]) { const x = y === 560 ? 40 : 610; g.fillRect(x, y, 190, 64); g.strokeRect(x, y, 190, 64); g.fillStyle = '#15130f'; g.fillRect(x + 46, y + 26, 98, 13); g.fillStyle = '#c9c5bb'; }
  g.strokeStyle = '#6d685c'; g.strokeRect(610, 360, 230, 56);
});

/** The same page once its parts are made in one place. `mark` draws only what wears the company's colour. */
function madePage(title: string, side: 0 | 1, mark: boolean) {
  return canvas(PW, PH, (g) => {
    const box = (x: number, y: number, w: number, h: number, r: number, fill: string, accent = false) => {
      if (mark !== accent) return;
      g.fillStyle = mark ? '#fff' : fill; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill();
    };
    g.fillStyle = mark ? '#000' : '#0c1619'; g.fillRect(0, 0, PW, PH);
    box(0, 0, PW, 96, 0, '#132227');
    if (!mark) { g.fillStyle = '#efe8d9'; g.font = '700 58px "Hanken Grotesk Variable", sans-serif'; g.fillText(title, side ? 40 : 150, 70); }
    if (!side) { box(0, 96, 110, PH, 0, '#101d21'); box(36, 30, 40, 40, 12, '', true); for (let i = 0; i < 5; i++) box(36, 134 + i * 74, 38, 38, 10, '#2a434a', i === 1); }
    const x = side ? 40 : 150;
    for (let i = 0; i < 3; i++) { box(x + i * 236, 130, 214, 150, 20, '#15272c'); box(x + 24 + i * 236, 156, 92, 14, 7, '#54747b'); box(x + 24 + i * 236, 190, 128, 34, 10, '#dcd6c8'); box(x + 24 + i * 236, 246, 60 + i * 34, 10, 5, '', true); }
    box(x, 310, 686, 316, 20, '#15272c');
    for (let r = 0; r < 5; r++) { const y = 340 + r * 56; box(x + 28, y, 130 + ((r * 7) % 4) * 26, 16, 8, '#8fa7ab'); box(x + 300, y, 90 + ((r * 3) % 4) * 30, 16, 8, '#3d5a61'); box(x + 548, y - 8, 108, 32, 16, '#24404a', r === side + 1); }
  });
}

/** What the old blocks were made of, and what carries things now, three parts in front of every block that goes. */
const WAS: Icon[] = ['django', 'python', 'celery', 'django'];
const IS: Icon[] = ['typescript', 'nestjs', 'postgresql', 'redis', 'rabbitmq', 'temporal', 'docker', 'terraform', 'actions'];
/** All of those marks on one sheet, and a small square for each. */
function marks() {
  const all = [...new Set([...WAS, ...IS])], side = 4, px = 160;
  const c = document.createElement('canvas'), g = c.getContext('2d')!;
  c.width = c.height = side * px;
  g.fillStyle = '#fff';
  all.forEach((k, i) => { g.save(); g.translate((i % side) * px + 14, Math.floor(i / side) * px + 14); g.scale((px - 28) / 24, (px - 28) / 24); g.fill(new Path2D(ICONS[k].d), 'evenodd'); g.restore(); });
  const sheet = new CanvasTexture(c); sheet.anisotropy = 8;
  const square = (k: Icon, size: number) => {
    const q = new PlaneGeometry(size, size), at = q.attributes.uv!, i = all.indexOf(k);
    for (let n = 0; n < at.count; n++) at.setXY(n, ((i % side) + at.getX(n)) / side, 1 - (Math.floor(i / side) + 1 - at.getY(n)) / side);
    return q;
  };
  return { sheet, square };
}

const solid = (g: BufferGeometry, m: Material, parent: Group, x = 0, y = 0, z = 0) => {
  const o = new Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  parent.add(o);
  return o;
};
const round = (w: number, h: number, d: number, r = 0.006) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
const plainStuff = (color: string, roughness = 0.6, metalness = 0) => new MeshStandardNodeMaterial({ color, roughness, metalness });

export interface PlatformState {
  /** 0: still on the monitor, 1: on the desk. */
  out: number;
  /** How far each step has got: joined, styled, new door, new parts underneath. */
  joined: number; styled: number; door: number; under: number;
  /** The raised controls sink back into the slab when it is time to put something on it. */
  sunk: number;
  /** A moment of light underneath when something new is set down. */
  landing: number;
}

export class Platform {
  readonly group = new Group();
  readonly hit: Mesh;
  /** 0: nobody has styled anything yet; 1: all of it. The monitor shows the same. */
  readonly uStyled = uniform(0);
  /** The two pages side by side, for the monitor. */
  readonly picture: (at: Node) => Node;
  private uLanding = uniform(0);
  private halves: { page: Group; base: Group; dir: number }[] = [];
  private old: Group[] = [];
  private fresh: Group[] = [];
  private raised: Mesh[] = [];
  private die = new Group();
  private gate = new Group();
  private leaf = new Group();
  private worn = new Group();
  private q0 = new Quaternion();
  private q1 = new Quaternion();
  private e = new Euler();
  private v = new Vector3();
  private uDoor = uniform(0);

  constructor(signs: Signs) {
    this.group.position.set(SLAB.x, SLAB.base, SLAB.z);
    const titles = [signs.staff, signs.customers], accent: Node = uAccent;
    const looks = titles.map((t, i) => {
      const plain = plainPage(t), made = madePage(t, i as 0 | 1, false), marks = madePage(t, i as 0 | 1, true);
      return (at: Node, k: Node): Node => mix(texture(plain, at).rgb.mul(0.4), mix(texture(made, at).rgb, accent, texture(marks, at).r), k);
    });
    this.picture = (at) => {
      const x: Node = at.x.mul(2), u = vec2(x.fract(), at.y), k: Node = this.uStyled;
      return mix(looks[0]!(u, k), looks[1]!(u, k), step(1, x)).mul(mix(float(1.0), float(1.15), k));
    };

    const edge = plainStuff('#fff', 0.5);
    edge.colorNode = mix(vec3(0.3, 0.285, 0.255), vec3(0.035, 0.06, 0.068), this.uStyled);
    edge.emissiveNode = accent.mul(smoothstep(float(0.0018), float(0.0008), (positionGeometry as Node).y.sub(0.004).abs())).mul(this.uStyled).mul(1.5);
    for (const i of [0, 1] as const) {
      const dir = i ? 1 : -1, page = new Group(), base = new Group(), half = W / 4;
      solid(round(W / 2 - 0.002, THICK, D, 0.004), edge, page, dir * half, BASE + THICK / 2, 0);
      const m = new MeshStandardNodeMaterial({ roughness: 0.42 });
      // The look spreads from where the die came down.
      const p: Node = positionGeometry, far = vec2(p.x.add(dir * half - DIE.x), p.z.sub(DIE.z)).length(), k = smoothstep(far, far.add(0.09), (this.uStyled as Node).mul(0.72));
      const seen = looks[i]!(uv(), k), front: Node = smoothstep(float(0), float(0.4), k).mul(smoothstep(float(1), float(0.6), k));
      m.colorNode = seen;
      m.emissiveNode = seen.mul(mix(float(0.12), float(0.85), k)).add(accent.mul(front).mul(0.9));
      const face = solid(new PlaneGeometry(W / 2 - 0.008, D - 0.008).rotateX(-Math.PI / 2), m, page, dir * half, BASE + THICK + 0.0006, 0);
      face.castShadow = false;
      this.group.add(page, base);
      this.halves.push({ page, base, dir });
    }
    this.buildBase();
    this.buildParts();
    this.buildDoor();
    this.hit = new Mesh(new BoxGeometry(W, 0.24, D), new MeshBasicNodeMaterial());
    this.hit.position.y = 0.1;
    this.hit.visible = false;
    this.group.add(this.hit);
  }

  /** Four big worn blocks, and the small lit parts that take the place of three of them. */
  private buildBase() {
    const p: Node = positionGeometry, grain: Node = mx_noise_float(p.mul(38)).mul(0.5).add(0.5), stain: Node = mx_noise_float(p.mul(11).add(4)).mul(0.5).add(0.5);
    const worn = new MeshStandardNodeMaterial({ roughness: 0.95 });
    worn.colorNode = mix(vec3(0.12, 0.115, 0.108), vec3(0.3, 0.285, 0.262), stain).mul(grain.mul(0.35).add(0.75));
    const part = new MeshStandardNodeMaterial({ roughness: 0.45 });
    part.colorNode = vec3(0.05, 0.085, 0.095);
    const seam: Node = smoothstep(float(0.0035), float(0.0015), p.y.sub(0.012).abs());
    part.emissiveNode = (uAccent as Node).mul(seam).mul((this.uLanding as Node).mul(3.5).add(1.3).add(sin(time.mul(1.7).add(p.x.mul(30))).mul(0.15)));
    const { sheet, square } = marks(), ink = texture(sheet).a as Node;
    const carved = new MeshStandardNodeMaterial({ transparent: true, roughness: 1, depthWrite: false }), shining = new MeshStandardNodeMaterial({ transparent: true, roughness: 0.6, depthWrite: false });
    carved.colorNode = vec3(0.045, 0.04, 0.034); carved.opacityNode = ink.mul(0.82);
    shining.colorNode = vec3(0.75, 0.72, 0.64); shining.opacityNode = ink; shining.emissiveNode = vec3(0.9, 0.84, 0.72).mul(0.42);
    const mark = (k: Icon, size: number, m: Material, parent: Group, x: number, y: number, z: number) => { const o = solid(square(k, size), m, parent, x, y, z); o.castShadow = false; };
    const block = round(0.212, BASE - 0.002, 0.3, 0.007), small = round(0.066, BASE - 0.002, 0.093, 0.005);
    OLD.forEach((x, i) => {
      const parent = this.halves[i < 2 ? 0 : 1]!.base, g = new Group();
      solid(block, worn, g, 0, BASE / 2, 0);
      mark(WAS[i]!, 0.044, carved, g, 0, BASE / 2, 0.1506);
      g.position.x = x;
      parent.add(g);
      this.old.push(g);
      if (i >= REPLACED) return;
      const f = new Group();
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) solid(small, part, f, a * 0.0715, BASE / 2, b * 0.101);
      for (let a = 0; a < 3; a++) mark(IS[i * 3 + a]!, 0.033, shining, f, (a - 1) * 0.0715, BASE / 2 - 0.0085, 0.101 + 0.0471);
      f.position.x = x;
      parent.add(f);
      this.fresh.push(f);
    });
  }

  /** The controls themselves, made once: a button, a field, cards, rows. And the die they come from. */
  private buildParts() {
    const accent: Node = uAccent, hot = new MeshStandardNodeMaterial({ roughness: 0.35 });
    hot.colorNode = accent.mul(0.75); hot.emissiveNode = accent.mul(0.55);
    const pane = plainStuff('#1c3037', 0.45), row = plainStuff('#2f4b53', 0.5);
    const add = (w: number, h: number, d: number, m: Material, x: number, z: number, r = 0.006) => { const o = solid(round(w, h, d, r).translate(0, h / 2, 0), m, this.group, x, BASE + THICK, z); this.raised.push(o); return o; };
    add(0.13, 0.017, 0.042, hot, DIE.x, DIE.z, 0.02);
    add(0.19, 0.009, 0.034, pane, -0.2, DIE.z, 0.01);
    for (let i = 0; i < 3; i++) add(0.088, 0.012, 0.07, i === 1 ? row : pane, -0.35 + i * 0.105, -0.055);
    for (let i = 0; i < 4; i++) add(0.27, 0.007, 0.02, i === 1 ? hot : row, 0.255, -0.1 + i * 0.038, 0.004);
    add(0.1, 0.013, 0.034, pane, 0.17, DIE.z + 0.005, 0.017);
    add(0.1, 0.013, 0.034, pane, 0.29, DIE.z + 0.005, 0.017);

    const steel = plainStuff('#7d878a', 0.32, 0.85), grip = plainStuff('#22130c', 0.55);
    solid(round(0.15, 0.03, 0.06, 0.008), steel, this.die, 0, 0.018, 0);
    solid(new CylinderGeometry(0.011, 0.014, 0.04, 16), steel, this.die, 0, 0.052, 0);
    solid(new SphereGeometry(0.023, 20, 14).scale(1, 0.8, 1), grip, this.die, 0, 0.082, 0);
    this.group.add(this.die);
  }

  /** The old way in, with a lock for every occasion; and the one that takes its place. */
  private buildDoor() {
    const old = plainStuff('#6b5a45', 0.9), rust = plainStuff('#7a6a55', 0.5, 0.6), H = 0.16, B = 0.084;
    const frame = (parent: Group, m: Material, w = 0.009) => { for (const s of [-1, 1]) solid(round(w, H, 0.016, 0.002), m, parent, s * (B / 2 + w / 2), H / 2, 0); solid(round(B + w * 2, w, 0.016, 0.002), m, parent, 0, H + w / 2, 0); };
    frame(this.worn, old);
    solid(round(B, H - 0.004, 0.007, 0.002), plainStuff('#8a7455', 0.92), this.worn, 0, H / 2, 0);
    for (let i = 0; i < 4; i++) {
      solid(round(0.017, 0.015, 0.008, 0.002), rust, this.worn, 0.022 - (i % 2) * 0.012, 0.04 + i * 0.029, 0.008);
      solid(new TorusGeometry(0.006, 0.0016, 8, 18, Math.PI), rust, this.worn, 0.022 - (i % 2) * 0.012, 0.0475 + i * 0.029, 0.008);
    }
    const metal = plainStuff('#18262a', 0.4, 0.3), accent: Node = uAccent, k: Node = this.uDoor;
    frame(this.gate, metal, 0.011);
    solid(round(B - 0.002, H - 0.005, 0.007, 0.003).translate(B / 2, 0, 0), plainStuff('#263f47', 0.35), this.leaf, 0, H / 2, 0);
    const lamp = new MeshStandardNodeMaterial({ color: '#000' });
    lamp.emissiveNode = accent.mul(k.mul(2.2).add(0.12));
    solid(round(0.034, 0.005, 0.004, 0.002), lamp, this.gate, 0, H + 0.006, 0.009);
    solid(new CylinderGeometry(0.0055, 0.0055, 0.004, 18).rotateX(Math.PI / 2), lamp, this.leaf, B - 0.014, H * 0.52, 0.005);
    this.leaf.position.x = -B / 2 + 0.001;
    this.gate.add(this.leaf);
    const beyond = new MeshStandardNodeMaterial({ color: '#000' });
    beyond.emissiveNode = mix(accent, vec3(1, 0.74, 0.48), 0.62).mul(k).mul(mix(float(0.4), float(1.0), smoothstep(float(1), float(0), uv().y)));
    solid(new PlaneGeometry(B, H - 0.002), beyond, this.gate, 0, H / 2, -0.005).castShadow = false;
    this.group.add(this.worn, this.gate);
  }

  /** `monitor` is where the pages come from, in the slab's own space. */
  update(s: PlatformState, monitor: { at: Vector3; turn: number }) {
    this.uStyled.value = s.styled;
    this.uLanding.value = s.landing;
    this.halves.forEach(({ page, base, dir }, i) => {
      // At rest they lie a little apart and not quite straight, each on its own two blocks.
      const apart = 1 - s.joined, x = dir * apart * (i ? 0.055 : 0.035), z = apart * (i ? 0.018 : -0.012), turn = apart * (i ? -0.075 : 0.05);
      base.position.set(x, 0, z);
      base.rotation.y = turn;
      const k = smooth(clamp(s.out * 1.25 - i * 0.25)), arc = Math.sin(k * Math.PI) * 0.12;
      page.visible = k > 0.001;
      // Upright on the screen first; it lies down on the way.
      this.q0.setFromEuler(this.e.set(Math.PI / 2, monitor.turn, 0, 'YXZ'));
      this.q1.setFromEuler(this.e.set(0, turn, 0, 'YXZ'));
      page.quaternion.slerpQuaternions(this.q0, this.q1, smooth(clamp(k * 1.3 - 0.15)));
      page.scale.setScalar(lerp(0.4, 1, k));
      this.v.copy(monitor.at);
      page.position.set(lerp(this.v.x, x, k), lerp(this.v.y, 0, k) + arc, lerp(this.v.z, z, k) + arc * 0.6);
    });

    const grown = (n: number) => smooth(clamp((s.styled - 0.3 - n * 0.045) / 0.25)) * (1 - s.sunk);
    this.raised.forEach((o, n) => { const g = n ? grown(n) : smooth(clamp((s.styled - 0.05) / 0.12)) * (1 - s.sunk); o.scale.y = Math.max(g, 0.001); o.visible = g > 0.01; });

    // The new door comes from the right and takes the place of the old one, which goes over the edge.
    const push = ramp(s.door, 0.26, 0.76), off = ramp(s.door, 0.5, 0.86), tip = off * off;
    this.gate.position.set(GATE.x + (1 - push) * 0.34, BASE + THICK, GATE.z);
    this.gate.visible = s.door > 0.02;
    this.leaf.rotation.y = -ramp(s.door, 0.8, 1) * 1.15;
    this.uDoor.value = ramp(s.door, 0.74, 0.92);
    this.worn.position.set(GATE.x - off * 0.13, BASE + THICK - tip * (BASE + THICK - 0.012), GATE.z + off * 0.02);
    this.worn.rotation.set(0, 0, 0.03 + tip * (Math.PI / 2 - 0.03));
    // It has been there all along; it is only noticed once everything around it looks better.
    this.worn.scale.y = Math.max(0.001, ramp(s.styled, 0.62, 0.95));
    this.worn.visible = s.styled > 0.63 && s.under < 0.01 && s.door < 0.995;

    // One big block out, nine small parts in; the slab never moves.
    this.old.forEach((g, i) => {
      const q = i < REPLACED ? turnOf(s.under, i) : 0, out = ramp(q, 0, 0.42), away = ramp(q, 0.34, 0.75);
      g.position.set(OLD[i]! + away * 0.75, away * 0.1, out * 0.36 + away * 0.05);
      g.visible = q < 0.76;
    });
    this.fresh.forEach((g, i) => {
      const k = ramp(turnOf(s.under, i), 0.42, 0.98);
      g.position.set(OLD[i]! - (1 - k) * 0.3, 0, (1 - k) * 0.42);
      g.visible = k > 0.005;
    });
  }

  /** The die, wherever the hand has it. `down` is how close it is to the slab. */
  press(down: number, near: number) {
    this.die.visible = near > 0.02;
    this.die.position.set(DIE.x + (1 - near) * 0.5, BASE + THICK + (1 - down) * 0.09 + (1 - near) * 0.12, DIE.z + (1 - near) * 0.3);
  }
}
