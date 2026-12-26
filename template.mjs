// Page templates for Sift. Plain string templates, no framework.
export const EVIDENCE = {
  established: { label: "Well established", cls: "ev-established" },
  mixed: { label: "Mixed evidence", cls: "ev-mixed" },
  practitioner: { label: "Practitioner wisdom", cls: "ev-practitioner" },
};

export function esc(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const ICON = `<svg class="logo-mark" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 6.5h11.5M4 12h16M4 17.5h9" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="19.5" cy="6.5" r="1.8" fill="currentColor"/></svg>`;

function header(site, active) {
  const link = (href, label, key) =>
    `<a class="nav-link${active === key ? " is-active" : ""}" href="${href}">${label}</a>`;
  return `<header class="site-header">
  <div class="header-inner">
    <a class="brand" href="/">${ICON}<span>${esc(site.name)}</span></a>
    <nav class="site-nav" aria-label="Main">
      ${link("/#feed", "Feed", "feed")}
      ${link("/#daily", "Daily five", "daily")}
      ${link("/#review", "Review", "review")}
      ${link("/#library", "Library", "library")}
      ${link("/topics/", "Topics", "topics")}
    </nav>
    <a class="bench-link" href="https://www.devbench.co.in" rel="noopener">DevBench <span aria-hidden="true">&rarr;</span></a>
  </div>
</header>`;
}

function footer(site) {
  return `<footer class="site-footer">
  <div class="footer-inner">
    <p>${esc(site.name)} is a free reading habit for engineers. One idea at a time, no account, nothing tracked outside your browser.</p>
    <p class="footer-links"><a href="/topics/">All topics</a><span aria-hidden="true">/</span><a href="https://www.devbench.co.in" rel="noopener">DevBench</a><span aria-hidden="true">/</span><a href="/sitemap.xml">Sitemap</a></p>
  </div>
</footer>`;
}

export function layout({ site, title, description, path, body, bodyClass = "", script = true, jsonLd = null, ads = true }) {
  const canonical = site.baseUrl + path;
  const fullTitle = title ? `${title} | ${site.name}` : `${site.name} - ${site.tagline}`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${canonical}">
<meta name="theme-color" content="#09090b" media="(prefers-color-scheme: dark)">
<meta name="theme-color" content="#fafafa" media="(prefers-color-scheme: light)">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(site.name)}">
<meta property="og:title" content="${esc(fullTitle)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${canonical}">
<meta name="twitter:card" content="summary">
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta name="apple-mobile-web-app-title" content="Sift">
<link rel="stylesheet" href="/style.css">
${ads ? `<link rel="preconnect" href="https://pagead2.googlesyndication.com" crossorigin>
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-6450653669194686" crossorigin="anonymous"></script>` : ""}
${jsonLd ? `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>` : ""}
</head>
<body class="${bodyClass}">
${header(site, bodyClass)}
${body}
${footer(site)}
${script ? `<script src="/app.js" defer></script>` : ""}
</body>
</html>`;
}

export function chipFor(card) {
  const ev = EVIDENCE[card.evidence] || EVIDENCE.practitioner;
  return `<span class="chip ${ev.cls}">${ev.label}</span>`;
}

export function topicChip(card) {
  return `<a class="chip chip-topic" href="/topic/${card.topic}">${esc(card.topicName)}</a>`;
}

/* ---------- feed app page ---------- */
export function feedPage({ site, topics, cards }) {
  const payload = {
    site: { name: site.name, baseUrl: site.baseUrl },
    topics: topics.map((t) => ({ slug: t.slug, name: t.name, blurb: t.blurb, count: t.count })),
    cards: cards.map((c) => ({
      slug: c.slug,
      title: c.title,
      idea: c.idea,
      source: c.source,
      evidence: c.evidence,
      topic: c.topic,
      topicName: c.topicName,
    })),
  };
  const body = `<main class="app" id="app">
  <noscript><div class="wrap noscript"><p>Sift works without JavaScript for reading: browse <a href="/topics/">the topics</a> to read ideas one page at a time.</p></div></noscript>

  <section class="view" id="view-onboarding" hidden>
    <div class="onboard">
      <p class="eyebrow">Welcome</p>
      <h1>Pick a few topics to start with</h1>
      <p class="lede">Sift gives you one engineering idea at a time, 60 to 90 words, from books and talks worth your attention. Pick what you want to get better at; you can change it later.</p>
      <div class="topic-picker" id="topic-picker"></div>
      <div class="onboard-actions">
        <button class="btn primary" id="onboard-start" type="button">Start reading</button>
        <button class="btn ghost" id="onboard-all" type="button">Show me everything</button>
      </div>
    </div>
  </section>

  <section class="view" id="view-feed" hidden>
    <div class="feed-bar">
      <div class="feed-meta">
        <span id="feed-scope" class="scope">Everything</span>
        <button class="link-btn" id="change-topics" type="button">Change topics</button>
      </div>
      <span class="counter" id="feed-counter" aria-live="polite"></span>
    </div>
    <div class="progress-track"><div class="progress-fill" id="feed-progress"></div></div>
    <div class="deck" id="deck" aria-live="polite"></div>
    <div class="feed-actions">
      <button class="btn ghost" id="btn-prev" type="button" aria-label="Previous idea">&uarr; Back</button>
      <button class="btn primary" id="btn-save" type="button">Save</button>
      <button class="btn ghost" id="btn-next" type="button">Skip &darr;</button>
    </div>
    <p class="hint">Keys: <kbd>space</kbd> next, <kbd>s</kbd> save, <kbd>&larr;</kbd> back. Swipe on mobile.</p>
  </section>

  <section class="view" id="view-daily" hidden>
    <div class="daily-head">
      <div>
        <p class="eyebrow">Today's five</p>
        <h1 id="daily-title">Five ideas, about four minutes</h1>
      </div>
      <div class="streak" id="daily-streak" aria-live="polite"></div>
    </div>
    <div class="deck" id="daily-deck"></div>
    <div class="feed-actions" id="daily-actions"></div>
    <p class="hint" id="daily-status"></p>
  </section>

  <section class="view" id="view-library" hidden>
    <div class="library-head">
      <div>
        <p class="eyebrow">Your stash</p>
        <h1>Saved ideas</h1>
      </div>
      <button class="btn ghost" id="export-btn" type="button">Export as text</button>
    </div>
    <div class="library-controls">
      <input type="search" id="library-search" placeholder="Search saved ideas" aria-label="Search saved ideas">
      <select id="library-topic" aria-label="Filter by topic"><option value="">All topics</option></select>
    </div>
    <div id="library-list" class="library-list"></div>
    <p class="hint" id="library-empty" hidden>Nothing saved yet. Tap Save on any card and it lands here.</p>
  </section>

  <section class="view" id="view-review" hidden>
    <div class="library-head">
      <div>
        <p class="eyebrow">Spaced review</p>
        <h1>Bring it back</h1>
      </div>
      <div class="streak" id="review-count"></div>
    </div>
    <p class="lede" id="review-lede">Saved ideas come back after a day, then three days, a week and a month.</p>
    <div class="deck" id="review-deck"></div>
    <div class="feed-actions" id="review-actions"></div>
    <p class="hint" id="review-status"></p>
  </section>
</main>
<script>window.__SIFT__ = ${JSON.stringify(payload).replace(/</g, "\\u003c")};</script>`;
  return layout({
    site,
    title: null,
    description: site.description,
    path: "/",
    body,
    bodyClass: "feed",
  });
}

function readingTime(card) {
  const text = [card.idea, card.story || "", ...(card.try || [])].join(" ");
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(1, Math.round(words / 200));
  return minutes + " min read";
}

/* ---------- idea page ---------- */
export function ideaPage({ site, card, related, prev, next }) {
  const ev = EVIDENCE[card.evidence] || EVIDENCE.practitioner;
  const body = `<main class="wrap page">
  <nav class="crumbs" aria-label="Breadcrumb"><a href="/">${esc(site.name)}</a><span aria-hidden="true">/</span><a href="/topic/${card.topic}">${esc(card.topicName)}</a><span aria-hidden="true">/</span><span aria-current="page">${esc(card.title)}</span></nav>
  <article class="idea-article">
    <p class="hook">One idea, sixty seconds<span class="hook-dot">·</span>${readingTime(card)}</p>
    <h1>${esc(card.title)}</h1>
    <div class="chips">${topicChip(card)}<span class="chip ${ev.cls}">${ev.label}</span></div>
    ${card.story ? `<section class="block"><h2>The story</h2><p>${esc(card.story)}</p></section>` : ""}
    <section class="block">
      <h2>The idea</h2>
      <p class="idea-body">${esc(card.idea)}</p>
      <p class="source-line">From: <strong>${esc(card.source)}</strong></p>
    </section>
    ${card.try && card.try.length ? `<section class="block"><h2>Try it today</h2><ol class="try-list">${card.try.map((t) => `<li>${esc(t)}</li>`).join("")}</ol></section>` : ""}
    <section class="block fade-block">
      <h2>Don't let it fade</h2>
      <p>Save it and Sift brings it back after a day, then three days, a week and a month. Four short reviews and it stays with you.</p>
      <div class="article-actions">
        <button class="btn primary" data-save="${card.slug}" type="button">Save this idea</button>
        <a class="btn ghost" href="/#review">Review saved ideas</a>
      </div>
    </section>
  </article>

  <section class="related">
    <h2>Keep going</h2>
    <ul class="related-list">
      ${related
        .map(
          (r) => `<li><a href="/idea/${r.slug}"><span class="related-title">${esc(r.title)}</span><span class="related-meta"><span class="related-topic">${esc(r.topicName)}</span>${esc(r.source)}</span></a></li>`
        )
        .join("\n      ")}
    </ul>
    <p class="related-more"><a href="/topic/${card.topic}">All ${esc(card.topicName)} ideas &rarr;</a></p>
  </section>

  <nav class="pager" aria-label="More ideas">
    ${prev ? `<a class="pager-prev" href="/idea/${prev.slug}">&larr; ${esc(prev.title)}</a>` : "<span></span>"}
    ${next ? `<a class="pager-next" href="/idea/${next.slug}">${esc(next.title)} &rarr;</a>` : "<span></span>"}
  </nav>
</main>`;
  return layout({
    site,
    title: `${card.title} - ${card.topicName}`,
    description: card.idea.slice(0, 155),
    path: `/idea/${card.slug}`,
    body,
    bodyClass: "idea",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: card.title,
      description: card.idea.slice(0, 200),
      about: card.topicName,
      isPartOf: { "@type": "WebSite", name: site.name, url: site.baseUrl },
      citation: card.source,
    },
  });
}

/* ---------- topic page ---------- */
export function topicPage({ site, topic, cards }) {
  const body = `<main class="wrap page">
  <nav class="crumbs" aria-label="Breadcrumb"><a href="/">${esc(site.name)}</a><span aria-hidden="true">/</span><a href="/topics/">Topics</a><span aria-hidden="true">/</span><span aria-current="page">${esc(topic.name)}</span></nav>
  <header class="topic-head">
    <p class="eyebrow">Topic</p>
    <h1>${esc(topic.name)}</h1>
    <p class="lede">${esc(topic.blurb)}</p>
    <p class="topic-count">${cards.length} ideas</p>
  </header>
  <ul class="topic-list">
    ${cards
      .map(
        (c) => `<li class="topic-item">
      <div class="chips"><span class="chip ${(EVIDENCE[c.evidence] || EVIDENCE.practitioner).cls}">${(EVIDENCE[c.evidence] || EVIDENCE.practitioner).label}</span></div>
      <h2><a href="/idea/${c.slug}">${esc(c.title)}</a></h2>
      <p>${esc(c.idea)}</p>
      <p class="source-line">From: <strong>${esc(c.source)}</strong></p>
    </li>`
      )
      .join("\n    ")}
  </ul>
</main>`;
  return layout({
    site,
    title: `${topic.name} ideas`,
    description: topic.blurb,
    path: `/topic/${topic.slug}`,
    body,
    bodyClass: "topic",
  });
}

/* ---------- topics index ---------- */
export function topicsIndexPage({ site, topics }) {
  const body = `<main class="wrap page">
  <nav class="crumbs" aria-label="Breadcrumb"><a href="/">${esc(site.name)}</a><span aria-hidden="true">/</span><span aria-current="page">Topics</span></nav>
  <header class="topic-head">
    <p class="eyebrow">Browse</p>
    <h1>All topics</h1>
    <p class="lede">${topics.length} areas of engineering practice, ${topics.reduce((n, t) => n + t.count, 0)} ideas. Every idea has its own page, so you can link to it or find it again.</p>
  </header>
  <div class="topic-grid">
    ${topics
      .map(
        (t) => `<a class="topic-card" href="/topic/${t.slug}">
      <h2>${esc(t.name)}</h2>
      <p>${esc(t.blurb)}</p>
      <span class="topic-card-count">${t.count} ideas</span>
    </a>`
      )
      .join("\n    ")}
  </div>
</main>`;
  return layout({
    site,
    title: "All topics",
    description: `Browse every Sift topic: ${topics.map((t) => t.name).join(", ")}.`,
    path: "/topics/",
    body,
    bodyClass: "topics",
  });
}

/* ---------- 404 ---------- */
export function notFoundPage({ site }) {
  const body = `<main class="wrap page">
  <header class="topic-head">
    <p class="eyebrow">404</p>
    <h1>That idea isn't here</h1>
    <p class="lede">The page may have moved. Browse the topics or start the feed again.</p>
    <p><a class="btn primary" href="/">Back to the feed</a> <a class="btn ghost" href="/topics/">Browse topics</a></p>
  </header>
</main>`;
  return layout({ site, title: "Not found", description: "Page not found.", path: "/404", body, bodyClass: "error", ads: false });
}
