# mobclean-site

The landing page of [mobclean](https://github.com/PierreVieira/mobclean), at mobclean.app.

Plain HTML, CSS and JavaScript, served by a Cloudflare Worker with static assets. `scripts/build.mjs` writes one page
per language to `dist/` from `src/` and `strings/<language>.json`: `/` (English), `/pt-br/` and `/es/`. Each has its
`privacy` and `terms` pages, from the Markdown in `static/legal/`, which the app and the command are to read too: see
[`docs/legal.md`](docs/legal.md). `/cli` documents the command: its commands and flags come from the mobclean
repository's `README.md` and `mobclean --help`, so a change there needs one in `src/cli.html` and the three `strings/`.

```bash
npm install
npm run dev   # http://localhost:8787
```

More: [deploying and launch day](docs/deploy.md), [analytics and its events](docs/analytics.md),
[legal texts](docs/legal.md). `npm run social` draws the images of shared links again.

## Checks

CI runs these on every pull request:

```bash
npm test            # builds; translations complete, links lead somewhere, legal texts match across languages
npm run test:html   # HTML validity
npm run test:e2e    # Chromium and WebKit, and Firefox in CI: pickers, copy, download notice, story, accessibility, narrow screens
```

The copy and download checks run once `RELEASED` is `true` in `scripts/build.mjs`
([why](docs/deploy.md#before-the-release-of-100)). The last one needs `npx playwright install chromium webkit` once, and uses a `npm run dev` that is already running.

`main` takes changes only through pull requests with those checks green. Claude also reviews each pull request when it
opens ([Quartel-Enterprise/ai-review](https://github.com/Quartel-Enterprise/ai-review), as in the mobclean repository):
it pushes the fixes it can make and comments the rest. It needs the
[Claude GitHub App](https://github.com/apps/claude) on this repository and the `CLAUDE_CODE_OAUTH_TOKEN` secret, from
`claude setup-token`. A pull request that changes `ai-review.yml` itself isn't reviewed.
