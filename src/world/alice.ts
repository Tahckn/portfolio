import {
  Bone, BufferAttribute, type BufferGeometry, Color, Euler, Group, Matrix4, Mesh, MeshStandardNodeMaterial, Skeleton, SkinnedMesh, SphereGeometry, TorusGeometry, Vector3,
  CylinderGeometry, MeshBasicNodeMaterial, type Object3D,
} from 'three/webgpu';
import { attribute, float, mix, normalLocal, positionGeometry, positionLocal, time, uniform, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { felt, rim, uRim, type Node } from './felt';
import { stackShells, strandMask } from './fur';
import { blend, capsule, ellipsoid, mesh, sphere, type V3 } from './sdf';
import { clamp, damp, lerp, wobble } from './math';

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
  const rib = new Float32Array(n);
  for (let i = 0; i < n; i++) rib[i] = clamp((p.getZ(i) + 0.21) / 0.15) * clamp((0.17 - p.getZ(i)) / 0.1) * clamp((p.getY(i) - 0.17) / 0.08);
  g.setAttribute('rib', new BufferAttribute(rib, 1));
  return g;
}

type Pose = Partial<Record<BoneName, [number, number, number]>>;
/** Lying upright with her paws tucked in, watching. */
const LOAF: Pose = {
  hips: [-0.05, 0, 0], neck: [-0.1, 0, 0], head: [0.05, 0, 0],
  bl: [-1.5, 0, 0.3], blk: [2.8, 0, 0], blp: [-1, 0, 0], br: [-1.5, 0, -0.3], brk: [2.8, 0, 0], brp: [-1, 0, 0],
  fl: [-1.42, 0, 0.12], flk: [2.7, 0, 0], fr: [-1.42, 0, -0.12], frk: [2.7, 0, 0],
  t0: [-1.3, 0.6, 0], t1: [-0.35, 0.7, 0], t2: [0, 0.7, 0], t3: [0, 0.6, 0], t4: [0, 0.5, 0],
};
const LOAF_DROP = -0.168;

/* Asleep she is a shape of her own: a tight curl, chin on her paws, tail round the front. Nose towards +z. */
const NAP_HEAD: V3 = [0.052, 0.078, 0.098];
function buildNap(cell: number) {
  const ring = (deg: number, r: number, y: number): V3 => [Math.cos((deg * Math.PI) / 180) * r * 1.12, y, -Math.sin((deg * Math.PI) / 180) * r];
  const arc = (from: number, to: number, r: number, y: number, thick: [number, number], n: number) => Array.from({ length: n }, (_, i) => {
    const a = i / n, b = (i + 1) / n, w = (t: number) => thick[0] + (thick[1] - thick[0]) * t;
    return capsule(ring(from + (to - from) * a, r, y), ring(from + (to - from) * b, r, y), w(a), w(b));
  });
  const [hx, hy, hz] = NAP_HEAD;
  // Spine from the rump, round the back, to the shoulders behind her head: a comma, not a cushion.
  const torso = blend(0.045, ...arc(205, 12, 0.088, 0.058, [0.066, 0.05], 8), ellipsoid([-0.005, 0.036, 0.005], [0.085, 0.034, 0.07]), ellipsoid(ring(196, 0.09, 0.056), [0.066, 0.06, 0.064]));
  const head = blend(0.016,
    ellipsoid([hx, hy, hz], [0.062, 0.055, 0.056]), ellipsoid([hx, hy - 0.021, hz + 0.052], [0.025, 0.0175, 0.021]),
    ellipsoid([hx - 0.03, hy - 0.014, hz + 0.027], [0.029, 0.027, 0.029]), ellipsoid([hx + 0.03, hy - 0.014, hz + 0.027], [0.029, 0.027, 0.029]),
  );
  const ears = blend(0.01, ...([-1, 1] as const).flatMap((s) => [
    capsule([hx + s * 0.036, hy + 0.04, hz - 0.004], [hx + s * 0.059, hy + 0.114, hz - 0.012], 0.026, 0.0045), capsule([hx + s * 0.05, hy + 0.032, hz - 0.012], [hx + s * 0.061, hy + 0.108, hz - 0.014], 0.019, 0.0045), capsule([hx + s * 0.022, hy + 0.045, hz], [hx + s * 0.057, hy + 0.11, hz - 0.012], 0.016, 0.0045),
  ]));
  const paws = [ellipsoid([hx - 0.034, 0.017, hz + 0.058], [0.02, 0.016, 0.034]), ellipsoid([hx + 0.022, 0.017, hz + 0.062], [0.02, 0.016, 0.034])];
  const tail = blend(0.016, ...arc(200, 292, 0.15, 0.022, [0.023, 0.0155], 6));
  const g = mesh(blend(0.012, torso, blend(0.012, head, ears), ...paws, tail), [-0.22, -0.02, -0.2], [0.22, 0.23, 0.22], cell);
  const p = g.attributes.position!, n = p.count, fur = new Float32Array(n), tint = new Float32Array(n), rib = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), fx = x - hx, fy = y - hy, fz = z - hz;
    const face = fz > 0.02 && Math.hypot(fx, fy) < 0.062;
    fur[i] = face ? clamp((Math.hypot(fx * 1.3, fy + 0.02, (fz - 0.07) * 0.8) - 0.012) * 9, 0.04, 0.7) : fy > 0.045 && Math.abs(fx) < 0.09 && Math.abs(fz) < 0.05 ? 0.3 : y < 0.02 ? 0.5 : 1;
    tint[i] = clamp(1 - Math.hypot(fx * 1.1, (fy - 0.05) * 1.2, (fz - 0.02) * 0.8) / 0.034) * 0.8;
    // Flank and back rise and fall; the head on its paws does not.
    rib[i] = clamp((0.05 - z) / 0.08) * clamp((y - 0.04) / 0.05);
  }
  g.setAttribute('fur', new BufferAttribute(fur, 1));
  g.setAttribute('tint', new BufferAttribute(tint, 1));
  g.setAttribute('rib', new BufferAttribute(rib, 1));
  return g;
}

export interface AliceState {
  position: Vector3;
  heading: number;
  asleep: boolean;
  /** World point her head follows. */
  look: Vector3;
  /** 0 … 1 while she is being petted. */
  petted: number;
  /** Which side of her head the hand is on, -1 … 1. */
  side: number;
}

export class Alice {
  /** Her bow. From behind it is only a red speck in the fur, so there it is left out. */
  readonly tie = new Group();
  readonly group = new Group();
  readonly state: AliceState = { position: new Vector3(), heading: 0, asleep: true, look: new Vector3(), petted: 0, side: 0 };
  /** Invisible volume used for hover and tap. */
  readonly hit: Mesh;
  private bones = {} as Record<BoneName, Bone>;
  private awake = new Group();
  private nap = new Group();
  private lids: Object3D[] = [];
  private eyes: { open: Object3D[]; seam: Object3D }[] = [];
  private bell!: Object3D;
  private lid = 1;
  private yaw = 0;
  private pitch = 0;
  private blinkAt = 2;
  private uBreath = uniform(0);
  /** White fur in full daylight is the first thing to burn out. */
  readonly uBright = uniform(1);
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
    this.group.add(this.awake, this.nap);
    this.awake.add(this.bones.hips);
    this.group.updateMatrixWorld(true);
    const skeleton = new Skeleton(list);

    const tint: Node = attribute('tint', 'float');
    const white = new Color('#fbf9f6'), cream = new Color('#c9b8a6'), shade = new Color('#b5b0b0');
    const bright: Node = this.uBright;
    const coat: Node = mix(vec3(white.r, white.g, white.b), vec3(cream.r, cream.g, cream.b), tint.mul(0.55)).mul(bright);
    // Only the ribs move when she breathes. Head, legs and tail keep their shape.
    const puff: Node = normalLocal.mul(this.uBreath.mul(0.0032)).mul(attribute('rib', 'float'));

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
      this.awake.add(m);
    }
    base.castShadow = true;
    this.addFace();
    this.addNap(buildNap(o.cell * 0.8), skin, fur, o.layers);

    this.hit = new Mesh(new SphereGeometry(0.27, 10, 8), new MeshBasicNodeMaterial());
    this.hit.visible = false;
    this.hit.scale.set(0.9, 1, 1.2);
    this.hit.position.y = 0.18;
    this.group.add(this.hit);
  }

  /** The sleeping shape, in the same coat. */
  private addNap(shape: BufferGeometry, skin: MeshStandardNodeMaterial, fur: MeshStandardNodeMaterial, layers: number) {
    const base = new Mesh(shape, skin), coat = new Mesh(stackShells(shape, layers), fur);
    base.castShadow = base.receiveShadow = coat.receiveShadow = true;
    this.nap.add(base, coat);
    const [hx, hy, hz] = NAP_HEAD, ball = new SphereGeometry(1, 18, 12);
    const put = (o: Object3D, x: number, y: number, z: number) => { o.position.set(hx + x, hy + y, hz + z); this.nap.add(o); return o; };
    const ink = new MeshStandardNodeMaterial({ color: '#1a1512', roughness: 0.7 }), pink = felt('#f0b3a8', { scale: 9, contrast: 0.3, fuzz: 0.4 });
    const inner = mesh(capsule([0, 0, 0], [0.003, 0.05, 0], 0.0165, 0.002), [-0.025, -0.025, -0.025], [0.025, 0.06, 0.025], 0.005);
    for (const s of [1, -1]) {
      const seam = put(new Mesh(new TorusGeometry(0.0135, 0.0015, 6, 18, Math.PI * 0.8), ink), s * 0.03, 0.01, 0.0592);
      seam.rotation.set(-0.1, s * 0.36, Math.PI * 1.1);
      const ear = put(new Mesh(inner, pink), s * 0.041, 0.05, 0.0135);
      ear.scale.set(s * 1.05, 1.02, 0.4); ear.rotation.set(-0.1, s * 0.16, s * -0.3);
    }
    const nose = put(new Mesh(ball, felt('#ee9c97', { scale: 12, contrast: 0.2 })), 0, -0.013, 0.0755); nose.scale.set(0.0095, 0.007, 0.0065);
    const strands: BufferGeometry[] = [];
    for (const s of [1, -1]) for (let i = 0; i < 4; i++) {
      const w = new CylinderGeometry(0.0004, 0.0008, 0.085, 4).translate(0, 0.0425, 0);
      w.applyMatrix4(new Matrix4().makeRotationFromEuler(new Euler(0.25, 0, s * -(1.35 + i * 0.16))));
      strands.push(w.translate(hx + s * 0.022, hy - 0.02 - i * 0.002, hz + 0.056));
    }
    this.nap.add(new Mesh(mergeGeometries(strands)!, new MeshStandardNodeMaterial({ color: '#ffffff', roughness: 0.6 })));
    // Nestled into whatever she lies on.
    this.nap.position.y = -0.012;
    this.nap.scale.setScalar(1.05);
  }

  private addFace() {
    const head = this.bones.head;
    const [hx, hy, hz] = J.head;
    const at = (o: Object3D, p: V3) => { o.position.set(p[0] - hx, p[1] - hy, p[2] - hz); head.add(o); return o; };
    const gloss = (c: string, r: number, glow: number) => new MeshStandardNodeMaterial({ color: c, roughness: r, emissive: c, emissiveIntensity: glow });
    const iris = gloss('#3d8fe6', 0.15, 0.6), ring = gloss('#1f5796', 0.2, 0.3), pupil = gloss('#080c14', 0.1, 0), glint = new MeshBasicNodeMaterial({ color: '#ffffff' });
    const lidMat = felt('#cfc9c4', { scale: 9, fuzz: 0.1, contrast: 0.9 }), pink = felt('#f0b3a8', { scale: 9, contrast: 0.3, fuzz: 0.4 });
    const ball = new SphereGeometry(1, 22, 16);
    for (const s of [1, -1]) {
      const eye = new Group();
      // Almond: a flattened globe tilted up at the outer corner.
      const globe = new Mesh(ball, ring); globe.scale.set(0.0245, 0.0205, 0.0195);
      const disc = new Mesh(ball, iris); disc.scale.set(0.0205, 0.0175, 0.012); disc.position.z = 0.0092;
      const slit = new Mesh(ball, pupil); slit.scale.set(0.0058, 0.0145, 0.004); slit.position.z = 0.0185;
      const spark = new Mesh(ball, glint); spark.scale.setScalar(0.0036); spark.position.set(0.0065, 0.0075, 0.0205);
      const lid = new Mesh(new SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), lidMat); lid.scale.set(0.0265, 0.0238, 0.0268);
      // Shut, an eye is one soft downward curve in the fur.
      const seam = new Mesh(new TorusGeometry(0.0165, 0.0017, 6, 20, Math.PI * 0.82), pupil); seam.position.set(0, 0.0085, 0.0215); seam.rotation.set(0.12, 0, Math.PI * 1.09);
      eye.add(globe, disc, slit, spark, lid, seam);
      this.eyes.push({ open: [globe, disc, slit, spark], seam });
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
    this.tie.add(collar, bow);
    this.bones.neck.add(this.tie);
  }

  /** The side of her face, where a hand would land. */
  cheek(out: Vector3) { return this.bones.head.localToWorld(out.set(0.074, 0.03, 0.028)); }

  update(dt: number, t: number) {
    const s = this.state;
    this.group.position.copy(s.position);
    this.group.rotation.y = s.heading;
    this.nap.visible = s.asleep;
    this.awake.visible = !s.asleep;
    const breath = Math.sin(t * (s.asleep ? 1.4 : 1.9));
    this.uBreath.value = breath * (s.asleep ? 1.3 : 1);
    if (s.asleep) return;
    for (const name of NAMES) { const [x, y, z] = LOAF[name] ?? [0, 0, 0]; this.bones[name].rotation.set(x, y, z); }
    this.bones.hips.position.y = J.hips[1] + LOAF_DROP + breath * 0.0007;

    const tails: BoneName[] = ['t1', 't2', 't3', 't4', 't5'];
    tails.forEach((b, i) => { this.bones[b].rotation.y += wobble(t * 1.3 - i * 0.55, 2) * 0.16 * (1 + s.petted); });

    {
      this.bones.neck.parent!.updateWorldMatrix(true, false);
      const v = this.bones.neck.parent!.worldToLocal(this.tmp.copy(s.look)).sub(this.bones.neck.position);
      const yaw = clamp(Math.atan2(v.x, v.z), -1.1, 1.1);
      const pitch = clamp(-Math.atan2(v.y, Math.hypot(v.x, v.z)), -0.7, 0.6);
      this.yaw = damp(this.yaw, yaw, 4, dt);
      this.pitch = damp(this.pitch, lerp(pitch, -0.12, s.petted), 4, dt);
    }
    this.bones.neck.rotation.y += this.yaw * 0.45;
    this.bones.head.rotation.y += this.yaw * 0.5;
    this.bones.neck.rotation.x += this.pitch * 0.4;
    this.bones.head.rotation.x += this.pitch * 0.55;
    // Being stroked she leans her cheek into the hand, lifts her chin, and treads with her front paws.
    if (s.petted > 0.01) {
      const c = (t * 0.55) % 1, push = Math.sin(Math.min(c / 0.6, 1) * Math.PI);
      this.bones.neck.rotation.z -= (0.1 + push * 0.05) * s.petted;
      this.bones.head.rotation.x -= (0.1 + push * 0.07) * s.petted;
      this.bones.head.rotation.z -= (0.2 + push * 0.12) * s.petted;
      this.bones.head.rotation.y += (0.1 + s.side * 0.08) * s.petted;
      this.bones.fl.rotation.x -= Math.max(0, Math.sin(t * 3)) ** 2 * 0.24 * s.petted;
      this.bones.fr.rotation.x -= Math.max(0, -Math.sin(t * 3)) ** 2 * 0.24 * s.petted;
      this.bones.t0.rotation.x += 0.35 * s.petted;
    }

    this.bell.position.x = Math.sin(t * 9) * 0.004 * s.petted * 0.6;
    if (t > this.blinkAt + 0.16) this.blinkAt = t + 2 + Math.abs(wobble(t, 9)) * 4;
    const closed = Math.max(s.petted > 0.55 ? 1 : 0, t > this.blinkAt ? 1 : 0, 0.03);
    this.lid = damp(this.lid, closed, 16, dt);
    // The lid is a half dome; rolling it forward closes the eye.
    for (const l of this.lids) l.rotation.x = -0.75 + this.lid * 2.0;
    const shut = this.lid > 0.82;
    for (const e of this.eyes) { for (const o of e.open) o.visible = !shut; e.seam.visible = shut; }
    // The bright spot goes first, or it would shine through the lid.
    for (const e of this.eyes) e.open[3]!.visible = this.lid < 0.4;
  }
}
