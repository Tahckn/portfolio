# tahckn.github.io/portfolio

Personal portfolio — Astro, plain CSS and one Three.js scene.

```sh
npm install
npm run dev      # http://localhost:4321/portfolio/
npm run build    # type-check + static build into dist/
```

## Editing content

All copy lives in `src/i18n/en.ts` and `src/i18n/tr.ts` (same shape, typed by `src/i18n/types.ts`).
English is served at `/portfolio/`, Turkish at `/portfolio/tr/`.

## Deploy

Pushing to `main` runs `.github/workflows/deploy.yml`, which builds and publishes to GitHub Pages.
Repository setting required once: **Settings → Pages → Source: GitHub Actions**.
