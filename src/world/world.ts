import {
  ACESFilmicToneMapping, CanvasTexture, Color, DirectionalLight, HemisphereLight, Mesh, MeshBasicNodeMaterial,
  PCFShadowMap, PerspectiveCamera, PlaneGeometry, PointLight, Raycaster, RenderPipeline, Scene, SpotLight, SRGBColorSpace, Vector2, Vector3, Vector4, WebGPURenderer, type Object3D,
} from 'three/webgpu';
import { Alice } from './alice';
import { uRim, type Node } from './felt';
import { float, interleavedGradientNoise, mix, pass, screenCoordinate, screenUV, texture as textureNode, time, uniform, vec2, vec3, vec4 } from 'three/tsl';
import { bloom } from 'three/examples/jsm/tsl/display/BloomNode.js';
import { smoothstep } from './ease';
import { uCalm, uEvening, uRoll } from './grid';
import { Hand } from './hand';
import { buildLandscape } from './landscape';
import { clamp, damp, glide, lerp, pulse, ramp, rng, smooth, track, wobble } from './math';
import { Problems, uFear } from './problems';
import { buildRoom, COFFEE, DESK, SEAT, type Room } from './room';
import { uDawn, uDay, uGlow, uMoon, uNight, uSkyLow, uSkyTop, uTouch, uWind } from './sky';
import {
  ALICE, CALL, CALM, CEILING, CHAIR, CHAOS, DREAM_Y, EVENING, FLASH, GIANTS, LEAN, LIDS, MOODS, PLAN, POINTER_FROM, PURR, SHADE, SHOTS, SOLVE, SPOTS, TALL_BACK, TALL_X, TO_WINDOW, type Stand,
} from './story';
import { Taha } from './taha';

export interface WorldOptions {
  canvas: HTMLCanvasElement;
  /** What people said about each of the four problems, then everything else that goes round in a head at night. */
  thoughts: string[];
  small: boolean;
  still: boolean;
  forceWebGL?: boolean;
  /** The graphics device went away; the page has to stand on its own. */
  onLost?: () => void;
}

const TIERS = {
  full: { blocks: 760, flakes: 900, mist: 4, post: true, mirror: true, layers: 14, cell: 0.0105, nap: 7, shadow: 2048, dpr: 2 },
  small: { blocks: 420, flakes: 420, mist: 2, post: true, mirror: false, layers: 9, cell: 0.0125, nap: 4, shadow: 1024, dpr: 1.75 },
};

export class World {
  /** Eased position on the story's timeline; the page text follows it too. */
  beat = 0;
  target = 0;
  wind = 0;
  private renderer!: WebGPURenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(36, 1, 0.05, 240);
  private sun = new DirectionalLight('#fff', 1);
  private sky = new HemisphereLight('#7fa6b4', '#1a120c', 0.3);
  private key = new SpotLight('#ffd2a0', 20, 9, 0.5, 0.95, 1.6);
  private monitor = new PointLight('#5fd6c8', 1, 3.4, 1.7);
  private ember = new PointLight('#ff7a36', 0, 3.6, 1.7);
  private pipeline: RenderPipeline | null = null;
  private uLids = uniform(0);
  private uDread = uniform(0);
  private uFlash = uniform(0);
  private land!: ReturnType<typeof buildLandscape>;
  private room!: Room;
  private alice!: Alice;
  private hand!: Hand;
  private taha!: Taha;
  private problems!: Problems;
  private thoughts: { mesh: Mesh; home: Vector3; over: Vector3; big: boolean; seed: number; uSeen: { value: number }; spare: boolean; born: number; off: Vector2 }[] = [];
  /** What the visitor has done to each problem, on top of what scrolling does. */
  private touched = [0, 0, 0, 0];
  private pushed = [false, false, false, false];
  private reached = [0, 0, 0, 0];
  private solving = [0, 0, 0, 0];
  private lifted = [0, 0, 0, 0];
  private sip = { p: -1, wait: 1 };
  private pointer = new Vector2(0, 0);
  private aim = new Vector2(0, 0);
  private hasPointer = false;
  private pressing = false;
  private ray = new Raycaster();
  private velocity = 0;
  private contact = 0;
  private petAmount = 0;
  private typing = 0;
  private yours = 0;
  private teased = false;
  private pixelRatio = 1;
  private v = new Vector3();
  private w = new Vector3();
  private a = new Vector3();
  private tier: (typeof TIERS)['full'];

  constructor(private o: WorldOptions) {
    this.tier = o.small ? TIERS.small : TIERS.full;
  }

  dispose() { this.renderer.dispose(); }

  get backend() {
    return (this.renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'WebGPU' : 'WebGL 2';
  }

  async init(progress: (p: number) => void) {
    const { o, tier: q, scene } = this;
    const r = new WebGPURenderer({ canvas: o.canvas, antialias: !q.post, forceWebGL: o.forceWebGL ?? false, powerPreference: 'high-performance' });
    this.renderer = r;
    await r.init();
    const lost = r.onDeviceLost.bind(r);
    r.onDeviceLost = (info) => { lost(info); o.onLost?.(); };
    r.toneMapping = ACESFilmicToneMapping;
    r.toneMappingExposure = 1.12;
    this.resize();
    r.shadowMap.enabled = true;
    r.shadowMap.type = PCFShadowMap;
    progress(0.12);
    // Building is split into steps so the loading line keeps moving.
    const steps: (() => void)[] = [
      () => { this.land = buildLandscape(scene, q); },
      () => { this.room = buildRoom(q.mirror); scene.add(this.room.group, this.room.lamp); },
      () => { this.alice = new Alice({ layers: q.layers, cell: q.cell }); scene.add(this.alice.group); this.hand = new Hand(q.nap); scene.add(this.hand.group); },
      () => { this.taha = new Taha({ layers: q.nap }); this.taha.group.position.set(SEAT[0], 0, SEAT[2]); scene.add(this.taha.group); this.room.chair.rotation.y = Math.PI; },
      () => { this.problems = new Problems(); scene.add(this.problems.group); },
      () => {
        this.buildThoughts();
      },
    ];
    for (let i = 0; i < steps.length; i++) {
      steps[i]!();
      progress(0.15 + (i / steps.length) * 0.5);
      await new Promise((f) => setTimeout(f));
    }
    this.resize();
    const { sun, sky, key, monitor } = this;
    sun.castShadow = true;
    sun.shadow.mapSize.set(q.shadow, q.shadow);
    Object.assign(sun.shadow.camera, { left: -4.6, right: 4.6, top: 4.4, bottom: -3.4, near: 1, far: 26 });
    sun.shadow.normalBias = 0.022;
    sun.shadow.bias = -0.0004;
    sun.target.position.set(0, 0.9, 0.2);
    key.castShadow = true;
    key.shadow.mapSize.set(q.shadow / 2, q.shadow / 2);
    key.shadow.camera.near = 0.4;
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.02;
    key.shadow.radius = 5;
    monitor.position.set(-0.52, 1.16, -1.32);
    scene.add(sun, sun.target, sky, key, key.target, monitor, this.ember);
    if (q.post) this.buildLens();

    // Compile everything and draw it once up front, so nothing hitches mid-scroll.
    this.pose(0, 0.016, 0, true);
    const culled: Object3D[] = [];
    for (const x of [this.room.group, this.taha.group, this.alice.group, this.hand.group, this.land.group, this.land.dream, this.land.visitor.group, this.problems.group, ...this.thoughts.map((w) => w.mesh)]) x.visible = true;
    sun.shadow.autoUpdate = true;
    scene.traverse((x) => { if (x.frustumCulled) { x.frustumCulled = false; culled.push(x); } });
    await r.compileAsync(scene, this.camera);
    progress(0.92);
    this.render();
    for (const x of culled) x.frustumCulled = true;
    progress(1);
  }

  /** Glow, a vignette that lets the edges fall into the dark, and a little film grain. */
  private buildLens() {
    const shot = pass(this.scene, this.camera, { samples: this.o.small ? 2 : 4 });
    const frame: Node = shot.getTextureNode('output');
    const glow = bloom(frame, 0.55, 0.62, 0.82);
    glow.setResolutionScale(this.o.small ? 0.35 : 0.5);
    const p: Node = screenUV.sub(vec2(0.54, 0.5)).mul(vec2(1.12, 1.0));
    const edge = smoothstep(float(0.98), float(0.24), p.length());
    const lit: Node = frame.rgb.add((glow as Node).rgb);
    // Shadows lean teal, highlights stay warm.
    const luma = lit.dot(vec3(0.21, 0.72, 0.07));
    const graded = lit.mul(mix(vec3(0.86, 1.03, 1.05), vec3(1.05, 1, 0.94), luma.mul(2.4).clamp(0, 1)));
    const grain = interleavedGradientNoise(screenCoordinate.add(time.mul(60).floor().mul(5.6))).sub(0.5).mul(0.02);
    // Eyelids: two soft curves that meet a little below the middle.
    const eye: Node = screenUV.sub(vec2(0.5, 0.54)), gap: Node = (this.uLids as Node).oneMinus().mul(1.25);
    const lids = smoothstep(gap, gap.sub(0.22), eye.y.abs().mul(2).add(eye.x.mul(eye.x).mul(0.9)).add((this.uLids as Node).mul(0.24)));
    const warm: Node = this.uFlash;
    this.pipeline = new RenderPipeline(this.renderer, vec4(mix(graded.mul(edge.mul(0.82).add(0.18)).add(grain.mul(luma.add(0.12).clamp(0, 0.6))).max(0).mul(lids).add(vec3(0.14, 0, 0.005).mul(edge.oneMinus()).mul(this.uDread).mul(lids)), vec3(1.0, 0.6, 0.29).mul(edge.mul(0.5).add(0.5)), warm), 1));
  }

  /** Phrases that hang in the dark. No paper, no frame: just words that will not leave. */
  private buildThoughts() {
    const rand = rng(12), words = this.o.thoughts;
    const spots = [...words, ...words.slice(4), ...words.slice(4)];
    spots.forEach((text, i) => {
      const c = document.createElement('canvas'), g = c.getContext('2d')!, big = i < 4;
      const font = `${big ? 700 : 560} 92px "Handjet Variable", sans-serif`;
      g.font = font;
      c.width = Math.ceil(g.measureText(text).width) + 24; c.height = 118;
      g.font = font; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(text, 12, 62);
      const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4;
      // The four that matter are never hidden behind anything.
      const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, depthTest: !big });
      const tone = big ? vec3(1, 0.52, 0.2) : i % 5 === 0 ? vec3(0.95, 0.2, 0.16) : vec3(0.62, 0.74, 0.9);
      m.colorNode = tone.mul(big ? 1.5 : 0.8);
      const uSeen = uniform(0);
      m.opacityNode = textureNode(t).a.mul(uSeen);
      const h = big ? 0.95 : 0.42 + rand() * 0.42;
      const mesh = new Mesh(new PlaneGeometry((h * c.width) / c.height, h), m);
      mesh.renderOrder = 5;
      const near = GIANTS[i]?.[0], a = rand() * Math.PI * 2, r = 2.2 + rand() * 3.8;
      const home = near ? new Vector3(near[0] + [-0.6, -1.5, -1.8, 0.4][i]!, DREAM_Y + [1.7, 5.6, 4.2, 8.6][i]!, near[2] + 1.2) : new Vector3(0.6 + (rand() - 0.35) * 9, DREAM_Y - 1.8 + rand() * 6, -5 - rand() * 40);
      const over = new Vector3(1.2 + Math.cos(a) * r, DREAM_Y + 3.6 + rand() * 3.4, -32 + Math.sin(a) * r * 0.7);
      this.thoughts.push({ mesh, home, over, big, seed: rand() * 9, uSeen, spare: i >= words.length, born: 0, off: new Vector2() });
      this.scene.add(mesh);
    });
  }

  resize() {
    // The canvas is as tall as the largest viewport, so a hiding address bar never changes it.
    const w = this.o.canvas.clientWidth || innerWidth, h = this.o.canvas.clientHeight || innerHeight;
    if (w === this.width && h === this.height && this.placed) return;
    this.placed = !!this.land;
    const max = Math.min(devicePixelRatio, this.tier.dpr);
    this.pixelRatio = this.width === 1 ? max : Math.min(this.pixelRatio, max);
    this.width = w;
    this.height = h;
    this.applySize();
    this.camera.aspect = w / h;
    const last = this.land?.visitor;
    if (last) last.group.position.set(w / h < 0.9 ? 1.0 : 3.5, (w / h < 0.9 ? 2.9 : 1.3) - last.top, -14);
  }
  private placed = false;
  private width = 1;
  private height = 1;
  private applySize() {
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(this.width, this.height, false);
  }

  setPointer(x: number, y: number, pressing = this.pressing) {
    this.pointer.set((x / this.width) * 2 - 1, 1 - (y / this.height) * 2);
    this.hasPointer = true;
    this.pressing = pressing;
  }
  releasePointer(leave: boolean) {
    this.pressing = false;
    if (leave) this.hasPointer = false;
  }
  /** What a click landed on, after doing what that thing does. */
  tap(): 'window' | 'problem' | 'thought' | null {
    if (this.overWindow()) { this.light(); return 'window'; }
    const i = this.overProblem();
    if (i >= 0 && this.solving[i]! < 0.5) { this.solve(i); return 'problem'; }
    return this.split() ? 'thought' : null;
  }
  /** Sets one of the four right without waiting for the scroll. */
  solve(i: number) { this.pushed[i] = true; if (this.o.still) this.touched[i] = 1; }
  /** 0 … 1 for each of the four. */
  solved(i: number) { return this.solving[i]!; }
  /** Lights the last window. */
  light() { this.yours = 1; if (this.o.still) this.land.visitor.uYours.value = 1; }
  /** The window stirs while somebody is about to press the button that belongs to it. */
  tease(on: boolean) { this.teased = on; }
  /** What the pointer is over, so the page can pick a cursor. In bed the visitor's hand takes its place. */
  hover(): 'hand' | 'alice' | 'window' | 'problem' | 'thought' | null {
    if (!this.hasPointer) return null;
    if (this.overAlice()) return this.beat < 4.43 ? 'hand' : 'alice';
    if (this.overWindow()) return 'window';
    const i = this.overProblem();
    if (i >= 0) return this.solving[i]! < 0.5 ? 'problem' : null;
    return this.overThought() ? 'thought' : null;
  }
  /** How many of the problems are solved. */
  get done() { return this.solving.filter((v) => v > 0.8).length; }
  /** What will not leave him alone until it is dealt with. */
  get nag(): 'phone' | 'mail' | null { const b = this.beat; return b > 5.62 && b < 6.55 && this.solving[0]! < 0.5 ? 'phone' : b > 6.66 && b < 7.55 && this.solving[1]! < 0.5 ? 'mail' : null; }
  /** How far the visitor or the scroll has got with one of the four, before it is done. */
  started(i: number) { return this.reached[i]! > 0.02; }
  /** His hands are moving. */
  get busy() { return this.typing > 0.12 && this.beat > 5.5 && this.beat < 9.5; }
  /** 0 … 1: how loud it is in his head, and how close the purring is. */
  get chaos() { return track(CHAOS, this.beat); }
  get purring() { return Math.max(track(PURR, this.beat), this.petAmount); }
  private hits(o: Object3D) {
    this.ray.setFromCamera(this.pointer, this.camera);
    return this.ray.intersectObject(o, false)[0];
  }
  private overAlice() { return this.beat > 3.9 && this.beat < 11.3 && this.alice.group.visible && !!this.hits(this.alice.hit); }
  /** The problem under the pointer, while its own chapter is on. */
  private overProblem() {
    const i = Math.round(this.beat) - 6;
    return this.hasPointer && i >= 0 && i < 4 && Math.abs(this.beat - i - 6) < 0.42 && this.hits(this.problems.all[i]!.hit!) ? i : -1;
  }
  private overThought() {
    if (!this.hasPointer || this.beat < 1.6 || this.beat > 3.4) return undefined;
    return this.thoughts.find(({ mesh, uSeen }) => mesh.visible && uSeen.value > 0.25 && !!this.hits(mesh));
  }
  /** Pushing a thought away only ever gives you two more. */
  private split() {
    const from = this.overThought();
    if (!from) return false;
    const next = this.thoughts.filter((w) => w.spare && !w.born).slice(0, 2);
    next.forEach((w, n) => {
      w.born = performance.now();
      const side = n ? 1 : -1;
      w.home.copy(from.mesh.position).add(this.a.set(side * 0.9, 0.55 - n * 0.9, 0.5).applyQuaternion(this.camera.quaternion));
      w.over.copy(w.home).lerp(from.over, 0.5);
      w.off.set(-side * 0.8, 0);
    });
    from.off.y += 0.9;
    return true;
  }
  private overWindow() { return this.beat > 11.72 && this.hasPointer && !!this.hits(this.land.visitor.hit); }

  /** Moves straight to a point of the story. */
  jump(beat: number) {
    this.beat = this.target = beat;
    this.velocity = 0;
    this.pose(beat, 0.016, this.o.still ? 3 : performance.now() / 1000, true);
  }

  /** `resting` frames are deliberately slower, so they say nothing about the device. */
  update(dt: number, t: number, resting = false) {
    // Critically damped follow: starts and stops softly, never overshoots.
    const k = 7.5, x = this.beat - this.target, a = (this.velocity + k * x) * dt, e = Math.exp(-k * dt);
    this.velocity = (this.velocity - k * a) * e;
    this.beat = this.target + (x + a) * e;
    if (Math.abs(this.beat - this.target) < 1e-5) this.beat = this.target;
    this.pose(this.beat, dt, t, false);
    this.render();
    if (!resting) this.adapt(dt);
  }

  render() {
    if (this.pipeline) this.pipeline.render();
    else this.renderer.render(this.scene, this.camera);
  }

  /**
   * Trades resolution for smoothness, but only when that is what helps. Frames are judged by the median of a short
   * window; if a lower resolution did not make them faster the processor is the limit, so sharpness is given back.
   */
  private adapt(dt: number) {
    if (dt > 0.09) return;
    this.window.push(dt);
    if (this.window.length < 45) return;
    const median = this.window.sort((a, b) => a - b)[22]!;
    this.window.length = 0;
    this.refresh = Math.min(this.refresh, median);
    if (this.rest > 0) { this.rest--; return; }
    const max = Math.min(devicePixelRatio, this.tier.dpr);
    if (this.before) {
      const helped = median < this.before.median * 0.9;
      if (!helped) { this.setRatio(this.before.ratio); this.rest = 60; }
      this.before = null;
      this.calm = 0;
      if (!helped) return;
    }
    if (median > Math.max(this.refresh * 1.35, 0.0185) && this.pixelRatio > 0.7) {
      this.before = { median, ratio: this.pixelRatio };
      this.setRatio(Math.max(0.7, this.pixelRatio * 0.78));
      this.patience *= 1.6;
      this.calm = 0;
    } else if (median < this.refresh * 1.15 && this.pixelRatio < max - 0.01 && ++this.calm > this.patience) {
      this.setRatio(Math.min(max, this.pixelRatio * 1.15));
      this.calm = 0;
    } else if (median >= this.refresh * 1.15) this.calm = 0;
  }
  private window: number[] = [];
  private refresh = 1;
  private rest = 2;
  private calm = 0;
  private patience = 8;
  private before: { median: number; ratio: number } | null = null;
  private setRatio(r: number) {
    if (Math.abs(r - this.pixelRatio) < 0.005) return;
    this.pixelRatio = r;
    this.applySize();
  }

  /** Leaves out whatever the camera cannot see in this part of the story. It always looks towards the mountain. */
  private cull(b: number) {
    const dream = isDream(b);
    const inside = !dream && b >= SHOTS[1]!.from && b < POINTER_FROM;
    this.room.group.visible = this.alice.group.visible = inside;
    if (!inside) this.hand.group.visible = false;
    this.taha.group.visible = inside && atDesk(b);
    this.problems.group.visible = dream || (inside && b >= SHOTS[4]!.from);
    this.land.group.visible = !dream;
    this.land.dream.visible = dream;
    this.land.visitor.group.visible = b < 0.62 || b > POINTER_FROM - 0.05;
    // Never add or remove lights here: that would rebuild every shader.
    this.sun.shadow.autoUpdate = inside;
  }

  private pose(b: number, dt: number, t: number, snap: boolean) {
    this.poseCity(b, dt);
    this.poseWeather(b, t);
    this.poseCamera(b, dt, t);
    this.cull(b);
    this.poseAlice(b, dt, t, snap);
    this.poseProblems(b, dt, t);
    this.poseTaha(b, dt, t, snap);
    this.poseThoughts(b, dt, t);
  }

  private poseCity(b: number, dt: number) {
    SOLVE.forEach((k, i) => {
      // Going back up the page puts everything back the way it was.
      if (b < i + 5.5) this.pushed[i] = false;
      this.touched[i] = this.pushed[i] ? Math.min(1, this.touched[i]! + dt / (i ? 3 : 1.7)) : 0;
      const u = (this.reached[i] = Math.max(track(k, b), this.touched[i]!));
      // From the second one on it takes a hand to get there first.
      this.solving[i] = i ? smooth((u - 0.27) / 0.5) : smooth(u);
    });
    const calm = CALM.map((k, i) => (b > 5.5 && b < 10.5 ? Math.max(track(k, b), smooth(this.solving[i]! * 1.2 - 0.2)) : track(k, b)));
    // The visitor's light wanders by itself until somebody takes it.
    const lamp = uTouch.value as Vector3, out = b < 0.6 || b > POINTER_FROM ? 1 : 0, t = performance.now() / 1000;
    lamp.x = damp(lamp.x, this.hasPointer ? (this.pointer.x + 1) / 2 : 0.66 + Math.sin(t * 0.31) * 0.24, 7, dt);
    lamp.y = damp(lamp.y, this.hasPointer ? (1 - this.pointer.y) / 2 : 0.74 + Math.sin(t * 0.47 + 1) * 0.1, 7, dt);
    lamp.z = damp(lamp.z, out && !this.o.still ? 1 : 0, 5, dt);
    (uCalm.value as Vector4).set(calm[0]!, calm[1]!, calm[2]!, calm[3]!);
    uEvening.value = track(EVENING, b);
    uRoll.value = ((uRoll.value as number) + dt * calm[0]! * 2.6) % 310;
    this.room.uPlan.value = track(PLAN, b);
    this.room.uCall.value = track(CALL, b);
    this.land.dream.position.set(0, DREAM_Y + track(CEILING, b), 15);
    const last = this.land.visitor;
    last.uYours.value = damp(last.uYours.value as number, b > POINTER_FROM ? this.yours : 0, 3, dt);
    last.uTease.value = damp(last.uTease.value as number, this.teased || this.overWindow() ? 1 : 0, 6, dt);
  }

  private poseWeather(b: number, t: number) {
    let i = 0;
    while (i < MOODS.length - 2 && MOODS[i + 1]!.at <= b) i++;
    const p = MOODS[i]!, q = MOODS[i + 1]!, k = smooth((b - p.at) / (q.at - p.at));
    const mixColor = (out: Color, x: string, y: string) => out.set(x).lerp(tmpColor.set(y), k);
    const n = (key: 'power' | 'ambient' | 'lamp' | 'bed' | 'screen' | 'night' | 'glow' | 'wind' | 'flakes' | 'disc' | 'day' | 'dawn') => lerp(p[key], q[key], k);
    const at = (c: number) => lerp(p.key[c]!, q.key[c]!, k);
    mixColor(this.sun.color, p.moon, q.moon);
    this.sun.intensity = n('power');
    this.sun.position.set(-4.6, 5.2, -6.4).multiplyScalar(1.35).add(this.sun.target.position);
    mixColor(uSkyTop.value as Color, p.top, q.top);
    mixColor(uSkyLow.value as Color, p.low, q.low);
    this.sky.intensity = n('ambient');
    this.sky.color.copy(this.sun.color).lerp(TEAL, 0.5);
    mixColor(this.key.color, p.tint, q.tint);
    this.key.position.set(at(0), at(1), at(2));
    this.key.target.position.set(at(3), at(4), at(5));
    this.key.intensity = at(6);
    this.key.angle = at(7);
    this.monitor.intensity = n('screen') * 1.7 * (1 + (this.o.still ? 0 : wobble(t * 2.2, 6) * 0.03));
    (uRim.value as Color).copy(TEAL).lerp(this.sun.color, 0.5).multiplyScalar(0.5);
    uNight.value = n('night');
    uGlow.value = n('glow');
    uMoon.value = n('disc');
    uDay.value = n('day');
    uDawn.value = n('dawn');
    uWind.value = this.wind = n('wind');
    if (this.wind > 0.8) this.wind += Math.max(0, wobble(t * 0.8, 4)) * 0.35;
    this.land.uFlakes.value = n('flakes');

    // A phone that will not stop: two soft flashes, a pause, and again. Never faster than twice a second.
    const chaos = this.chaos, c = this.o.still ? 0.25 : t % 2.4;
    const flash = c < 1 ? Math.sin(c * Math.PI * 2) ** 2 : 0;
    const dream = isDream(b);
    uFear.value = dream ? 1 : 0;
    this.uDread.value = dream ? ramp(b, 2.6, 3.4) * (0.35 + 0.65 * (this.o.still ? 0.5 : Math.sin(t * 5.2) ** 4)) : 0;
    this.uLids.value = track(LIDS, b);
    this.uFlash.value = track(FLASH, b);
    if (dream) {
      const eye = this.camera.position;
      this.ember.color.set(b > 2.7 && t % 4.8 > 2.4 ? '#ff3a28' : '#5fa4ff');
      this.ember.position.set(eye.x + 1.5, eye.y + 1.6, eye.z - 3.5);
      this.ember.distance = 40; this.ember.decay = 1.1;
      this.ember.intensity = 2.5 + flash * 13 * (0.4 + chaos);
    } else this.ember.intensity = 0;
    this.room.lamp.intensity = n('lamp') * 1.5;
    this.room.lampGlow.emissive.set('#ff9a45').multiplyScalar(n('lamp') * 0.42);
    this.room.bedLamp.intensity = n('bed') * 1.1;
    this.room.bedLampGlow.emissive.set('#ff9a45').multiplyScalar(n('bed') * 0.55);
    this.room.uPhone.value = b < 1.45 ? ramp(b, 1.3, 1.36) * flash : 0;
    this.room.uScreen.value = Math.min(n('screen'), 1.15);
    this.room.uSteam.value = atDesk(b) ? 0.8 * (1 - ramp(b, 8.6, 9.4)) : 0;
  }

  private poseCamera(b: number, dt: number, t: number) {
    let shot = 0;
    while (shot < SHOTS.length - 1 && b >= SHOTS[shot + 1]!.from) shot++;
    const c = glide(SHOTS[shot]!.keys, b, cam);
    // Into the one lit window, and at the end out of it again. Where it is depends on the shape of the screen.
    const into = shot === 0 || shot === SHOTS.length - 1 ? track(TO_WINDOW, b) : 0;
    if (into > 0) {
      const at = this.land.visitor.hit.getWorldPosition(this.a), k = into ** 1.6;
      [at.x, at.y + 0.02, at.z + 0.72, at.x, at.y, at.z, 32].forEach((v, i) => { c[i] = lerp(c[i]!, v, i < 3 ? k : Math.min(1, k * 1.5)); });
    }
    const cameraNow = this.camera, still = this.o.still;
    this.aim.x = damp(this.aim.x, this.hasPointer && !still ? this.pointer.x : 0, 3.2, dt);
    this.aim.y = damp(this.aim.y, this.hasPointer && !still ? this.pointer.y : 0, 3.2, dt);
    const near = shot >= 3 && shot <= 4 ? 0.5 : 1;
    // Breath in bed, unease in the dream.
    const chaos = this.chaos, breath = still ? 0 : Math.sin(t * (shot === 2 ? 2.6 : 1.1)) * (shot === 1 || shot === 3 || shot === 5 ? 0.006 : 0.003);
    const shake = still ? 0 : chaos * chaos * 0.1;
    cameraNow.position.set(c[0]! + this.aim.x * 0.09 * near + wobble(t * 5, 1) * shake, c[1]! + this.aim.y * 0.05 * near + wobble(t * 6, 2) * shake + breath, c[2]!);
    const aspect = cameraNow.aspect, tall = clamp((1.46 - aspect) / 0.12), narrow = clamp((1.15 - aspect) / 0.6);
    this.v.set(c[3]! + track(TALL_X, b) * narrow, c[4]!, c[5]!);
    if (narrow > 0) cameraNow.position.addScaledVector(this.w.copy(cameraNow.position).sub(this.v).normalize(), track(TALL_BACK, b) * narrow);
    cameraNow.lookAt(this.v);
    if (shot === 2 && !still) cameraNow.rotateZ(wobble(t * 0.45, 3) * 0.05 + Math.sin(b * 5) * 0.09 * chaos);

    const base = Math.tan(((c[6]! / 2) * Math.PI) / 180);
    // On narrow screens open the lens until the same width of the scene stays in view.
    const half = aspect < 1.25 ? base * lerp(1, 1.02 / aspect, clamp((1.25 - aspect) / 0.35)) : base;
    cameraNow.fov = (Math.atan(half) * 360) / Math.PI;
    const inside = track(SHADE, b);
    const w = this.width, h = this.height;
        const sx = -(shot === 4 ? 0.165 : 0.135) * inside * (1 - tall), sy = lerp(0, 0.17, tall) * lerp(0.35, 1, inside);
    cameraNow.setViewOffset(w, h, sx * w, sy * h, w, h);
    cameraNow.updateMatrixWorld();
  }

  private poseAlice(b: number, dt: number, t: number, snap: boolean) {
    const s = this.alice.state;
    let i = 0;
    while (i < ALICE.length - 1 && ALICE[i + 1]!.at <= b) i++;
    const cue = ALICE[i]!;
    s.position.set(cue.p[0], cue.p[1], cue.p[2]);
    s.heading = cue.h;
    s.asleep = cue.asleep;
    this.alice.uBright.value = atDesk(b) ? lerp(0.42, 0.8, ramp(b, 9.45, 9.8)) : 1;

    if (b > 4.2 && b < 4.5) this.petUntil = 0;
    const stroking = !this.o.still && ((this.hasPointer && this.overAlice()) || performance.now() < this.petUntil);
    this.petAmount = damp(this.petAmount, stroking ? 1 : 0, stroking ? 5 : 1.6, dt);
    // In bed nothing happens until the hand has really arrived.
    const inBed = b > 3.9 && b < 4.38;
    s.petted = this.petAmount * (inBed ? this.contact ** 3 : 1);
    s.side = damp(s.side, stroking && this.hasPointer && this.overAlice() ? clamp((this.pointer.x - 0.32) * 5, -1, 1) : 0.25, 4, dt);

    this.ray.setFromCamera(this.pointer, this.camera);
    const depth = this.camera.position.distanceTo(s.position) * 0.72;
    // Awake on the sill she has the snow to look at.
    if (atDesk(b)) s.look.set(4, 0.6, -14); else s.look.copy(this.hasPointer && b > 4.5 ? this.ray.ray.at(depth, this.w) : this.camera.position);
    this.alice.update(snap ? 10 : dt, t);
    if (!atDesk(b)) this.contact = this.hand.update(this.camera, this.alice.cheek(this.a), stroking && inBed, s.side, snap ? 10 : dt, t);
  }

  private poseTaha(b: number, dt: number, t: number, snap: boolean) {
    const s = this.taha.state, still = this.o.still;
    // One key after the other, never quite in step, now and then a pause.
    const stroke = (o: number) => { const n = t * 4.6 + o, f = n % 1, k = Math.floor(n); return still || wobble(k * 0.37, o) < -0.35 ? 0 : Math.sin(Math.min(f / 0.5, 1) * Math.PI); };
    const reach = (o: number) => (still ? 0 : wobble(Math.floor(t * 2.3 + o) * 1.7, o) * 0.028);
    s.tap[0] = stroke(0.3); s.tap[1] = stroke(5.8);
    s.left.set(-0.52 + reach(1), DESK.y + 0.062 - s.tap[0] * 0.006, -1.03 + reach(7) * 0.4);
    s.right.set(-0.32 + reach(4), DESK.y + 0.062 - s.tap[1] * 0.006, -1.02 + reach(9) * 0.4);
    s.lean = 0.12;
    s.heading = Math.PI;
    s.look.set(-0.6, 1.12, -1.6);
    s.quick = 7;

    // Work happens at the reader's pace: the faster they scroll, the busier the hands.
    this.typing = damp(this.typing, clamp(Math.abs(this.velocity) * 2.4, 0, 1), 5, dt);
    // Whatever is being put right, he turns to look at it.
    const i = clamp(Math.round(b) - 6, 0, 3), spot = SPOTS[i]!;
    const look = pulse(b, i + 5.84, i + 6.36, 0.1) * 0.85;
    if (look > 0) s.look.lerp(this.v.set(spot[0], spot[1] + 0.12, spot[2]), look);

    // Coffee, now and then. A sip that has begun is always finished, and the mug is only ever where his hand is.
    const sip = this.sip, may = b > 4.5 && b < 5.5 && !still;
    if (snap) sip.p = -1;
    if (sip.p >= 0) { sip.p += (dt / 5.4) * (may ? 1 : 2); if (sip.p >= 1) { sip.p = -1; sip.wait = 4.5; } }
    else if (may && (sip.wait -= dt) <= 0) sip.p = 0;
    else if (!may) sip.wait = 0.5;
    const p = sip.p, up = p < 0 ? 0 : ramp(p, 0.23, 0.44) * (1 - ramp(p, 0.6, 0.8));
    if (p >= 0) {
      const mine = ramp(p, 0, 0.15) * (1 - ramp(p, 0.87, 1)), around = Math.sin(ramp(p, 0, 0.15) * Math.PI) + Math.sin(ramp(p, 0.87, 1) * Math.PI);
      // His fingers go to the handle, coming round the outside of the mug; the wrist is wherever that puts it.
      this.v.set(COFFEE[0], COFFEE[1], COFFEE[2]).lerp(LIPS, up).add(HANDLE);
      this.v.x += around * 0.075; this.v.y += around * 0.04 + Math.sin(up * Math.PI) * 0.03;
      this.v.sub(this.taha.fingers(this.w)).add(this.taha.wrist(this.w));
      s.right.lerp(this.v, mine);
      s.tap[1] *= 1 - mine;
      s.quick = 15;
      s.look.lerp(this.w.set(-0.4, 2.2, -5), ramp(p, 0.4, 0.49) * (1 - ramp(p, 0.54, 0.62)) * 0.8);
    }
    const chair = this.room.chair, empty = !atDesk(b);
    chair.position.set(empty ? CHAIR.x : SEAT[0], 0, empty ? CHAIR.z : SEAT[2]);
    chair.rotation.y = empty ? CHAIR.turn : Math.PI;
    if (snap) this.taha.settle();
    this.taha.update(snap ? 10 : dt, t);

    const mug = this.room.mug, held = p < 0 ? 0 : ramp(p, 0.18, 0.22) * (1 - ramp(p, 0.83, 0.87));
    mug.position.set(COFFEE[0], COFFEE[1], COFFEE[2]);
    if (held > 0) mug.position.lerp(this.taha.fingers(this.v).sub(HANDLE), held);
    mug.rotation.x = p < 0 ? 0 : ramp(p, 0.42, 0.49) * (1 - ramp(p, 0.54, 0.61)) * 0.5;
    this.room.steam.position.set(mug.position.x, mug.position.y + 0.1, mug.position.z);
    this.room.steam.rotation.y = Math.atan2(this.camera.position.x - mug.position.x, this.camera.position.z - mug.position.z);
  }

  /** Giants in his head, small things on his desk: the same four objects, somewhere else. */
  private poseProblems(b: number, dt: number, t: number) {
    if (!this.problems.group.visible) return;
    const dream = isDream(b), lean = track(LEAN, b), over = dream ? -1 : this.overProblem();
    this.problems.all.forEach(({ group }, i) => {
      const [from, to]: [Stand, Stand] = dream ? GIANTS[i]! : [SPOTS[i]!, SPOTS[i]!], k = smooth(clamp(lean * 1.3 - i * 0.08));
      const at = (c: number) => lerp(from[c]!, to[c]!, k);
      // The one being looked at turns a little with the pointer and answers when it is touched.
      const mine = dream ? 0 : clamp(1 - Math.abs(b - i - 6) * 2.2), lift = (this.lifted[i] = damp(this.lifted[i]!, over === i && this.solving[i]! < 0.5 ? 1 : 0, 9, dt));
      group.position.set(at(0), at(1) + lift * 0.012, at(2));
      group.rotation.set(at(3), at(4) + this.aim.x * 0.45 * mine, at(5));
      if (dream && !this.o.still) { group.rotation.z += wobble(t * 0.7, i) * 0.035 * (1 + lean); group.position.y += wobble(t * 0.5, i + 3) * 0.16; }
      group.scale.setScalar(at(6) * (1 + lift * 0.035));
    });
    // His hand, for the three he has to reach in for.
    const mine = Math.round(b) - 6, u = this.reached[mine] ?? 0;
    if (!dream && mine > 0 && mine < 4 && u > 0 && u < 1 && Math.abs(b - mine - 6) < 0.46) {
      const model = this.problems.all[mine]!.group;
      model.updateMatrixWorld(true);
      this.hand.work(mine, u, this.camera, (x, y, z, out) => model.localToWorld(out.set(x, y, z)));
    } else if (atDesk(b)) this.hand.group.visible = false;
    this.problems.update(dream ? NOTHING : this.solving, dream ? NOTHING : this.reached, this.o.still ? 0.7 : t);
  }

  private poseThoughts(b: number, dt: number, t: number) {
    const dream = isDream(b), lean = track(LEAN, b), eye = this.camera.position, tan = Math.tan((this.camera.fov * Math.PI) / 360);
    this.thoughts.forEach((w, i) => {
      const { mesh, home, over, big, seed, uSeen, off } = w;
      if (!dream) w.born = 0;
      mesh.visible = dream && (!w.spare || w.born > 0);
      if (!mesh.visible) { off.set(0, 0); return; }
      const drift = this.o.still ? 0 : 1;
      if (big) {
        // The four that come back in the morning each keep a line of their own, so they can be read.
        const [x, y] = LINES[i]!;
        over.set(x * 11 * tan, y * 11 * tan, -11).applyQuaternion(this.camera.quaternion).add(eye);
      }
      mesh.position.lerpVectors(home, over, smooth(clamp(lean * 1.5 - (i % 5) * 0.1)));
      mesh.position.x += wobble(t * 0.35, seed) * 0.4 * drift;
      mesh.position.y += wobble(t * 0.3, seed + 4) * 0.3 * drift;
      const far = mesh.position.distanceTo(eye);
      // They give way to the pointer, and come back as soon as it has passed.
      if (this.hasPointer && drift) {
        this.v.copy(mesh.position).project(this.camera);
        const dx = (this.v.x - this.pointer.x) * this.camera.aspect, dy = this.v.y - this.pointer.y, d = Math.hypot(dx, dy) || 1, push = clamp(1 - d / 0.5) ** 2 * far * tan * 0.75;
        off.x = damp(off.x, (dx / d) * push, 6, dt); off.y = damp(off.y, (dy / d) * push, 6, dt);
      } else { off.x = damp(off.x, 0, 3, dt); off.y = damp(off.y, 0, 3, dt); }
      mesh.position.add(this.v.set(off.x, off.y, 0).applyQuaternion(this.camera.quaternion));
      mesh.quaternion.copy(this.camera.quaternion);
      // Never across the text on the left.
      const half = (mesh.geometry as PlaneGeometry).parameters.width / 2 / (far * tan * this.camera.aspect), left = this.v.copy(mesh.position).project(this.camera).x - half;
      const clear = this.camera.aspect < 1.2 ? 1 : ramp(left, -0.36, -0.22);
      const shown = w.spare ? clamp((performance.now() - w.born) / 350) : ramp(b, big ? 1.55 : 1.6 + (i % 7) * 0.12, big ? 1.8 : 1.9 + (i % 7) * 0.12);
      if (w.spare) mesh.scale.setScalar(0.4 + 0.6 * smooth(shown));
      uSeen.value = clamp((far - 1.6) / 1.4) * clamp((big ? 30 : 21) - far, 0, 6) / 6 * shown * clear * (big ? 1 : 0.5 + 0.2 * lean);
    });
  }

  /** Strokes Alice for a moment, for people who press the button instead of finding her. */
  pet() { this.petUntil = performance.now() + 5200; }
  private petUntil = 0;
}

const cam: number[] = [], NOTHING = [0, 0, 0, 0];
const isDream = (b: number) => b >= SHOTS[2]!.from && b < SHOTS[3]!.from, atDesk = (b: number) => b >= SHOTS[4]!.from && b < SHOTS[5]!.from;
/** Where the four big thoughts hang at the end, in half-screen heights from the middle of the picture. */
const LINES = [[-0.3, 0.76], [0.3, 0.5], [-0.28, 0.24], [0.25, -0.02]] as const;
/** The mug at his mouth, and his hand on its handle. */
const LIPS = new Vector3(-0.355, 1.098, -0.845), HANDLE = new Vector3(0.066, 0.056, 0.004);
const tmpColor = new Color();
const TEAL = new Color('#4fa7a2');
