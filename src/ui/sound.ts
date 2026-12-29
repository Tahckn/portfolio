import { FOLEY, space, TAKES, type Foley } from './foley';
import { purr } from './purr';

/**
 * Everything you hear is synthesised. Things are struck, dragged and set down (`foley.ts`); this is where they are in
 * the room, how loud, and what gives way to what. Two sides: `noise` is what goes on inside his head and `calm` is the
 * room. The nightmare piles up on the first one; the moment Alice starts to purr it is cut, not faded.
 */
export interface Mix {
  wind: number; purr: number; chaos: number; typing: boolean; nag: 'phone' | 'mail' | null;
  /** How much paper is in the air. */
  paper: number;
  /** 0: in the room, behind glass; 1: out over the roofs. */
  outside: number;
}
/** How a sound is played. `wet` is how much of the room it brings along, `wait` seconds from now. */
export interface Hit { gain?: number; pan?: number; rate?: number; wet?: number; wait?: number; head?: boolean }

/** What each is worth next to the others when nothing else is asked for. */
const LEVEL: Record<Foley, number> = {
  flick: 0.3, land: 0.34, rustle: 0.34, sheet: 0.34, knock: 0.34, set: 0.42, drag: 0.7, tile: 0.3, stamp: 0.44, lift: 0.4, fall: 0.42,
  latch: 0.36, bridge: 0.36, mug: 0.3, key: 0.17, flock: 0.6, phone: 0.2, horn: 0.09, heart: 0.8, note: 0.045,
};
/** How far behind everything else the weather and the streets are. */
const BED = 0.32;
/** Heavy enough for the room to hold its breath. */
const HEAVY = new Set<Foley>(['stamp', 'set', 'fall', 'bridge', 'sheet']);
/** Long, and nothing up there to lose: a half or a quarter of the samples will do. */
const DARK: Partial<Record<Foley, number>> = { horn: 4, heart: 2, note: 2, stamp: 2 };
/** Always at the pitch they are asked for. */
const TUNED = new Set<Foley>(['note', 'horn', 'phone']);
/** What will be needed first is made first. */
const ORDER: Foley[] = ['key', 'land', 'rustle', 'note', 'flick', 'sheet', 'mug', 'set', 'tile', 'stamp', 'lift', 'drag', 'latch', 'fall', 'bridge', 'flock', 'knock', 'horn', 'phone', 'heart'];
/** One note for every step that is finished, in half tones from the D of `note`. Together they are one open chord. */
const CHORD = [-12, -5, 0, 2, 4, 7, 9, 12, 14, 16, 19];

export class Sound {
  private ctx: BaseAudioContext | null = null;
  private master!: GainNode;
  private noise!: GainNode;
  private calm!: GainNode;
  /** What never stops: wind and streets. It makes way for whatever is heavy. */
  private bed!: GainNode;
  /** What is sent here comes back from the walls of his room, or from a place that has none. */
  private room!: GainNode;
  private nowhere!: GainNode;
  private wind!: GainNode;
  private windTone!: BiquadFilterNode;
  private street!: GainNode;
  private glass!: BiquadFilterNode;
  private purr!: GainNode;
  private drone!: GainNode;
  private crowd!: GainNode;
  private takes = new Map<Foley, AudioBuffer[]>();
  private last = new Map<Foley, { at: number; take: number }>();
  private next = { ring: 0, tick: 0, flick: 0, key: 0, heart: 0, nag: 0, car: 0 };
  private voices = 0;
  private loud = false;
  on = false;

  /** `make` can hand in a context that renders to a file, for measuring what this sounds like. */
  constructor(private make: () => BaseAudioContext = () => new AudioContext()) {}

  async toggle(on = !this.on) {
    this.on = on;
    if (!this.ctx) this.build();
    const c = this.ctx!;
    if (this.on && c instanceof AudioContext) await c.resume();
    this.master.gain.setTargetAtTime(this.on ? 0.62 : 0, c.currentTime, 0.25);
    return this.on;
  }

  /** Falls silent while the tab is in the background. */
  hush(hidden: boolean) {
    if (!(this.ctx instanceof AudioContext) || !this.on) return;
    void (hidden ? this.ctx.suspend() : this.ctx.resume());
  }

  private build() {
    const c = (this.ctx = this.make());
    this.master = new GainNode(c, { gain: 0 });
    // First it is held together, then nothing is allowed over the top.
    const glue = new DynamicsCompressorNode(c, { threshold: -14, knee: 10, ratio: 2, attack: 0.012, release: 0.22 });
    const top = new DynamicsCompressorNode(c, { threshold: -4, knee: 0, ratio: 20, attack: 0.001, release: 0.09 });
    this.master.connect(glue).connect(top).connect(c.destination);
    this.noise = new GainNode(c, { gain: 0 });
    this.calm = new GainNode(c);
    this.bed = new GainNode(c, { gain: BED });
    this.noise.connect(this.master);
    this.calm.connect(this.master);
    // What small speakers cannot do anyway would only cover the rest.
    this.bed.connect(new BiquadFilterNode(c, { type: 'highpass', frequency: 85, Q: 0.5 })).connect(this.calm);
    // His room: small, a rug, a bed, books. And the place where the city hangs upside down, which has no walls.
    const place = (seconds: number, dark: number, walls: number[], out: AudioNode, level: number) => {
      const b = c.createBuffer(2, Math.ceil(c.sampleRate * seconds), c.sampleRate);
      space(c.sampleRate, seconds, dark, walls).forEach((side, i) => b.getChannelData(i).set(side));
      const send = new GainNode(c);
      send.connect(new ConvolverNode(c, { buffer: b, disableNormalization: true })).connect(new GainNode(c, { gain: level })).connect(out);
      return send;
    };
    this.room = place(0.62, 5200, [7, 11, 16, 23, 31], this.calm, 0.9);
    this.nowhere = place(2.8, 2300, [41, 67, 98], this.noise, 0.8);

    // Two runs of the same noise, one for each ear.
    const buffer = c.createBuffer(2, c.sampleRate * 6, c.sampleRate), seam = c.sampleRate / 4;
    for (const side of [0, 1]) {
      const d = buffer.getChannelData(side);
      let last = 0;
      for (let i = 0; i < d.length; i++) { last = (last + 0.025 * (Math.random() * 2 - 1)) / 1.025; d[i] = last * 3.4; }
      // Crossfade the seam so the loop is silent.
      for (let i = 0; i < seam; i++) d[d.length - seam + i] = d[d.length - seam + i]! * (1 - i / seam) + d[i]! * (i / seam);
    }
    const loop = (rate = 1) => { const s = new AudioBufferSourceNode(c, { buffer, loop: true, playbackRate: rate }); s.start(0, Math.random() * 5); return s; };
    /** Slowly more and less of something, never at the same pace as anything else. */
    const drift = (to: AudioParam, hz: number, depth: number) => { const o = new OscillatorNode(c, { frequency: hz }); o.connect(new GainNode(c, { gain: depth })).connect(to); o.start(); };
    // Wind around the corner of the house: a low push, and a whistle that comes and goes in the gaps of the window.
    this.wind = new GainNode(c, { gain: 0 });
    this.windTone = new BiquadFilterNode(c, { type: 'bandpass', frequency: 420, Q: 0.7 });
    const gust = new GainNode(c, { gain: 0.75 }), gap = new BiquadFilterNode(c, { type: 'bandpass', frequency: 880, Q: 9 }), whistle = new GainNode(c, { gain: 0.5 });
    drift(gust.gain, 0.11, 0.2); drift(gust.gain, 0.043, 0.16); drift(gap.frequency, 0.07, 190); drift(gap.frequency, 0.19, 70); drift(whistle.gain, 0.09, 0.45);
    loop().connect(this.windTone).connect(gust).connect(this.wind);
    loop(1.13).connect(gap).connect(whistle).connect(gust);
    this.wind.connect(this.bed);
    // The streets: a floor of sound that the window takes the top off.
    this.street = new GainNode(c, { gain: 0 });
    this.glass = new BiquadFilterNode(c, { type: 'lowpass', frequency: 240, Q: 0.4 });
    const hum = new GainNode(c, { gain: 0.8 });
    drift(hum.gain, 0.06, 0.25);
    loop(0.8).connect(hum).connect(this.glass).connect(this.street).connect(this.bed);

    this.purr = new GainNode(c, { gain: 0 });
    const voice = purr(c.sampleRate), cat = c.createBuffer(1, voice.length, c.sampleRate);
    cat.getChannelData(0).set(voice);
    const alice = new AudioBufferSourceNode(c, { buffer: cat, loop: true });
    alice.connect(this.purr).connect(this.calm);
    this.purr.connect(new GainNode(c, { gain: 0.16 })).connect(this.room);
    alice.start();
    // Under the nightmare: strings that do not agree and cannot hold still, and a crowd that never quite says anything.
    this.drone = new GainNode(c, { gain: 0 });
    const dark = new BiquadFilterNode(c, { type: 'lowpass', frequency: 230, Q: 1.4 });
    drift(dark.frequency, 0.13, 70);
    [41, 41.35, 43.6, 61.7, 62.1].forEach((f, i) => {
      const o = new OscillatorNode(c, { type: 'sawtooth', frequency: f });
      drift(o.detune, 0.17 + i * 0.09, 14);
      o.connect(new StereoPannerNode(c, { pan: (i - 2) * 0.35 })).connect(dark);
      o.start();
    });
    dark.connect(this.drone).connect(this.noise);
    this.drone.connect(new GainNode(c, { gain: 0.35 })).connect(this.nowhere);
    this.crowd = new GainNode(c, { gain: 0 });
    for (const [f, rate, pan] of [[480, 2.9, -0.7], [620, 3.7, 0.5], [860, 4.3, -0.2], [1350, 5.2, 0.8], [2100, 4.7, -0.5]] as const) {
      const tongue = new GainNode(c, { gain: 0.42 }), mouth = new BiquadFilterNode(c, { type: 'bandpass', frequency: f, Q: 6 });
      drift(tongue.gain, rate, 0.3); drift(tongue.gain, rate * 0.37, 0.25); drift(mouth.frequency, rate * 0.61, f * 0.16);
      loop(1 + pan * 0.1).connect(mouth).connect(tongue).connect(new StereoPannerNode(c, { pan })).connect(this.crowd);
    }
    this.crowd.connect(this.noise);
    this.crowd.connect(new GainNode(c, { gain: 0.5 })).connect(this.nowhere);
    this.ready = this.record();
  }

  /** Resolves once every sound has been made. Until then those that are there can be heard already. */
  ready: Promise<void> = Promise.resolve();
  private async record() {
    const c = this.ctx!;
    for (const name of ORDER) {
      const rate = c.sampleRate / (DARK[name] ?? 1), list: AudioBuffer[] = [];
      this.takes.set(name, list);
      for (let i = 0; i < (TAKES[name] ?? 1); i++) {
        const samples = FOLEY[name](rate, Math.random), b = c.createBuffer(1, samples.length, rate);
        b.getChannelData(0).set(samples);
        list.push(b);
        // One at a time, so that nobody sees it being made.
        await new Promise((f) => setTimeout(f));
      }
    }
  }

  /** Something happens to a thing. */
  hit(name: Foley, { gain = 1, pan = 0, rate = 1, wet = 0.3, wait = 0, head = false }: Hit = {}) {
    const list = this.takes.get(name), c = this.ctx;
    if (!this.on || !c || !list?.length || this.voices > 34) return;
    const t = c.currentTime + wait, before = this.last.get(name), tuned = TUNED.has(name);
    // Whoever scrolls fast gets a handful of them, not one loud heap.
    if (before && !tuned && Math.abs(t - before.at) < 0.024) return;
    let take = Math.floor(Math.random() * list.length);
    if (list.length > 1 && take === before?.take) take = (take + 1) % list.length;
    this.last.set(name, { at: t, take });
    const chance = (spread: number) => (tuned ? 1 : 1 + (Math.random() - 0.5) * spread);
    const s = new AudioBufferSourceNode(c, { buffer: list[take]!, playbackRate: rate * chance(0.12) });
    const g = new GainNode(c, { gain: LEVEL[name] * gain * chance(0.3) }), p = new StereoPannerNode(c, { pan: Math.max(-1, Math.min(1, pan)) }), send = new GainNode(c, { gain: wet });
    s.connect(g).connect(p).connect(head ? this.noise : this.calm);
    g.connect(send).connect(head ? this.nowhere : this.room);
    this.voices++;
    s.onended = () => { this.voices--; p.disconnect(); send.disconnect(); };
    s.start(t);
    if (HEAVY.has(name) && !head && gain > 0.5) {
      this.bed.gain.cancelScheduledValues(t);
      this.bed.gain.setTargetAtTime(BED * 0.5, t, 0.012);
      this.bed.gain.setTargetAtTime(BED, t + 0.12, 0.28);
    }
  }

  update({ wind, purr: purring, chaos, typing, nag, paper, outside }: Mix) {
    if (!this.on || !this.ctx) return;
    const t = this.ctx.currentTime, loud = chaos > 0.02;
    if (loud) this.noise.gain.setTargetAtTime(0.3 + chaos * 0.52, t, 0.2);
    else if (this.loud) {
      // Silence is an event of its own: everything already scheduled stops with it.
      this.noise.gain.cancelScheduledValues(t);
      this.noise.gain.setValueAtTime(0, t);
    }
    this.loud = loud;
    // Nothing else is allowed to sound in the first moment with her, not even the wind.
    const still = loud || purring > 0.8;
    this.wind.gain.setTargetAtTime(still ? 0 : (0.05 + wind * 0.32) * (0.55 + outside * 0.75), t, loud ? 0.4 : 1.2);
    this.windTone.frequency.setTargetAtTime(240 + wind * 420 + outside * 160, t, 0.5);
    this.street.gain.setTargetAtTime(still ? 0 : 0.1 + outside * 0.2, t, loud ? 0.4 : 0.8);
    this.glass.frequency.setTargetAtTime(210 + outside * 620, t, 0.3);
    this.purr.gain.setTargetAtTime(purring * 0.36, t, purring > 0.5 ? 0.6 : 0.3);
    this.drone.gain.setTargetAtTime(chaos * 0.15, t, 0.3);
    this.crowd.gain.setTargetAtTime(Math.max(0, chaos - 0.2) * 1.7, t, 0.4);
    if (nag) this.bother(nag, t); else this.next.nag = t + 0.5;
    const due = (k: keyof typeof this.next, every: number) => { if (t < this.next[k]) return false; this.next[k] = t + every * (0.7 + Math.random() * 0.6); return true; };
    if (loud) { this.pile(chaos, due); return; }
    if (typing && due('key', 0.115)) this.hit('key', { pan: -0.34 + Math.random() * 0.1, gain: 0.7 + Math.random() * 0.4, wet: 0.35 });
    // One sheet now and then, out of the many that are in the air.
    if (paper > 0.05 && due('flick', 0.34 / paper)) this.hit('flick', { gain: 0.32 + Math.random() * 0.25, pan: 0.25 + (Math.random() - 0.5) * 0.9, rate: 0.9 + Math.random() * 0.35, wet: 0.5 + outside * 0.3 });
    if (outside > 0.6 && due('car', 7)) this.car(t);
  }

  /** A car a few streets away. */
  private car(t: number) {
    const c = this.ctx!, long = 3.6 + Math.random() * 1.6, from = Math.random() < 0.5 ? -0.9 : 0.9, n = Math.ceil(c.sampleRate * 2), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0, a = 0; i < n; i++) { a += (Math.random() * 2 - 1 - a) * 0.12; d[i] = a; }
    const s = new AudioBufferSourceNode(c, { buffer: b, loop: true }), g = new GainNode(c, { gain: 0 }), p = new StereoPannerNode(c, { pan: from }), f = new BiquadFilterNode(c, { type: 'bandpass', frequency: 260, Q: 0.8 });
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.055, t + long * 0.45); g.gain.exponentialRampToValueAtTime(0.0001, t + long);
    f.frequency.setValueAtTime(330, t); f.frequency.linearRampToValueAtTime(230, t + long);
    p.pan.setValueAtTime(from, t); p.pan.linearRampToValueAtTime(-from, t + long);
    s.connect(f).connect(g).connect(p).connect(this.bed);
    s.start(t); s.stop(t + long);
  }

  /** Somewhere in the flat a phone, or a message coming in. Quiet, and it does not stop by itself. */
  private bother(what: 'phone' | 'mail', t: number) {
    if (t < this.next.nag) return;
    this.next.nag = t + (what === 'phone' ? 3.6 : 2.6);
    if (what === 'phone') this.hit('phone', { gain: 0.5, pan: -0.55, wet: 1.3 });
    else [40, 45].forEach((half, i) => this.hit('note', { rate: 2 ** (half / 24), gain: 0.35, pan: -0.4, wet: 0.8, wait: i * 0.1 }));
  }

  /** The more there is on his mind, the closer together everything comes, and the further it is out of tune. */
  private pile(c: number, due: (k: keyof typeof this.next, every: number) => boolean) {
    const side = () => (Math.random() - 0.5) * 1.8;
    if (due('ring', 3 - c * 1.5)) this.hit('phone', { head: true, pan: side(), rate: 0.72 + Math.random() * 0.34, gain: 0.7 + c * 0.7, wet: 0.7 });
    if (due('tick', 0.62 - c * 0.22)) this.hit('latch', { head: true, rate: 1.5, gain: 0.35 + c * 0.4, pan: 0.2, wet: 0.35 });
    if (c > 0.3 && due('flick', 0.5 - c * 0.32)) this.hit('flick', { head: true, rate: 0.6 + Math.random() * 0.5, gain: 0.7 + c * 0.6, pan: side(), wet: 0.8 });
    if (c > 0.5 && due('key', 0.2 - c * 0.1)) this.hit('key', { head: true, gain: 1.5, pan: side(), wet: 0.4 });
    if (c > 0.6 && due('heart', 1.05 - c * 0.4)) this.hit('heart', { head: true, wet: 0.12 });
  }

  /** The visitor's own sheet, on its way to the window. */
  paper() { this.hit('rustle', { rate: 1.15, wet: 0.35 }); this.hit('flick', { wait: 0.75, pan: 0.35, rate: 0.85, gain: 0.8, wet: 0.6 }); }
  /** A thought coming apart into two. */
  pop() { for (const [wait, pan, rate] of [[0, -0.35, 1.2], [0.07, 0.35, 1.45]] as const) this.hit('flick', { head: true, rate, gain: 1.5, pan, wet: 0.7, wait }); }
  /** The `n`th step is finished: it leaves its note in the room. */
  settle(n: number) {
    const half = CHORD[Math.min(Math.max(n, 0), CHORD.length - 1)]!;
    this.hit('note', { rate: 2 ** (half / 12), pan: 0.25, wet: 0.9, gain: half < 0 ? 1.25 : 1 });
  }
  /** All of the notes, from the lowest up. */
  whole() { [-24, ...CHORD].forEach((half, i) => this.hit('note', { rate: 2 ** (half / 12), wait: i * 0.085, pan: (i / CHORD.length - 0.5) * 0.9, wet: 1, gain: half < -12 ? 1.1 : 0.95 - i * 0.03 })); }
}
