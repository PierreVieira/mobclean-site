# Deploy

The site is a Cloudflare Worker that only serves the files of `dist/` (`wrangler.jsonc`). Nothing deploys on its own:
CI checks, a person deploys.

`mobclean.app` is in its own Cloudflare account, the `account_id` of `wrangler.jsonc`. Sign in to it once, in a profile
of its own, so any other login of this computer stays as it is:

```bash
npx wrangler auth create mobclean
```

Then, from an up-to-date `main`:

```bash
npx wrangler deploy --profile mobclean
```

`wrangler` runs the build first. To go back, `npx wrangler rollback --profile mobclean` puts the previous version back.

## Before the release of 1.0.0

The site went live before mobclean 1.0.0. While `RELEASED` in `scripts/build.mjs` is `false`, the pages say it is coming
soon, with no download and no install command, since those don't work yet. `RELEASED=true npm run dev` shows the rest.

On the day, in this order:

1. Release mobclean 1.0.0 (in its repository: `docs/release.md`), with the app and the command already showing the legal
   texts, and install both casks once from the tap to see that they work.
2. Change the `false` of `RELEASED` to `true`, run `npm run readme-hero`, and merge: CI then runs the download and copy
   checks it skips until that day.
3. Deploy, then check on mobclean.app: the three languages, a download, both brew commands, `/legal/privacy.en.md`, an
   unknown address, and the card of a shared link.

Still to do, at any time: a contact address in the legal texts, the repository's website set to `https://mobclean.app`,
and Google Search Console with `https://mobclean.app/sitemap.xml`.
