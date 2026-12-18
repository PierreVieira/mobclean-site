# Analytics

Two things count visits. Neither uses cookies.

**Google Analytics**, in a Firebase project of its own, `mobclean-site`, with an Analytics account of its own,
`mobclean`. The measurement id is in `src/analytics.js` (public by design). Only mobclean.app is counted: on any other
host, such as `npm run dev`, the tag isn't loaded and nothing is sent.

Consent is denied from the start (`consent`, `default`) and never asked for, so there are no cookies, no id kept in the
browser and no banner. **The price is less complete reports**: each ping carries a random id that isn't kept, so Google
can't tell new visitors from returning ones or join the pages of one visit, and users and sessions are missing or
estimated. Counts of events, pages, countries and devices are what to read.

**Cloudflare Web Analytics**, free: Cloudflare adds its script to the pages as it serves them, so it isn't in this
repository. On 2026-12-18 it did so although the zone's `rum` setting read `off` and mobclean.app wasn't in the account's
list of sites, so its numbers aren't shown anywhere. To see them, add the site under Web Analytics in the Cloudflare
dashboard; its *Manage site* then has the option to disable it.

The privacy policy (`static/legal/privacy.*.md`, `#site`) describes exactly this. Change both together.

## Events

Google Analytics sends `page_view` itself. These are ours; `origin` is the part of the page: `header`, `hero`,
`install`, `source`, `footer`, `notice` or `content`.

| Event | When | Parameters |
| --- | --- | --- |
| `download_click` | A download link that leaves for GitHub | `item`: `app`, `command`, `anyway` (from the notice outside macOS); `origin` |
| `copy_command` | A brew command's copy button | `item`: `mobclean`, `mobclean-cli`; `origin` |
| `notice_view` | A download outside macOS opens the notice | none |
| `share_link` | The notice's buttons | `item`: `share`, `copy`; `origin` |
| `source_click` | A link to the repository | `origin` |
| `issue_click` | A link to the repository's issues | `origin` |
| `demo_clean` | A clean is confirmed in the demo | `items`: how many |
| `faq_open` | A question opens | `question`: `q1` to `q7` |
| `language_change` | A choice in the language picker | `language`: `system`, `en`, `pt-BR`, `es` |
| `theme_change` | A choice in the theme picker | `theme`: `system`, `light`, `dark` |

A parameter shows in the reports only once it is registered in Google Analytics as an event-scoped custom dimension
(Admin › Custom definitions). A test checks that every event in the code has its row here.
