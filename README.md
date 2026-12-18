# mobclean-site

The landing page of [mobclean](https://github.com/PierreVieira/mobclean), at mobclean.app from the release of 1.0.0.

Plain HTML, CSS and JavaScript, served by a Cloudflare Worker with static assets. `scripts/build.mjs` writes one page
per language to `dist/` from `src/` and `strings/<language>.json`: `/` (English), `/pt-br/` and `/es/`. Each has its
`privacy` and `terms` pages, from the Markdown in `static/legal/`, which the app and the command are to read too: see
[`docs/legal.md`](docs/legal.md).

```bash
npm install
npm run dev   # http://localhost:8787
```
