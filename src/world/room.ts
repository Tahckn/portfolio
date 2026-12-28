import {
  BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, ConeGeometry, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, LatheGeometry, Mesh, MeshBasicNodeMaterial,
  MeshStandardNodeMaterial, Path, PlaneGeometry, PointLight, Shape, TorusGeometry, TubeGeometry, Vector2, Vector3, type Object3D,
} from 'three/webgpu';
import { float, fract, hash, max, mix, mx_noise_float, normalView, positionGeometry, positionViewDirection, reflector, sin, step, time, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import { smoothstep } from './ease';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { felt, fiberAt, type Node } from './felt';
import { mesh as sdfMesh, blend, capsule, carve, ellipsoid, roundBox, type Sdf } from './sdf';
import { bake } from './bake';
import { uCalm } from './grid';
import { rng } from './math';

/* The room, in metres. The window wall is at z = -2 and looks towards -z. */
export const WINDOW = { x0: -1.75, x1: 1.2, y0: 1.0, y1: 2.55, z: -2 };
export const DESK = { y: 0.76, z: -1.38 };
export const COFFEE = [0.07, DESK.y, -0.985] as const;
export const SEAT = [-0.36, 0, -0.6] as const;
/** Middle of the bed; its pillow is at the far end from the window. */
export const BED = { x: 1.15, z: 2.2, top: 0.66 };
const BESIDE = { x: 2.06, y: 0.56, z: 1.5 };

const wood = (base: string, dark: string, grain = 1): Node => {
  const a = new Color(base), b = new Color(dark);
  const p: Node = positionGeometry;
  const rings = mx_noise_float(vec3(p.x.mul(1.4 * grain), p.y.mul(9 * grain), p.z.mul(9 * grain))).mul(0.5).add(0.5);
  const lines = sin(rings.mul(26)).mul(0.5).add(0.5);
  return mix(vec3(a.r, a.g, a.b), vec3(b.r, b.g, b.b), lines.mul(0.45).add(rings.mul(0.35)));
};

const box = (w: number, h: number, d: number, r = 0.012) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01));

export interface Room {
  group: Group;
  /** 0: noise, 1: the plan. */
  uPlan: ReturnType<typeof uniform>;
  /** Backlight of the monitor. */
  uScreen: ReturnType<typeof uniform>;
  uSteam: ReturnType<typeof uniform>;
  /** Faces of the people on the other end of the call. */
  uCall: ReturnType<typeof uniform>;
  /** The phone by the bed, lit up. */
  uPhone: ReturnType<typeof uniform>;
  lamp: PointLight;
  lampGlow: MeshStandardNodeMaterial;
  bedLamp: PointLight;
  bedLampGlow: MeshStandardNodeMaterial;
  mug: Group;
  steam: Group;
  chair: Group;
  /** Leaves with him. */
  jacket: Group;
}

export function buildRoom(mirror: boolean): Room {
  const group = new Group();
  const add = <T extends Object3D>(o: T, x = 0, y = 0, z = 0, parent: Object3D = group) => { o.position.set(x, y, z); parent.add(o); return o; };
  const solid = (g: BufferGeometry, m: ConstructorParameters<typeof Mesh>[1], cast = true) => { const o = new Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; return o; };

  // Shell -----------------------------------------------------------------
  const wallMat = felt('#39464a', { scale: 0.7, contrast: 1.1, fuzz: 0.1, roughness: 0.92 });
  const outline = new Shape([new Vector2(-4.2, -0.1), new Vector2(4.2, -0.1), new Vector2(4.2, 3.3), new Vector2(-4.2, 3.3)]);
  const hole = new Path([new Vector2(WINDOW.x0, WINDOW.y0), new Vector2(WINDOW.x0, WINDOW.y1), new Vector2(WINDOW.x1, WINDOW.y1), new Vector2(WINDOW.x1, WINDOW.y0)]);
  outline.holes.push(hole);
  add(solid(new ExtrudeGeometry(outline, { depth: 0.22, bevelEnabled: false }), wallMat), 0, 0, WINDOW.z - 0.22);
  const side = box(0.2, 3.4, 7.5, 0.01);
  add(solid(side, wallMat), -4.2, 1.6, 1.6);
  add(solid(side, wallMat), 4.2, 1.6, 1.6);
  add(solid(new BoxGeometry(8.6, 0.12, 7.5), felt('#1d2427', { scale: 0.8, fuzz: 0 })), 0, 3.3, 1.6);
  add(solid(box(8.4, 0.16, 0.05, 0.02), felt('#1c2224', { scale: 3 })), 0, 0.08, -1.97);

  const floorMat = new MeshStandardNodeMaterial({ roughness: 0.42 });
  {
    const p: Node = positionGeometry;
    const row = p.z.div(0.34).floor();
    const shift = hash(row.add(40)).mul(2);
    const plank = p.x.add(shift).div(1.7).floor();
    const tone = hash(row.mul(13).add(plank).add(200));
    const gapZ = fract(p.z.div(0.34));
    const gapX = fract(p.x.add(shift).div(1.7));
    const gap = smoothstep(float(0), float(0.035), gapZ.min(gapZ.oneMinus())).mul(smoothstep(float(0), float(0.007), gapX.min(gapX.oneMinus())));
    const grain = mx_noise_float(vec3(p.x.mul(2.2), row.mul(3.1), p.z.mul(26))).mul(0.5).add(0.5);
    const c = mix(vec3(0.06, 0.034, 0.022), vec3(0.135, 0.075, 0.045), tone.mul(0.55).add(grain.mul(0.45)));
    floorMat.colorNode = c.mul(gap.mul(0.75).add(0.25)).mul(fiberAt(1.4).mul(0.4).add(0.8));
    if (mirror) {
      // Worn varnish: the room's lights smear softly across the boards.
      const glass = reflector({ resolutionScale: 0.32, bounces: false });
      glass.target.rotateX(-Math.PI / 2);
      glass.target.position.set(0, 0.002, 0);
      group.add(glass.target);
      const smear = vec2(mx_noise_float(vec3(p.x.mul(5), p.z.mul(34), 1)), mx_noise_float(vec3(p.x.mul(7), p.z.mul(21), 5))).mul(vec2(0.012, 0.03));
      glass.uvNode = (glass.uvNode as Node).add(smear);
      const grazing = (normalView as Node).dot(positionViewDirection).clamp(0, 1).oneMinus().pow(2.4);
      floorMat.emissiveNode = (glass as Node).rgb.mul(grazing.mul(0.62).add(0.05)).mul(gap).mul(grain.mul(0.5).add(0.6));
    }
  }
  const floor = solid(new BoxGeometry(8.6, 0.1, 7.5, 1, 1, 1), floorMat, false);
  add(floor, 0, -0.05, 1.6);

  // Window ----------------------------------------------------------------
  const frame = felt('#232b2d', { scale: 3, contrast: 0.45, fuzz: 0.4, roughness: 0.5 });
  const { x0, x1, y0, y1 } = WINDOW;
  const cx = (x0 + x1) / 2, w = x1 - x0, cy = (y0 + y1) / 2, h = y1 - y0;
  add(solid(box(w + 0.2, 0.1, 0.3), frame), cx, y1 + 0.02, -2.1);
  add(solid(box(0.1, h + 0.1, 0.3), frame), x0 - 0.02, cy, -2.1);
  add(solid(box(0.1, h + 0.1, 0.3), frame), x1 + 0.02, cy, -2.1);
  add(solid(box(w + 0.34, 0.07, 0.5, 0.025), frame), cx, y0 - 0.02, -1.99);
  for (const s of [-1, 1]) {
    const sw = w / 2 - 0.03, sh = h - 0.06, t = 0.055, sash = new Group();
    for (const [bw, bh, x, y] of [[sw, t, 0, sh / 2 - t / 2], [sw, t, 0, -sh / 2 + t / 2], [t, sh, sw / 2 - t / 2, 0], [t, sh, -sw / 2 + t / 2, 0], [0.028, sh, 0, 0], [sw, 0.028, 0, 0.16]] as const)
      add(solid(box(bw, bh, 0.05), frame), x, y, 0, sash);
    sash.add(new Mesh(new PlaneGeometry(sw, sh), new MeshBasicNodeMaterial({ color: '#dff0ff', transparent: true, opacity: 0.05, depthWrite: false, side: DoubleSide })));
    add(sash, cx + (s * w) / 4, cy, -2.15);
  }

  // Desk: a plain walnut top on a black steel frame -----------------------------------
  const deskMat = new MeshStandardNodeMaterial({ roughness: 0.5 });
  deskMat.colorNode = wood('#6a4630', '#432819', 0.7).mul(fiberAt(1.6).mul(0.25).add(0.88));
  const steelBlack = felt('#14171a', { scale: 5, contrast: 0.3, fuzz: 0.3, roughness: 0.42 });
  add(solid(box(2.3, 0.036, 0.82, 0.01), deskMat), -0.12, DESK.y - 0.018, DESK.z);
  for (const x of [-1.12, 0.88]) {
    add(solid(box(0.06, 0.7, 0.09, 0.008), steelBlack), x, 0.375, DESK.z);
    add(solid(box(0.07, 0.03, 0.72, 0.01), steelBlack), x, 0.016, DESK.z);
    add(solid(box(0.05, 0.03, 0.66, 0.006), steelBlack), x, 0.725, DESK.z);
  }
  add(solid(box(1.96, 0.05, 0.05, 0.006), steelBlack), -0.12, 0.7, DESK.z - 0.1);
  add(solid(box(0.9, 0.05, 0.14, 0.01), steelBlack), -0.4, 0.66, DESK.z - 0.24);
  // Everything he works with sits on one mat.
  add(solid(box(0.92, 0.005, 0.36, 0.002), felt('#1b2226', { scale: 1.4, contrast: 0.6, fuzz: 0.5, roughness: 0.95 }), false), -0.44, DESK.y + 0.0026, -1.12);
  add(solid(sdfMesh(blend(0.01, ellipsoid([0, 0.012, 0], [0.03, 0.021, 0.052]), roundBox([0, 0.006, 0], [0.029, 0.006, 0.05], 0.006)), [-0.04, -0.004, -0.065], [0.04, 0.045, 0.065], 0.006), steelBlack), -0.145, DESK.y + 0.005, -1.12);

  // Computer ---------------------------------------------------------------
  const shellMat = felt('#3a3f44', { scale: 4, contrast: 0.35, roughness: 0.45 });
  const dark = felt('#101317', { scale: 4, contrast: 0.5, roughness: 0.42 });
  const pc = new Group();
  add(solid(box(0.752, 0.442, 0.02, 0.008), dark), 0, 0.36, 0.012, pc);
  add(solid(box(0.3, 0.2, 0.03, 0.012), dark), 0, 0.36, -0.012, pc);
  // On an arm, so the desk under it stays free.
  add(solid(box(0.09, 0.09, 0.03, 0.008), steelBlack), 0, 0.36, -0.035, pc);
  add(solid(new CylinderGeometry(0.017, 0.017, 0.38, 16), steelBlack), 0.05, 0.19, -0.13, pc);
  add(solid(box(0.05, 0.035, 0.11, 0.01), steelBlack), 0.025, 0.36, -0.08, pc).rotation.y = -0.5;
  add(solid(new CylinderGeometry(0.036, 0.036, 0.014, 20), steelBlack), 0.05, 0.007, -0.13, pc);
  add(solid(box(0.4, 0.014, 0.03, 0.006), steelBlack), 0, 0.592, 0.03, pc);
  const uPlan = uniform(0), uScreen = uniform(1), uCall = uniform(0);
  const screenMat = new MeshBasicNodeMaterial();
  screenMat.colorNode = screenGraph(uPlan, uScreen, uCall);
  const screen = add(new Mesh(new PlaneGeometry(0.73, 0.42), screenMat), 0, 0.36, 0.0235, pc);
  add(pc, -0.62, DESK.y, -1.58).rotation.y = 0.2;
  const keys = new Group();
  add(solid(box(0.42, 0.018, 0.15), shellMat), 0, 0.009, 0, keys);
  const cap = box(0.023, 0.01, 0.023, 0.003);
  const keycap = felt('#20262a', { scale: 6, roughness: 0.6 });
  for (let r = 0; r < 4; r++) for (let c = 0; c < 14; c++) if (!(r === 3 && c > 3 && c < 9)) add(solid(cap, c === 13 && r === 1 ? felt('#c4431b') : keycap, false), -0.182 + c * 0.028, 0.023, -0.05 + r * 0.031, keys);
  add(solid(box(0.135, 0.01, 0.023, 0.003), keycap, false), -0.182 + 6 * 0.028, 0.023, -0.05 + 3 * 0.031, keys);
  add(keys, -0.42, DESK.y + 0.005, -1.09).rotation.y = 0.08;

  // A notebook, open -----------------------------------------------------------
  const paper = felt('#cfc6b2', { scale: 4, contrast: 0.25, roughness: 0.95 });
  add(solid(box(0.21, 0.012, 0.29, 0.004), felt('#1b2c45')), -0.93, DESK.y + 0.006, -1.14).rotation.y = 0.24;
  add(solid(box(0.195, 0.006, 0.275, 0.003), paper), -0.93, DESK.y + 0.014, -1.14).rotation.y = 0.24;
  add(solid(new CylinderGeometry(0.005, 0.005, 0.15, 8), felt('#8a6a2a')), -0.9, DESK.y + 0.022, -1.12).rotation.set(Math.PI / 2, 0, 0.6);

  // Plant on the sill
  const pot = solid(new LatheGeometry([[0, 0], [0.06, 0], [0.08, 0.12], [0.085, 0.125], [0.07, 0.125], [0.066, 0.1], [0, 0.1]].map(([x, y]) => new Vector2(x, y)), 20), felt('#5a3422', { scale: 5 }));
  add(pot, 1.04, y0 + 0.016, -1.92);
  const leafGeo = sdfMesh(ellipsoid([0, 0.1, 0], [0.03, 0.1, 0.012]), [-0.05, -0.02, -0.03], [0.05, 0.22, 0.03], 0.009);
  const leafMat = felt('#2d4a32', { scale: 6, fuzz: 0.8 });
  for (let i = 0; i < 11; i++) { const l = solid(leafGeo, leafMat); add(l, 0, 0.1, 0, pot); l.rotation.set(0.35 + (i % 3) * 0.28, i * 2.4, 0, 'YXZ'); l.scale.setScalar(0.8 + (i % 4) * 0.14); }

  // Lamp: a slim jointed arm with a bar of light ------------------------------------------
  const lampGroup = new Group();
  add(solid(new CylinderGeometry(0.075, 0.078, 0.016, 32), steelBlack), 0, 0.008, 0, lampGroup);
  add(solid(new CylinderGeometry(0.007, 0.007, 0.36, 12), steelBlack), -0.045, 0.185, 0, lampGroup).rotation.z = 0.26;
  add(solid(new CylinderGeometry(0.013, 0.013, 0.026, 14), steelBlack), -0.092, 0.36, 0, lampGroup).rotation.x = Math.PI / 2;
  add(solid(new CylinderGeometry(0.006, 0.006, 0.3, 12), steelBlack), 0.035, 0.425, 0, lampGroup).rotation.z = -1.1;
  add(solid(box(0.05, 0.016, 0.3, 0.007), steelBlack), 0.185, 0.486, 0.03, lampGroup);
  const lampGlow = felt('#3a2a18', { scale: 4, double: true });
  const shade = add(solid(box(0.03, 0.004, 0.26, 0.001), lampGlow, false), 0.185, 0.476, 0.03, lampGroup);
  add(lampGroup, -1.16, DESK.y, -1.62);
  const lamp = new PointLight('#ffb45e', 2, 5, 1.8);
  add(lamp, -0.96, DESK.y + 0.43, -1.56);

  // Coffee: a heavy dark mug ----------------------------------------------------
  const mug = new Group();
  const glaze = felt('#1c2a30', { scale: 5, contrast: 0.35, fuzz: 0.4, roughness: 0.6 });
  mug.add(solid(new LatheGeometry([[0, 0], [0.036, 0], [0.041, 0.006], [0.043, 0.09], [0.0405, 0.093], [0.038, 0.09], [0.036, 0.012], [0, 0.01]].map(([x, y]) => new Vector2(x, y)), 34), glaze));
  const ear = solid(new TorusGeometry(0.025, 0.0062, 10, 24), glaze); add(ear, 0.05, 0.05, 0, mug); ear.scale.set(0.9, 1.15, 1);
  add(solid(new CylinderGeometry(0.0375, 0.0375, 0.002, 28), new MeshStandardNodeMaterial({ color: '#120703', roughness: 0.95 }), false), 0, 0.079, 0, mug);
  mug.scale.setScalar(1.15);
  add(mug, COFFEE[0], COFFEE[1], COFFEE[2]);
  const uSteam = uniform(1);
  // One thin ribbon that starts at the rim, always turned towards whoever is looking.
  const steamMat = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide });
  {
    const u: Node = uv(), y: Node = u.y, rise: Node = y.mul(2.2).sub(time.mul(0.42));
    const bend = mx_noise_float(vec3(0, rise, 2)).mul(y).mul(0.3).add(sin(y.mul(5).sub(time.mul(1.3))).mul(y).mul(0.06));
    const wide = y.mul(0.17).add(0.09), off = u.x.sub(0.5).sub(bend).abs();
    const wisp = mx_noise_float(vec3(u.x.sub(bend).mul(9), rise.mul(1.6), time.mul(0.12))).mul(0.5).add(0.62);
    steamMat.colorNode = vec3(0.95, 0.95, 0.93);
    steamMat.opacityNode = smoothstep(wide, float(0), off).mul(wisp).mul(smoothstep(float(0), float(0.07), y)).mul(smoothstep(float(1), float(0.25), y)).mul(0.24).mul(uSteam);
  }
  const steam = new Group();
  const ribbon = new Mesh(new PlaneGeometry(0.16, 0.27).translate(0, 0.135, 0), steamMat); ribbon.renderOrder = 3; steam.add(ribbon);
  add(steam, COFFEE[0], COFFEE[1] + 0.1, COFFEE[2]);

  // The bed, with somebody in it ---------------------------------------------------
  const bed = new Group();
  add(solid(box(1.3, 0.22, 2.3, 0.03), deskMat), 0, 0.17, 0, bed);
  add(solid(box(1.22, 0.2, 2.2, 0.07), felt('#8d8a84', { scale: 1.6, contrast: 0.4 })), 0, 0.36, 0, bed);
  const body = blend(0.16, roundBox([0, 0.43, -0.12], [0.64, 0.075, 1.02], 0.06), capsule([0, 0.47, 0.62], [0, 0.48, 0.16], 0.17, 0.155), capsule([0.11, 0.47, 0.1], [0.14, 0.45, -0.78], 0.1, 0.075), capsule([-0.11, 0.47, 0.1], [-0.17, 0.45, -0.74], 0.1, 0.075), ellipsoid([0.14, 0.5, -0.86], [0.07, 0.11, 0.08]), ellipsoid([-0.17, 0.5, -0.82], [0.07, 0.11, 0.08]));
  add(solid(sdfMesh(body, [-0.72, 0.28, -1.22], [0.72, 0.74, 0.98], 0.03), felt('#27343d', { scale: 1.1, contrast: 1, fuzz: 0.7, roughness: 0.9 })), 0, 0, 0, bed);
  add(solid(sdfMesh(ellipsoid([0, 0.52, 0.98], [0.36, 0.1, 0.22]), [-0.4, 0.4, 0.72], [0.4, 0.66, 1.24], 0.025), felt('#a5a29b', { scale: 1.6, contrast: 0.4 })), 0, 0, 0, bed);
  add(bed, BED.x, 0, BED.z);

  // Beside it: a lamp, a book, and the phone ------------------------------------------
  add(solid(box(0.46, 0.04, 0.4, 0.015), deskMat), BESIDE.x, BESIDE.y - 0.02, BESIDE.z);
  add(solid(box(0.4, 0.4, 0.34, 0.015), deskMat), BESIDE.x, 0.32, BESIDE.z);
  add(solid(new CylinderGeometry(0.05, 0.06, 0.02, 20), dark), BESIDE.x + 0.08, BESIDE.y + 0.01, BESIDE.z - 0.08);
  add(solid(new CylinderGeometry(0.008, 0.008, 0.2, 8), dark), BESIDE.x + 0.08, BESIDE.y + 0.11, BESIDE.z - 0.08);
  const bedLampGlow = felt('#3a2a18', { scale: 4, double: true });
  const bedShade = add(solid(new CylinderGeometry(0.06, 0.1, 0.13, 24, 1, true), bedLampGlow, false), BESIDE.x + 0.08, BESIDE.y + 0.25, BESIDE.z - 0.08);
  const bedLamp = new PointLight('#ffb060', 0, 7, 1.5);
  add(bedLamp, BESIDE.x + 0.04, BESIDE.y + 0.27, BESIDE.z - 0.02);
  const phone = new Group();
  add(solid(box(0.078, 0.009, 0.16, 0.004), dark), 0, 0.005, 0, phone);
  const uPhone = uniform(0), phoneMat = new MeshBasicNodeMaterial();
  phoneMat.colorNode = vec3(0.004, 0.006, 0.008).add(vec3(0.35, 0.65, 1).mul(uPhone).mul(1.6));
  const face = add(new Mesh(new PlaneGeometry(0.068, 0.148), phoneMat), 0, 0.0105, 0, phone); face.rotation.x = -Math.PI / 2;
  add(phone, BESIDE.x - 0.12, BESIDE.y, BESIDE.z + 0.04).rotation.y = 0.35;

  // The corner that belongs to training: a bench, a loaded bar, dumbbells ----------------
  const iron = felt('#16181c', { scale: 5, contrast: 0.6, fuzz: 0.9, roughness: 0.5 });
  const steel = new MeshStandardNodeMaterial({ color: '#b9bec6', roughness: 0.35, metalness: 0.6 });
  const leatherette = felt('#121417', { scale: 5, contrast: 0.4, fuzz: 0.5, roughness: 0.5 }), rust = felt('#c4502c', { fuzz: 0.4 });
  const plates = (bar: Group, sizes: readonly (readonly [r: number, t: number, x: number])[]) => {
    for (const s of [-1, 1]) for (const [r, t, x] of sizes) {
      const p = solid(new RoundedPlate(r, t), iron); p.rotation.z = Math.PI / 2; add(p, s * x, 0, 0, bar);
      const trim = solid(new TorusGeometry(r * 0.72, 0.0035, 6, 34), rust, false); trim.rotation.y = Math.PI / 2; add(trim, s * (x + t / 2), 0, 0, bar);
    }
  };
  const rod = (len: number, r = 0.014) => { const b = solid(new CylinderGeometry(r, r, len, 14), steel); b.rotation.z = Math.PI / 2; return b; };
  const gym = new Group();
  add(solid(box(0.3, 0.08, 1.2, 0.03), leatherette), 0, 0.44, 0.1, gym);
  for (const z of [-0.36, 0.56]) { add(solid(box(0.05, 0.38, 0.05), iron), 0, 0.2, z, gym); add(solid(box(0.44, 0.04, 0.06), iron), 0, 0.02, z, gym); }
  for (const x of [-0.52, 0.52]) { add(solid(box(0.055, 1.06, 0.055), iron), x, 0.53, -0.42, gym); add(solid(box(0.06, 0.04, 0.42), iron), x, 0.02, -0.32, gym); add(solid(box(0.05, 0.03, 0.1), iron), x, 0.98, -0.38, gym); }
  add(solid(box(1.0, 0.04, 0.04), iron), 0, 0.3, -0.44, gym);
  const barbell = new Group(); barbell.add(rod(1.96)); plates(barbell, [[0.215, 0.05, 0.7], [0.215, 0.05, 0.76], [0.16, 0.03, 0.81]]);
  add(barbell, 0, 1.012, -0.37, gym);
  add(gym, 2.4, 0, -0.95).rotation.y = -0.1;
  for (const [x, z, turn] of [[1.4, 0.02, 0.3], [1.52, 0.34, -0.15]] as const) { const b = new Group(); b.add(rod(0.36)); plates(b, [[0.1, 0.032, 0.085], [0.1, 0.032, 0.121], [0.075, 0.026, 0.153]]); add(b, x, 0.1, z).rotation.y = turn; }
  add(solid(box(2.2, 0.016, 2.0, 0.008), felt('#12181c', { scale: 1.6, roughness: 0.95 }), false), 2.4, 0.004, -0.75);

  // Office chair: a sprung mesh back in a slim frame, armrests, a five-star base ------------
  const chair = new Group();
  const cloth = felt('#1a1e22', { scale: 4, contrast: 0.7, fuzz: 0.8, roughness: 0.85 });
  const alloy = new MeshStandardNodeMaterial({ color: '#5c6266', roughness: 0.36, metalness: 0.7 });
  chair.add(solid(sdfMesh(blend(0.03, roundBox([0, 0.452, 0.0], [0.252, 0.034, 0.23], 0.032), capsule([-0.2, 0.44, 0.215], [0.2, 0.44, 0.215], 0.034)), [-0.29, 0.38, -0.27], [0.29, 0.53, 0.29], 0.015), cloth));
  add(solid(box(0.3, 0.035, 0.3, 0.014), steelBlack), 0, 0.402, -0.01, chair);
  // The back is one bent sheet: wrapped round the sides, forward at the waist, leaning away at the top.
  const sheet = (u: number, v: number) => {
    const wide = 0.2 + 0.042 * Math.sin(Math.min(v * 1.25, 1) * Math.PI * 0.62) - 0.035 * Math.max(0, v - 0.72) ** 1.4 / 0.17;
    return new Vector3(u * wide, 0.545 + v * 0.6, -0.275 + 0.058 * u * u + 0.034 * Math.sin(Math.min(v / 0.55, 1) * Math.PI) - 0.085 * v * v);
  };
  const across = 22, upward = 30, weave = new BufferGeometry(), dots: number[] = [], faces: number[] = [];
  for (let j = 0; j <= upward; j++) for (let i = 0; i <= across; i++) dots.push(...sheet((i / across) * 2 - 1, j / upward).toArray());
  for (let j = 0; j < upward; j++) for (let i = 0; i < across; i++) { const a = j * (across + 1) + i, b = a + across + 1; faces.push(a, a + 1, b, b, a + 1, b + 1); }
  weave.setAttribute('position', new BufferAttribute(new Float32Array(dots), 3));
  weave.setIndex(faces);
  weave.computeVertexNormals();
  const net = new MeshStandardNodeMaterial({ roughness: 0.8, side: DoubleSide });
  { const p: Node = positionGeometry; net.colorNode = mix(vec3(0.012, 0.014, 0.016), vec3(0.05, 0.057, 0.063), sin(p.y.mul(620)).mul(0.5).add(0.5).mul(sin(p.x.mul(620)).mul(0.5).add(0.5))); }
  chair.add(solid(weave, net));
  const rimPath = [...[-1, -0.5, 0, 0.5, 1].map((u) => sheet(u, 0)), ...[0.25, 0.5, 0.75].map((v) => sheet(1, v)), ...[0.94, 0.5, 0, -0.5, -0.94].map((u) => sheet(u, 1)), ...[0.75, 0.5, 0.25].map((v) => sheet(-1, v))];
  chair.add(solid(new TubeGeometry(new CatmullRomCurve3(rimPath, true, 'centripetal'), 120, 0.0105, 10, true), steelBlack));
  const bent = (r: number, ...pts: [number, number, number][]) => { const g = new TubeGeometry(new CatmullRomCurve3(pts.map((q) => new Vector3(...q))), 28, r, 10); chair.add(solid(g, steelBlack)); };
  bent(0.019, [0, 0.4, -0.12], [0, 0.42, -0.27], [0, 0.56, -0.325], [0, 0.78, -0.335]);
  for (const s of [-1, 1]) {
    bent(0.011, [0, 0.76, -0.335], [s * 0.1, 0.8, -0.325], [s * 0.21, 0.85, -0.268]);
    bent(0.013, [s * 0.14, 0.4, -0.02], [s * 0.285, 0.41, -0.03], [s * 0.3, 0.5, -0.035], [s * 0.3, 0.648, -0.02]);
    add(solid(box(0.075, 0.026, 0.25, 0.012), cloth), s * 0.3, 0.66, 0.02, chair);
  }
  add(solid(new CylinderGeometry(0.02, 0.02, 0.16, 18), alloy), 0, 0.32, 0, chair);
  add(solid(new CylinderGeometry(0.03, 0.034, 0.17, 18), steelBlack), 0, 0.185, 0, chair);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3, x = Math.sin(a), z = Math.cos(a);
    chair.add(solid(sdfMesh(capsule([x * 0.03, 0.115, z * 0.03], [x * 0.285, 0.072, z * 0.285], 0.021, 0.0125), [Math.min(0, x * 0.3) - 0.03, 0.04, Math.min(0, z * 0.3) - 0.03], [Math.max(0, x * 0.3) + 0.03, 0.145, Math.max(0, z * 0.3) + 0.03], 0.0095), steelBlack));
    for (const side of [-1, 1]) { const wheel = solid(new CylinderGeometry(0.028, 0.028, 0.014, 18), dark); wheel.rotation.set(0, a, Math.PI / 2, 'YXZ'); add(wheel, x * 0.285 + side * Math.cos(a) * 0.013, 0.028, z * 0.285 - side * Math.sin(a) * 0.013, chair); }
  }
  add(chair, SEAT[0], 0, SEAT[2]);

  // Left wall: shelf -------------------------------
  const rand = rng(8);
  add(solid(box(1.25, 0.04, 0.24), deskMat), -3.0, 1.72, -1.86);
  let sx = -3.55;
  const spines = ['#4a1d17', '#1c2c44', '#5e4720', '#7d7564', '#2c3b2a', '#3c202b', '#5a3216', '#1d2f34'];
  for (let i = 0; i < 13; i++) { const bw = 0.03 + rand() * 0.03, bh = 0.2 + rand() * 0.11; const b = solid(box(bw, bh, 0.16, 0.006), felt(spines[Math.floor(rand() * spines.length)]!, { scale: 5 })); add(b, sx + bw / 2, 1.74 + bh / 2, -1.86); if (i === 9) { b.rotation.z = -0.2; sx += 0.05; } sx += bw + 0.004; }
  add(solid(new LatheGeometry([[0, 0], [0.05, 0], [0.075, 0.05], [0.05, 0.14], [0.03, 0.16], [0.036, 0.19], [0.03, 0.19]].map(([x, y]) => new Vector2(x, y)), 20), felt('#5a4526', { roughness: 0.4 })), -2.55, 1.74, -1.86);

  // Black leather jacket on the wall --------------------------------------------------------
  const leather = new MeshStandardNodeMaterial({ color: '#15151a', roughness: 0.42 });
  const jacket = new Group();
  const m2 = (f: (s: 1 | -1) => Sdf[]) => [...f(1), ...f(-1)];
  jacket.add(solid(sdfMesh(blend(0.03, roundBox([0, -0.36, 0.03], [0.2, 0.3, 0.045], 0.04), ...m2((s) => [capsule([s * 0.05, -0.06, 0.03], [s * 0.2, -0.12, 0.03], 0.055, 0.06), capsule([s * 0.225, -0.14, 0.035], [s * 0.27, -0.6, 0.05], 0.062, 0.042)])), [-0.36, -0.74, -0.05], [0.36, 0.04, 0.13], 0.017), leather));
  jacket.add(solid(sdfMesh(blend(0.012, ...m2((s) => [capsule([s * 0.028, -0.015, 0.07], [s * 0.1, -0.13, 0.092], 0.02, 0.026), capsule([s * 0.1, -0.13, 0.092], [s * 0.03, -0.24, 0.092], 0.024, 0.012)])), [-0.16, -0.28, 0.02], [0.16, 0.03, 0.14], 0.011), leather));
  add(solid(box(0.006, 0.42, 0.006, 0.002), steel, false), 0, -0.43, 0.077, jacket);
  add(solid(new CylinderGeometry(0.012, 0.012, 0.09, 10), deskMat), 0, 0.02, 0.05, jacket).rotation.x = Math.PI / 2;
  add(jacket, -2.35, 1.5, -1.98);

  // Alice's tree ------------------------------------------------------------------------------
  const tree = new Group();
  const rope = new MeshStandardNodeMaterial({ roughness: 1 });
  { const p: Node = positionGeometry; rope.colorNode = mix(vec3(0.12, 0.07, 0.035), vec3(0.34, 0.23, 0.13), sin(p.y.mul(330)).mul(0.5).add(0.5)).mul(fiberAt(5).mul(0.5).add(0.75)); }
  const grey = '#26282c', plush = felt(grey, { scale: 3, contrast: 0.7, fuzz: 0.8 }), pale = felt('#6d6a64', { scale: 3, fuzz: 0.6 });
  add(solid(box(0.62, 0.05, 0.5, 0.02), plush), 0, 0.025, 0, tree);
  add(solid(new CylinderGeometry(0.045, 0.045, 1.25, 18), rope), 0.16, 0.65, 0, tree);
  add(solid(new CylinderGeometry(0.075, 0.075, 0.2, 18), plush), 0.16, 0.7, 0, tree);
  add(solid(new CylinderGeometry(0.075, 0.075, 0.14, 18), plush), 0.16, 1.22, 0, tree);
  add(solid(sdfMesh(carve(roundBox([0, 0, 0], [0.27, 0.06, 0.2], 0.055), ellipsoid([0, 0.09, 0], [0.21, 0.08, 0.14]), 0.03), [-0.32, -0.1, -0.25], [0.32, 0.1, 0.25], 0.018), pale), -0.02, 1.33, 0, tree);
  add(solid(new CylinderGeometry(0.2, 0.17, 0.2, 26, 1, true), felt('#6d6a64', { scale: 3, fuzz: 0.6, double: true })), -0.12, 0.15, 0.02, tree);
  add(solid(new CylinderGeometry(0.0025, 0.0025, 0.24, 5), rope, false), -0.12, 1.17, 0.12, tree);
  add(solid(new ConeGeometry(0.02, 0.06, 10), rope, false), -0.12, 1.03, 0.12, tree);
  add(tree, -3.15, 0, -1.45).rotation.y = 0.35;

  bake(group, [mug, steam, chair, jacket, shade, bedShade, face, screen]);
  bake(chair, []);
  bake(jacket, []);
  bake(mug, []);

  return {
    group, uPlan, uScreen, uCall, uPhone, uSteam, lamp, lampGlow, bedLamp, bedLampGlow, mug, steam, chair, jacket,
  };
}

class RoundedPlate extends LatheGeometry {
  constructor(r: number, t: number) {
    const b = 0.007, h = t / 2;
    super([[0, -h], [r - b, -h], [r, -h + b], [r, h - b], [r - b, h], [0, h]].map(([x, y]) => new Vector2(x, y)), 36);
  }
}

/** The monitor: the plan everything is worked out on, and beside it the people it is worked out with. */
function screenGraph(plan: Node, light: Node, call: Node): Node {
  const u: Node = uv(), split = mix(float(1.02), float(0.7), call);
  const at = vec2(u.x.div(split), u.y);
  return mix(cityPlan(plan, at), people(vec2(u.x.sub(split).div(0.3), u.y)), step(split, u.x)).mul(light).add(vec3(0.002, 0.004, 0.005));
}

/** Three people on a call, one above the other; whoever is talking has a lit frame. */
function people(u: Node): Node {
  const row = u.y.mul(3).floor(), f: Node = vec2(u.x, fract(u.y.mul(3))).sub(vec2(0.5, 0.5)).mul(vec2(1, 0.68));
  const r = hash(row.add(21)), r2 = hash(row.add(57));
  const nod = sin(time.mul(r.mul(0.9).add(0.7)).add(r.mul(9))).mul(0.012);
  const head = smoothstep(float(0.105), float(0.095), f.sub(vec2(nod, 0.07)).mul(vec2(1.12, 1)).length());
  const shoulders = smoothstep(float(0.235), float(0.225), f.sub(vec2(nod.mul(0.4), -0.28)).mul(vec2(1, 1.05)).length());
  const wall = mix(mix(vec3(0.1, 0.2, 0.23), vec3(0.26, 0.17, 0.1), r), vec3(0.16, 0.13, 0.24), r2.mul(0.5));
  const who = max(head, shoulders);
  const talking = step(sin(time.mul(0.5)).mul(1.45).add(1.5).floor().sub(row).abs(), 0.1);
  const inside = step(f.x.abs(), 0.45).mul(step(f.y.abs(), 0.3)), frame = inside.sub(step(f.x.abs(), 0.43).mul(step(f.y.abs(), 0.283)));
  return mix(wall, mix(vec3(0.02, 0.03, 0.035), vec3(0.34, 0.2, 0.13), head), who).mul(inside).mul(0.75).add(vec3(1, 0.5, 0.18).mul(frame).mul(talking));
}

/** Four areas, what joins them, and which of them are settled. */
function cityPlan(plan: Node, u: Node): Node {
  const p: Node = u.mul(vec2(1.74, 1)), live: Node = uCalm;
  const desk: Node = vec2(0.87, 0.07);
  const spots: [Node, Node][] = [[vec2(1.0, 0.5), live.x], [vec2(1.42, 0.42), live.y], [vec2(0.87, 0.86), live.z], [vec2(0.36, 0.44), live.w]];
  const line = (a: Node, b: Node): [Node, Node] => { const ab = b.sub(a), k = p.sub(a).dot(ab).div(ab.dot(ab)).clamp(0, 1); return [p.sub(a.add(ab.mul(k))).length(), k]; };

  // Buildings, coloured by the district they are in.
  const grid: Node = p.mul(vec2(15, 15)), cell: Node = grid.floor(), f: Node = fract(grid);
  const mid: Node = cell.add(0.5).div(15);
  const plot = step(0.14, f.x).mul(step(f.x, 0.86)).mul(step(0.14, f.y)).mul(step(f.y, 0.86)).mul(step(0.22, hash(cell.x.add(cell.y.mul(29)).add(70)))).mul(step(0.17, mid.y));
  const north = step(0.7, mid.y), centre = step(mid.x.sub(1).abs(), 0.14).mul(north.oneMinus()), east = step(1.14, mid.x).mul(north.oneMinus());
  const west = north.oneMinus().mul(centre.oneMinus()).mul(east.oneMinus());
  const power = live.dot(vec4(centre, east, north, west));
  const tone = hash(cell.x.mul(3).add(cell.y.mul(17)).add(11)).mul(0.5).add(0.5);
  let col: Node = mix(vec3(0.02, 0.15, 0.15), vec3(1, 0.42, 0.1).mul(0.85), power).mul(plot).mul(tone);
  // The avenue.
  const road = smoothstep(float(0.018), float(0.012), p.x.sub(1).abs()).mul(step(0.12, p.y)).mul(step(p.y, 0.98));
  col = mix(col, mix(vec3(0.5, 0.03, 0.02), vec3(1, 0.75, 0.45), live.x).mul(step(0.4, fract(p.y.mul(16).sub(time.mul(live.x))))).mul(0.8), road);
  // Cables and masts.
  for (const [at, on] of spots) {
    const [d, k] = line(desk, at);
    const pulse = fract(k.mul(2).sub(time.mul(0.7))).pow(8).mul(on);
    const ink = mix(vec3(0.12, 0.75, 0.7), vec3(1, 0.55, 0.18).mul(1.5), on).add(pulse);
    col = mix(col, ink, smoothstep(float(0.012), float(0.006), d));
    const r: Node = p.sub(at).length();
    col = mix(col, ink.mul(1.25), smoothstep(float(0.036), float(0.03), r).mul(max(smoothstep(float(0.018), float(0.023), r), on)));
  }
  // The ring between the masts closes once the last district is on.
  const all = live.x.mul(live.y).mul(live.z).mul(live.w);
  for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 0]] as const) {
    const [d] = line(spots[a]![0], spots[b]![0]);
    col = mix(col, vec3(1, 0.62, 0.25), smoothstep(float(0.008), float(0.004), d).mul(all));
  }
  col = mix(col, vec3(1, 0.9, 0.75), smoothstep(float(0.04), float(0.034), p.sub(desk).length()));
  const reach = plan.mul(1.4), away: Node = p.sub(desk).length();
  const drawn = step(away, reach), edge = smoothstep(float(0.05), float(0), away.sub(reach).abs()).mul(step(plan, 0.99));
  return col.mul(drawn).add(vec3(0.004, 0.022, 0.026)).add(vec3(0.2, 0.95, 0.85).mul(edge));
}
