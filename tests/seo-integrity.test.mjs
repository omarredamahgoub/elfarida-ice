/**
 * Search-facing invariants of the published pages.
 *
 * Each check below corresponds to a defect measured on the live site:
 *
 *   1. Every canonical, hreflang, sitemap entry and internal link pointed at a
 *      `.html` URL that Cloudflare Pages answers with a 308 to the extensionless
 *      one. Search Console indexed the redirecting variants, so ranking signals
 *      were split across two URLs per page and every click paid an extra hop.
 *   2. Twenty Arabic pages declared no English alternate, and thirteen articles
 *      sent x-default to the home page, so the language clusters never formed.
 *   3. Eighteen English pages shipped Arabic sentences and Arabic temperature
 *      units, visible to English readers and to search engines alike.
 *   4. Wide tables pushed the article column past the phone screen, clipping
 *      the text of 37 articles on a 390px viewport.
 *   5. The www host served a full duplicate of the site.
 *   6. Share buttons pointed at "#", six articles stacked two floating
 *      WhatsApp buttons, and two profile pages switched language to the home
 *      page instead of their own counterpart.
 *   7. English pages still promised a quotation "within 24 hours" after the
 *      Arabic pages had dropped that commitment.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

import { canonicalRedirect } from "../functions/_middleware.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const ORIGIN = "https://elfaridaice.com";
const SKIP = new Set(["node_modules", ".git", "backups", ".wrangler", "dist", "tests", "partials"]);
const NOT_CONTENT = new Set(["404.html", "404-en.html", "offline.html", "digital-portfolio.html"]);

function walkHtml(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walkHtml(full, out);
    else if (entry.name.endsWith(".html")) out.push(full);
  }
  return out;
}

const PAGES = walkHtml(ROOT)
  .map((file) => ({ file, rel: relative(ROOT, file).split("\\").join("/") }))
  .filter(({ rel }) => !NOT_CONTENT.has(rel));

const read = (file) => readFileSync(file, "utf8");

/** The public URL Pages serves a source file under. */
function publicUrl(rel) {
  const path = rel.replace(/\.html$/, "");
  return path === "index" ? `${ORIGIN}/` : `${ORIGIN}/${path}`;
}

/** hreflang → href for every <link rel="alternate" hreflang> on a page. */
function alternates(html) {
  const out = {};
  for (const tag of html.match(/<link\b[^>]*\bhreflang=[^>]*>/g) || []) {
    const lang = tag.match(/hreflang="([^"]+)"/)[1];
    out[lang] = tag.match(/href="([^"]+)"/)[1];
  }
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));
}

const withoutStructuredData = (html) =>
  html.replace(/<script[^>]*application\/ld\+json[^>]*>[\s\S]*?<\/script>/g, "");

test("internal links, canonicals and alternates use extensionless URLs", () => {
  // A same-site URL ending in .html, quoted or as sitemap text. Partials are
  // fetched as files by js/site-shell.js and are not pages.
  const HTML_URL = new RegExp(
    String.raw`["'>(](?:https://(?:www\.)?elfaridaice\.com)?(?![a-z][a-z0-9+.-]*:|//)[^"'<>\s()]*\.html(?:[#?][^"'<>\s()]*)?(?=["'<)])`,
    "g"
  );
  const offenders = [];
  for (const { file, rel } of PAGES) {
    for (const hit of read(file).match(HTML_URL) || []) {
      if (!hit.includes("/partials/")) offenders.push(`${rel} :: ${hit.slice(1)}`);
    }
  }
  for (const name of ["sitemap.xml", "sitemap-images.xml"]) {
    for (const hit of read(join(ROOT, name)).match(/<loc>[^<]*\.html<\/loc>/g) || []) {
      offenders.push(`${name} :: ${hit}`);
    }
  }
  assert.deepEqual(offenders.slice(0, 20), [], `${offenders.length} .html URL(s) still published`);
});

test("redirect targets are final URLs, never a soft 404", () => {
  const rules = read(join(ROOT, "_redirects"))
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => line.split(/\s+/));
  const viaHtml = rules.filter(([, to]) => to.endsWith(".html")).map((r) => r.join(" "));
  const soft404 = rules
    .filter(([, to]) => /^\/404(-en)?(\.html)?$/.test(to))
    .map((r) => r.join(" "));
  assert.deepEqual(viaHtml, [], "rule targets a .html URL that redirects again");
  assert.deepEqual(soft404, [], "rule redirects to the 404 page instead of returning 404");
});

test("every page belongs to a complete, reciprocal hreflang cluster", () => {
  const clusters = new Map(PAGES.map(({ file, rel }) => [publicUrl(rel), alternates(read(file))]));
  const problems = [];
  for (const [url, alt] of clusters) {
    const langs = Object.keys(alt).sort().join(",");
    if (langs !== "ar,en,x-default") {
      problems.push(`${url}: declares [${langs}]`);
      continue;
    }
    if (alt["x-default"] !== alt.ar) problems.push(`${url}: x-default is not the Arabic page`);
    if (url !== alt.ar && url !== alt.en) problems.push(`${url}: cluster does not include itself`);
    for (const lang of ["ar", "en"]) {
      const peer = clusters.get(alt[lang]);
      if (!peer) problems.push(`${url}: ${lang} alternate ${alt[lang]} is not a page`);
      else if (JSON.stringify(peer) !== JSON.stringify(alt))
        problems.push(`${url}: ${lang} alternate declares a different cluster`);
    }
  }
  assert.deepEqual(problems, []);
});

test("English pages carry no Arabic text outside structured data", () => {
  const ARABIC = /[\u0600-\u06FF]+(?:[\s\u0600-\u06FF]*[\u0600-\u06FF])?/g;
  const offenders = [];
  for (const { file, rel } of PAGES.filter(({ rel }) => /-en\.html$/.test(rel))) {
    for (const hit of withoutStructuredData(read(file)).match(ARABIC) || []) {
      offenders.push(`${rel} :: ${hit}`);
    }
  }
  assert.deepEqual(
    offenders.slice(0, 20),
    [],
    `${offenders.length} Arabic fragment(s) on English pages`
  );
});

test("article columns can shrink below their widest content", () => {
  // A grid track of plain `1fr` has an automatic minimum equal to its widest
  // child, so one wide table widened the whole article past the screen.
  const css = read(join(ROOT, "css", "article.css"));
  assert.match(css, /\.article-layout\{[^}]*grid-template-columns:minmax\(0,1fr\)/);
  assert.match(css, /\.lg\\:grid-cols-\\\[1fr_300px\\\]\{grid-template-columns:minmax\(0,1fr\)\}/);
  assert.match(css, /\.article-body,\.prose-article\{min-width:0/);
});

test("every table sits in a keyboard-reachable horizontal scroller", () => {
  const offenders = [];
  for (const { file, rel } of PAGES) {
    const html = read(file);
    const tables = (html.match(/<table\b/g) || []).length;
    const wrapped = (
      html.match(
        /<div class="table-scroll" tabindex="0" role="region" aria-label="[^"]+"><table\b/g
      ) || []
    ).length;
    if (tables !== wrapped) offenders.push(`${rel}: ${tables - wrapped} of ${tables} unwrapped`);
  }
  assert.deepEqual(offenders, []);
  assert.match(read(join(ROOT, "css", "site-shell.css")), /\.table-scroll\{[^}]*overflow-x:auto/);
});

test("the www host redirects permanently to the apex host", async (t) => {
  await t.test("path and query survive the redirect", () => {
    const res = canonicalRedirect(new URL("https://www.elfaridaice.com/contact-en?utm_source=x"));
    assert.equal(res.status, 301);
    assert.equal(res.headers.get("location"), "https://elfaridaice.com/contact-en?utm_source=x");
  });
  await t.test("the apex host and preview hosts are served directly", () => {
    assert.equal(canonicalRedirect(new URL("https://elfaridaice.com/")), null);
    assert.equal(canonicalRedirect(new URL("https://main.elfarida-ice.pages.dev/")), null);
  });
});

test("share links and floating buttons do real work", () => {
  const offenders = [];
  for (const { file, rel } of PAGES) {
    const html = read(file);
    for (const tag of html.match(/<a\b[^>]*aria-label="مشاركة عبر[^"]*"[^>]*>/g) || []) {
      if (/href="#"/.test(tag)) offenders.push(`${rel}: dead share link`);
    }
    if (html.includes('class="wa-float-btn"'))
      offenders.push(`${rel}: second floating WhatsApp button`);
  }
  assert.deepEqual(offenders, []);
});

test("every page loads the language switch resolver", () => {
  const missing = PAGES.filter(({ file }) => {
    const html = read(file);
    return html.includes("js/site-shell.js") && !html.includes("js/lang-switch.js");
  }).map(({ rel }) => rel);
  assert.deepEqual(missing, []);
});

test("English pages make no quotation-turnaround promise", () => {
  const PROMISE =
    /\b(?:quote|quotation|reply|replies|responds|solution)\b[^.<"]{0,60}within\s+24\s+hours/i;
  const offenders = PAGES.filter(({ rel }) => /-en\.html$/.test(rel))
    .filter(({ file }) => PROMISE.test(read(file).replace(/\s+/g, " ")))
    .map(({ rel }) => rel);
  assert.deepEqual(offenders, []);
});

test("Arabic copy has no doubled definite-article typo", () => {
  const offenders = PAGES.filter(({ file }) => read(file).includes("لـال")).map(({ rel }) => rel);
  assert.deepEqual(offenders, []);
});

test("only confirmed form submissions count as leads", () => {
  const kit = read(join(ROOT, "js", "conversion-kit.js"));
  const trackContact = kit.slice(
    kit.indexOf("function trackContact("),
    kit.indexOf("function recordContactEvent(")
  );
  assert.ok(trackContact.length > 0, "trackContact not found");
  assert.doesNotMatch(trackContact, /generate_lead/);
});

test("search snippets fit what Google displays and stay unique", () => {
  const decode = (v) =>
    v
      .replace(/&amp;/g, "&")
      .replace(/&quot;/g, '"')
      .replace(/&#x27;|&#39;/g, "'")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">");
  const titles = new Map();
  const problems = [];
  for (const { file, rel } of PAGES) {
    const html = read(file);
    const title = decode(html.match(/<title>([\s\S]*?)<\/title>/)?.[1].trim() ?? "");
    const desc = decode(html.match(/name="description"\s+content="([^"]*)"/)?.[1] ?? "");
    if (!title || title.length > 60) problems.push(`${rel}: title is ${title.length} chars`);
    if (!desc || desc.length > 160) problems.push(`${rel}: description is ${desc.length} chars`);
    if (titles.has(title)) problems.push(`${rel}: title duplicates ${titles.get(title)}`);
    titles.set(title, rel);
    const og = html.match(/property="og:title"\s+content="([^"]*)"/);
    if (og && decode(og[1]) !== title) problems.push(`${rel}: og:title differs from <title>`);
  }
  assert.deepEqual(problems, []);
});

test("the home pages link every city landing page", () => {
  const cities = PAGES.map(({ rel }) => rel).filter((rel) =>
    /^cold-rooms-[a-z-]+\.html$/.test(rel)
  );
  for (const [home, suffix] of [
    ["index.html", ""],
    ["index-en.html", "-en"],
  ]) {
    const html = read(join(ROOT, home));
    const missing = cities
      .filter((rel) => rel.endsWith(`${suffix}.html`) && (suffix || !rel.endsWith("-en.html")))
      .map((rel) => rel.replace(/\.html$/, ""))
      .filter((slug) => !html.includes(`href="${slug}"`));
    assert.deepEqual(missing, [], `${home} misses city links`);
  }
});

test("Turnstile loads on demand instead of with every page", () => {
  const offenders = PAGES.filter(({ file }) => read(file).includes("turnstile/v0/api.js")).map(
    ({ rel }) => rel
  );
  assert.deepEqual(offenders, []);
  for (const { file, rel } of PAGES) {
    const html = read(file);
    if (html.includes('class="cf-turnstile')) {
      assert.match(html, /js\/turnstile-lazy\.js\?v=/, `${rel} has a widget but no loader`);
    }
  }
});

test("the branch map degrades to plain branch cards with Google Maps links", () => {
  for (const name of ["index.html", "index-en.html", "contact.html", "contact-en.html"]) {
    const html = read(join(ROOT, name));
    assert.match(html, /data-branches /, `${name} has no branch section`);
    assert.match(html, /js\/branches-map\.js\?v=/, `${name} does not load the map`);
    const cards = html.match(/<li[^>]*data-lat="[\d.]+" data-lng="[\d.]+"[\s\S]*?<\/li>/g) || [];
    assert.equal(cards.length, 2, `${name} should list both branches`);
    for (const card of cards) {
      assert.match(card, /href="https:\/\/www\.google\.com\/maps\?cid=\d+"[^>]*data-maps-link/);
      assert.match(card, /href="tel:\+9665\d{8}"/);
    }
  }
});
