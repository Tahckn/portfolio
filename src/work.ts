import './work.css';

/* syncparty in one gesture: pause one screen and the other stops with it, a beat later. */
const party = document.getElementById('party')!;
const button = document.getElementById('sync') as HTMLButtonElement;
const screens = [...party.querySelectorAll('figure')];
button.addEventListener('click', () => {
  const pause = button.textContent === button.dataset.pause;
  button.textContent = pause ? button.dataset.play! : button.dataset.pause!;
  button.setAttribute('aria-label', pause ? button.dataset.playBoth! : button.dataset.pauseBoth!);
  screens.forEach((s, i) => setTimeout(() => {
    s.classList.toggle('paused', pause);
    // Line both films up on the same frame, as the real thing does.
    const lead = screens[0]!.getAnimations({ subtree: true });
    if (i) s.getAnimations({ subtree: true }).forEach((a, k) => { if (lead[k]) a.currentTime = lead[k].currentTime; });
  }, i * 140));
});

/* Films only run while they are on screen. */
new IntersectionObserver(([e]) => party.classList.toggle('away', !e!.isIntersecting)).observe(party);

/* A torch per dark room. It wanders on its own until a pointer or finger takes it. */
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const torches = [...document.querySelectorAll<HTMLElement>('.torch')].map((el, i) => {
    const t = { el, x: 0.62, y: 0.55, gx: 0.62, gy: 0.55, held: 0, seen: false, i };
    const aim = (e: PointerEvent) => { const r = el.getBoundingClientRect(); t.gx = (e.clientX - r.left) / r.width; t.gy = (e.clientY - r.top) / r.height; t.held = performance.now(); };
    el.addEventListener('pointermove', aim, { passive: true });
    el.addEventListener('pointerdown', aim, { passive: true });
    new IntersectionObserver(([e]) => { const was = t.seen; t.seen = e!.isIntersecting; if (t.seen && !was) wake(); }).observe(el);
    return t;
  });
  let running = false, last = 0;
  const wake = () => { if (!running) { running = true; last = performance.now(); requestAnimationFrame(step); } };
  const step = (now: number) => {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    let any = false;
    for (const t of torches) {
      if (!t.seen) continue;
      any = true;
      if (now - t.held > 1800) { t.gx = 0.5 + Math.sin(now / 2900 + t.i) * 0.3; t.gy = 0.55 + Math.sin(now / 2100 + t.i * 2) * 0.2; }
      const k = 1 - Math.exp(-(now - t.held > 1800 ? 1.6 : 11) * dt);
      t.x += (t.gx - t.x) * k;
      t.y += (t.gy - t.y) * k;
      t.el.style.setProperty('--x', `${(t.x * 100).toFixed(2)}%`);
      t.el.style.setProperty('--y', `${(t.y * 100).toFixed(2)}%`);
    }
    if (any) requestAnimationFrame(step);
    else running = false;
  };
}
