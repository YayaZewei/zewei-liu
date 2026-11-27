# Zewei Liu

A small personal site for Zewei Liu. Simplified Chinese first, with an English toggle. It builds to static files.

## Preview

```bash
npm install
npm run dev
```

The dev server listens on port **41821**.

```bash
npm run build
npm run preview
```

`npm run build` writes the site to `dist/`.

## Deploy

Any static host can serve `dist/`.

On Vercel, set the framework to Astro (or use these settings):

- Build command: `npm run build`
- Output directory: `dist`

No environment variables are required for a host that serves the site at `/`.

## GitHub Pages

`.github/workflows/pages.yml` builds on every push to `main` and deploys with GitHub Actions. In the repository settings, set Pages → Build and deployment → Source to **GitHub Actions**.

The workflow sets `GITHUB_PAGES=true`. The build then uses `https://<owner>.github.io` and base path `/<repo>/`, so photos and the Lucky video resolve on a project site such as `https://yayazewei.github.io/zewei-liu/`. A normal `npm run build` leaves the base at `/`.
