# Sift

One engineering idea at a time. A free idea-card reader for developers, built as part of [DevBench](https://www.devbench.co.in).

Each card is a single idea in 60 to 90 words, attributed to the book or talk it came from, with an honest evidence label. You read one card, save the ones worth keeping, and come back for five a day.

Live at **https://sift.devbench.co.in** (custom domain attached after review).

## What it does

- **Feed** - one card at a time. Space or arrow keys to move, `s` to save, swipe on mobile.
- **Topics** - pick a few on first visit; the feed filters to them, "Everything" is always available.
- **Daily five** - five cards a day, plus a streak. Local only, no account.
- **Library** - everything you saved, searchable and filterable, exportable as plain text.
- **Public pages** - `/idea/<slug>` and `/topic/<slug>` are prerendered at build, with internal links, related ideas and a sitemap. This is the growth surface: every idea is a page Google can index.

Everything a visitor does is stored in `localStorage`. There is no backend, no analytics script, no accounts.

## Stack

Zero dependencies. `node build.mjs` reads `content/*.json` and writes a static site to `dist/`.

```
ideas.json     every topic and its cards, in one file
template.mjs   page templates (feed shell, idea page, topic page, topics index, 404)
style.css      DevBench design tokens, light and dark
app.js         the client: feed, daily five, library, save state
build.mjs      build, validation, sitemap, robots
dist/          output (gitignored)
```

`npm run build` then serve `dist/` with any static server. `npm run dev` does both on port 8080.

The build fails on a duplicate slug, a missing field, an unknown evidence label, or an idea outside 45-110 words. That is deliberate: the content rules are enforced, not remembered.

## Adding ideas

Add a card to its topic in `ideas.json`:

```json
{
  "slug": "deep-modules",
  "title": "Deep modules beat shallow ones",
  "idea": "60 to 90 words, in your own words.",
  "source": "A Philosophy of Software Design - John Ousterhout",
  "evidence": "practitioner"
}
```

Rules for the copy:

- **Your own words.** Paraphrase the idea; never copy a passage from the book, and never lift a card from Deepstash or another app.
- **Attribute by title and author.** If the idea is a named law or a talk, name it.
- **One idea per card.** If it needs two paragraphs of setup, it is two cards.
- **Evidence label, honestly:**
  - `established` - research, measurement or mathematics backs it (DORA data, Little's law, review-defect studies).
  - `mixed` - real support exists but the claim is contested or context-dependent (Brooks's law).
  - `practitioner` - distilled experience from people who have done the work; no formal study.

Cadence: 10 to 15 new cards a week is enough to keep the daily five fresh for a growing audience. Sources queued for the next batches: Refactoring (Fowler), The Effective Engineer, Software Engineering at Google, DDIA part two, Accelerate, Staff Engineer, The Manager's Path, plus conference talks (Simple Made Easy, Choose Boring Technology).

## Deploy

Current: Cloudflare Pages, direct upload of `dist/` (free plan, unlimited static requests, no Worker invocation cost).

Planned once approved: connect this repo to Cloudflare Pages (or a Worker with static assets, same as DevBench) so a merge to `main` deploys, then attach `sift.devbench.co.in` as a custom domain in the existing Cloudflare zone. No registrar step - the zone is already on Cloudflare.

## Brand

DevBench tokens: indigo `#4f46e5` accent, `#fafafa`/`#09090b` backgrounds, `#e5e7eb`/`#27272a` borders, Geist with a system fallback, 0.75rem radius. Its own name and mark so it reads as a sibling, not a page of the main site.
