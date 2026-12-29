import Lenis from 'lenis';
import './style.css';
import { en } from './content/en';
import { tr } from './content/tr';
import { Sound } from './ui/sound';
import { EMAIL } from './content/types';
import { ACT_AT, ACTS, CHAPTERS, STAGES, type Act, type Chapter } from './world/chapters';
import { clamp, ramp, track } from './world/math';
import type { World } from './world/world';

const root = document.documentElement;
const copy = root.lang === 'tr' ? tr : en;
const $ = <T extends HTMLElement>(q: string) => document.querySelector<T>(q)!;
const query = new URLSearchParams(location.search);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = matchMedia('(max-width: 760px), (pointer: coarse)').matches || (navigator.hardwareConcurrency ?? 8) <= 4;

let lenis: Lenis | null = null;

/* Panels ---------------------------------------------------------------------- */
interface Panel { el: HTMLElement; parts: HTMLElement[]; shown: boolean }
const sections = CHAPTERS.map((id) => document.getElementById(id)!);
const panels: Panel[] = sections.map((s) => {
  const el = s.querySelector<HTMLElement>('.panel')!;
  return { el, parts: [...el.children] as HTMLElement[], shown: false };
});
const last = CHAPTERS.length - 1, ALICE_AT = CHAPTERS.indexOf('purr'), KIT = ACTS.indexOf('kit');
let anchors: number[] = [];
const measure = () => { const half = sections[0]!.offsetHeight / 2; anchors = sections.map((s) => s.offsetTop + s.offsetHeight / 2 - half); };
const beatAt = (y: number) => {
  let i = 0;
  while (i < last - 1 && y > anchors[i + 1]!) i++;
  return clamp(i + (y - anchors[i]!) / (anchors[i + 1]! - anchors[i]!), 0, last);
};

/** When a chapter's words start to go. Where something gets done they stay until what came of it has been read. */
const away = (i: number) => (ACT_AT.includes(i) ? 0.42 : CHAPTERS[i] === 'stuck' ? 0.09 : i === ALICE_AT ? 0.3 : 0.26);

function paintPanels(b: number) {
  panels.forEach((p, i) => {
    const d = b - i;
    const near = Math.abs(d) < 0.62;
    if (near !== p.shown) {
      p.shown = near;
      p.el.classList.toggle('on', near);
    }
    if (!near) return;
    p.parts.forEach((part, n) => {
      // With Alice nothing is said until the quiet has been felt.
      const from = i === ALICE_AT ? -0.12 + n * 0.05 : i === 1 ? -0.28 : -0.42;
      const enter = i === 0 ? 1 : ramp(d, from + n * 0.03, from + 0.18 + n * 0.03);
      const leave = i === last ? 0 : ramp(d, away(i) + n * 0.012, away(i) + 0.13 + n * 0.012);
      const on = enter * (1 - leave);
      part.style.opacity = on.toFixed(3);
      part.style.transform = still ? 'none' : `translate3d(0, ${((1 - enter) * 34 - leave * 30).toFixed(2)}px, 0)`;
    });
  });
}

/* The marks on the right ------------------------------------------------------------- */
const marks = $('.marks');
const stops = STAGES.map((id) => CHAPTERS.indexOf(id));
const knots = [...document.querySelectorAll<HTMLAnchorElement>('.marks a')];
let currentKnot = -1;
function paintMarks(b: number) {
  let k = 0;
  while (k < stops.length - 1 && b >= stops[k + 1]! - 0.5) k++;
  if (k !== currentKnot) {
    knots[currentKnot]?.removeAttribute('aria-current');
    knots[k]!.setAttribute('aria-current', 'step');
    currentKnot = k;
  }
  let i = 0;
  while (i < stops.length - 2 && b > stops[i + 1]!) i++;
  const done = (i + clamp((b - stops[i]!) / (stops[i + 1]! - stops[i]!))) / (stops.length - 1);
  marks.style.setProperty('--done', done.toFixed(4));
}

const shade = $('#shade'), mist = $('#mist'), purring = $('#purring');
const SHADE_KEYS: [number, number][] = [[0, 0], [0.5, 0], [0.6, 1], [10.4, 1], [10.5, 0.5], [11.1, 0.5], [11.25, 0.85], [11.45, 0.85], [11.5, 1], [15.44, 1], [15.5, 0]];
let chapter = -1;
function paint(b: number) {
  paintPanels(b);
  paintMarks(b);
  shade.style.opacity = track(SHADE_KEYS, b).toFixed(3);
  mist.style.opacity = (1 - ramp(b, 0.46, 0.58) + ramp(b, 15.46, 15.6)).toFixed(3);
  // Heard before anything is seen: she is already there while the eyes are still shut.
  purring.style.opacity = (ramp(b, 11.48, 11.51) * (1 - ramp(b, 11.55, 11.66))).toFixed(3);
  const c = Math.round(b);
  if (c !== chapter) { chapter = c; root.dataset.chapter = CHAPTERS[c]!; }
  // Until its parts are made the page itself has no colour either.
  root.toggleAttribute('data-plain', b > 0.62 && b < 4.5 && !!world && world.solved(KIT) < 0.4);
}

/* Start -------------------------------------------------------------------------------- */
const goTo = (id: string) => {
  const i = CHAPTERS.indexOf(id as Chapter);
  if (i < 0) return;
  // Her line comes a moment after her, so that is where a link to her leads.
  const y = anchors[i]! + (i === ALICE_AT ? 0.2 * (anchors[i + 1]! - anchors[i]!) : 0);
  if (lenis && !still) lenis.scrollTo(y, { duration: clamp(Math.abs(beatAt(scrollY) - i) * 0.55, 1.1, 3.2) });
  else scrollTo(0, y);
};
document.querySelectorAll<HTMLAnchorElement>('.marks a, .brand, .skip').forEach((a) => a.addEventListener('click', (e) => {
  if (root.classList.contains('plain') || !anchors.length) return;
  e.preventDefault();
  goTo(a.hash.slice(1));
}));

// Tabbing to a control in another chapter takes the story there.
$('#story').addEventListener('focusin', (e) => {
  const id = (e.target as Element).closest('.chapter')?.id;
  if (id && !root.classList.contains('plain') && Math.abs(beatAt(scrollY) - CHAPTERS.indexOf(id as Chapter)) > 0.3) goTo(id);
});

let world: World | null = null;
const sound = new Sound();
/** Whoever listens on behalf of the scene stops when the scene does. */
const scene = new AbortController(), heed = { passive: true, signal: scene.signal };
/** Falls back to an ordinary page and lets go of the graphics memory. */
function readAsPage() {
  if (root.classList.contains('plain')) return;
  // The page is about to get much shorter. Without anchors nobody has read anything yet.
  let reading = anchors.length ? chapter : -1;
  root.classList.add('plain');
  root.removeAttribute('data-plain');
  scene.abort();
  deliver = null;
  lenis?.destroy();
  lenis = null;
  world?.dispose();
  // Its button is gone, so nobody could turn it off.
  sound.hush(true);
  document.querySelectorAll<HTMLElement>('.panel, .panel > *').forEach((el) => el.removeAttribute('style'));
  document.body.style.cursor = '';
  // A chapter without words is not on the page; the next one that has some takes its place.
  while (reading > 0 && reading < last && !sections[reading]!.offsetHeight) reading++;
  if (reading >= 0) sections[reading]!.scrollIntoView();
  // The small name waits until the big one has left.
  new IntersectionObserver(([e]) => { root.dataset.chapter = e!.isIntersecting ? 'hero' : 'page'; }).observe($('h1'));
}

/* What the visitor chooses and writes works with or without the scene ------------------------ */
$('.swatches').addEventListener('click', (e) => {
  const picked = e.target as HTMLElement, { tone, lit } = picked.dataset;
  if (!tone) return;
  root.style.setProperty('--thread', tone);
  root.style.setProperty('--thread-lit', lit!);
  for (const b of picked.parentElement!.children) b.setAttribute('aria-pressed', String(b === picked));
});
// The visitor's own note. It never leaves this page by itself: it goes into a mail that they send, or don't.
const worry = $<HTMLInputElement>('#worry');
/** Carries the sheet to the window first; only the scene can do that. */
let deliver: ((draft: () => void) => void) | null = null;
$('#note').addEventListener('submit', (e) => {
  e.preventDefault();
  const text = worry.value.trim();
  if (!text) { worry.focus(); return; }
  const draft = () => { location.href = `mailto:${EMAIL}?subject=${encodeURIComponent(copy.end.subject)}&body=${encodeURIComponent(text)}`; };
  if (deliver) deliver(draft); else draft();
});

/**
 * The opening thought, typed on a black screen. The typing itself is a compositor animation (see .type in the
 * stylesheet), so it keeps its rhythm while the world is being built. Resolves once it has been read.
 */
async function typeOpening() {
  const type = $('.type');
  const seen = sessionStorage.getItem('opened') === '1';
  sessionStorage.setItem('opened', '1');
  if (seen) { type.hidden = true; return; }
  if (still) { type.classList.add('done'); return; }
  let at = 200;
  for (const line of type.children as HTMLCollectionOf<HTMLElement>) {
    const n = line.textContent!.length, ms = n * 46;
    line.style.setProperty('--n', String(n));
    line.style.setProperty('--ms', `${ms}ms`);
    line.style.setProperty('--at', `${at}ms`);
    at += ms + 380;
  }
  type.classList.add('go');
  // Any sign of impatience ends it at once.
  const signs = ['wheel', 'pointerdown', 'keydown', 'touchstart'] as const;
  await new Promise<void>((done) => {
    const end = () => { signs.forEach((e) => removeEventListener(e, end)); done(); };
    signs.forEach((e) => addEventListener(e, end, { passive: true }));
    setTimeout(end, at + 150);
  });
}

async function start() {
  if (innerHeight < 340) { readAsPage(); return; }
  const typed = typeOpening();
  const canvas = $<HTMLCanvasElement>('#world');
  const loader = $('#loader');
  const toast = $('#toast');
  let toastTimer = 0;
  const { thoughts } = copy.dream;
  const say = (text: string) => { toast.textContent = text; toast.classList.add('on'); clearTimeout(toastTimer); toastTimer = window.setTimeout(() => toast.classList.remove('on'), 1600); };

  try {
    const [{ World }] = await Promise.all([import('./world/world'), document.fonts.load('700 92px "Handjet Variable"', thoughts.join('')), document.fonts.load('640 60px "Handjet Variable"', [...copy.notes.flat(), ...copy.cause, ...copy.signs.steps].join('')), document.fonts.load('700 78px "Hanken Grotesk Variable"', Object.values(copy.signs).flat().join(''))]);
    const w = (world = new World({
      canvas, thoughts, signs: copy.signs, notes: copy.notes, cause: copy.cause, blank: copy.end.hint, small, still, forceWebGL: query.has('webgl'), onLost: readAsPage,
    }));
    await w.init((p) => loader.style.setProperty('--p', p.toFixed(2)));
    await typed;
  } catch (error) {
    console.error(error);
    readAsPage();
    return;
  }

  const stage = world!;
  measure();
  if (!still) {
    lenis = new Lenis({ lerp: 0.11, wheelMultiplier: 0.95, autoRaf: false });
  }
  const fixes = [...document.querySelectorAll<HTMLElement>('.fix')], indexOf = (el: HTMLElement) => ACTS.indexOf(el.dataset.act as Act);
  // A still picture shows how its chapter ends, not how it begins.
  const turns = () => fixes.forEach((el) => { const i = indexOf(el), turn = el.parentElement!.classList; turn.toggle('done', stage.solved(i) > 0.9); turn.toggle('busy', stage.started(i)); });
  const pose = (n: number) => { const work = ACT_AT.includes(n); stage.jump(CHAPTERS[n] === 'root' ? n + 0.26 : work ? n + 0.38 : n === ALICE_AT || CHAPTERS[n] === 'whole' ? n + 0.24 : n); paint(n === ALICE_AT ? n + 0.24 : n); turns(); };
  const jump = () => { const b = beatAt(scrollY); if (still) pose(Math.round(b)); else { stage.jump(b); paint(b); } };
  jump();
  let wide = innerWidth, tall = innerHeight;
  addEventListener('resize', () => {
    // On phones the address bar comes and goes while scrolling; that is not a resize.
    if (innerWidth === wide && matchMedia('(pointer: coarse)').matches && Math.abs(innerHeight - tall) < 170) return;
    wide = innerWidth; tall = innerHeight;
    measure();
    stage.resize();
    if (still) { jump(); stage.render(); }
  }, heed);

  // Pointer: parallax, petting, the last window ------------------------------------------
  let pressed: [number, number] = [0, 0];
  const lightUp = () => { say(copy.end.lit); sound.whole(); if (still) stage.render(); };
  const onPage = (e: Event) => !(e.target as Element).closest?.('a, button, input');
  addEventListener('pointermove', (e) => stage.setPointer(e.clientX, e.clientY), heed);
  addEventListener('pointerdown', (e) => { if (onPage(e)) { stage.setPointer(e.clientX, e.clientY, true); pressed = [e.clientX, e.clientY]; } }, heed);
  // A click, not a press: a finger that lands on the window may only be scrolling past.
  addEventListener('click', (e) => { if (onPage(e) && Math.hypot(e.clientX - pressed[0], e.clientY - pressed[1]) < 10) press(); }, heed);
  worry.addEventListener('input', () => { stage.write(worry.value.trim()); if (still) { stage.jump(stage.beat); stage.render(); } }, heed);
  deliver = (draft) => {
    if (stage.sending) return;
    worry.blur();
    stage.send();
    sound.paper();
    if (still) { stage.jump(stage.beat); stage.render(); }
    setTimeout(() => { stage.light(); lightUp(); }, still ? 0 : 1650);
    setTimeout(draft, still ? 900 : 2900);
  };
  const press = () => {
    const what = stage.tap();
    if (what === 'window') worry.focus();
    if (what === 'thought') sound.pop();
    if (still) stage.render();
  };
  // The same things can be done with a button, by people who would rather not aim for them.
  const redraw = () => { if (still) { stage.jump(stage.beat); turns(); stage.render(); } };
  for (const el of fixes) el.addEventListener('click', (e) => {
    const { tone } = (e.target as HTMLElement).dataset;
    if (tone) stage.paint(tone);
    else if (el.classList.contains('swatches')) return;
    stage.solve(indexOf(el));
    redraw();
  }, heed);
  addEventListener('pointerup', (e) => stage.releasePointer(e.pointerType === 'touch'), heed);
  addEventListener('pointercancel', () => stage.releasePointer(true), heed);
  document.addEventListener('pointerleave', () => stage.releasePointer(true), heed);
  const mail = $('#end .mail');
  for (const e of ['pointerenter', 'focus']) mail.addEventListener(e, () => stage.tease(true), heed);
  for (const e of ['pointerleave', 'blur']) mail.addEventListener(e, () => stage.tease(false), heed);
  mail.addEventListener('click', () => stage.light(), heed);
  $('#pet').addEventListener('click', () => stage.pet(), heed);

  document.addEventListener('visibilitychange', () => sound.hush(document.hidden), heed);
  const soundButton = $<HTMLButtonElement>('#sound');
  const listen = async (on?: boolean) => { const now = await sound.toggle(on); soundButton.setAttribute('aria-pressed', String(now)); root.dataset.sound = now ? 'on' : 'off'; };
  soundButton.addEventListener('click', () => void listen());
  // Watching with sound starts it and moves on to the first chapter.
  $('#listen').addEventListener('click', () => { void listen(true); goTo('notes'); });

  if (still) {
    // Reduced motion: whole chapters cross-fade, nothing travels.
    stage.render();
    let shown = Math.round(stage.beat), fading = false;
    const settle = () => {
      const next = Math.round(beatAt(scrollY));
      if (next === shown || fading) return;
      fading = true;
      canvas.style.opacity = '0';
      setTimeout(() => { if (scene.signal.aborted) return; shown = Math.round(beatAt(scrollY)); pose(shown); stage.render(); canvas.style.opacity = '1'; fading = false; settle(); }, 250);
    };
    addEventListener('scroll', settle, heed);
  } else {
    let lastTouch = performance.now();
    for (const e of ['pointermove', 'pointerdown', 'wheel', 'touchmove', 'keydown', 'scroll'] as const) addEventListener(e, () => { lastTouch = performance.now(); }, { passive: true });
    let before = performance.now(), frame = 0, crawl = 0, done = stage.done;
    // Ten frames without drawing tell a slow device from a browser that is holding frames back.
    let probe: number[] | null = null;
    const loop = (now: number) => {
      if (root.classList.contains('plain')) return;
      requestAnimationFrame(loop);
      const gap = (now - before) / 1000, dt = Math.min(gap, 0.1);
      if (probe) {
        before = now;
        if (probe.push(gap) < 10) return;
        const idle = probe.sort((x, y) => x - y)[5]!;
        probe = null; crawl = 0;
        // Fast again as soon as nothing is drawn: this device is better off with the readable page.
        if (idle < 0.05) readAsPage();
        return;
      }
      crawl = document.hidden ? 0 : dt > 0.095 ? crawl + 1 : Math.max(0, crawl - 1);
      if (crawl > 18) { probe = []; before = now; return; }
      // With nobody touching anything the scene idles: 60 frames on fast screens, 30 on phones.
      const moving = Math.abs(stage.beat - stage.target) > 1e-4 || now - lastTouch < 4000;
      if (!moving && now - before < (small ? 30 : 14.5)) return;
      before = now;
      lenis!.raf(now);
      stage.target = beatAt(lenis!.scroll);
      stage.update(dt, now / 1000, !moving);
      paint(stage.beat);
      sound.update({ wind: stage.wind, purr: stage.purring, chaos: stage.chaos, typing: stage.busy, nag: stage.nag, paper: stage.paper, outside: stage.outside });
      for (const { sound: what, how } of stage.overheard()) if (what === 'chord') sound.whole(); else sound.hit(what, how);
      if (stage.done > done) sound.settle(stage.done - 1);
      done = stage.done;
      turns();
      if (++frame % 6 === 0) { const h = stage.hover(); document.body.style.cursor = h === 'hand' ? 'none' : h === 'alice' ? 'grab' : h ? 'pointer' : ''; }
    };
    requestAnimationFrame(loop);
  }
  root.classList.add('ready');
  if (import.meta.env.DEV || query.has('debug')) {
    Object.assign(window, { world: stage, __ready: true, __seek: (b: number) => { const i = Math.min(Math.floor(b), last - 1); const y = anchors[i]! + (b - i) * (anchors[i + 1]! - anchors[i]!); lenis ? lenis.scrollTo(y, { immediate: true, force: true }) : scrollTo(0, y); if (still) { pose(Math.round(b)); stage.render(); } else { stage.jump(b); paint(b); } } });
  }
}

paint(0);
void start();
