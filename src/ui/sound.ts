import { purr } from './purr';

/**
 * Everything you hear is synthesised. Two buses: `noise` is what goes on inside his head and `calm` is the room.
 * The nightmare piles up on the first one; the moment Alice starts to purr it is cut, not faded.
 */
export interface Mix { wind: number; purr: number; chaos: number; typing: boolean; nag: 'phone' | 'mail' | null }

export class Sound {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private noise!: GainNode;
  private calm!: GainNode;
  private wind!: GainNode;
  private windTone!: BiquadFilterNode;
  private purr!: GainNode;
  private drone!: GainNode;
  private crowd!: GainNode;
  private next = { ring: 0, tick: 0, ping: 0, key: 0, heart: 0, nag: 0 };
  private loud = false;
  on = false;

  async toggle(on = !this.on) {
    this.on = on;
    if (!this.ctx) this.build();
    if (this.on) await this.ctx!.resume();
    this.master.gain.setTargetAtTime(this.on ? 0.85 : 0, this.ctx!.currentTime, 0.25);
    return this.on;
  }

  /** Falls silent while the tab is in the background. */
  hush(hidden: boolean) {
    if (!this.ctx || !this.on) return;
    void (hidden ? this.ctx.suspend() : this.ctx.resume());
  }

  private build() {
    const c = (this.ctx = new AudioContext());
    this.master = new GainNode(c, { gain: 0 });
    const limit = new DynamicsCompressorNode(c, { threshold: -14, ratio: 8, attack: 0.004, release: 0.2 });
    this.master.connect(limit).connect(c.destination);
    this.noise = new GainNode(c, { gain: 0 });
    this.calm = new GainNode(c, { gain: 1 });
    this.noise.connect(this.master);
    this.calm.connect(this.master);
    const buffer = c.createBuffer(1, c.sampleRate * 4, c.sampleRate);
    const d = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) { last = (last + 0.025 * (Math.random() * 2 - 1)) / 1.025; d[i] = last * 3.4; }
    // Crossfade the seam so the loop is silent.
    const seam = c.sampleRate / 4;
    for (let i = 0; i < seam; i++) d[d.length - seam + i] = d[d.length - seam + i]! * (1 - i / seam) + d[i]! * (i / seam);
    const loop = () => { const s = new AudioBufferSourceNode(c, { buffer, loop: true }); s.start(); return s; };
    this.windTone = new BiquadFilterNode(c, { type: 'bandpass', frequency: 420, Q: 0.7 });
    this.wind = new GainNode(c, { gain: 0 });
    loop().connect(this.windTone).connect(this.wind).connect(this.calm);
    this.purr = new GainNode(c, { gain: 0 });
    const voice = purr(c.sampleRate), cat = c.createBuffer(1, voice.length, c.sampleRate);
    cat.getChannelData(0).set(voice);
    const alice = new AudioBufferSourceNode(c, { buffer: cat, loop: true });
    alice.connect(this.purr).connect(this.calm);
    alice.start();
    // Under the nightmare: two strings that do not agree, and a crowd that never quite says anything.
    this.drone = new GainNode(c, { gain: 0 });
    const dark = new BiquadFilterNode(c, { type: 'lowpass', frequency: 240 });
    for (const f of [41, 43.6, 61.7]) { const o = new OscillatorNode(c, { type: 'sawtooth', frequency: f }); o.connect(dark); o.start(); }
    dark.connect(this.drone).connect(this.noise);
    this.crowd = new GainNode(c, { gain: 0 });
    for (const [f, rate] of [[520, 3.1], [860, 4.3], [1350, 5.2]] as const) {
      const tongue = new GainNode(c, { gain: 0.5 }), lips = new OscillatorNode(c, { frequency: rate });
      lips.connect(new GainNode(c, { gain: 0.5 })).connect(tongue.gain); lips.start();
      loop().connect(new BiquadFilterNode(c, { type: 'bandpass', frequency: f, Q: 5 })).connect(tongue).connect(this.crowd);
    }
    this.crowd.connect(this.noise);
  }

  update({ wind, purr: purring, chaos, typing, nag }: Mix) {
    if (!this.on || !this.ctx) return;
    const t = this.ctx.currentTime, loud = chaos > 0.02;
    if (loud) this.noise.gain.setTargetAtTime(0.35 + chaos * 0.65, t, 0.2);
    else if (this.loud) {
      // Silence is an event of its own: everything already scheduled stops with it.
      this.noise.gain.cancelScheduledValues(t);
      this.noise.gain.setValueAtTime(0, t);
    }
    this.loud = loud;
    // Nothing else is allowed to sound in the first moment with her, not even the wind.
    this.wind.gain.setTargetAtTime(loud || purring > 0.8 ? 0 : 0.035 + wind * 0.3, t, loud ? 0.4 : 1.2);
    this.windTone.frequency.setTargetAtTime(260 + wind * 420, t, 0.5);
    this.purr.gain.setTargetAtTime(purring * 0.5, t, purring > 0.5 ? 0.6 : 0.3);
    this.drone.gain.setTargetAtTime(chaos * 0.2, t, 0.3);
    this.crowd.gain.setTargetAtTime(Math.max(0, chaos - 0.25) * 1.5, t, 0.4);
    if (nag) this.bother(nag, t); else this.next.nag = t + 0.5;
    if (loud) this.pile(chaos, t);
    else if (typing && t > this.next.key) { this.key(this.calm, 0.6); this.next.key = t + 0.07 + Math.random() * 0.12; }
  }

  /** Somewhere in the flat a phone, or a message coming in. Quiet, and it does not stop by itself. */
  private bother(what: 'phone' | 'mail', t: number) {
    if (t < this.next.nag) return;
    this.next.nag = t + (what === 'phone' ? 3.4 : 2.6);
    if (what === 'phone') for (const wait of [0, 0.46]) for (let i = 0; i < 8; i++) this.ping(this.calm, i % 2 ? 1180 : 1420, 0.011, 0.07, 'sine', wait + i * 0.042);
    else { this.ping(this.calm, 988, 0.022, 0.3); this.ping(this.calm, 1318, 0.016, 0.34, 'sine', 0.1); }
  }

  /** The more there is on his mind, the closer together everything comes. */
  private pile(c: number, t: number) {
    const due = (k: keyof typeof this.next, every: number) => { if (t < this.next[k]) return false; this.next[k] = t + every * (0.85 + Math.random() * 0.3); return true; };
    if (due('ring', 3 - c * 1.5)) this.ring();
    if (due('tick', 0.62 - c * 0.22)) this.ping(this.noise, 2400, 0.05 + c * 0.05, 0.03, 'square');
    if (c > 0.35 && due('ping', 1.5 - c * 1.05)) { const f = [880, 1175, 988, 1320][Math.floor(Math.random() * 4)]!; this.ping(this.noise, f, 0.07, 0.35); this.ping(this.noise, f * 1.5, 0.045, 0.3, 'sine', 0.09); }
    if (c > 0.5 && due('key', 0.2 - c * 0.1)) this.key(this.noise, 1);
    if (c > 0.65 && due('heart', 1.05 - c * 0.45)) { this.ping(this.noise, 52, 0.8, 0.22); this.ping(this.noise, 46, 0.6, 0.26, 'sine', 0.17); }
  }

  /** A sheet of paper being picked up and let go. */
  paper() {
    if (!this.on || !this.ctx) return;
    const c = this.ctx, t = c.currentTime, n = Math.floor(c.sampleRate * 0.5), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) { const x = i / n; d[i] = (Math.random() * 2 - 1) * (Math.sin(x * Math.PI) ** 2) * (0.35 + 0.65 * Math.abs(Math.sin(x * 31 + Math.sin(x * 90)))); }
    const g = new GainNode(c, { gain: 0.07 });
    const s = new AudioBufferSourceNode(c, { buffer: b });
    s.connect(new BiquadFilterNode(c, { type: 'bandpass', frequency: 3200, Q: 0.6 })).connect(g).connect(this.calm);
    s.start(t);
  }

  private ping(to: AudioNode, freq: number, gain: number, decay: number, type: OscillatorType = 'sine', wait = 0) {
    if (!this.on || !this.ctx) return;
    const c = this.ctx, t = c.currentTime + wait;
    const g = new GainNode(c, { gain: 0 });
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    const o = new OscillatorNode(c, { frequency: freq, type });
    o.connect(g).connect(to);
    o.start(t);
    o.stop(t + decay);
  }
  private key(to: AudioNode, gain: number) { this.ping(to, 170 + Math.random() * 50, 0.11 * gain, 0.05, 'triangle'); this.ping(to, 1500 + Math.random() * 500, 0.017 * gain, 0.022, 'square'); }
  /** Two bursts of a desk phone. */
  private ring() { for (const wait of [0, 0.46]) for (let i = 0; i < 8; i++) this.ping(this.noise, i % 2 ? 1180 : 1420, 0.05, 0.07, 'sine', wait + i * 0.042); }
  /** A thought coming apart into two. */
  pop() { this.ping(this.noise, 540, 0.12, 0.09, 'triangle'); this.ping(this.noise, 760, 0.1, 0.12, 'triangle', 0.07); }
  /** Something falls into place. */
  settle() { this.ping(this.calm, 98, 0.26, 0.5); this.ping(this.calm, 392, 0.05, 1.1); this.ping(this.calm, 587, 0.035, 1.5, 'sine', 0.06); }
}
