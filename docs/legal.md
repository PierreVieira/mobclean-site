# Legal texts

The privacy policy and the terms of use are written once, in Markdown, one file per text and language:
`static/legal/<privacy|terms>.<en|pt-BR|es>.md`. Three readers take those files:

- **The site**: `npm run build` writes `/privacy` and `/terms` in each language from them.
- **The app** and **the command**: they carry a copy from their release and, when the user opens a text, ask
  `https://mobclean.app/legal/<text>.<language>.md` for the current one, with the `ETag` of the copy they saved
  (`If-None-Match`; unchanged answers `304`). Offline, they show the one with the newer
  `updated` date: the last copy they downloaded or the one from their release. They never ask at launch or during a
  scan: the privacy policy says so.

Once a released app reads these addresses, never rename or move the files.

## Changing a text

Edit the three languages and set the same `updated` date in each. The build stops when the languages don't have the same
date, sections and blocks in the same order, or when a file has anything this page doesn't list. The released apps read
the same files, so a new construct needs support in the app and the command first.

## What the Markdown takes

```markdown
---
title: Privacy policy
updated: 2026-12-18
---

> **In short**
>
> - A callout: a title, then a list or one paragraph.

## A section {#anchor}

A paragraph, on one line, with **bold**, `code` and a [link](/terms#anchor).

- A list item, on one line.
```

An anchor is in lowercase English letters and the same in every language. An address is `/privacy` or `/terms`, with or
without an anchor (relative to `https://mobclean.app`; the site adds the language), `https://…` or `mailto:…`. Nothing
else: no smaller headings, italics, tables, images, numbered or nested lists, or HTML.
