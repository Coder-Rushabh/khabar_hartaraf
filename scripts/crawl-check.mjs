// Pre-launch crawl of the live site (no dependencies):
//   node scripts/crawl-check.mjs https://www.khabarhartaraf.in/ crawl.json
// Follows every internal link from the homepage, sitemaps, feed and robots.txt;
// records status, redirect hops, <title>, description, canonical, H1s, robots
// and images without alt; checks internal assets and external links once each;
// and tries the http/https and www/bare-domain variants. Polite: 4 requests at a time.
import { writeFileSync } from "node:fs";

const START = new URL(process.argv[2]);
const OUT = process.argv[3];
const HOST = START.host;
const UA = "Mozilla/5.0 (compatible; PrelaunchCrawler/1.0)";
const MAX_PAGES = 3000;
const CONC = 4;

const pages = new Map(); // url -> result
const queue = [];
const linkRefs = new Map(); // target url -> Set(source pages)
const external = new Map(); // ext url -> Set(source)
const assets = new Map(); // internal asset url -> Set(source)

const norm = (u) => {
  const x = new URL(u);
  x.hash = "";
  return x.href;
};
const isInternal = (u) => {
  const h = new URL(u).host;
  return h === HOST || h === HOST.replace(/^www\./, "");
};
function addRef(map, target, src) {
  if (!map.has(target)) map.set(target, new Set());
  if (src) map.get(target).add(src);
}
function enqueue(u, src) {
  let n;
  try { n = norm(u); } catch { return; }
  if (!/^https?:/.test(n)) return;
  if (!isInternal(n)) { addRef(external, n, src); return; }
  addRef(linkRefs, n, src);
  if (/\.(png|jpe?g|webp|avif|gif|svg|ico|css|js|woff2?|pdf|mp4)(\?|$)/i.test(new URL(n).pathname)) { addRef(assets, n, src); return; }
  if (!pages.has(n) && pages.size + queue.length < MAX_PAGES) { pages.set(n, null); queue.push(n); }
}

async function follow(url, method = "GET") {
  const chain = [];
  let cur = url, res;
  for (let i = 0; i < 10; i++) {
    try {
      res = await fetch(cur, { method, redirect: "manual", headers: { "User-Agent": UA, Accept: "text/html,*/*" }, signal: AbortSignal.timeout(25000) });
    } catch (e) {
      return { chain, status: 0, error: String(e.cause?.code || e.message), final: cur };
    }
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      const next = new URL(res.headers.get("location"), cur).href;
      chain.push({ from: cur, status: res.status, to: next });
      try { await res.body?.cancel(); } catch {}
      cur = next;
      continue;
    }
    break;
  }
  return { chain, status: res.status, final: cur, res };
}

const decode = (s) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const attr = (tag, name) => { const m = new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, "i").exec(tag); return m ? decode(m[2] ?? m[3]) : null; };

async function crawlPage(url) {
  const r = await follow(url);
  const out = { url, status: r.status, chain: r.chain, final: r.final, error: r.error };
  if (!r.res) return out;
  const ct = r.res.headers.get("content-type") || "";
  out.contentType = ct;
  out.xRobots = r.res.headers.get("x-robots-tag");
  if (!ct.includes("html") && !ct.includes("xml")) { try { await r.res.body?.cancel(); } catch {} return out; }
  const body = await r.res.text();
  if (r.final !== url && isInternal(r.final)) enqueue(r.final, url);
  if (ct.includes("xml")) {
    for (const m of body.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)) enqueue(decode(m[1]), url);
    out.kind = "xml";
    return out;
  }
  out.kind = "html";
  const head = body.slice(0, body.search(/<\/head>/i) + 7 || 200000);
  const titles = [...body.matchAll(/<title[^>]*>([\s\S]*?)<\/title>/gi)].map((m) => decode(m[1]).trim());
  // Ignore <title> inside inline SVGs: only count titles in <head>
  const headTitles = [...head.matchAll(/<title[^>]*>([\s\S]*?)<\/title>/gi)].map((m) => decode(m[1]).trim());
  out.title = headTitles[0] ?? null;
  out.titleCount = headTitles.length;
  const metas = [...head.matchAll(/<meta\b[^>]*>/gi)].map((m) => m[0]);
  out.description = metas.map((t) => (/name\s*=\s*["']description["']/i.test(t) ? attr(t, "content") : null)).find((x) => x != null) ?? null;
  const robots = metas.map((t) => (/name\s*=\s*["']robots["']/i.test(t) ? attr(t, "content") : null)).filter(Boolean);
  out.robots = robots.join(", ") || null;
  const links = [...head.matchAll(/<link\b[^>]*>/gi)].map((m) => m[0]);
  const canon = links.filter((t) => /rel\s*=\s*["']canonical["']/i.test(t)).map((t) => attr(t, "href"));
  out.canonical = canon[0] ? new URL(canon[0], r.final).href : null;
  out.canonicalCount = canon.length;
  out.h1 = [...body.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => decode(m[1].replace(/<[^>]+>/g, "")).trim());
  out.lang = /<html[^>]*\slang\s*=\s*["']([^"']+)/i.exec(body)?.[1] ?? null;
  out.imgNoAlt = [...body.matchAll(/<img\b[^>]*>/gi)].filter((m) => !/\salt\s*=/i.test(m[0])).length;
  for (const m of body.matchAll(/<a\b[^>]*>/gi)) {
    const href = attr(m[0], "href");
    if (!href || /^(mailto:|tel:|javascript:|#|whatsapp:|sms:)/i.test(href)) continue;
    try { enqueue(new URL(href, r.final).href, url); } catch { (out.badHrefs ??= []).push(href); }
  }
  for (const m of body.matchAll(/<(img|script|link|source)\b[^>]*>/gi)) {
    const tag = m[0];
    if (/^<link/i.test(tag) && !/rel\s*=\s*["'](stylesheet|icon|apple-touch-icon|manifest|preload)/i.test(tag)) continue;
    for (const a of ["src", "href"]) {
      const v = attr(tag, a);
      if (v && !v.startsWith("data:")) { try { const u = new URL(v, r.final).href; if (isInternal(u)) addRef(assets, norm(u), url); } catch {} }
    }
  }
  return out;
}

async function pool(items, fn, n) {
  const results = [];
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (i < items.length) { const k = i++; results[k] = await fn(items[k]); await new Promise((r) => setTimeout(r, 120)); }
  }));
  return results;
}

// Seeds
for (const p of ["/", "/sitemap.xml", "/news-sitemap.xml", "/robots.txt", "/feed.xml", "/ads.txt", "/llms.txt", "/manifest.webmanifest", "/this-page-should-404-prelaunch"]) enqueue(new URL(p, START).href, null);

const started = Date.now();
while (queue.length) {
  const batch = queue.splice(0, CONC * 3);
  const res = await pool(batch, crawlPage, CONC);
  for (const r of res) pages.set(r.url, r);
  process.stderr.write(`\rcrawled ${[...pages.values()].filter(Boolean).length} / queued ${queue.length}   `);
}

// Assets (HEAD, fallback GET)
const assetRes = await pool([...assets.keys()].filter((u) => !pages.get(u)), async (u) => {
  let r = await follow(u, "HEAD");
  if (r.status === 405 || r.status === 0) r = await follow(u, "GET");
  try { await r.res?.body?.cancel(); } catch {}
  return { url: u, status: r.status, chain: r.chain, error: r.error };
}, CONC);

// External links (HEAD, fallback GET), one per URL
const extRes = await pool([...external.keys()], async (u) => {
  let r = await follow(u, "HEAD");
  if (r.status === 0 || r.status === 405 || r.status === 403 || r.status === 404) r = await follow(u, "GET");
  try { await r.res?.body?.cancel(); } catch {}
  return { url: u, status: r.status, final: r.final, hops: r.chain.length, error: r.error };
}, 6);

// Host variants
const variants = [];
const bare = HOST.replace(/^www\./, "");
for (const v of [`http://${bare}/`, `https://${bare}/`, `http://www.${bare}/`, `https://www.${bare}/`, `https://${HOST}/latest/`, `https://${HOST}/LATEST`]) {
  const r = await follow(v);
  try { await r.res?.body?.cancel(); } catch {}
  variants.push({ url: v, status: r.status, chain: r.chain, final: r.final });
}

const toObj = (m) => Object.fromEntries([...m].map(([k, v]) => [k, [...v]]));
writeFileSync(OUT, JSON.stringify({
  start: START.href, at: new Date().toISOString(), seconds: Math.round((Date.now() - started) / 1000),
  pages: [...pages.values()].filter(Boolean), assets: assetRes, external: extRes, variants,
  refs: toObj(linkRefs), assetRefs: toObj(assets), externalRefs: toObj(external),
}, null, 1));
process.stderr.write("\ndone\n");
