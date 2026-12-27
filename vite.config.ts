import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import { en } from './src/content/en';
import { renderHead, renderStory, renderWork } from './src/content/render';
import { tr } from './src/content/tr';

const SITE = 'https://tahckn.github.io';
const BASE = '/portfolio/';

/** Fills the HTML shells with the copy of their page and language. */
const story = (): Plugin => ({
  name: 'story-html',
  transformIndexHtml: {
    order: 'pre',
    handler(html, { path }) {
      const c = path.includes('/tr/') ? tr : en;
      const page = /\/(work|isler)\//.test(path) ? 'work' : 'story';
      return html
        .replace('<!--head-->', () => renderHead(c, page, SITE, BASE))
        .replace('<!--body-->', () => (page === 'work' ? renderWork(c, BASE) : renderStory(c, BASE)));
    },
  },
});

export default defineConfig({
  base: BASE,
  plugins: [story()],
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 1400,
    rolldownOptions: {
      input: Object.fromEntries(['index', 'tr/index', 'work/index', 'tr/isler/index'].map((p) => [p.replaceAll('/', '-'), resolve(import.meta.dirname, `${p}.html`)])),
    },
  },
});
