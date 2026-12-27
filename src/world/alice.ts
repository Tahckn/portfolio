import {
  Bone, BufferAttribute, type BufferGeometry, Color, Euler, Group, Matrix4, Mesh, MeshStandardNodeMaterial, Skeleton, SkinnedMesh, SphereGeometry, TorusGeometry, Vector3,
  CylinderGeometry, MeshBasicNodeMaterial, type Object3D,
} from 'three/webgpu';
import { attribute, float, mix, normalLocal, positionGeometry, positionLocal, time, uniform, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { felt, rim, uRim, type Node } from './felt';
import { stackShells, strandMask } from './fur';
import { blend, capsule, ellipsoid, mesh, sphere, type V3 } from './sdf';
import { clamp, damp, wobble } from './math';

/* Bind pose: standing, nose towards +z. */
const J = {
  hips: [0, 0.255, -0.15], spine: [0, 0.265, 0], chest: [0, 0.26, 0.13], neck: [0, 0.325, 0.185], head: [0, 0.405, 0.225],
  fl: [0.052, 0.2, 0.15], flk: [0.054, 0.11, 0.15], flp: [0.054, 0.03, 0.155],
  fr: [-0.052, 0.2, 0.15], frk: [-0.054, 0.11, 0.15], frp: [-0.054, 0.03, 0.155],
  bl: [0.058, 0.2, -0.16], blk: [0.064, 0.115, -0.13], blp: [0.062, 0.03, -0.165],
  br: [-0.058, 0.2, -0.16], brk: [-0.064, 0.115, -0.13], brp: [-0.062, 0.03, -0.165],
  t0: [0, 0.285, -0.215], t1: [0, 0.325, -0.275], t2: [0, 0.375, -0.32], t3: [0, 0.435, -0.345], t4: [0, 0.495, -0.35], t5: [0, 0.55, -0.335],
} satisfies Record<string, V3>;
type BoneName = keyof typeof J;
const PARENT: Partial<Record<BoneName, BoneName>> = {
  spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck',
  fl: 'chest', flk: 'fl', flp: 'flk', fr: 'chest', frk: 'fr', frp: 'frk',
  bl: 'hips', blk: 'bl', blp: 'blk', br: 'hips', brk: 'br', brp: 'brk',
  t0: 'hips', t1: 't0', t2: 't1', t3: 't2', t4: 't3', t5: 't4',
};
const NAMES = Object.keys(J) as BoneName[];

/** Segment each bone influences, with its radius, used to derive skin weights. */
const REACH: [BoneName, V3, V3, number][] = [
  ['hips', J.hips, [0, 0.262, -0.06], 0.085], ['spine', [0, 0.262, -0.04], [0, 0.264, 0.06], 0.08], ['chest', J.chest, [0, 0.27, 0.16], 0.08],
  ['neck', J.neck, [0, 0.375, 0.205], 0.055], ['head', [0, 0.44, 0.255], [0, 0.44, 0.29], 0.085],
  ['fl', J.fl, J.flk, 0.028], ['flk', J.flk, J.flp, 0.024], ['flp', J.flp, [0.054, 0.025, 0.175], 0.026],
  ['fr', J.fr, J.frk, 0.028], ['frk', J.frk, J.frp, 0.024], ['frp', J.frp, [-0.054, 0.025, 0.175], 0.026],
  ['bl', J.bl, J.blk, 0.036], ['blk', J.blk, J.blp, 0.026], ['blp', J.blp, [0.062, 0.025, -0.14], 0.026],
  ['br', J.br, J.brk, 0.036], ['brk', J.brk, J.brp, 0.026], ['brp', J.brp, [-0.062, 0.025, -0.14], 0.026],
  ['t0', J.t0, J.t1, 0.024], ['t1', J.t1, J.t2, 0.024], ['t2', J.t2, J.t3, 0.024], ['t3', J.t3, J.t4, 0.024], ['t4', J.t4, J.t5, 0.024], ['t5', J.t5, [0, 0.57, -0.33], 0.02],
];

const EYE: V3 = [0.036, 0.447, 0.317];

function buildBody(cell: number) {
  const mirror = (f: (s: 1 | -1) => ReturnType<typeof sphere>[]) => [...f(1), ...f(-1)];
  const trunk = blend(
    0.05,
    capsule(J.hips, J.spine, 0.08, 0.072), capsule(J.spine, J.chest, 0.072, 0.077), capsule(J.chest, J.neck, 0.074, 0.056), capsule(J.neck, J.head, 0.056, 0.052),
    ellipsoid([0, 0.21, 0.02], [0.058, 0.045, 0.15]),
  );
  const legs = blend(
    0.03,
    ...mirror((s) => [
      capsule([s * 0.048, 0.22, 0.14], [s * 0.05, 0.11, 0.15], 0.037, 0.021), capsule([s * 0.05, 0.11, 0.15], [s * 0.05, 0.035, 0.153], 0.021, 0.0175),
      ellipsoid([s * 0.05, 0.02, 0.168], [0.0225, 0.019, 0.032]),
      capsule([s * 0.056, 0.21, -0.16], [s * 0.062, 0.115, -0.13], 0.054, 0.026), capsule([s * 0.062, 0.115, -0.13], [s * 0.06, 0.04, -0.165], 0.024, 0.018),
      ellipsoid([s * 0.06, 0.02, -0.147], [0.0225, 0.019, 0.034]),
    ]),
  );
  // Wedge-shaped face: wide cheeks, a long nose bridge and a small chin.
  const head = blend(
    0.03,
    ellipsoid([0, 0.45, 0.255], [0.076, 0.069, 0.077]), capsule([0, 0.452, 0.29], [0, 0.424, 0.345], 0.036, 0.021), ellipsoid([0, 0.404, 0.325], [0.022, 0.014, 0.02]),
    ...mirror((s) => [ellipsoid([s * 0.037, 0.425, 0.276], [0.038, 0.034, 0.043]), ellipsoid([s * 0.0155, 0.415, 0.343], [0.021, 0.0165, 0.016])]),
  );
  const ears = blend(0.014, ...mirror((s) => [
    capsule([s * 0.044, 0.505, 0.252], [s * 0.074, 0.6, 0.246], 0.034, 0.005), capsule([s * 0.066, 0.495, 0.24], [s * 0.076, 0.595, 0.244], 0.024, 0.005), capsule([s * 0.03, 0.512, 0.25], [s * 0.071, 0.596, 0.247], 0.02, 0.005),
  ]));
  const tail = blend(0.02, capsule([0, 0.27, -0.2], J.t1, 0.026, 0.025), capsule(J.t1, J.t2, 0.025, 0.025), capsule(J.t2, J.t3, 0.025, 0.025), capsule(J.t3, J.t4, 0.025, 0.023), capsule(J.t4, J.t5, 0.023, 0.014));
  const g = mesh(blend(0.035, trunk, legs, blend(0.018, head, ears), tail), [-0.17, -0.03, -0.42], [0.17, 0.64, 0.4], cell);

  const p = g.attributes.position!;
  const n = p.count;
  const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), fur = new Float32Array(n), tint = new Float32Array(n);
  const d = REACH.map(([, a, b, r]) => capsule(a, b, r));
  for (let i = 0; i < n; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const w = d.map((f, k) => ({ k, d: f(x, y, z) })).sort((a, b) => a.d - b.d).slice(0, 4);
    const near = w[0]!.d;
    let sum = 0;
    const e = w.map((o) => { const v = Math.exp(-(o.d - near) / 0.016); sum += v; return v; });
    w.forEach((o, k) => { si[i * 4 + k] = NAMES.indexOf(REACH[o.k]![0]); sw[i * 4 + k] = e[k]! / sum; });
    let len = 1;
    if (y < 0.1) len = 0.5;
    if (z > 0.14 && y > 0.37) {
      const eye = Math.hypot(Math.abs(x) - EYE[0], y - EYE[1], z - EYE[2]);
      const muzzle = Math.hypot(x * 1.4, y - 0.425, (z - 0.355) * 0.8);
      len = Math.min(0.8, clamp((eye - 0.03) * 16, 0), clamp((muzzle - 0.018) * 9, 0.04));
      if (y > 0.515) len = Math.min(len, 0.35);
    }
    fur[i] = len;
    // Pure white, with the faint smudge she has between the ears.
    tint[i] = z > 0.2 ? clamp(1 - Math.hypot(x * 1.1, (y - 0.515) * 1.3, (z - 0.285) * 0.8) / 0.034) * 0.8 : 0;
  }
  g.setAttribute('skinIndex', new BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new BufferAttribute(sw, 4));
  g.setAttribute('fur', new BufferAttribute(fur, 1));
  g.setAttribute('tint', new BufferAttribute(tint, 1));
  return g;
}

type Pose = Partial<Record<BoneName, [number, number, number]>> & { drop?: number };
const POSES = {
  stand: { t1: [-0.25, 0, 0], t3: [0.3, 0, 0] },
  sit: {
    hips: [-0.95, 0, 0], spine: [0.15, 0, 0], chest: [0.22, 0, 0], neck: [0.3, 0, 0], head: [0.25, 0, 0], drop: -0.13,
    bl: [-0.55, 0, 0.12], blk: [1.75, 0, 0], blp: [-0.35, 0, 0], br: [-0.55, 0, -0.12], brk: [1.75, 0, 0], brp: [-0.35, 0, 0],
    fl: [0.6, 0, 0], fr: [0.6, 0, 0], t0: [-0.95, 0.5, 0], t1: [0.2, 0.55, 0], t2: [0.3, 0.6, 0], t3: [0.1, 0.6, 0], t4: [0, 0.6, 0],
  },
  curl: {
    hips: [0, -0.6, 0.1], spine: [0, 0.62, 0], chest: [0.04, 0.62, 0], neck: [1.42, 0.46, 0], head: [0.02, 0.34, 0.3], drop: -0.172,
    bl: [-1.5, 0, 0.3], blk: [2.8, 0, 0], blp: [-1, 0, 0], br: [-1.5, 0, -0.3], brk: [2.8, 0, 0], brp: [-1, 0, 0],
    fl: [-1.5, 0, 0.1], flk: [2.95, 0, 0], fr: [-1.5, 0, -0.1], frk: [2.95, 0, 0],
    t0: [-1.15, 0.7, 0], t1: [-0.5, 0.75, 0], t2: [0, 0.8, 0], t3: [0, 0.7, 0], t4: [0, 0.6, 0], t5: [0, 0.5, 0],
  },
  loaf: {
    hips: [-0.05, 0, 0], neck: [-0.1, 0, 0], head: [0.05, 0, 0], drop: -0.168,
    bl: [-1.5, 0, 0.3], blk: [2.8, 0, 0], blp: [-1, 0, 0], br: [-1.5, 0, -0.3], brk: [2.8, 0, 0], brp: [-1, 0, 0],
    fl: [-1.42, 0, 0.12], flk: [2.7, 0, 0], fr: [-1.42, 0, -0.12], frk: [2.7, 0, 0],
    t0: [-1.3, 0.6, 0], t1: [-0.35, 0.7, 0], t2: [0, 0.7, 0], t3: [0, 0.6, 0], t4: [0, 0.5, 0],
  },
} satisfies Record<string, Pose>;
export type AlicePose = keyof typeof POSES;

export interface AliceState {
  position: Vector3;
  heading: number;
  pose: AlicePose;
  /** Walk cycle speed, 0 when still. */
  gait: number;
  /** 0 awake … 1 asleep. */
  sleep: number;
  /** World point her head follows, if any. */
  look: Vector3 | null;
  /** 0 … 1 while she is being petted. */
  petted: number;
}

export class Alice {
  readonly group = new Group();
  readonly state: AliceState = { position: new Vector3(), heading: 0, pose: 'curl', gait: 0, sleep: 1, look: null, petted: 0 };
  /** Invisible volume used for hover and tap. */
  readonly hit: Mesh;
  private bones = {} as Record<BoneName, Bone>;
  private weights = Object.fromEntries(Object.keys(POSES).map((k) => [k, 0])) as Record<AlicePose, number>;
  private lids: Object3D[] = [];
  private bell!: Object3D;
  private lid = 1;
  private phase = 0;
  private yaw = 0;
  private pitch = 0;
  private blinkAt = 2;
  private uBreath = uniform(0);
  private tmp = new Vector3();

  constructor(o: { layers: number; cell: number }) {
    const body = buildBody(o.cell);
    const list = NAMES.map((name) => {
      const b = new Bone();
      b.name = name;
      const parent = PARENT[name];
      const [x, y, z] = J[name];
      if (parent) {
        const q = J[parent];
        b.position.set(x - q[0], y - q[1], z - q[2]);
        this.bones[parent].add(b);
      } else b.position.set(x, y, z);
      this.bones[name] = b;
      return b;
    });
    this.group.add(this.bones.hips);
    this.group.updateMatrixWorld(true);
    const skeleton = new Skeleton(list);

    const tint: Node = attribute('tint', 'float');
    const white = new Color('#fbf9f6'), cream = new Color('#c9b8a6'), shade = new Color('#b5b0b0');
    const coat: Node = mix(vec3(white.r, white.g, white.b), vec3(cream.r, cream.g, cream.b), tint.mul(0.55));
    const puff: Node = normalLocal.mul(this.uBreath.mul(0.004));

    const skin = new MeshStandardNodeMaterial({ roughness: 1 });
    skin.colorNode = coat.mul(vec3(shade.r, shade.g, shade.b).mul(1.5));
    skin.positionNode = positionLocal.add(puff);
    const base = new SkinnedMesh(body, skin);

    const fur = new MeshStandardNodeMaterial({ roughness: 1 });
    const shell: Node = attribute('shell', 'float');
    const len: Node = attribute('fur', 'float');
    fur.maskNode = strandMask(430, 0.25);
    fur.colorNode = coat.mul(mix(vec3(shade.r, shade.g, shade.b).mul(1.35), vec3(1.05), shell.pow(0.7)));
    fur.emissiveNode = coat.mul(uRim).mul(rim(1.8)).mul(1.5).mul(shell).add(coat.mul(vec3(0.032, 0.036, 0.04)).mul(shell));
    const sway: Node = time.mul(1.7).add(positionGeometry.z.mul(9)).sin().mul(0.0012);
    fur.positionNode = positionLocal
      .add(puff)
      .add(normalLocal.normalize().mul(shell).mul(len).mul(0.009))
      .add(vec3(sway, float(-0.007), 0).mul(shell.mul(shell)).mul(len));
    const coatMesh = new SkinnedMesh(stackShells(body, o.layers), fur);

    for (const m of [base, coatMesh]) {
      m.frustumCulled = false;
      m.receiveShadow = true;
      m.bind(skeleton);
      this.group.add(m);
    }
    base.castShadow = true;
    this.addFace();

    this.hit = new Mesh(new SphereGeometry(0.27, 10, 8), new MeshBasicNodeMaterial());
    this.hit.visible = false;
    this.hit.scale.set(0.9, 1, 1.2);
    this.hit.position.y = 0.18;
    this.group.add(this.hit);
  }

  private addFace() {
    const head = this.bones.head;
    const [hx, hy, hz] = J.head;
    const at = (o: Object3D, p: V3) => { o.position.set(p[0] - hx, p[1] - hy, p[2] - hz); head.add(o); return o; };
    const gloss = (c: string, r: number, glow: number) => new MeshStandardNodeMaterial({ color: c, roughness: r, emissive: c, emissiveIntensity: glow });
    const iris = gloss('#3d8fe6', 0.15, 0.6), ring = gloss('#1f5796', 0.2, 0.3), pupil = gloss('#080c14', 0.1, 0), glint = new MeshBasicNodeMaterial({ color: '#ffffff' });
    const lidMat = felt('#f3eeea', { scale: 9, fuzz: 0.2 }), pink = felt('#f0b3a8', { scale: 9, contrast: 0.3, fuzz: 0.4 });
    const ball = new SphereGeometry(1, 22, 16);
    for (const s of [1, -1]) {
      const eye = new Group();
      // Almond: a flattened globe tilted up at the outer corner.
      const globe = new Mesh(ball, ring); globe.scale.set(0.0245, 0.0205, 0.0195);
      const disc = new Mesh(ball, iris); disc.scale.set(0.0205, 0.0175, 0.012); disc.position.z = 0.0092;
      const slit = new Mesh(ball, pupil); slit.scale.set(0.0058, 0.0145, 0.004); slit.position.z = 0.0185;
      const spark = new Mesh(ball, glint); spark.scale.setScalar(0.0036); spark.position.set(0.0065, 0.0075, 0.0205);
      const lid = new Mesh(new SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), lidMat); lid.scale.set(0.0265, 0.0225, 0.0225);
      eye.add(globe, disc, slit, spark, lid);
      eye.rotation.set(-0.06, s * 0.42, s * 0.12);
      eye.scale.setScalar(0.84);
      this.lids.push(lid);
      at(eye, [s * EYE[0], EYE[1], EYE[2] - 0.004]);
    }
    const nose = new Mesh(ball, felt('#ee9c97', { scale: 12, contrast: 0.2 })); nose.scale.set(0.0105, 0.0078, 0.0075);
    at(nose, [0, 0.4285, 0.3725]);
    const strands: BufferGeometry[] = [];
    for (const s of [1, -1])
      for (let i = 0; i < 5; i++) {
        const w = new CylinderGeometry(0.0004, 0.0009, 0.125 - i * 0.008, 4);
        w.translate(0, 0.0625 - i * 0.004, 0);
        w.applyMatrix4(new Matrix4().makeRotationFromEuler(new Euler(0.2 - i * 0.05, 0, s * -(1.2 + i * 0.15))));
        w.translate(s * 0.024 - hx, 0.421 - i * 0.003 - hy, 0.346 - i * 0.002 - hz);
        strands.push(w);
      }
    head.add(new Mesh(mergeGeometries(strands)!, new MeshStandardNodeMaterial({ color: '#ffffff', roughness: 0.6 })));
    // Large pink ears, open to the front.
    const inner = mesh(capsule([0, 0, 0], [0.004, 0.07, 0], 0.0205, 0.002), [-0.03, -0.03, -0.03], [0.03, 0.08, 0.03], 0.006);
    for (const s of [1, -1]) { const e = new Mesh(inner, pink); e.scale.set(s * 1.05, 1, 0.4); e.rotation.set(-0.05, s * 0.18, s * -0.27); at(e, [s * 0.05, 0.515, 0.2785]); }

    // Magenta bow tie with a bell, as she wears it.
    const cloth = felt('#b3124d', { scale: 6, contrast: 0.5, fuzz: 0.5 });
    const collar = new Mesh(new TorusGeometry(0.0565, 0.0065, 8, 36), cloth); collar.castShadow = true;
    collar.position.set(0, 0.052, 0.026); collar.rotation.x = 1.12;
    const bow = new Group(); bow.position.set(0, 0.03, 0.086); bow.rotation.x = -0.35; bow.scale.setScalar(0.72);
    const wing = mesh(blend(0.012, capsule([0.008, 0, 0], [0.048, 0.013, 0.004], 0.0085, 0.0125), capsule([0.008, 0, 0], [0.048, -0.015, 0.004], 0.0085, 0.0125)), [-0.01, -0.035, -0.02], [0.07, 0.035, 0.022], 0.0055);
    for (const s of [1, -1]) { const w = new Mesh(wing, cloth); w.rotation.y = s > 0 ? 0 : Math.PI; w.castShadow = true; bow.add(w); }
    const knot = new Mesh(ball, cloth); knot.scale.set(0.0105, 0.0125, 0.0105); knot.position.z = 0.005; bow.add(knot);
    const bell = new Mesh(ball, new MeshStandardNodeMaterial({ color: '#d9dde2', roughness: 0.25, metalness: 0.75, emissive: '#8a9097', emissiveIntensity: 0.35 })); bell.scale.setScalar(0.0115); bell.position.set(0, -0.025, 0.012); bow.add(bell);
    this.bell = bell;
    this.bones.neck.add(collar, bow);
  }

  /** Jumps straight to the current state, without blending. Used when seeking. */
  settle() {
    for (const k in this.weights) this.weights[k as AlicePose] = k === this.state.pose ? 1 : 0;
  }

  update(dt: number, t: number) {
    const s = this.state;
    this.group.position.copy(s.position);
    this.group.rotation.y = s.heading;
    let sum = 0;
    for (const k in this.weights) {
      const key = k as AlicePose;
      this.weights[key] = damp(this.weights[key], key === s.pose ? 1 : 0, 5, dt);
      sum += this.weights[key];
    }
    let drop = 0;
    for (const name of NAMES) {
      let x = 0, y = 0, z = 0;
      for (const k in this.weights) {
        const w = this.weights[k as AlicePose] / sum;
        const r = (POSES[k as AlicePose] as Pose)[name];
        if (r) { x += r[0] * w; y += r[1] * w; z += r[2] * w; }
      }
      this.bones[name].rotation.set(x, y, z);
    }
    for (const k in this.weights) drop += ((POSES[k as AlicePose] as Pose).drop ?? 0) * (this.weights[k as AlicePose] / sum);
    const breath = Math.sin(t * (s.sleep > 0.5 ? 1.5 : 2.3));
    this.uBreath.value = breath;
    this.bones.hips.position.y = J.hips[1] + drop + breath * 0.0012;

    if (s.gait > 0.01) {
      this.phase += dt * s.gait * 9;
      const g = Math.min(s.gait, 1);
      const legs: [BoneName, BoneName, number][] = [['fl', 'flk', 0], ['br', 'brk', 0.35], ['fr', 'frk', Math.PI], ['bl', 'blk', Math.PI + 0.35]];
      for (const [up, low, o] of legs) {
        const a = Math.sin(this.phase + o);
        this.bones[up].rotation.x += a * 0.5 * g;
        this.bones[low].rotation.x += Math.max(0, Math.cos(this.phase + o)) * 0.75 * g;
      }
      this.bones.hips.position.y += Math.abs(Math.sin(this.phase)) * 0.008 * g;
      this.bones.spine.rotation.y += Math.sin(this.phase) * 0.07 * g;
    }

    const alive = 1 - s.sleep * 0.75;
    const tails: BoneName[] = ['t1', 't2', 't3', 't4', 't5'];
    tails.forEach((b, i) => { this.bones[b].rotation.y += wobble(t * 1.3 - i * 0.55, 2) * 0.16 * alive * (1 + s.petted); });

    let yaw = 0, pitch = 0;
    if (s.look && s.sleep < 0.5) {
      this.bones.neck.parent!.updateWorldMatrix(true, false);
      const v = this.bones.neck.parent!.worldToLocal(this.tmp.copy(s.look)).sub(this.bones.neck.position);
      yaw = clamp(Math.atan2(v.x, v.z), -1.1, 1.1);
      pitch = clamp(-Math.atan2(v.y, Math.hypot(v.x, v.z)), -0.7, 0.6);
    }
    this.yaw = damp(this.yaw, yaw, 4, dt);
    this.pitch = damp(this.pitch, pitch + s.petted * -0.25, 4, dt);
    this.bones.neck.rotation.y += this.yaw * 0.45;
    this.bones.head.rotation.y += this.yaw * 0.5;
    this.bones.neck.rotation.x += this.pitch * 0.4;
    this.bones.head.rotation.x += this.pitch * 0.55;
    this.bones.head.rotation.z += Math.sin(t * 2.2) * 0.14 * s.petted;

    this.bell.position.x = Math.sin(t * 9) * 0.004 * Math.min(s.gait + s.petted * 0.6, 1);
    if (t > this.blinkAt + 0.16) this.blinkAt = t + 2 + Math.abs(wobble(t, 9)) * 4;
    const closed = Math.max(s.sleep, s.petted * 0.94, t > this.blinkAt ? 1 : 0, 0.03);
    this.lid = damp(this.lid, closed, 16, dt);
    // The lid is a half dome; rolling it forward closes the eye.
    for (const l of this.lids) l.rotation.x = -0.75 + this.lid * 2.0;
  }
}
