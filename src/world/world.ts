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
import { ACT_AT, ACTS, CHAPTERS, GROUPS, type Act } from './chapters';
import { CUES, type Cue } from './cues';
import { Links } from './links';
import { Letter, Notes } from './notes';
import { DIE, GATE, OLD, Platform, SLAB, turnOf, uAccent, type Signs } from './platform';
import { Problems, uFear } from './problems';
import { buildRoom, COFFEE, DESK, SEAT, type Room } from './room';
import { uDawn, uDay, uGlow, uMoon, uNight, uSkyLow, uSkyTop, uTouch, uWind } from './sky';
import {
  ALICE, ARRIVE, CALL, CALM, CEILING, CHAIR, CHAOS, DOCK, DREAM_Y, EVENING, FLASH, GIANTS, LAID, LEAN, LIDS, MOODS, OUT, OUTSIDE, PAPER, POINTER_FROM, PURR, SHADE, SHOTS, shotAt, SOLVE, SPOTS, SUNK, TALL_BACK, TALL_X, TO_WINDOW, WALL, type Stand,
} from './story';
import { Taha } from './taha';

export interface WorldOptions {
  canvas: HTMLCanvasElement;
  /** What goes round in a head at night; the first four are the loudest. */
  thoughts: string[];
  /** The few words that are written on things. */
  signs: Signs & { papers: string; vehicle: string; steps: string[]; outside: string[] };
  /** What people said: four sheets for each thing that gets built. And what the last sheet says before it is written on. */
  notes: string[][];
  /** What is written across the back of all of them. */
  cause: string[];
  blank: string;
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
  private mate!: Hand;
  private taha!: Taha;
  private platform!: Platform;
  private notes!: Notes;
  private letter!: Letter;
  private lit = new Vector3();
  private problems!: Problems;
  private links!: Links;
  private thoughts: { mesh: Mesh; home: Vector3; over: Vector3; big: boolean; seed: number; uSeen: { value: number }; spare: boolean; born: number; off: Vector2 }[] = [];
  /** What the visitor has done in each act, on top of what scrolling does. */
  private touched = ACTS.map(() => 0);
  private pushed = ACTS.map(() => false);
  private reached = ACTS.map(() => 0);
  private solving = ACTS.map(() => 0);
  private lifted = [0, 0, 0];
  private sip = { p: -1, wait: 1 };
  /** Where each cue's clock stood a frame ago, and what has been heard since somebody last asked. */
  private clocks = CUES.map(() => 0);
  private sounds: Cue[] = [];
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
      () => { this.platform = new Platform(o.signs); this.room = buildRoom(q.mirror, this.platform.picture); scene.add(this.platform.group, this.room.group, this.room.lamp, this.room.bedLamp); },
      () => { this.alice = new Alice({ layers: q.layers, cell: q.cell }); scene.add(this.alice.group); this.hand = new Hand(q.nap); this.mate = new Hand(q.nap, '#8b9aa0', -1); scene.add(this.hand.group, this.mate.group); },
      () => { this.taha = new Taha({ layers: q.nap }); this.taha.group.position.set(SEAT[0], 0, SEAT[2]); scene.add(this.taha.group); this.room.chair.rotation.y = Math.PI; },
      () => { this.problems = new Problems(o.signs.papers, o.signs.vehicle, o.signs.steps); this.notes = new Notes(o.notes, o.cause, SPOTS.map(([x, y, z], i) => new Vector3(x, y + [0.03, 0.12, 0.08][i]!, z))); this.letter = new Letter(o.blank); this.links = new Links(o.signs.outside); scene.add(this.problems.group, this.links.group, this.notes.group, this.letter.mesh); },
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
    for (const x of [this.room.group, this.taha.group, this.alice.group, this.hand.group, this.mate.group, this.platform.group, this.notes.group, this.letter.mesh, this.land.group, this.land.dream, this.land.visitor.group, this.problems.group, this.links.group, ...this.thoughts.map((w) => w.mesh)]) x.visible = true;
    sun.shadow.autoUpdate = true;
    // Things that only turn up later have to be ready as well; the boxes that catch the pointer never show.
    const boxes = new Set<Object3D>([this.platform.hit, this.notes.hit, this.notes.face, this.alice.hit, this.links.hit, this.land.visitor.hit, ...this.problems.all.map((p) => p.hit!)]), waiting: Object3D[] = [];
    scene.traverse((x) => {
      if (x.frustumCulled) { x.frustumCulled = false; culled.push(x); }
      if (!x.visible && !boxes.has(x)) { x.visible = true; waiting.push(x); }
    });
    await r.compileAsync(scene, this.camera);
    progress(0.92);
    this.render();
    for (const x of culled) x.frustumCulled = true;
    for (const x of waiting) x.visible = false;
    // One frame of each place, so that the first visit to it does not cost one later.
    for (const b of [1.1, 2.1, 4.1, 6.1, 7.2, 11.1, 12.2, 14.2, 16, 0]) { this.pose(b, 0.016, 0, true); this.render(); }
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
      const home = near ? new Vector3(near[0] + [-0.6, 0.4, -1.5][i]!, DREAM_Y + [1.7, 8.6, 5.6][i]!, near[2] + 1.2) : new Vector3(0.6 + (rand() - 0.35) * 9, DREAM_Y - 1.8 + rand() * 6, -5 - rand() * 40);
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
    if (last) last.group.position.set(w / h < 0.9 ? 1.0 : 3.5, (w / h < 0.9 ? 3.5 : 1.3) - last.top, -14);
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
  tap(): 'window' | 'act' | 'thought' | null {
    if (this.overWindow()) return 'window';
    const i = this.overAct();
    if (i >= 0 && this.solving[i]! < 0.5) { this.solve(i); return 'act'; }
    return this.split() ? 'thought' : null;
  }
  /** Gets one of the acts done without waiting for the scroll. */
  solve(i: number) { this.pushed[i] = true; if (this.o.still) this.touched[i] = 1; }
  /** 0 … 1 for each act. */
  solved(i: number) { return this.solving[i]!; }
  /** The colour of whoever is using it, on everything that wears it. */
  paint(color: string) { this.accent.set(color); if (this.o.still) (uAccent.value as Color).copy(this.accent); }
  private accent = new Color('#ff6a2b');
  /** Lights the last window. */
  light() { this.yours = 1; if (this.o.still) this.land.visitor.uYours.value = 1; }
  /** The window stirs while somebody is about to press the button that belongs to it. */
  tease(on: boolean) { this.teased = on; }
  /** What the pointer is over, so the page can pick a cursor. In bed the visitor's hand takes its place. */
  hover(): 'hand' | 'alice' | 'window' | 'act' | 'thought' | null {
    if (!this.hasPointer) return null;
    if (this.overAlice()) return atDesk(this.beat) ? 'alice' : 'hand';
    if (this.overWindow()) return 'window';
    const i = this.overAct();
    if (i >= 0) return this.solving[i]! < 0.5 ? 'act' : null;
    return this.overThought() ? 'thought' : null;
  }
  /** How much has been done. */
  get done() { return this.solving.filter((v) => v > 0.8).length; }
  /** What will not leave him alone until it is dealt with. */
  get nag(): 'phone' | null { return this.beat > 9.72 && this.beat < 10.2 ? 'phone' : null; }
  /** Whether the visitor or the scroll has begun with one of them. */
  started(i: number) { return this.reached[i]! > 0.02; }
  /** His hands are moving. */
  get busy() { return this.typing > 0.12 && atDesk(this.beat); }
  /** How much paper is in the air, and whether one is out there with it. */
  get paper() { return Math.max(track(PAPER, this.beat), Math.abs(this.beat - 7.25) < 0.24 ? ramp(this.solving[ACTS.indexOf('link')]!, 0.6, 0.9) * 0.9 : 0); }
  get outside() { return track(OUTSIDE, this.beat); }
  /** What has made a sound since the last time this was asked. */
  overheard() { const all = this.sounds; this.sounds = []; return all; }
  private listen(b: number, snap: boolean) {
    CUES.forEach((cue, i) => {
      const now = cue.act ? this.reached[ACTS.indexOf(cue.act)]! : b, before = this.clocks[i]!;
      // Only on the way forward: undoing something is silent, and so is jumping past it.
      if (!snap && before < cue.at && now >= cue.at && now - before < 0.5) this.sounds.push(cue);
      this.clocks[i] = now;
    });
  }
  /** 0 … 1: how loud it is in his head, and how close the purring is. */
  get chaos() { return track(CHAOS, this.beat); }
  get purring() { return Math.max(track(PURR, this.beat), this.petAmount); }
  private hits(o: Object3D) {
    this.ray.setFromCamera(this.pointer, this.camera);
    return this.ray.intersectObject(o, false)[0];
  }
  private overAlice() { return this.beat > 3 && this.beat < 15.3 && (atDesk(this.beat) || this.beat > 11.9) && this.alice.group.visible && !!this.hits(this.alice.hit); }
  /** The act whose things are under the pointer, while its own chapter is on. */
  private overAct() {
    const i = ACT_AT.indexOf(Math.round(this.beat));
    if (!this.hasPointer || i < 0 || Math.abs(this.beat - ACT_AT[i]!) > 0.42) return -1;
    return this.hits(ACTS[i] === 'notes' ? this.notes.hit : ACTS[i] === 'root' ? this.notes.face : ACTS[i] === 'link' ? this.links.hit : MODEL[ACTS[i]!] === undefined ? this.platform.hit : this.problems.all[MODEL[ACTS[i]!]!]!.hit!) ? i : -1;
  }
  private overThought() {
    if (!this.hasPointer || !isDream(this.beat) || this.beat < 10.54 || this.beat > 11.45) return undefined;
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
  private overWindow() { return this.beat > 15.72 && this.hasPointer && !!this.hits(this.land.visitor.hit); }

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
    const dream = isDream(b), inside = !dream && b >= SHOTS[1]!.from && b < POINTER_FROM, desk = atDesk(b);
    this.room.group.visible = this.alice.group.visible = inside;
    if (!inside) this.hand.group.visible = false;
    if (!desk) this.mate.group.visible = false;
    this.taha.group.visible = this.platform.group.visible = desk;
    if (b < 2.52) this.platform.group.visible = false;
    this.notes.group.visible = b < 0.6 || desk;
    this.problems.group.visible = dream || (desk && b > ARRIVE[0]![0]);
    this.links.group.visible = desk && b > 6.5;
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
    this.poseNotes(b, dt, t);
    this.poseAlice(b, dt, t, snap);
    this.poseWork(b, dt, t);
    this.poseTaha(b, dt, t, snap);
    this.poseThoughts(b, dt, t);
    this.listen(b, snap);
  }

  private poseCity(b: number, dt: number) {
    SOLVE.forEach((k, i) => {
      // Going back up the page puts everything back the way it was.
      if (b < ACT_AT[i]! - 0.5) this.pushed[i] = false;
      this.touched[i] = this.pushed[i] ? Math.min(1, this.touched[i]! + dt / PACE[ACTS[i]!]) : 0;
      const u = (this.reached[i] = Math.max(track(k, b), this.touched[i]!));
      // Where a hand has to reach in, it has to get there first.
      this.solving[i] = REACHED.has(ACTS[i]!) ? smooth((u - 0.27) / 0.5) : smooth(u);
    });
    (uAccent.value as Color).lerp(this.accent, 1 - Math.exp(-4 * dt));
    const calm = track(CALM, b);
    // The visitor's light wanders by itself until somebody takes it.
    const lamp = uTouch.value as Vector3, out = b < 0.6 || b > POINTER_FROM ? 1 : 0, t = performance.now() / 1000;
    lamp.x = damp(lamp.x, this.hasPointer ? (this.pointer.x + 1) / 2 : 0.66 + Math.sin(t * 0.31) * 0.24, 7, dt);
    lamp.y = damp(lamp.y, this.hasPointer ? (1 - this.pointer.y) / 2 : 0.74 + Math.sin(t * 0.47 + 1) * 0.1, 7, dt);
    lamp.z = damp(lamp.z, out && !this.o.still ? 1 : 0, 5, dt);
    (uCalm.value as Vector4).setScalar(calm);
    uEvening.value = track(EVENING, b);
    uRoll.value = ((uRoll.value as number) + dt * calm * 2.6) % 310;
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
    this.uDread.value = dream ? ramp(b, 11.04, 11.45) * (0.35 + 0.65 * (this.o.still ? 0.5 : Math.sin(t * 5.2) ** 4)) : 0;
    this.uLids.value = track(LIDS, b);
    this.uFlash.value = track(FLASH, b);
    if (dream) {
      const eye = this.camera.position;
      this.ember.color.set(b > 11.09 && t % 4.8 > 2.4 ? '#ff3a28' : '#5fa4ff');
      this.ember.position.set(eye.x + 1.5, eye.y + 1.6, eye.z - 3.5);
      this.ember.distance = 40; this.ember.decay = 1.1;
      this.ember.intensity = 2.5 + flash * 13 * (0.4 + chaos);
    } else this.ember.intensity = 0;
    this.room.lamp.intensity = n('lamp') * 1.5;
    this.room.lampGlow.emissive.set('#ff9a45').multiplyScalar(n('lamp') * 0.42);
    this.room.bedLamp.intensity = n('bed') * 1.1;
    this.room.bedLampGlow.emissive.set('#ff9a45').multiplyScalar(n('bed') * 0.55);
    this.room.uPhone.value = b > 10.24 && b < 10.46 ? ramp(b, 10.33, 10.38) * flash : 0;
    this.room.uScreen.value = Math.min(n('screen'), 1.15);
    this.room.uSteam.value = atDesk(b) ? 0.8 : 0;
  }

  private poseCamera(b: number, dt: number, t: number) {
    const shot = shotAt(b), place = SHOTS[shot]!.place;
    const c = glide(SHOTS[shot]!.keys, b, cam);
    // Into the one lit window, and at the end out of it again. Where it is depends on the shape of the screen.
    const into = place === 'city' ? track(TO_WINDOW, b) : 0;
    if (into > 0) {
      const at = this.land.visitor.hit.getWorldPosition(this.a), k = into ** 1.6;
      [at.x, at.y + 0.02, at.z + 0.72, at.x, at.y, at.z, 32].forEach((v, i) => { c[i] = lerp(c[i]!, v, i < 3 ? k : Math.min(1, k * 1.5)); });
    }
    const cameraNow = this.camera, still = this.o.still;
    this.aim.x = damp(this.aim.x, this.hasPointer && !still ? this.pointer.x : 0, 3.2, dt);
    this.aim.y = damp(this.aim.y, this.hasPointer && !still ? this.pointer.y : 0, 3.2, dt);
    const near = place === 'desk' || b > 11.48 ? 0.5 : 1;
    // Breath in bed, unease in the dream.
    const chaos = this.chaos, breath = still ? 0 : Math.sin(t * (place === 'dream' ? 2.6 : 1.1)) * (place === 'bed' ? 0.006 : 0.003);
    const shake = still ? 0 : chaos * chaos * 0.1;
    cameraNow.position.set(c[0]! + this.aim.x * 0.09 * near + wobble(t * 5, 1) * shake, c[1]! + this.aim.y * 0.05 * near + wobble(t * 6, 2) * shake + breath, c[2]!);
    const aspect = cameraNow.aspect, tall = clamp((1.3 - aspect) / 0.05), narrow = clamp((1.15 - aspect) / 0.6);
    this.v.set(c[3]! + track(TALL_X, b) * narrow, c[4]!, c[5]!);
    if (narrow > 0) cameraNow.position.addScaledVector(this.w.copy(cameraNow.position).sub(this.v).normalize(), track(TALL_BACK, b) * narrow);
    cameraNow.lookAt(this.v);
    if (place === 'dream' && !still) cameraNow.rotateZ(wobble(t * 0.45, 3) * 0.05 + Math.sin(b * 5) * 0.09 * chaos);

    const base = Math.tan(((c[6]! / 2) * Math.PI) / 180);
    // On narrow screens open the lens until the same width of the scene stays in view.
    const half = aspect < 1.25 ? base * lerp(1, 1.02 / aspect, clamp((1.25 - aspect) / 0.35)) : place === 'desk' ? base * Math.max(1, 1.62 / aspect) : base;
    cameraNow.fov = (Math.atan(half) * 360) / Math.PI;
    const inside = track(SHADE, b);
    const w = this.width, h = this.height;
    const sx = -(place === 'desk' ? 0.165 : 0.135) * inside * (1 - tall), sy = lerp(0, 0.17, tall) * lerp(0.35, 1, inside);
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
    this.alice.tie.visible = cue.asleep || !atDesk(b);
    this.alice.uBright.value = atDesk(b) ? lerp(0.42, 0.8, Math.max(ramp(b, 14.45, 14.8), b < 3.5 ? 0.5 : 0)) : 1;

    if (b > 12.4 && b < 12.5) this.petUntil = 0;
    const stroking = !this.o.still && ((this.hasPointer && this.overAlice()) || performance.now() < this.petUntil);
    this.petAmount = damp(this.petAmount, stroking ? 1 : 0, stroking ? 5 : 1.6, dt);
    // In bed nothing happens until the hand has really arrived.
    const inBed = b > 11.9 && b < 12.38;
    s.petted = this.petAmount * (inBed ? this.contact ** 3 : 1);
    s.side = damp(s.side, stroking && this.hasPointer && this.overAlice() ? clamp((this.pointer.x - 0.32) * 5, -1, 1) : 0.25, 4, dt);

    this.ray.setFromCamera(this.pointer, this.camera);
    const depth = this.camera.position.distanceTo(s.position) * 0.72;
    // Awake on the sill she has the snow to look at.
    if (atDesk(b)) s.look.set(4, 0.6, -14); else s.look.copy(this.hasPointer && b > 12.5 ? this.ray.ray.at(depth, this.w) : this.camera.position);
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
    // Whatever is being done, he turns to look at it.
    const i = ACT_AT.indexOf(Math.round(b));
    if (i >= 0) { const n = ACT_AT[i]!, m = MODEL[ACTS[i]!]; s.look.lerp(this.v.set(m === undefined ? SLAB.x - 0.1 : SPOTS[m]![0], SLAB.top + 0.1, SLAB.z), pulse(b, n - 0.16, n + 0.36, 0.1) * 0.85); }

    // Coffee, now and then. A sip that has begun is always finished, and the mug is only ever where his hand is.
    const sip = this.sip, may = ((b > 0.62 && b < 0.95) || (b > 14.75 && b < 15.4)) && !still;
    if (snap) sip.p = -1;
    const drunk = sip.p;
    if (sip.p >= 0) { sip.p += (dt / 5.4) * (may ? 1 : 2); if (sip.p >= 1) { sip.p = -1; sip.wait = 4.5; } }
    else if (may && (sip.wait -= dt) <= 0) sip.p = 0;
    else if (!may) sip.wait = 0.5;
    if (sip.p >= 0.2 && drunk < 0.2) this.sounds.push({ at: 0, sound: 'mug', how: { gain: 0.3, rate: 1.2, pan: -0.15 } });
    if (sip.p >= 0.84 && drunk < 0.84) this.sounds.push({ at: 0, sound: 'mug', how: { pan: -0.15 } });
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
    mug.visible = this.room.steam.visible = !(b > 5.5 && b < 6.5);
    this.room.steam.position.set(mug.position.x, mug.position.y + 0.1, mug.position.z);
    this.room.steam.rotation.y = Math.atan2(this.camera.position.x - mug.position.x, this.camera.position.z - mug.position.z);
  }

  /** What everybody said, and at the very end what the visitor says. */
  private poseNotes(b: number, dt: number, t: number) {
    this.land.visitor.hit.getWorldPosition(this.lit);
    const of = (a: Act) => ACTS.indexOf(a), here = CHAPTERS[Math.round(b)]!;
    if (this.notes.group.visible) this.notes.update({
      beat: b, sorted: this.solving[of('notes')]!, solved: GROUPS.map((a) => this.solving[of(a)]!), now: GROUPS.indexOf(here === 'records' ? 'board' : (here as Act)),
      wall: track(WALL, b), turned: this.reached[of('root')]!, laid: track(LAID, b), window: this.lit, city: b < 0.6,
    }, this.o.still ? 11 : t);
    this.letter.update(ramp(b, 15.72, 15.94), this.camera, this.lit, dt, t, this.o.still);
  }
  /** The visitor's own sheet, as it is being written, and on its way. */
  write(text: string) { this.letter.write(text); }
  send() { this.letter.send(); }
  get sending() { return this.letter.sent > 0; }

  /** The slab, the hands that work on it, and what is put on top. In his head the same things are giants. */
  private poseWork(b: number, dt: number, t: number) {
    const dream = isDream(b), u = (a: Act) => this.reached[ACTS.indexOf(a)]!, over = dream ? -1 : this.overAct();
    const landing = Math.max(...ARRIVE.map(([, end]) => pulse(b, end - 0.03, end + 0.05, 0.12)));
    if (!dream) {
      const pc = this.v.set(-0.62 - SLAB.x, 0.36, -1.555 - SLAB.z), kit = u('kit');
      this.platform.update({ out: track(OUT, b), joined: ramp(u('pages'), 0.26, 0.76), styled: smooth((kit - 0.4) / 0.52), door: u('gate'), under: u('under'), sunk: track(SUNK, b), landing }, { at: pc, turn: 0.2 });
    }
    if (this.links.group.visible) this.links.update({ down: track(DOCK, b), joined: this.solving[ACTS.indexOf('link')]!, near: Math.max(ramp(0.52 - Math.abs(b - ACT_AT[ACTS.indexOf('link')]!), 0, 0.1), ramp(b, 14.6, 14.8) * 0.5) }, this.o.still ? 6 : t, this.o.still);
    if (this.problems.group.visible) {
      const lean = track(LEAN, b);
      this.problems.all.forEach(({ group }, i) => {
        const [from, to]: [Stand, Stand] = dream ? GIANTS[i]! : [SPOTS[i]!, SPOTS[i]!], k = smooth(clamp(lean * 1.3 - i * 0.08));
        const at = (c: number) => lerp(from[c]!, to[c]!, k);
        // The one being looked at turns a little with the pointer and answers when it is touched.
        const act = over >= 0 && MODEL[ACTS[over]!] === i && this.solving[over]! < 0.5, turned = dream ? 0 : clamp(1 - Math.min(...ACTS.map((a, n) => (MODEL[a] === i ? Math.abs(b - ACT_AT[n]!) : 9))) * 2.2);
        const lift = (this.lifted[i] = damp(this.lifted[i]!, act ? 1 : 0, 9, dt)), [start, end] = ARRIVE[i]!, down = dream ? 1 : ramp(b, start, end);
        group.visible = dream || down > 0.001;
        group.position.set(at(0), at(1) + lift * 0.012 + (1 - down) * 0.3, at(2));
        group.rotation.set(at(3), at(4) + this.aim.x * 0.3 * turned, at(5));
        if (dream && !this.o.still) { group.rotation.z += wobble(t * 0.7, i) * 0.035 * (1 + lean); group.position.y += wobble(t * 0.5, i + 3) * 0.16; }
        group.scale.setScalar(at(6) * (1 + lift * 0.035) * (0.86 + 0.14 * down));
      });
      const s = (a: Act) => this.solving[ACTS.indexOf(a)]!;
      // Only what is being talked about keeps moving; at the very end all of it does.
      const near = this.problems.all.map((_, i) => Math.max(ramp(b, 14.6, 14.8), ...ACTS.map((a, n) => (MODEL[a] === i ? ramp(0.56 - Math.abs(b - ACT_AT[n]!), 0, 0.1) : 0))));
      this.problems.update(dream ? NOTHING : [s('ship'), s('rules'), s('board')], dream ? 0 : u('records'), this.o.still ? 0.7 : t, near);
    }
    this.poseHands(b);
  }

  /** Whose hand is where. One act at a time: in, the one thing it came to do, and out again. */
  private poseHands(b: number) {
    if (!atDesk(b)) return;
    const n = ACT_AT.indexOf(Math.round(b)), act = ACTS[n], u = n < 0 ? 0 : this.reached[n]!, { camera, hand, mate, platform } = this, at = this.w;
    hand.group.visible = mate.group.visible = false;
    platform.press(0, 0);
    if (!act || u <= 0 || u >= 1 || Math.abs(b - ACT_AT[n]!) > 0.46) return;
    const near = ramp(u, 0, 0.24) * (1 - ramp(u, 0.8, 1)), k = ramp(u, 0.26, 0.76);
    const on = (x: number, y: number, z: number) => at.set(SLAB.x + x, SLAB.base + y, SLAB.z + z);
    // One sweep of the arm over everything that lies there.
    if (act === 'notes') hand.work(near, camera, on(lerp(0.4, 0.0, k), 0.03, lerp(0.12, -0.06, k)), [-0.9, -0.2, -0.38], [-0.12, -0.98, 0.15]);
    // He turns one of them over; the rest follow.
    if (act === 'root') { const go = ramp(u, 0, 0.15) * (1 - ramp(u, 0.27, 0.44)); hand.work(go, camera, this.notes.first(at).add(this.v.set(0.03 - ramp(u, 0.13, 0.3) * 0.06, -0.012, 0.02)), [-0.42, 0.86, -0.3], [-0.5, -0.2, -0.84]); }
    if (act === 'pages') hand.work(near, camera, on(lerp(0.508, 0.455, k), 0.09, 0.05), [-0.42, -0.22, -0.88], [-0.86, -0.3, 0.42]);
    if (act === 'kit') {
      // Down with the die, a moment of weight, and up again.
      const down = ramp(u, 0.24, 0.4) * (1 - ramp(u, 0.56, 0.74));
      platform.press(down, near);
      if (near > 0.01) hand.work(1, camera, on(DIE.x + (1 - near) * 0.5, 0.095 + 0.104 + (1 - down) * 0.09 + (1 - near) * 0.12, DIE.z + (1 - near) * 0.3), [-0.8, -0.42, -0.44], [-0.12, -0.92, 0.38], 0.07);
    }
    if (act === 'gate') hand.work(near, camera, on(GATE.x + 0.055 + (1 - k) * 0.34, 0.185, GATE.z + 0.006), [-0.2, -0.12, -0.97], [-1, 0, 0.12]);
    if (act === 'under') {
      // He draws the old blocks out; somebody else slides the new parts in.
      for (let i = 0; i < 3; i++) {
        const q = turnOf(u, i), out = ramp(q, 0, 0.42), away = ramp(q, 0.34, 0.75), push = ramp(q, 0.42, 0.98);
        if (q > 0 && q < 0.72) hand.work(1, camera, on(OLD[i]! + 0.07 + away * 0.75 + (1 - ramp(q, 0, 0.1)) * 0.6, 0.066 + away * 0.1 + (1 - ramp(q, 0, 0.1)) * 0.06, 0.152 + out * 0.36 + away * 0.05), [-0.86, -0.16, -0.48], [-0.1, -1, 0.1]);
        if (q > 0.42 && q < 1) mate.work(1 - ramp(q, 0.9, 1), camera, on(OLD[i]! - 0.06 - (1 - push) * 0.3, 0.06, 0.16 + (1 - push) * 0.42), [-0.8, -0.14, -0.58], [-0.1, -1, 0.1]);
      }
    }
    const model = act === 'rules' ? 1 : act === 'board' ? 2 : 0;
    if (!model) return;
    const { group } = this.problems.all[model]!;
    group.updateMatrixWorld(true);
    if (act === 'rules') { group.localToWorld(at.set(0.255 + (1 - Math.sin(k * Math.PI)) * 0.02, lerp(0.14, 0.74, k), 0.14)); hand.work(near, camera, at, [-0.1, -0.06, -0.99], [-1, 0.02, 0.06]); }
    // The board, by its top edge, from lying on its back until it stands.
    else { const a = (1 - smooth(clamp(this.solving[n]! / 0.62))) * 1.5; group.localToWorld(at.set(0.27, 0.05 + Math.cos(a) * 0.66, -0.36 - Math.sin(a) * 0.66)); hand.work(near, camera, at, [-0.12, -0.42, -0.9], [-0.1, -0.9, 0.42]); }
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
      const edge = (1 - ramp(this.v.x + half, 0.9, 1.02)) * (1 - ramp(this.v.y, 0.74, 0.86)), clear = (this.camera.aspect < 1.2 ? 1 : ramp(left, -0.36, -0.22)) * (big && lean > 0.5 ? 1 : edge);
      const shown = w.spare ? clamp((performance.now() - w.born) / 350) : ramp(b, big ? 10.51 : 10.54 + (i % 7) * 0.06, big ? 10.64 : 10.69 + (i % 7) * 0.06);
      if (w.spare) mesh.scale.setScalar(0.4 + 0.6 * smooth(shown));
      uSeen.value = clamp((far - 1.6) / 1.4) * clamp((big ? 30 : 21) - far, 0, 6) / 6 * shown * clear * (big ? 1 : 0.5 - 0.32 * lean);
    });
  }

  /** Strokes Alice for a moment, for people who press the button instead of finding her. */
  pet() { this.petUntil = performance.now() + 5200; }
  private petUntil = 0;
}

const cam: number[] = [], NOTHING = [0, 0, 0];
const isDream = (b: number) => SHOTS[shotAt(b)]!.place === 'dream', atDesk = (b: number) => SHOTS[shotAt(b)]!.place === 'desk';
/** Which of the three things on the slab an act is about; the others are about the slab itself. */
const MODEL: Partial<Record<Act, number>> = { ship: 0, rules: 1, records: 2, board: 2 };
/** Acts that wait for a hand, and how many seconds each takes when somebody asks for it. */
const REACHED = new Set<Act>(['notes', 'pages', 'kit', 'gate', 'rules', 'board']);
const PACE: Record<Act, number> = { notes: 3.4, root: 3.6, link: 3.8, pages: 2.6, kit: 3, gate: 3, under: 6.5, ship: 1.7, rules: 3, records: 4.5, board: 3.4 };
/** Where the four big thoughts hang at the end, in half-screen heights from the middle of the picture. */
const LINES = [[-0.3, 0.68], [0.34, 0.4], [-0.3, 0.12], [0.3, -0.16]] as const;
/** The mug at his mouth, and his hand on its handle. */
const LIPS = new Vector3(-0.355, 1.098, -0.845), HANDLE = new Vector3(0.066, 0.056, 0.004);
const tmpColor = new Color();
const TEAL = new Color('#4fa7a2');
