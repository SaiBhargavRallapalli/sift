// Sift static site builder. No dependencies: node build.mjs -> dist/
import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync, copyFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  feedPage,
  ideaPage,
  topicPage,
  topicsIndexPage,
  notFoundPage,
} from "./template.mjs";

const root = dirname(fileURLToPath(import.meta.url));
const dist = join(root, "dist");

const site = {
  name: "Sift",
  tagline: "one engineering idea at a time",
  description:
    "Sift gives you one engineering idea at a time: 60 to 90 word cards on code craft, system design, debugging, estimation and code review, each attributed to the book or talk it came from. Free, no account.",
  baseUrl: process.env.SIFT_BASE_URL || "https://sift.devbench.co.in",
};

/* ---------- load content ---------- */
const source = JSON.parse(readFileSync(join(root, "ideas.json"), "utf8"));
if (!Array.isArray(source) || !source.length) throw new Error("ideas.json is empty");

const topics = [];
const cards = [];
const seen = new Set();

for (const [i, data] of source.entries()) {
  const t = data.topic;
  if (!t || !t.slug || !t.name) throw new Error(`topic ${i}: missing slug or name`);
  topics.push({ ...t, count: data.cards.length });
  data.cards.forEach((c, i) => {
    for (const field of ["slug", "title", "idea", "source", "evidence"]) {
      if (!c[field]) throw new Error(`${t.slug} card ${i}: missing ${field}`);
    }
    if (seen.has(c.slug)) throw new Error(`duplicate slug: ${c.slug}`);
    seen.add(c.slug);
    if (!["established", "mixed", "practitioner"].includes(c.evidence)) {
      throw new Error(`${c.slug}: bad evidence value ${c.evidence}`);
    }
    const words = c.idea.trim().split(/\s+/).length;
    if (words < 45 || words > 110) throw new Error(`${c.slug}: idea is ${words} words, want 60-90`);
    cards.push({ ...c, topic: t.slug, topicName: t.name });
  });
}

/* ---------- build ---------- */
rmSync(dist, { recursive: true, force: true });
mkdirSync(join(dist, "idea"), { recursive: true });
mkdirSync(join(dist, "topic"), { recursive: true });
mkdirSync(join(dist, "topics"), { recursive: true });

const write = (rel, html) => writeFileSync(join(dist, rel), html);

write("index.html", feedPage({ site, topics, cards }));

cards.forEach((card, i) => {
  const sameTopic = cards.filter((c) => c.topic === card.topic && c.slug !== card.slug);
  const start = sameTopic.findIndex((c) => c.slug === card.slug);
  const related = [];
  for (let k = 0; k < Math.min(4, sameTopic.length); k++) {
    related.push(sameTopic[(Math.max(start, 0) + k) % sameTopic.length]);
  }
  write(
    `idea/${card.slug}.html`,
    ideaPage({ site, card, related, prev: cards[i - 1] || null, next: cards[i + 1] || null })
  );
});

topics.forEach((t) => {
  write(`topic/${t.slug}.html`, topicPage({ site, topic: t, cards: cards.filter((c) => c.topic === t.slug) }));
});

write("topics/index.html", topicsIndexPage({ site, topics }));
write("404.html", notFoundPage({ site }));

/* ---------- sitemap + robots ---------- */
const urls = [
  { loc: "/", pri: "1.0" },
  { loc: "/topics/", pri: "0.8" },
  ...topics.map((t) => ({ loc: `/topic/${t.slug}`, pri: "0.7" })),
  ...cards.map((c) => ({ loc: `/idea/${c.slug}`, pri: "0.6" })),
];
const today = new Date().toISOString().slice(0, 10);
write(
  "sitemap.xml",
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) => `  <url><loc>${site.baseUrl}${u.loc}</loc><lastmod>${today}</lastmod><priority>${u.pri}</priority></url>`
  )
  .join("\n")}
</urlset>
`
);
write("robots.txt", `User-agent: *\nAllow: /\nSitemap: ${site.baseUrl}/sitemap.xml\n`);

/* ---------- static assets ---------- */
for (const f of ["style.css", "app.js", "icon.svg", "manifest.webmanifest", "icon-192.png", "icon-512.png", "apple-touch-icon.png", "ads.txt"]) {
  copyFileSync(join(root, f), join(dist, f));
}

console.log(
  `built ${cards.length} ideas across ${topics.length} topics -> dist/ (${urls.length + 3} pages, sitemap ${urls.length} urls)`
);
