# Deploy

The site is a Cloudflare Worker that only serves the files of `dist/` (`wrangler.jsonc`).

## From `main`

Every commit on `main` deploys to mobclean.app through
[Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/), and its result shows as a check on the
commit. `main` only takes pull requests with the checks green, so what deploys has passed them. The settings are in the
Cloudflare dashboard, under Settings › Builds of the Worker `mobclean-site`:

- **Deploy command**: `npx wrangler deploy`, which runs the build first (`build` in `wrangler.jsonc`). No build command.
- **Branch**: `main` alone. Other branches don't build, so there are no preview addresses.
- **Exclude paths**: `docs/*`, `README.md`, `tests/*`, `scripts/readme-hero/*`, `.github/*` and `.claude/*`. A commit that
  only touches those doesn't deploy. Don't exclude `*.md`: the legal texts are Markdown, and part of the site.

Cloudflare's GitHub App has access to this repository for it, and the deploy uses a token of its own, `mobclean-site
build token`.

## From your machine

`mobclean.app` is in its own Cloudflare account, the `account_id` of `wrangler.jsonc`. Sign in to it once, in a profile
of its own, so any other login of this computer stays as it is:

```bash
npx wrangler auth create mobclean
```

Then, from an up-to-date `main`:

```bash
npm run deploy
```

To go back, `npx wrangler rollback --profile mobclean` puts the previous version back, until the next commit on `main`.

## Before the release of 1.0.0

The site went live before mobclean 1.0.0. While `RELEASED` in `scripts/build.mjs` is `false`, the pages say it is coming
soon, with no download and no install command, since those don't work yet. `RELEASED=true npm run dev` shows the rest.

On the day, in this order:

1. Release mobclean 1.0.0 (in its repository: `docs/release.md`), with the app and the command already showing the legal
   texts, and install both casks once from the tap to see that they work.
2. Change the `false` of `RELEASED` to `true`, run `npm run readme-hero`, and merge: CI then runs the download and copy
   checks it skips until that day.
3. Wait for the deploy, then check on mobclean.app: the three languages, a download, both brew commands, `/legal/privacy.en.md`, an
   unknown address, and the card of a shared link.

Still to do, at any time: a contact address in the legal texts, the repository's website set to `https://mobclean.app`,
and Google Search Console with `https://mobclean.app/sitemap.xml`.
