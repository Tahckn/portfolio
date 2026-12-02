// @ts-check
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://tahckn.github.io',
  base: '/portfolio',
  trailingSlash: 'ignore',
  i18n: {
    locales: ['en', 'tr'],
    defaultLocale: 'en',
    routing: { prefixDefaultLocale: false },
  },
});
