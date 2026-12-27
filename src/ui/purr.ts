/**
 * One loop of a cat purring, as samples. A purr is the voice box opening and closing about 25 times a second, in and
 * out, without a pause for breath. Each opening is a small thud that rings in the chest and throat; breathing out is
 * louder and a touch quicker than breathing in.
 */
export function purr(rate: number, random = Math.random): Float32Array {
  const breaths = 6;
  const halves = Array.from({ length: breaths * 2 }, (_, i) => {
    const out = i % 2 === 0;
    return { out, long: (out ? 1.12 : 0.86) * (0.94 + random() * 0.12), pace: (out ? 26.4 : 23.6) * (0.98 + random() * 0.04), loud: (out ? 1 : 0.6) * (0.9 + random() * 0.2) };
  });
  const total = halves.reduce((s, h) => s + h.long, 0);
  const wave = new Float32Array(Math.round(total * rate));
  // Where the thud rings: frequency, strength, how fast it dies away.
  const body = [[78, 0.75, 34], [142, 1, 46], [233, 0.72, 62], [345, 0.68, 80], [520, 0.44, 105], [790, 0.22, 140], [1180, 0.08, 190]] as const;
  const thud = Math.round(0.075 * rate);
  let start = 0;
  for (const h of halves) {
    // Swells in, holds, and gives way to the next half before it has quite died down.
    const swell = (t: number) => { const u = t / h.long; return Math.min(1, u / 0.16) ** 1.4 * Math.min(1, (1 - u) / 0.12) ** 0.8 * (0.82 + 0.18 * Math.sin(u * Math.PI)); };
    for (let t = 0; t < h.long; ) {
      const force = h.loud * swell(t) * (0.8 + random() * 0.4), from = Math.round((start + t) * rate);
      // No two openings are quite the same; the ringing shifts a little and some land twice.
      const shift = 0.95 + random() * 0.1 - (h.out ? 0 : 0.05), double = random() < 0.35 ? 0.006 + random() * 0.004 : 0;
      for (const [f, a, d] of body) {
        const w = 2 * Math.PI * f * shift, strength = force * a * (0.75 + random() * 0.5);
        for (let i = 0; i < thud && from + i < wave.length; i++) {
          const x = i / rate;
          let v = Math.sin(w * x) * Math.exp(-d * x) * Math.min(1, x / 0.0016);
          if (double && x > double) v += 0.5 * Math.sin(w * (x - double)) * Math.exp(-d * (x - double));
          wave[from + i]! += v * strength;
        }
      }
      t += (1 / h.pace) * (0.955 + random() * 0.09);
    }
    // Air going past, mostly heard on the way in.
    let slow = 0, fast = 0;
    for (let i = Math.round(start * rate), n = Math.min(Math.round((start + h.long) * rate), wave.length), i0 = i; i < n; i++) {
      const white = random() * 2 - 1;
      fast += (white - fast) * (1 - Math.exp((-2 * Math.PI * 1500) / rate));
      slow += (fast - slow) * (1 - Math.exp((-2 * Math.PI * 420) / rate));
      wave[i]! += (fast - slow) * swell((i - i0) / rate) * (h.out ? 0.1 : 0.17);
    }
    start += h.long;
  }
  let top = 0;
  for (const v of wave) top = Math.max(top, Math.abs(v));
  const edge = Math.round(0.01 * rate);
  for (let i = 0; i < wave.length; i++) {
    // Rounded off like something heard through fur, and silent at the seam.
    const v = (wave[i]! / top) * 1.6;
    wave[i] = Math.tanh(v) * 0.8 * Math.min(1, i / edge, (wave.length - 1 - i) / edge);
  }
  return wave;
}
