import { ICONS } from './icons';
import { STAGES, type Act } from '../world/chapters';
import { EMAIL, PROFILES, type Content, type Link, type Stop } from './types';

/* Runs at build time only: every word ships as plain HTML. */

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const paras = (list: string[]) => list.map((p) => `<p class="text">${esc(p)}</p>`).join('');
const chapter = (id: string, inner: string, cls = '') => `<section class="chapter ${cls}" id="${id}"><div class="panel">${inner}</div></section>`;
const h2 = (s: string) => `<h2>${esc(s)}</h2>`;
/** Without words of its own a chapter is only a picture, and an ordinary page leaves it out. */
const scene = (id: string, c: { title: string; body: string[] }) => chapter(id, h2(c.title) + paras(c.body), c.body.length ? '' : 'is-wordless');
/** The places he came through, oldest first. */
const road = (stops: Stop[]) => `<ol class="path">${stops.map((x) => `<li><b>${esc(x.when)}</b><span>${esc(x.where)}</span><span>${esc(x.what)}</span></li>`).join('')}</ol>`;
/** One colour to pick, or one thing to press, and then what came of it. */
const act = (id: Act, c: Content) => {
  const d = c.acts[id];
  const ask = id === 'kit'
    ? `<div class="fix swatches" data-act="${id}" role="group" aria-label="${esc(d.fix)}">${c.colours.map(([name, tone, lit]) => `<button type="button" data-tone="${tone}" data-lit="${lit}" style="--c:${tone}" aria-label="${esc(name)}"></button>`).join('')}</div>`
    : `<button type="button" class="hint fix" data-act="${id}">${esc(d.fix)}</button>`;
  return chapter(id, `${d.tag ? `<p class="tag"><span>${esc(d.tag)}</span></p>` : ''}${d.path ? road(d.path) : ''}${h2(d.title)}<p class="text">${esc(d.body)}</p><div class="turn">${ask}<p class="text result">${esc(d.result)}</p></div>${d.made ? `<ul class="made" aria-label="${esc(c.madeWith)}">${d.made.map((k) => (k === '→' ? '<li class="to">→</li>' : `<li><svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${ICONS[k].d}"/></svg>${esc(ICONS[k].name)}</li>`)).join('')}</ul>` : ''}`, 'is-act');
};
const out = (l: Link) => `<a href="${l.href}" target="_blank" rel="noopener">${esc(l.label)}</a>`;

const SPEAKER = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.2L12 18.5v-13L7.2 9.5z"/><path class="wave" d="M15.2 9a4.2 4.2 0 0 1 0 6M17.6 6.6a7.6 7.6 0 0 1 0 10.8"/><path class="mute" d="m15.5 9.5 5 5m0-5-5 5"/></svg>`;

/** The order a piece of work is told in. */
const FIELDS = ['problem', 'found', 'done', 'mine', 'tech'] as const;

export type Page = 'story' | 'work';
export const pathOf = (locale: Content['locale'], page: Page, base: string) =>
  `${base}${locale === 'tr' ? 'tr/' : ''}${page === 'work' ? (locale === 'tr' ? 'isler/' : 'work/') : ''}`;

const langLink = (c: Content, page: Page, base: string) => {
  const other = c.locale === 'tr' ? 'en' : 'tr';
  return `<a class="lang" href="${pathOf(other, page, base)}" hreflang="${other}" lang="${other}" title="${esc(c.bar.switchTo)}" aria-label="${esc(c.bar.switchTo)}">${esc(c.bar.switchLabel)}</a>`;
};

export function renderStory(c: Content, base: string) {
  const work = pathOf(c.locale, 'work', base);
  return `
<div class="loader" id="loader" role="status" aria-label="${esc(c.loading)}"><p class="type" aria-hidden="true">${c.opening.map((l) => `<span>${esc(l)}</span>`).join('')}</p><i class="wire" aria-hidden="true"></i></div>
<a class="skip" href="#end">${esc(c.skip)}</a>
<header class="bar">
  <a class="brand" href="#hero">${esc(c.hero.name)}</a>
  <div class="tools">
    <button type="button" id="sound" aria-pressed="false" aria-label="${esc(c.bar.sound)}">${SPEAKER}</button>
    <a href="${work}">${esc(c.bar.work)}</a>
    ${langLink(c, 'story', base)}
  </div>
</header>
<canvas id="world" aria-hidden="true"></canvas>
<div class="mist" id="mist" aria-hidden="true"></div><div class="shade" id="shade" aria-hidden="true"></div>
<main id="story">
${chapter('hero', `<h1>${esc(c.hero.name)}</h1><p class="line">${esc(c.hero.line)}</p><p class="begin"><a href="${work}">${esc(c.bar.work)}</a><button type="button" id="listen">${SPEAKER}${esc(c.hero.sound)}</button><span>${esc(c.hero.hint)}</span></p>`, 'is-open')}
${act('notes', c)}
${act('root', c)}
${act('pages', c)}
${act('kit', c)}
${act('gate', c)}
${act('under', c)}
${act('link', c)}
${act('ship', c)}
${act('rules', c)}
${scene('stuck', c.stuck)}
${scene('dream', c.dream)}
${chapter('purr', h2(c.purr.title) + `<p class="text">${esc(c.purr.line)}</p><button type="button" class="hint" id="pet">${esc(c.purr.hint)}</button>`)}
${act('records', c)}
${act('board', c)}
${scene('whole', c.whole)}
${chapter('end', `${h2(c.end.title)}<p class="text">${esc(c.end.body)}</p>
<form class="note" id="note"><label class="unseen" for="worry">${esc(c.end.label)}</label><input id="worry" name="worry" type="text" maxlength="90" autocomplete="off" enterkeyhint="send" placeholder="${esc(c.end.hint)}"><button type="submit">${esc(c.end.send)}</button></form>
<ul class="links"><li><a class="mail" href="mailto:${EMAIL}">${esc(c.end.write)}</a></li><li><a href="${work}">${esc(c.bar.work)}</a></li>${PROFILES.map((l) => `<li>${out(l)}</li>`).join('')}</ul>`, 'is-open')}
</main>
<nav class="marks" aria-label="${esc(c.chapters)}" style="--n:${STAGES.length}"><ol>${c.stages.map((x, i) => `<li><a href="#${STAGES[i]}"><span><b>${esc(x.time)}</b> ${esc(x.name)}</span></a></li>`).join('')}</ol></nav>
<p class="purring" id="purring" aria-hidden="true">${esc(c.purr.sound)}</p>
<p class="toast" id="toast" role="status"></p>`;
}

export function renderWork(c: Content, base: string) {
  const w = c.work;
  const piece = (id: string, name: string, p: { line: string; body: string; links: Link[] }, visual: string) => `
<article class="piece" id="${id}">
  <div class="view">${visual}</div>
  <div class="about"><h2>${esc(name)}</h2><p class="line">${esc(p.line)}</p><p>${esc(p.body)}</p><p class="go">${p.links.map(out).join('')}</p></div>
</article>`;
  const screen = (who: string) => `<figure><svg class="film" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="320" height="180" fill="#1b1640"/><g class="stars" fill="#fff"><circle cx="40" cy="30" r="1.4"/><circle cx="92" cy="58" r="1"/><circle cx="150" cy="24" r="1.6"/><circle cx="214" cy="48" r="1"/><circle cx="268" cy="22" r="1.4"/><circle cx="300" cy="70" r="1"/></g><circle class="moon" cx="160" cy="90" r="24" fill="#ffd9a0"/><g class="far" fill="#3a2a6e"><path d="M-320 180V118l50-34 44 30 60-48 52 44 48-28 66 46 50-34 44 30 60-48 52 44 48-28 66 46v62z"/></g><g class="near" fill="#ff5fb4"><path d="M-320 180v-30q40-26 80 0t80 0 80 0 80 0 80 0 80 0 80 0 80 0v30z"/></g></svg><div class="seek"><i></i></div><figcaption>${esc(who)}</figcaption></figure>`;
  return `
<header class="top"><a class="name" href="${pathOf(c.locale, 'story', base)}">${esc(c.hero.name)}</a><nav><a href="${pathOf(c.locale, 'story', base)}">${esc(c.bar.story)}</a>${langLink(c, 'work', base)}</nav></header>
<main>
<section class="intro"><h1>${esc(w.heading)}</h1><p>${esc(w.intro)}</p>${road(w.path)}</section>
<section class="cases" id="cases"><header><h2>${esc(w.cases.heading)}</h2><p>${esc(w.cases.intro)}</p></header>
${w.cases.list.map((k) => `<article><p class="said">${esc(k.tag)}</p><h3>${esc(k.work.name)}</h3><p class="came">${esc(k.work.changed)}</p><dl>${FIELDS.filter((f) => k.work[f]).map((f) => `<div class="${f}"><dt>${esc(w.cases.labels[f])}</dt><dd>${esc(k.work[f]!)}</dd></div>`).join('')}</dl></article>`).join('\n')}
</section>
<section class="own" id="own"><h2>${esc(w.own.heading)}</h2><p>${esc(w.own.intro)}</p></section>
${piece('kfa', 'KFA Entertainment', w.studio, `<div class="torch"><img src="/media/kfa.webp" width="1440" height="900" alt="${esc(w.studio.alt)}"><img class="lit" src="/media/kfa-lit.webp" width="1440" height="900" alt=""></div>`)}
${piece('syncparty', 'syncparty', w.party, `<div class="party" id="party">${screen(w.party.you)}<svg class="rings" viewBox="0 0 120 80" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="9"><circle cx="42" cy="40" r="30"/><circle cx="78" cy="40" r="30"/></g><circle cx="42" cy="40" r="8" fill="currentColor"/><circle cx="78" cy="40" r="8" fill="currentColor"/></svg>${screen(w.party.friend)}<button type="button" id="sync" aria-label="${esc(w.party.pauseBoth)}" data-pause="${esc(w.party.pause)}" data-play="${esc(w.party.play)}" data-pause-both="${esc(w.party.pauseBoth)}" data-play-both="${esc(w.party.playBoth)}">${esc(w.party.pause)}</button></div>`)}
${piece('night', w.city.name, w.city, `<div class="torch"><img src="/media/night-nightmare.webp" width="1440" height="900" loading="lazy" alt=""><img class="lit" src="/media/night-desk.webp" width="1440" height="900" loading="lazy" alt="${esc(w.city.alt)}"></div>`)}
<section class="cv" id="cv"><header><h2>${esc(w.cv.heading)}</h2></header>
<ol>${w.cv.steps.map((x) => `<li><p class="when">${esc(x.when)}</p><div><h3>${esc(x.what)}</h3><p>${esc(x.where)}</p>${x.note ? `<p class="note">${esc(x.note)}</p>` : ''}</div></li>`).join('')}</ol>
<p class="tools"><b>${esc(w.cv.toolsLabel)}</b> ${esc(w.cv.tools)}</p></section>
</main>
<footer class="foot"><h2>${esc(w.more)}</h2><p class="go"><a href="mailto:${EMAIL}">${esc(c.end.write)}</a>${PROFILES.map(out).join('')}</p></footer>`;
}

export function renderHead(c: Content, page: Page, site: string, base: string) {
  const at = (l: Content['locale']) => site + pathOf(l, page, base);
  const self = at(c.locale), title = page === 'work' ? c.work.title : c.title, description = page === 'work' ? c.work.description : c.description;
  const person = { '@context': 'https://schema.org', '@type': 'Person', name: c.hero.name, url: site + pathOf(c.locale, 'story', base), sameAs: PROFILES.map((l) => l.href) };
  return `<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${self}">
<link rel="alternate" hreflang="en" href="${at('en')}"><link rel="alternate" hreflang="tr" href="${at('tr')}"><link rel="alternate" hreflang="x-default" href="${at('en')}">
<meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${self}"><meta property="og:image" content="${site}${base}og-${c.locale}.jpg"><meta property="og:image:alt" content="${esc(c.hero.line)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:locale" content="${c.locale === 'tr' ? 'tr_TR' : 'en_US'}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<meta name="theme-color" content="${page === 'work' ? '#07090b' : '#020405'}">
<script type="application/ld+json">${JSON.stringify(person).replace(/</g, '\\u003c')}</script>`;
}
