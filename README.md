# mobclean-site

The landing page of [mobclean](https://github.com/PierreVieira/mobclean), at mobclean.app from the release of 1.0.0.

Plain HTML, CSS and JavaScript, served by a Cloudflare Worker with static assets. `scripts/build.mjs` writes one page
per language to `dist/` from `src/index.html` and `strings/<language>.json`: `/` (English), `/pt-br/` and `/es/`.

```bash
npm install
npm run dev   # http://localhost:8787
```
