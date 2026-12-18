# Deploy

The site is a Cloudflare Worker that only serves the files of `dist/` (`wrangler.jsonc`). Nothing deploys on its own:
CI checks, a person deploys.

`mobclean.app` is in its own Cloudflare account. Check which account `wrangler` is signed in to before every deploy:

```bash
npx wrangler login
npx wrangler whoami
```

Then, from an up-to-date `main`:

```bash
npx wrangler deploy
```

`wrangler` runs the build first. To go back, `npx wrangler rollback` puts the previous version back.

Until launch, `wrangler.jsonc` has no route, `workers_dev` is off and so are preview addresses, so a deploy would serve
nothing. The launch adds the route.

## Launch day

In this order:

1. Release mobclean 1.0.0 (in its repository: `docs/release.md`), with the app and the command already showing the legal
   texts, and install both casks once from the tap to see that they work.
2. Read the privacy policy and the terms once more, put the contact address in, and set `updated` to the day.
3. Create the Firebase project and its web app, then put the measurement id in `src/analytics.js`. Without it, take the
   Google Analytics paragraph out of the policy.
4. Add the route to `wrangler.jsonc`, and merge:

   ```jsonc
   "routes": [{ "pattern": "mobclean.app", "custom_domain": true }]
   ```

5. Deploy, then check on mobclean.app: the three languages, a download, both brew commands, `/legal/privacy.en.md`, an
   unknown address, and the card of a shared link.
6. Set the repository's website to `https://mobclean.app`, and add the address to the mobclean README.
7. Add the domain to Google Search Console and submit `https://mobclean.app/sitemap.xml`.
