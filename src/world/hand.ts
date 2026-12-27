import { CylinderGeometry, Group, Matrix4, Mesh, Quaternion, Vector3, type PerspectiveCamera } from 'three/webgpu';
import { felt } from './felt';
import { nap } from './fur';
import { damp, lerp, ramp } from './math';
import { blend, capsule, ellipsoid, mesh } from './sdf';

/**
 * A right hand, seen from where its owner is. In bed it is the visitor's: it comes up from below, strokes her cheek up
 * to the ear, and goes away again. At the desk it is his, and does the work. Wrist at the origin, fingers towards -z, palm down.
 */
export class Hand {
  readonly group = new Group();
  private near = 0;
  private from = new Vector3();
  private at = new Vector3();
  private fingers = new Vector3();
  private palm = new Vector3();
  private basis = new Matrix4();
  private turn = new Quaternion();

  constructor(layers: number) {
    const skin = felt('#a87355', { scale: 3.4, contrast: 0.3, fuzz: 0.6, roughness: 0.62 });
    const finger = (x: number, long: number, bend: number) => [
      capsule([x, 0.004, -0.082], [x * 1.1, -bend * 0.35, -0.082 - long * 0.46], 0.0098, 0.009),
      capsule([x * 1.1, -bend * 0.35, -0.082 - long * 0.46], [x * 1.1, -bend * 1.7, -0.082 - long * 0.86], 0.009, 0.0076),
    ];
    const shape = blend(
      0.013,
      ellipsoid([0.001, 0, -0.05], [0.041, 0.0165, 0.052]), capsule([0, 0, 0.05], [0, 0, -0.012], 0.0255, 0.026),
      ...finger(-0.028, 0.066, 0.014), ...finger(-0.0095, 0.075, 0.017), ...finger(0.0095, 0.071, 0.017), ...finger(0.028, 0.055, 0.014),
      capsule([-0.03, -0.004, -0.028], [-0.056, -0.008, -0.062], 0.0125, 0.0105), capsule([-0.056, -0.008, -0.062], [-0.06, -0.012, -0.092], 0.0105, 0.0085),
    );
    const palm = new Mesh(mesh(shape, [-0.085, -0.05, -0.18], [0.06, 0.04, 0.07], 0.0052), skin);
    const sleeve = new CylinderGeometry(0.062, 0.036, 0.95, 26, 24).rotateX(Math.PI / 2).translate(0, 0, 0.505);
    const arm = new Mesh(sleeve, felt('#0b0c0f', { scale: 2.6, contrast: 0.9, fuzz: 1.6 }));
    palm.castShadow = arm.castShadow = palm.receiveShadow = true;
    this.group.add(palm, arm, nap(sleeve, '#101115', { length: 0.0045, density: 420, layers, fuzz: 1.7 }));
    this.group.visible = false;
  }

  /** `cheek` is the side of her face; `wanted` says whether somebody is petting. Returns how close the hand is. */
  update(camera: PerspectiveCamera, cheek: Vector3, wanted: boolean, side: number, dt: number, t: number) {
    this.near = damp(this.near, wanted ? 1 : 0, wanted ? 4.5 : 3, dt);
    this.group.scale.setScalar(1);
    this.group.visible = this.near > 0.02;
    if (!this.group.visible) return this.near;
    // Up along the cheek to behind the ear, and a lighter way back.
    const c = (t * 0.55) % 1, s = c < 0.6 ? c / 0.6 : 1 - (c - 0.6) / 0.4, k = s * s * (3 - 2 * s);
    this.fingers.set(-0.3 - k * 0.12, 0.74, -0.52 - k * 0.1).normalize();
    // Seen from the back, the way one sees one's own hand.
    this.palm.set(-0.62, -0.05, -0.8 + side * 0.12);
    this.palm.addScaledVector(this.fingers, -this.palm.dot(this.fingers)).normalize();
    const z = this.fingers.clone().negate(), y = this.palm.clone().negate(), x = y.clone().cross(z);
    this.turn.setFromRotationMatrix(this.basis.makeBasis(x, y, z));
    this.at.copy(cheek).addScaledVector(this.fingers, -0.108).addScaledVector(this.palm, -0.028 - (c < 0.6 ? 0 : 0.008 * Math.sin(Math.PI * s)));
    this.at.y += -0.022 + k * 0.044;
    this.at.z += 0.012 - k * 0.02;
    this.from.set(0.36, -0.44, -0.55).applyQuaternion(camera.quaternion).add(camera.position);
    this.group.position.lerpVectors(this.from, this.at, this.near);
    this.group.quaternion.copy(this.turn);
    return this.near;
  }

  /**
   * Putting one of the four in order: sets down the lamp, pushes the doors into one, squares up the floors.
   * `u` runs from reaching in to letting go; `place` turns a spot on the model into a spot in the room.
   */
  work(i: number, u: number, camera: PerspectiveCamera, place: (x: number, y: number, z: number, out: Vector3) => Vector3) {
    const near = ramp(u, 0, 0.24) * (1 - ramp(u, 0.8, 1)), k = ramp(u, 0.26, 0.76);
    this.group.visible = near > 0.01;
    if (!this.group.visible) return;
    this.group.scale.setScalar(0.72);
    let tips = 0.105;
    if (i === 1) {
      // The lamp comes in with the hand and is set down; then the fingers open.
      const above = 1 - ramp(u, 0.2, 0.27), open = ramp(u, 0.34, 0.5);
      place(0.375, 0.3 + above * 0.07, 0.2, this.at);
      this.at.x += open * 0.03; this.at.z += open * 0.03;
      this.fingers.set(-0.46, -0.1, -0.88); this.palm.set(-0.8, 0, 0.45); tips = 0.112;
    } else if (i === 2) {
      place(lerp(0.66, 0.24, k), 0.34, 0.1, this.at);
      this.fingers.set(-0.16, -0.1, -0.98); this.palm.set(-1, 0, 0.1);
    } else {
      place(0.235 + (1 - Math.sin(k * Math.PI)) * 0.02, lerp(0.14, 0.72, k), 0.12, this.at);
      this.fingers.set(-0.1, -0.06, -0.99); this.palm.set(-1, 0.02, 0.06);
    }
    this.fingers.normalize();
    this.palm.addScaledVector(this.fingers, -this.palm.dot(this.fingers)).normalize();
    const z = this.fingers.clone().negate(), y = this.palm.clone().negate(), x = y.clone().cross(z);
    this.group.quaternion.setFromRotationMatrix(this.basis.makeBasis(x, y, z));
    this.at.addScaledVector(this.fingers, -tips * 0.72).addScaledVector(this.palm, -0.014);
    this.from.set(0.36, -0.24, -0.2).applyQuaternion(camera.quaternion).add(camera.position);
    this.group.position.lerpVectors(this.from, this.at, near);
  }
}
