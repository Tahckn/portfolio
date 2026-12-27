import {
  ACESFilmicToneMapping, CanvasTexture, Color, DirectionalLight, HemisphereLight, Mesh, MeshBasicNodeMaterial,
  PCFShadowMap, PerspectiveCamera, PlaneGeometry, PointLight, Raycaster, RenderPipeline, Scene, SpotLight, SRGBColorSpace, Vector2, Vector3, Vector4, WebGPURenderer, type Object3D,
} from 'three/webgpu';
import { Alice } from './alice';
import { uRim, type Node } from './felt';
import { float, interleavedGradientNoise, mix, pass, screenCoordinate, screenUV, texture as textureNode, time, uniform, vec2, vec3, vec4 } from 'three/tsl';
import { bloom } from 'three/examples/jsm/tsl/display/BloomNode.js';
import { smoothstep } from './ease';
import { uCalm, uEvening, uRoll, type P3 } from './grid';
import { buildLandscape } from './landscape';
import { clamp, damp, glide, lerp, pulse, ramp, rng, smooth, track, wobble } from './math';
import { Problems, uFear } from './problems';
import { buildRoom, COFFEE, DESK, SEAT, type Room } from './room';
import { uDawn, uDay, uGlow, uMoon, uNight, uSkyLow, uSkyTop, uWind } from './sky';
import {
  ALICE, arriving, BENCH, CALL, CALM, CEILING, CHAIR, CHAOS, DRAWN, DREAM_Y, EVENING, frame, GIANTS, HELD, LEAN, LIDS, MOODS, onScreen, PLAN, POINTER_FROM, PURR, ROW, SHADE, SHOTS, SOLVE, STRANDS,
  TALL_BACK, TALL_X, valley, WINDOW_OPEN, type Stand,
} from './story';
import { Taha } from './taha';
import { sample, Thread, type Shape } from './thread';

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
  full: { blocks: 760, flakes: 900, mist: 4, post: true, mirror: true, layers: 14, cell: 0.0105, thread: 2800, line: 900, nap: 7, shadow: 2048, dpr: 2 },
  small: { blocks: 420, flakes: 420, mist: 2, post: true, mirror: false, layers: 9, cell: 0.0125, thread: 1800, line: 600, nap: 4, shadow: 1024, dpr: 1.75 },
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
  private land!: ReturnType<typeof buildLandscape>;
  private room!: Room;
  private alice!: Alice;
  private taha!: Taha;
  private problems!: Problems;
  private thoughts: { mesh: Mesh; home: Vector3; over: Vector3; big: boolean; seed: number; uSeen: { value: number } }[] = [];
  /** Winds through the nightmare; on the desk it joins the four problems up. */
  private knot!: Thread;
  /** The line from the mountain: it opens the story, and at the end the visitor holds it. */
  private line!: Thread;
  private shapes: Shape[] = [];
  private pointer = new Vector2(0, 0);
  private aim = new Vector2(0, 0);
  private hasPointer = false;
  private pressing = false;
  private ray = new Raycaster();
  private velocity = 0;
  private aliceAt = new Vector3();
  private petAmount = 0;
  private typing = 0;
  private yours = 0;
  private teased = false;
  private intro = 1;
  private tip = new Vector3();
  private tipReady = false;
  private pixelRatio = 1;
  private v = new Vector3();
  private w = new Vector3();
  private a = new Vector3();
  private tier: (typeof TIERS)['full'];

  constructor(private o: WorldOptions) {
    this.tier = o.small ? TIERS.small : TIERS.full;
  }

  dispose() { this.renderer.dispose(); }

  /** Lets the line run out from the summit when the page opens. */
  unroll() { if (this.beat < 0.5) this.intro = 0; }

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
      () => { this.alice = new Alice({ layers: q.layers, cell: q.cell }); scene.add(this.alice.group); },
      () => { this.taha = new Taha({ layers: q.nap }); this.taha.group.position.set(SEAT[0], 0, SEAT[2]); scene.add(this.taha.group); this.room.chair.rotation.y = Math.PI; },
      () => { this.problems = new Problems(); scene.add(this.problems.group); },
      () => {
        const sides = o.small ? 6 : 7;
        this.knot = new Thread(q.thread, sides);
        this.line = new Thread(q.line, sides);
        scene.add(this.knot.mesh, this.line.mesh);
        this.shapes = STRANDS.map((s) => sample(q.thread, s.curve));
        this.outdoors = sample(q.line, arriving());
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
    for (const x of [this.room.group, this.taha.group, this.alice.group, this.knot.mesh, this.line.mesh, this.land.group, this.land.dream, this.land.visitor.group, this.problems.group, ...this.thoughts.map((w) => w.mesh)]) x.visible = true;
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
    this.pipeline = new RenderPipeline(this.renderer, vec4(graded.mul(edge.mul(0.82).add(0.18)).add(grain.mul(luma.add(0.12).clamp(0, 0.6))).max(0).mul(lids).add(vec3(0.14, 0, 0.005).mul(edge.oneMinus()).mul(this.uDread).mul(lids)), 1));
  }

  /** Phrases that hang in the dark. No paper, no frame: just words that will not leave. */
  private buildThoughts() {
    const rand = rng(12), words = this.o.thoughts;
    const spots = [...words, ...words.slice(4)];
    spots.forEach((text, i) => {
      const c = document.createElement('canvas'), g = c.getContext('2d')!, big = i < 4;
      const font = `${big ? 700 : 560} 92px "Handjet Variable", sans-serif`;
      g.font = font;
      c.width = Math.ceil(g.measureText(text).width) + 24; c.height = 118;
      g.font = font; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(text, 12, 62);
      const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4;
      const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
      const tone = big ? vec3(1, 0.52, 0.2) : i % 5 === 0 ? vec3(0.95, 0.2, 0.16) : vec3(0.62, 0.74, 0.9);
      m.colorNode = tone.mul(big ? 1.5 : 0.8);
      const uSeen = uniform(0);
      m.opacityNode = textureNode(t).a.mul(uSeen);
      const h = big ? 0.95 : 0.42 + rand() * 0.42;
      const mesh = new Mesh(new PlaneGeometry((h * c.width) / c.height, h), m);
      mesh.renderOrder = 5;
      const near = GIANTS[i]?.[0], a = rand() * Math.PI * 2, r = 2.2 + rand() * 3.8;
      const home = near ? new Vector3(near[0] - 0.4, DREAM_Y + [2.6, 3.4, 3.5, 4.6][i]!, near[2] + 1.2) : new Vector3(0.6 + (rand() - 0.35) * 9, DREAM_Y - 1.8 + rand() * 6, -5 - rand() * 40);
      const over = new Vector3(1.2 + Math.cos(a) * r, DREAM_Y + 3.6 + rand() * 3.4, -32 + Math.sin(a) * r * 0.7);
      this.thoughts.push({ mesh, home, over, big, seed: rand() * 9, uSeen });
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
    // Turning a phone recomposes the outdoor line for the new shape of the screen.
    const squeeze = w / h < 0.9 ? 0.6 : 1;
    if (squeeze !== frame.squeeze) {
      frame.squeeze = squeeze;
      if (this.outdoors) sample(this.line.count, arriving(), this.outdoors);
    }
    const last = this.land?.visitor;
    if (last) last.group.position.set(w / h < 0.9 ? 1.75 : 4.95, (w / h < 0.9 ? 2.9 : 1.3) - last.top, -14);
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
  /** What a click landed on. */
  tap(): 'window' | null {
    if (!this.overWindow()) return null;
    this.light();
    return 'window';
  }
  /** Lights the last window. */
  light() { this.yours = 1; if (this.o.still) this.land.visitor.uYours.value = 1; }
  /** The window stirs while somebody is about to press the button that belongs to it. */
  tease(on: boolean) { this.teased = on; }
  /** What the pointer is over, so the page can pick a cursor. */
  hover(): 'alice' | 'window' | null {
    if (!this.hasPointer) return null;
    if (this.overAlice()) return 'alice';
    return this.overWindow() ? 'window' : null;
  }
  /** How many of the problems are solved. */
  get solved() { return SOLVE.filter((k) => track(k, this.beat) > 0.8).length; }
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
    const dream = b >= SHOTS[1]!.from && b < SHOTS[2]!.from;
    const inside = !dream && this.camera.position.z > -2.8 && b > 0.25 && b < POINTER_FROM;
    this.room.group.visible = this.alice.group.visible = inside;
    this.taha.group.visible = this.room.jacket.visible = inside && b > SHOTS[3]!.from && b < SHOTS[4]!.from;
    this.room.jacket.visible = inside;
    this.problems.group.visible = dream || (inside && b > SHOTS[3]!.from);
    this.land.group.visible = !dream;
    this.land.dream.visible = dream;
    this.knot.mesh.visible = dream || (b > 6.1 && b < 11.45);
    this.line.mesh.visible = b < 1.45 || b > POINTER_FROM;
    this.land.visitor.group.visible = b > POINTER_FROM - 0.05;
    // Never add or remove lights here: that would rebuild every shader.
    this.sun.shadow.autoUpdate = inside;
  }

  private pose(b: number, dt: number, t: number, snap: boolean) {
    this.poseCity(b, dt);
    this.poseWeather(b, t);
    this.poseCamera(b, dt, t);
    this.cull(b);
    this.poseProblems(b, t);
    this.poseAlice(b, dt, t, snap);
    this.poseTaha(b, dt, t, snap);
    this.poseKnot(b, t);
    this.poseLine(b, dt, t, snap);
    this.poseThoughts(b, t);
  }

  private poseCity(b: number, dt: number) {
    const calm = CALM.map((k) => track(k, b));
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
    const dream = b >= SHOTS[1]!.from && b < SHOTS[2]!.from;
    uFear.value = dream ? 1 : 0;
    this.uDread.value = dream ? ramp(b, 2.6, 3.4) * (0.35 + 0.65 * (this.o.still ? 0.5 : Math.sin(t * 5.2) ** 4)) : 0;
    this.uLids.value = track(LIDS, b);
    if (dream) {
      const eye = this.camera.position;
      this.ember.color.set(b > 2.7 && t % 4.8 > 2.4 ? '#ff3a28' : '#5fa4ff');
      this.ember.position.set(eye.x + 1.5, eye.y + 1.6, eye.z - 3.5);
      this.ember.distance = 40; this.ember.decay = 1.1;
      this.ember.intensity = 2.5 + flash * 13 * (0.4 + chaos);
    } else {
      // The line lights the desk a little more with every problem it has joined up.
      this.ember.color.set('#ff7a36');
      this.ember.position.set(0.45, 0.95, -1.4);
      this.ember.distance = 3.6; this.ember.decay = 1.7;
      this.ember.intensity = 0.11 * this.solved * (1 - ramp(b, 10.4, 10.48));
    }
    const outside = 1 - ramp(b, 0.4, 0.75) + ramp(b, POINTER_FROM, POINTER_FROM + 0.1);
    this.line.uPower.value = 1 + outside * 1.1;
    this.knot.uPower.value = dream ? 0.75 + flash * 0.9 : 1;
    this.room.lamp.intensity = n('lamp') * 1.5;
    this.room.lampGlow.emissive.set('#ff9a45').multiplyScalar(n('lamp') * 0.42);
    this.room.bedLamp.intensity = n('bed') * 1.1;
    this.room.bedLampGlow.emissive.set('#ff9a45').multiplyScalar(n('bed') * 0.55);
    this.room.uPhone.value = b < 1.45 ? ramp(b, 1.3, 1.36) * flash : 0;
    this.room.setWindow(track(WINDOW_OPEN, b));
    this.room.uScreen.value = Math.min(n('screen'), 1.15);
    this.room.uSteam.value = b > SHOTS[3]!.from && b < SHOTS[4]!.from ? 1 - 0.5 * ramp(b, 5.4, 6) : 0;
  }

  private poseCamera(b: number, dt: number, t: number) {
    let shot = 0;
    while (shot < SHOTS.length - 1 && b >= SHOTS[shot + 1]!.from) shot++;
    const c = glide(SHOTS[shot]!.keys, b, cam);
    const cameraNow = this.camera, still = this.o.still;
    this.aim.x = damp(this.aim.x, this.hasPointer && !still ? this.pointer.x : 0, 3.2, dt);
    this.aim.y = damp(this.aim.y, this.hasPointer && !still ? this.pointer.y : 0, 3.2, dt);
    const near = shot === 2 || shot === 3 ? 0.45 : 1;
    // Breath in bed, unease in the dream.
    const chaos = this.chaos, breath = still ? 0 : Math.sin(t * (shot === 1 ? 2.6 : 1.1)) * (shot === 2 || shot === 0 || shot === 4 ? 0.006 : 0.003);
    const shake = still ? 0 : chaos * chaos * 0.1;
    cameraNow.position.set(c[0]! + this.aim.x * 0.09 * near + wobble(t * 5, 1) * shake, c[1]! + this.aim.y * 0.05 * near + wobble(t * 6, 2) * shake + breath, c[2]!);
    const aspect = cameraNow.aspect, tall = clamp((1.46 - aspect) / 0.12), narrow = clamp((1.15 - aspect) / 0.6);
    this.v.set(c[3]! + track(TALL_X, b) * narrow, c[4]!, c[5]!);
    if (narrow > 0) cameraNow.position.addScaledVector(this.w.copy(cameraNow.position).sub(this.v).normalize(), track(TALL_BACK, b) * narrow);
    cameraNow.lookAt(this.v);
    if (shot === 1 && !still) cameraNow.rotateZ(wobble(t * 0.45, 3) * 0.05 + Math.sin(b * 5) * 0.09 * chaos);

    const base = Math.tan(((c[6]! / 2) * Math.PI) / 180);
    // On narrow screens open the lens until the same width of the scene stays in view.
    const half = aspect < 1.25 ? base * lerp(1, 1.02 / aspect, clamp((1.25 - aspect) / 0.35)) : base;
    cameraNow.fov = (Math.atan(half) * 360) / Math.PI;
    const inside = track(SHADE, b);
    const w = this.width, h = this.height;
        const sx = -0.135 * inside * (1 - tall), sy = lerp(0, 0.17, tall) * lerp(0.35, 1, inside);
    cameraNow.setViewOffset(w, h, sx * w, sy * h, w, h);
    cameraNow.updateMatrixWorld();
  }

  private poseAlice(b: number, dt: number, t: number, snap: boolean) {
    const s = this.alice.state;
    let i = 0;
    while (i < ALICE.length - 2 && ALICE[i + 1]!.at <= b) i++;
    const p = ALICE[i]!, q = ALICE[i + 1]!, k = clamp((b - p.at) / (q.at - p.at));
    const e = q.hop ? smooth(k) : k;
    const gap = Math.hypot(q.p[0] - p.p[0], q.p[1] - p.p[1], q.p[2] - p.p[2]);
    this.v.set(lerp(p.p[0], q.p[0], e), lerp(p.p[1], q.p[1], e) + (q.hop ?? 0) * Math.sin(Math.PI * k), lerp(p.p[2], q.p[2], e));
    const speed = snap ? 0 : Math.hypot(this.v.x - this.aliceAt.x, this.v.z - this.aliceAt.z) / Math.max(dt, 1e-3);
    this.aliceAt.copy(this.v);
    s.position.copy(this.v);
    s.heading = lerp(p.h, q.h, smooth(k));
    s.gait = q.hop ? 0 : damp(s.gait, clamp(speed / 0.5, 0, 1.6), 12, dt);
    s.pose = gap > 0.02 ? 'stand' : k < 0.5 ? p.pose : q.pose;
    s.sleep = lerp(p.sleep ?? 0, q.sleep ?? 0, k);

    if (b > 4.2 && b < 4.5) this.petUntil = 0;
    const stroking = !this.o.still && ((this.hasPointer && this.overAlice()) || performance.now() < this.petUntil);
    this.petAmount = damp(this.petAmount, stroking ? 1 : 0, stroking ? 5 : 1.6, dt);
    s.petted = this.petAmount;

    this.ray.setFromCamera(this.pointer, this.camera);
    const depth = this.camera.position.distanceTo(s.position) * 0.72;
    const watched = b > 9.4 && b < 10.5 ? this.w.set(2, 0.6, -30) : this.hasPointer && b > 4.5 ? this.ray.ray.at(depth, this.w) : this.camera.position;
    s.look = watched;
    if (snap) this.alice.settle();
    this.alice.update(snap ? 10 : dt, t);
  }

  private poseTaha(b: number, dt: number, t: number, snap: boolean) {
    const s = this.taha.state, still = this.o.still;
    const typing = (o: number) => (still ? 0 : Math.max(0, Math.sin(t * 11 + o)) * 0.012 * (wobble(t * 0.7, o) > -0.2 ? 1 : 0));
    s.left.set(-0.53, DESK.y + 0.055 + typing(0), -1.045);
    s.right.set(-0.3, DESK.y + 0.055 + typing(2.1), -1.035);
    s.lean = 0.12;
    s.heading = Math.PI;
    s.look.set(-0.6, 1.12, -1.6);
    const mug = this.room.mug.position.set(COFFEE[0], COFFEE[1], COFFEE[2]);

    // Work happens at the reader's pace: the faster they scroll, the busier the hands.
    this.typing = damp(this.typing, clamp(Math.abs(this.velocity) * 2.4, 0, 1), 5, dt);
    if (!still) {
      const key = (o: number) => Math.max(0, Math.sin(t * 19 + o)) * 0.02 * this.typing;
      s.left.y += key(0.4); s.right.y += key(2.6);
    }
    // A sip of coffee before anything else.
    const morning = pulse(b, 4.5, 5.3, 0.14);
    if (morning > 0.01) {
      const c = still ? 0 : (t % 8) / 8, sip = pulse(c, 0.3, 0.55, 0.16) * morning;
      const rest = this.v.set(COFFEE[0] - 0.05, COFFEE[1] + 0.08, COFFEE[2] + 0.03);
      s.right.lerp(rest, morning * 0.98);
      const lips = this.w.set(-0.31, 1.2, -0.83);
      s.right.lerp(lips, sip);
      s.look.lerp(this.v.set(0.35, 0.9, -1.55), morning * (1 - sip * 0.5));
      mug.set(lerp(COFFEE[0], lips.x + 0.04, sip), lerp(COFFEE[1], lips.y - 0.09, sip), lerp(COFFEE[2], lips.z - 0.03, sip));
    }
    this.room.steam.position.set(mug.x, mug.y + 0.25, mug.z);
    // One problem at a time in front of him: he fetches it, works on it with both hands, and puts it back in its place.
    // Once it can manage by itself he lets go, and goes back to the keys.
    HELD.forEach((keys, i) => {
      const held = track(keys, b) * (1 - ramp(b, i + 6 + LET_GO[i]!, i + 6.12 + LET_GO[i]!));
      if (held <= 0) return;
      const o = this.problems.all[i]!.group.position, busy = still ? 0 : 0.35 + this.typing * 0.65;
      s.look.lerp(this.v.set(o.x, o.y + 0.1, o.z), held);
      s.lean = lerp(s.lean, 0.2, held);
      s.right.lerp(this.v.set(o.x + 0.13 + Math.sin(t * 1.7 + i) * 0.035 * busy, o.y + 0.12 + Math.sin(t * 2.3) * 0.03 * busy, o.z + 0.1), held);
      if (i > 1) s.left.lerp(this.v.set(o.x - 0.15 + Math.sin(t * 1.4 + i) * 0.03 * busy, o.y + 0.1 + Math.cos(t * 1.9) * 0.03 * busy, o.z + 0.1), held);
    });
    const proud = pulse(b, 9.75, 10.5, 0.2);
    if (proud > 0) s.look.lerp(this.v.set(1.2, 1.3, -8), proud);
    const chair = this.room.chair, empty = b >= SHOTS[4]!.from || b < SHOTS[3]!.from;
    chair.position.set(empty ? CHAIR.x : SEAT[0], 0, empty ? CHAIR.z : SEAT[2]);
    chair.rotation.y = empty ? CHAIR.turn : Math.PI;
    if (snap) this.taha.settle();
    this.taha.update(snap ? 10 : dt, t);
  }

  /** Giants in his head, small things on his desk: the same four objects, somewhere else. */
  private poseProblems(b: number, t: number) {
    if (!this.problems.group.visible) return;
    const dream = b < SHOTS[2]!.from, lean = track(LEAN, b);
    this.problems.all.forEach(({ group }, i) => {
      const [from, to, k]: [Stand, Stand, number] = dream ? [...GIANTS[i]!, smooth(clamp(lean * 1.3 - i * 0.08))] : [ROW[i]!, BENCH, track(HELD[i]!, b)];
      const at = (c: number) => lerp(from[c]!, to[c]!, k);
      group.position.set(at(0), at(1), at(2));
      // Lifted over the ones standing next to it.
      if (!dream) group.position.y += Math.sin(k * Math.PI) * 0.07;
      group.rotation.set(at(3), at(4), at(5));
      if (dream && !this.o.still) { group.rotation.z += wobble(t * 0.7, i) * 0.035 * (1 + lean); group.position.y += wobble(t * 0.5, i + 3) * 0.16; }
      group.scale.setScalar(at(6));
    });
    this.problems.update(dream ? NOTHING : SOLVE.map((k) => track(k, b)), this.o.still ? 0.7 : t);
  }

  private poseThoughts(b: number, t: number) {
    const dream = b >= SHOTS[1]!.from && b < SHOTS[2]!.from, lean = track(LEAN, b), eye = this.camera.position;
    this.thoughts.forEach(({ mesh, home, over, big, seed, uSeen }, i) => {
      mesh.visible = dream;
      if (!dream) return;
      const drift = this.o.still ? 0 : 1, fear = this.chaos ** 3 * drift;
      mesh.position.lerpVectors(home, over, smooth(clamp(lean * 1.5 - (i % 5) * 0.1)));
      mesh.position.x += wobble(t * 0.35, seed) * 0.4 * drift + Math.sin(t * 31 + seed) * 0.02 * fear;
      mesh.position.y += wobble(t * 0.3, seed + 4) * 0.3 * drift + Math.cos(t * 27 + seed) * 0.02 * fear;
      mesh.quaternion.copy(this.camera.quaternion);
      const far = mesh.position.distanceTo(eye);
      uSeen.value = clamp((far - 1.6) / 1.4) * clamp((big ? 30 : 21) - far, 0, 6) / 6 * ramp(b, big ? 1.55 : 1.6 + (i % 7) * 0.12, big ? 1.8 : 1.9 + (i % 7) * 0.12) * (big ? 1 : 0.55 + 0.4 * lean);
    });
  }

  private poseKnot(b: number, t: number) {
    if (!this.knot.mesh.visible) return;
    const th = this.knot;
    let i = 0;
    while (i < STRANDS.length - 1 && STRANDS[i + 1]!.at - STRANDS[i + 1]!.over <= b) i++;
    const now = STRANDS[i]!, k = i === 0 ? 1 : clamp((b - now.at + now.over) / now.over);
    th.blend(this.shapes[Math.max(i - 1, 0)]!, this.shapes[i]!, k);
    th.radius = i < 2 ? 0.011 : 0.0042;
    th.head = track(DRAWN, b);
    this.ray.setFromCamera(this.pointer, this.camera);
    if (!this.o.still && i < 2) th.stir(t, 0.8, this.ray.ray, 0);
    th.update(this.camera.position);
  }

  private poseLine(b: number, dt: number, t: number, snap: boolean) {
    const th = this.line;
    if (!th.mesh.visible) { this.tipReady = false; return; }
    // At the end the loose end reaches for the visitor's pointer.
    const hand = b < POINTER_FROM ? 0 : ramp(b, POINTER_FROM, 11.85);
    if (hand <= 0) {
      th.points.set(this.outdoors!);
      this.intro = Math.min(1, this.intro + dt / 2.6);
      th.head = lerp(smooth(this.intro), 1, ramp(b, 0.2, 0.7));
    } else {
      this.held = damp(this.held, this.hasPointer && !this.yours ? 1 : 0, 3, dt);
      const hit = this.land.visitor.hit;
      // Nobody holding it: it waits just beside the dark window. Lit: it is plugged in.
      const home = hit.getWorldPosition(this.a).add(this.w.set(this.yours ? 0 : -0.42, this.yours ? -0.12 : -0.3, 0.25));
      const goal = this.v.set(this.pointer.x, this.pointer.y, 0.5).unproject(this.camera).sub(this.camera.position).normalize().multiplyScalar(1.5).add(this.camera.position);
      goal.lerpVectors(home, goal, this.held);
      if (!this.tipReady || snap) { this.tip.copy(goal); this.tipReady = true; }
      this.tip.x = damp(this.tip.x, goal.x, 5, dt); this.tip.y = damp(this.tip.y, goal.y, 5, dt); this.tip.z = damp(this.tip.z, goal.z, 5, dt);
      const [sx, sy, sd] = onScreen(this.tip);
      // While the camera is still passing the window the pointer can fall behind the opening viewpoint; keep the end in view.
      const x = clamp(sx, -1.7, 1.7), y = clamp(sy, -0.95, 0.95), d = Math.max(sd, 1.5);
      const q = frame.squeeze, g = this.held;
      const way = ([x0, y0, d0]: P3, [x1, y1, d1]: P3): P3 => [lerp(x0, x1, g), lerp(y0, y1, g), lerp(d0, d1, g)];
      this.endShape = sample(th.count, valley([
        way([0.62 * q, 0.02, 10], [0.7, 0, 7.4]), way([lerp(0.6 * q, x, 0.3), lerp(-0.3, y, 0.3), d - 0.5], [lerp(0.76, x + 0.3, 0.7), lerp(-0.08, y + 0.04, 0.7), 4.8]),
        way([lerp(0.6 * q, x, 0.62), y - 0.16, d - 0.4], [x + 0.36, y - 0.2, 3.1]), way([x - 0.02, y - 0.2, d - 0.25], [x + 0.19, y - 0.34, 2.25]),
        way([x + 0.05, y - 0.09, d - 0.1], [x + 0.03, y - 0.2, d + 0.22]), [x, y, d],
      ]), this.endShape);
      th.points.set(this.endShape);
      th.head = hand;
    }
    this.ray.setFromCamera(this.pointer, this.camera);
    if (!this.o.still) th.stir(t, 0.35 + this.wind * 0.5, this.ray.ray, 0);
    th.update(this.camera.position);
  }

  private endShape: Shape | undefined;
  private outdoors: Shape | undefined;
  private held = 0;

  /** Strokes Alice for a moment, for people who press the button instead of finding her. */
  pet() { this.petUntil = performance.now() + 2200; }
  private petUntil = 0;
}

const cam: number[] = [], NOTHING = [0, 0, 0, 0], LET_GO = [0.02, -0.14, 0.16, -0.06];
const tmpColor = new Color();
const TEAL = new Color('#4fa7a2');
