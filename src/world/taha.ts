import { CylinderGeometry, Group, Mesh, MeshStandardNodeMaterial, Quaternion, SphereGeometry, TorusGeometry, Vector3, type BufferGeometry, type Object3D } from 'three/webgpu';
import { felt } from './felt';
import { nap } from './fur';
import { blend, capsule, carve, ellipsoid, mesh, sphere } from './sdf';
import { clamp, damp, rng, wobble } from './math';

/*
 * Seated figure facing +z in its own space, so the chair's group can turn it.
 * It has no facial features on purpose: the story only ever shows it from behind.
 */
const SHOULDER = { x: 0.215, y: 0.99, z: -0.02 };
const UPPER = 0.27, FORE = 0.25;
const Y = new Vector3(0, 1, 0);

export interface TahaState {
  /** Hand targets in world space. */
  left: Vector3;
  right: Vector3;
  look: Vector3;
  /** Forward lean of the upper body, radians. */
  lean: number;
  heading: number;
  /** How closely the hands follow their targets. */
  quick: number;
  /** A key going down under the left and the right hand, 0 … 1. */
  tap: [number, number];
}

export class Taha {
  readonly group = new Group();
  readonly state: TahaState = { left: new Vector3(), right: new Vector3(), look: new Vector3(0, 1.4, -10), lean: 0.1, heading: Math.PI, quick: 7, tap: [0, 0] };
  readonly lap = new Group();
  private torso = new Group();
  private head = new Group();
  private arms: { s: 1 | -1; upper: Group; fore: Group; hand: Group; at: Vector3 }[] = [];
  private yaw = 0;
  private pitch = 0;
  private v = new Vector3();
  private a = new Vector3();
  private b = new Vector3();
  private q = new Quaternion();

  constructor(o: { layers: number }) {
    const solid = (g: BufferGeometry, m: MeshStandardNodeMaterial, parent: Object3D = this.torso) => { const o = new Mesh(g, m); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
    const skin = felt('#a87355', { scale: 3.4, contrast: 0.3, fuzz: 0.6, roughness: 0.62 });
    const shirt = felt('#0b0c0f', { scale: 2.6, contrast: 0.9, fuzz: 1.6 });
    const pants = felt('#171b22', { scale: 2.4, contrast: 0.7, fuzz: 0.5 });
    const hair = felt('#0a0706', { scale: 3.2, contrast: 1.1, fuzz: 1 });
    const sweater = { length: 0.0055, density: 420, layers: o.layers, fuzz: 1.7 };
    const socks = felt('#0d0e11', { scale: 4, roughness: 0.5 });

    // V-shaped torso of someone who trains.
    const torso = blend(
      0.09,
      ellipsoid([0, 0.6, 0], [0.165, 0.12, 0.12]), ellipsoid([0, 0.76, 0], [0.16, 0.16, 0.112]),
      ellipsoid([0, 0.92, -0.015], [0.225, 0.13, 0.125]), sphere([0.2, 0.985, -0.02], 0.074), sphere([-0.2, 0.985, -0.02], 0.074),
      capsule([0.13, 1.03, -0.03], [0.03, 1.07, -0.02], 0.05), capsule([-0.13, 1.03, -0.03], [-0.03, 1.07, -0.02], 0.05),
    );
    this.torso.position.y = 0.56;
    const chest = mesh(torso, [-0.34, 0.42, -0.2], [0.34, 1.16, 0.2], 0.018);
    chest.translate(0, -0.56, 0);
    solid(chest, shirt);
    this.torso.add(nap(chest, '#101115', sweater));
    solid(new CylinderGeometry(0.05, 0.056, 0.12, 18), skin).position.set(0, 0.575, 0);
    // Turtleneck, folded once.
    const neck = mesh(blend(0.012, capsule([0, 0.5, -0.004], [0, 0.548, 0], 0.067, 0.064), capsule([0, 0.545, 0], [0, 0.56, 0.002], 0.068, 0.066)), [-0.1, 0.4, -0.1], [0.1, 0.65, 0.1], 0.012);
    solid(neck, shirt);
    this.torso.add(nap(neck, '#101115', sweater));

    const legs = blend(
      0.05,
      ellipsoid([0, 0.56, -0.02], [0.18, 0.1, 0.15]),
      ...([1, -1] as const).flatMap((s) => [capsule([s * 0.095, 0.55, 0.02], [s * 0.125, 0.53, 0.4], 0.088, 0.068), capsule([s * 0.125, 0.53, 0.4], [s * 0.125, 0.13, 0.36], 0.066, 0.05)]),
    );
    solid(mesh(legs, [-0.3, 0.03, -0.24], [0.3, 0.7, 0.52], 0.02), pants, this.group);
    for (const s of [1, -1]) solid(mesh(blend(0.03, ellipsoid([0, 0.045, 0.05], [0.048, 0.04, 0.1]), capsule([0, 0.06, -0.01], [0, 0.12, -0.01], 0.042)), [-0.07, -0.01, -0.08], [0.07, 0.18, 0.18], 0.014), socks, this.group).position.set(s * 0.125, 0, 0.36);
    this.group.add(this.torso);

    // Head -------------------------------------------------------------------
    this.head.position.set(0, 0.6, 0.005);
    this.torso.add(this.head);
    this.head.scale.setScalar(0.88);
    const skull = blend(0.045, ellipsoid([0, 0.135, 0.01], [0.112, 0.125, 0.12]), ellipsoid([0, 0.075, 0.035], [0.085, 0.07, 0.085]));
    solid(mesh(skull, [-0.16, -0.04, -0.16], [0.16, 0.3, 0.17], 0.014), skin, this.head);
    // Dark wavy hair: longer on top, tapered at the nape.
    const rand = rng(21);
    const waves = Array.from({ length: 46 }, () => {
      const a = rand() * Math.PI * 2, up = 0.25 + rand() * 0.75, r = Math.sqrt(1 - (up * 0.92) ** 2);
      const p = [Math.cos(a) * r * 0.107, 0.168 + up * 0.112, Math.sin(a) * r * 0.112 - 0.008] as const;
      const swirl = a + 1.1 + rand() * 0.9;
      return capsule(p, [p[0] + Math.cos(swirl) * 0.034, p[1] + 0.006 + rand() * 0.012, p[2] + Math.sin(swirl) * 0.034], 0.017 + rand() * 0.007, 0.009);
    });
    const cap = blend(0.02, ellipsoid([0, 0.158, -0.016], [0.119, 0.124, 0.121]), ellipsoid([0, 0.09, -0.045], [0.098, 0.075, 0.082]), ellipsoid([0.1, 0.13, 0.03], [0.026, 0.075, 0.05]), ellipsoid([-0.1, 0.13, 0.03], [0.026, 0.075, 0.05]));
    const mop = carve(blend(0.012, cap, ...waves), ellipsoid([0, 0.07, 0.15], [0.105, 0.115, 0.105]), 0.02);
    const hairMesh = mesh(carve(mop, ellipsoid([0, -0.03, 0.02], [0.2, 0.075, 0.2]), 0.02), [-0.18, 0, -0.18], [0.18, 0.36, 0.18], 0.0085);
    solid(hairMesh, hair, this.head);
    this.head.add(nap(hairMesh, '#150d0a', { length: 0.0085, density: 360, layers: o.layers, fuzz: 1.3, gravity: 0.6 }));
    for (const s of [1, -1]) { const ear = solid(new SphereGeometry(1, 14, 10), skin, this.head); ear.scale.set(0.018, 0.03, 0.02); ear.position.set(s * 0.116, 0.112, 0.012); }

    // Headphones: a band, two cups and a small light. They also keep the profile unreadable.
    const shell = felt('#0c0e11', { scale: 5, roughness: 0.35, fuzz: 1.2 });
    const band = solid(new TorusGeometry(0.136, 0.0105, 10, 40, Math.PI), shell, this.head); band.position.set(0, 0.15, 0); band.scale.set(1, 1.12, 1.5);
    for (const s of [1, -1]) {
      const cup = solid(new CylinderGeometry(0.047, 0.052, 0.036, 26), shell, this.head); cup.rotation.z = Math.PI / 2; cup.position.set(s * 0.134, 0.125, 0.006);
      const led = new Mesh(new TorusGeometry(0.03, 0.0026, 8, 32), new MeshStandardNodeMaterial({ color: '#000', emissive: '#3fd8c4', emissiveIntensity: 1.7 })); led.rotation.y = Math.PI / 2; led.position.set(s * 0.1535, 0.125, 0.006); this.head.add(led);
    }

    // Arms: two bones each, solved every frame.
    const sleeve = mesh(blend(0.03, capsule([0, 0, 0], [0, -0.13, 0], 0.07, 0.064), sphere([0, -0.02, 0], 0.072)), [-0.1, -0.23, -0.1], [0.1, 0.1, 0.1], 0.014);
    const bicep = mesh(blend(0.03, capsule([0, -0.08, 0], [0, -UPPER, 0], 0.05, 0.042), sphere([0, -0.14, 0.012], 0.054)), [-0.08, -0.33, -0.08], [0.08, 0, 0.09], 0.013);
    const fore = mesh(blend(0.02, capsule([0, 0, 0], [0, -FORE, 0], 0.044, 0.029), sphere([0, -0.07, 0], 0.047)), [-0.07, -0.3, -0.07], [0.07, 0.07, 0.07], 0.012);
    for (const s of [1, -1] as const) {
      const upper = new Group(), lower = new Group(), hand = new Group();
      solid(sleeve, shirt, upper); solid(bicep, shirt, upper); solid(fore, shirt, lower);
      upper.add(nap(sleeve, '#101115', sweater), nap(bicep, '#101115', sweater));
      lower.add(nap(fore, '#101115', sweater));
      const palm = mesh(blend(0.012, ellipsoid([0, -0.03, 0], [0.03, 0.04, 0.019]), capsule([-0.014, -0.06, 0.002], [-0.013, -0.083, 0.01], 0.0105), capsule([0.003, -0.063, 0.002], [0.004, -0.088, 0.01], 0.0105), capsule([0.019, -0.06, 0.002], [0.02, -0.08, 0.01], 0.01), capsule([-s * 0.026, -0.025, 0.006], [-s * 0.042, -0.05, 0.014], 0.0105)), [-0.06, -0.11, -0.03], [0.06, 0.02, 0.035], 0.006);
      solid(palm, skin, hand);
      this.torso.add(upper, lower, hand);
      this.arms.push({ s, upper, fore: lower, hand, at: new Vector3() });
    }
    this.lap.position.set(0, 0.615, 0.2);
    this.group.add(this.lap);
  }

  /** Where the fingers of the right hand actually are, and how far they are from its wrist. */
  fingers(out: Vector3) { return this.arms[1]!.hand.localToWorld(out.set(0, -0.064, 0.01)); }
  wrist(out: Vector3) { return this.arms[1]!.hand.getWorldPosition(out); }

  settle() {
    for (const arm of this.arms) arm.at.copy(arm.s > 0 ? this.state.left : this.state.right);
  }

  update(dt: number, t: number) {
    const s = this.state;
    this.group.rotation.y = s.heading;
    this.torso.rotation.x = s.lean + Math.sin(t * 1.4) * 0.006;
    this.torso.scale.z = 1 + Math.sin(t * 1.4) * 0.008;
    this.group.updateWorldMatrix(true, true);

    const look = this.torso.worldToLocal(this.v.copy(s.look)).sub(this.head.position);
    this.yaw = damp(this.yaw, clamp(Math.atan2(look.x, look.z), -0.32, 0.32), 4, dt);
    this.pitch = damp(this.pitch, clamp(-Math.atan2(look.y - 0.1, Math.hypot(look.x, look.z)), -0.45, 0.6), 4, dt);
    this.head.rotation.set(this.pitch + wobble(t * 0.5, 3) * 0.015, this.yaw, wobble(t * 0.4, 5) * 0.03, 'YXZ');

    for (const arm of this.arms) {
      const goal = arm.s > 0 ? s.left : s.right;
      arm.at.x = damp(arm.at.x, goal.x, s.quick, dt); arm.at.y = damp(arm.at.y, goal.y, s.quick, dt); arm.at.z = damp(arm.at.z, goal.z, s.quick, dt);
      const hand = this.torso.worldToLocal(this.a.copy(arm.at));
      const shoulder = this.b.set(arm.s * SHOULDER.x, SHOULDER.y - 0.56, SHOULDER.z);
      const dir = hand.clone().sub(shoulder);
      const reach = clamp(dir.length(), 0.12, UPPER + FORE - 0.004);
      dir.normalize();
      hand.copy(shoulder).addScaledVector(dir, reach);
      const along = (UPPER * UPPER - FORE * FORE + reach * reach) / (2 * reach);
      const out = Math.sqrt(Math.max(UPPER * UPPER - along * along, 0));
      // Elbows fall down and slightly outwards.
      const pole = new Vector3(arm.s * 0.55, -1, -0.35);
      pole.addScaledVector(dir, -pole.dot(dir)).normalize();
      const elbow = shoulder.clone().addScaledVector(dir, along).addScaledVector(pole, out);
      const aim = (o: Group, from: Vector3, to: Vector3) => { o.position.copy(from); o.quaternion.copy(this.q.setFromUnitVectors(Y, from.clone().sub(to).normalize())); };
      aim(arm.upper, shoulder, elbow);
      aim(arm.fore, elbow, hand);
      arm.hand.position.copy(hand);
      arm.hand.quaternion.copy(arm.fore.quaternion);
      arm.hand.rotateX(-0.22 - s.tap[arm.s > 0 ? 0 : 1] * 0.3);
    }
  }
}
