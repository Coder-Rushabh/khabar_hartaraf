# Pre-launch crawl — khabarhartaraf.in

**Date:** 10 December 2026 · **Site crawled:** https://www.khabarhartaraf.in (live, before this session's fixes were deployed)
**Tool:** `scripts/crawl-check.mjs` (re-run after deploying: `node scripts/crawl-check.mjs https://www.khabarhartaraf.in/ crawl.json`)

## Verdict

Not ready to launch yet. The crawl itself is clean: no broken links, no redirect chains and no missing titles. Three things still need doing first:

1. Deploy the code fixes from this session. The most important one stops the bare domain from serving a duplicate copy of the site.
2. Run the two pending database updates, which fix the misspelled topic tags and their page titles.
3. Delete or redirect `/terms-and-conditions`, which duplicates `/terms`.

## What was crawled

- Started from the homepage, `sitemap.xml`, `news-sitemap.xml`, `feed.xml`, `robots.txt`, `ads.txt`, `llms.txt`, the web manifest and a deliberately wrong URL (to test the 404 page). Followed every internal link from there.
- **54 URLs**: 46 HTML pages and 8 files. Also **34 internal assets** (images, scripts, styles, icons) and **9 external links**.
- Tried every combination of http/https and www/bare domain, plus trailing-slash and upper-case versions of a URL.

## Results

| Check | Result |
|---|---|
| Broken internal links (4xx/5xx) | **0**. The only 404 was the deliberate test URL, and it correctly shows the site's 404 page with `noindex`. |
| Broken internal assets | **0**. All 34 return 200. |
| Broken external links | **0**. All 9 return 200. |
| Redirect chains inside the site | **0**. No internal link points at a redirect. |
| Single-hop redirects | `/latest/` → `/latest` (308) and `http://` → `https://` (301). Both are correct. |
| Missing `<title>` | **0** of 46 pages |
| Duplicate titles | **0** |
| Missing meta description | **0** (20 are short, see below) |
| Canonical tag | Present and self-referencing on every indexable page |
| H1 | Exactly 1 on every page |
| Images without `alt` | **0**. The one `alt=""` per page is the decorative home icon inside a link labelled "होम", which is correct. |
| Sitemap | 25 URLs, all 200, none marked `noindex`, all on `https://www.` |
| `robots.txt`, `ads.txt` | Both 200. `ads.txt` has the correct AdSense publisher line. |

## Issues found

| # | Issue | Severity | Status |
|---|---|---|---|
| 1 | **Bare domain serves the whole site.** `https://khabarhartaraf.in/` returns 200 instead of redirecting to `https://www.khabarhartaraf.in/`, so every page exists twice. The canonical tags point to www, which limits the damage, but a 301 is the proper fix. | High | **Fixed in code** (`src/proxy.ts`): any host other than the main site now 301s to the same path on www. Takes effect on deploy. |
| 2 | **Misspelled topic-tag URLs** are live: `/topic/suprim-kort`, `/topic/madras-hai-kort`, `/topic/tamilanadu`, `/topic/tranp-modi-phain`, `/topic/tranp-ded-ikonami`, `/topic/bharat-amerika-tred-dil`, `/topic/dipathun`, `/topic/kartigai-dipam`, `/topic/thiruparanakundram`, `/topic/bharat-ki-arthavyavastha`. | High | **Fixed.** The slug rule is corrected for new tags. Migration `20261211000000_fix_tag_slugs.sql` renames these 10 and 301-redirects the old URLs. **Run the migration.** |
| 3 | **Topic pages use the slug as their title**, e.g. "tranp modi phain से जुड़ी ताज़ा खबरें". The tags table doesn't exist on the live database yet. | Medium | **Run** `20261207000000_avif_and_tags.sql`, then `20261211000000_fix_tag_slugs.sql`. The second one sets Hindi names for the fixed tags. |
| 4 | **`/terms-and-conditions` duplicates `/terms`**, and both are in the sitemap. Only the sitemap links to `/terms-and-conditions`. | Medium | **To do:** delete that page in Admin → Pages, or add a 301 from `/terms-and-conditions` to `/terms` in Admin → Redirects. |
| 5 | **Short meta descriptions** (under 70 characters) on 20 pages: `/latest` (34), `/trending` (35), `/politics` (45), `/entertainment` (49), `/international` (44), `/about` (42), `/contact` (51), `/editorial-policy` (49), `/fact-checking-policy` (67), `/corrections` (38), `/ownership` (52), `/cookie-policy` (69), `/copyright-policy` (64), `/grievance` (37), `/terms` (30), `/disclaimer` (43), `/advertise` (41), `/careers` (27), `/terms-and-conditions` (30), `/sitemap` (31). | Low | **To do:** aim for 120–155 characters. Categories: Admin → Categories (description). Static pages: Admin → Pages. |
| 6 | **Long story titles** (67–75 characters including " \| खबर हरतरफ"). Google cuts them off at around 60. | Low | **To do (optional):** fill in the per-story **SEO title** in the editor for long headlines. |
| 7 | **The 404 page has two robots tags**: `index, follow…` from the layout and `noindex` from the page. Google applies the stricter one, so it is not indexed. | Low | No action needed. Optional tidy-up. |
| 8 | **All 19 topic pages are `noindex`.** Each has fewer than 3 stories (`TAG_INDEX_MIN`). | Info | Expected. They become indexable as stories accumulate. |
| 9 | The homepage and `/search` share a meta description. | Info | `/search` is `noindex`, so no action needed. |

## Other pre-launch checks done in the same pass

### API on its own address
- **Redirects:** in production, any host that isn't the main site (a bare domain, an API subdomain, the hosting preview address) only serves `/api/*` and `/.well-known/*`. Everything else 301s to `https://www.khabarhartaraf.in` with the same path.
- **No indexing:** API responses carry `X-Robots-Tag: noindex, nofollow` on every host. `robots.txt` on another host redirects to the main one, which already disallows `/api/`.
- **Links stay on the main site:** canonical, Open Graph, sitemap, feed and schema URLs always use `SITE_URL`. Share buttons now also use `SITE_URL` instead of the browser's current address.
- **Safety:** IP addresses and internal host names (no dot) are never redirected, so the hosting proxy's internal requests are unaffected.

### Admin panel

| Area | Finding | Change |
|---|---|---|
| Roles | Reporter < editor < admin, enforced in three places: server actions (`requireEditor` / `requireAdmin`), a database trigger (reporters can only save drafts or submit for review) and row-level security. Only admins can add, remove or re-role staff. The database refuses to remove the last admin, and role changes are written to the security log. | None needed |
| Scheduled publishing | A future time turns "Publish" into "Scheduled". The story goes live by itself when its time comes; the public filter is `published_at <= now`. Lists and the homepage are cached, so it can appear **up to ~15 minutes** after the set time. | The editor's confirmation message now says this |
| Edit history | Every editorial save stores a snapshot (who and when), shown on the story's edit page. Editors can restore an older version's content without changing its status or URL. | None needed |
| SEO fields per story | SEO title, meta description, canonical URL and social image are all saved and used in the page's metadata. Empty fields fall back to the headline, summary, the story's own URL and its main image. | None needed |
| Breaking strip | On/off switch, manual headlines with expiry times, and a per-story "Breaking" tick. **Bug:** ticked stories stayed on the strip forever. | Ticked stories now drop off **24 hours after publishing**; the admin page and story form say so |

### Accessibility
- **Contrast on red:**
  - The base colours pass WCAG AA: white on brand red is 5.24:1, red text on the page background 4.77:1, and dark-mode red 5.4–5.9:1.
  - The faded red ranking numbers (3.2–3.6:1) are now solid red.
  - Category badges now switch to dark text automatically if an editor picks a colour too light for white text. The current colours all pass.
- **Keyboard menu:**
  - The skip link and focus outlines were already in place.
  - Desktop sub-menus: Escape now returns focus to the tab instead of losing it, and tabbing to another tab closes an open panel.
  - The mobile menu now keeps Tab inside the open drawer, as a modal dialog should.
- **Alt text:**
  - Every image in the code and on the crawled pages has `alt`.
  - Uploads require a description of at least 5 characters, and the story HTML cleaner adds alt to older body images.
- **Form labels:** added labels to the controls that had none.
  - Public site: the command-palette search box.
  - Admin: the search and filter boxes on Stories, Media, Redirects and Tags, and the media picker's search box.
  - Story form: the main-image URL, caption, credit and social-image URL fields.

## Before launch: checklist

- [ ] Deploy this session's code changes.
- [ ] Run `supabase/migrations/20261207000000_avif_and_tags.sql`, then `20261211000000_fix_tag_slugs.sql`, on the live database.
- [ ] Delete `/terms-and-conditions`, or redirect it to `/terms`.
- [ ] Lengthen the short meta descriptions (issue 5).
- [ ] Re-run the crawl: `node scripts/crawl-check.mjs https://www.khabarhartaraf.in/ crawl.json`. Confirm that `https://khabarhartaraf.in/` now returns a 301 to www, and that `/topic/suprim-kort` redirects to `/topic/supreme-court`.
- [ ] In Google Search Console, submit `sitemap.xml` and `news-sitemap.xml` for the `https://www.` property.

## Appendix A — every URL crawled

Lengths are in JavaScript characters; Devanagari vowel signs count separately, so Hindi titles read a little shorter than these numbers.

| URL | Status | Type | Title (chars) | Description (chars) | Canonical | H1 | Robots |
|---|---|---|---|---|---|---|---|
| / | 200 | page | खबर हरतरफ – Hindi News, ताज़ा खबरें, Breaking News in Hindi (59) | 71 | self | 1 | index |
| /about | 200 | page | About Us \| खबर हरतरफ (20) | 42 | self | 1 | index |
| /ads.txt | 200 | text/plain | – | – | – | – | – |
| /advertise | 200 | page | विज्ञापन दें \| खबर हरतरफ (24) | 41 | self | 1 | index |
| /careers | 200 | page | करियर \| खबर हरतरफ (17) | 27 | self | 1 | index |
| /contact | 200 | page | Contact US \| खबर हरतरफ (22) | 51 | self | 1 | index |
| /cookie-policy | 200 | page | कुकी नीति \| खबर हरतरफ (21) | 69 | self | 1 | index |
| /copyright-policy | 200 | page | कॉपीराइट और तस्वीर क्रेडिट नीति \| खबर हरतरफ (43) | 64 | self | 1 | index |
| /corrections | 200 | page | Corrections Policy \| खबर हरतरफ (30) | 38 | self | 1 | index |
| /disclaimer | 200 | page | Disclaimer \| खबर हरतरफ (22) | 43 | self | 1 | index |
| /editorial-policy | 200 | page | Editorial Policy \| खबर हरतरफ (28) | 49 | self | 1 | index |
| /entertainment | 200 | page | एंटरटेनमेंट की ताज़ा खबरें \| खबर हरतरफ (38) | 49 | self | 1 | index |
| /fact-checking-policy | 200 | page | Fact-Check & AI Usage Policy \| खबर हरतरफ (40) | 67 | self | 1 | index |
| /feed.xml | 200 | xml | – | – | – | – | – |
| /grievance | 200 | page | शिकायत निवारण \| खबर हरतरफ (25) | 37 | self | 1 | index |
| /international | 200 | page | दुनिया की ताज़ा खबरें \| खबर हरतरफ (33) | 44 | self | 1 | index |
| /latest | 200 | page | ताज़ा खबरें \| खबर हरतरफ (23) | 34 | self | 1 | index |
| /llms.txt | 200 | text/markdown | – | – | – | – | – |
| /manifest.webmanifest | 200 | application/manifest+json | – | – | – | – | – |
| /news-sitemap.xml | 200 | xml | – | – | – | – | – |
| /ownership | 200 | page | स्वामित्व और फ़ंडिंग \| खबर हरतरफ (32) | 52 | self | 1 | index |
| /parisiman-mahila-aarakshan-bill-rajyon-ki-manjuri/3 | 200 | page | परिसीमन-महिला आरक्षण बिल: अब 14 राज्यों की मंजूरी जरूरी \| खबर हरतरफ (67) | 149 | self | 1 | index |
| /politics | 200 | page | राजनीति की ताज़ा खबरें \| खबर हरतरफ (34) | 45 | self | 1 | index |
| /privacy-policy | 200 | page | Privacy Policy \| खबर हरतरफ (26) | 81 | self | 1 | index |
| /robots.txt | 200 | text/plain | – | – | – | – | – |
| /search | 200 | page | खोजें \| खबर हरतरफ (17) | 71 | none | 1 | noindex |
| /sitemap | 200 | page | साइटमैप \| खबर हरतरफ (19) | 31 | self | 1 | index |
| /sitemap.xml | 200 | xml | – | – | – | – | – |
| /terms | 200 | page | नियम और शर्तें \| खबर हरतरफ (26) | 30 | self | 1 | index |
| /terms-and-conditions | 200 | page | Terms & Conditions \| खबर हरतरफ (30) | 30 | self | 1 | index |
| /thiruparankundram-deepathoon-karthigai-deepam-supreme-court/1 | 200 | page | थिरुपरनकुंद्रम दीपथून पर आज जलेगा कार्तिगई दीपम, कड़ी सुरक्षा \| खबर हरतरफ (73) | 142 | self | 1 | index |
| /this-page-should-404-prelaunch | 404 | page | पेज नहीं मिला \| खबर हरतरफ (25) | 71 | none | 0 | noindex |
| /topic/bharat-amerika-tred-dil | 200 | page | bharat amerika tred dil से जुड़ी ताज़ा खबरें \| खबर हरतरफ (56) | 74 | self | 1 | noindex |
| /topic/bharat-ki-arthavyavastha | 200 | page | bharat ki arthavyavastha से जुड़ी ताज़ा खबरें \| खबर हरतरफ (57) | 75 | self | 1 | noindex |
| /topic/constitution-amendment | 200 | page | constitution amendment से जुड़ी ताज़ा खबरें \| खबर हरतरफ (55) | 73 | self | 1 | noindex |
| /topic/delimitation-bill | 200 | page | delimitation bill से जुड़ी ताज़ा खबरें \| खबर हरतरफ (50) | 68 | self | 1 | noindex |
| /topic/dipathun | 200 | page | dipathun से जुड़ी ताज़ा खबरें \| खबर हरतरफ (41) | 59 | self | 1 | noindex |
| /topic/kartigai-dipam | 200 | page | kartigai dipam से जुड़ी ताज़ा खबरें \| खबर हरतरफ (47) | 65 | self | 1 | noindex |
| /topic/lok-sabha | 200 | page | lok sabha से जुड़ी ताज़ा खबरें \| खबर हरतरफ (42) | 60 | self | 1 | noindex |
| /topic/madras-hai-kort | 200 | page | madras hai kort से जुड़ी ताज़ा खबरें \| खबर हरतरफ (48) | 66 | self | 1 | noindex |
| /topic/madurai | 200 | page | madurai से जुड़ी ताज़ा खबरें \| खबर हरतरफ (40) | 58 | self | 1 | noindex |
| /topic/nda | 200 | page | nda से जुड़ी ताज़ा खबरें \| खबर हरतरफ (36) | 54 | self | 1 | noindex |
| /topic/parliament | 200 | page | parliament से जुड़ी ताज़ा खबरें \| खबर हरतरफ (43) | 61 | self | 1 | noindex |
| /topic/rajya-sabha | 200 | page | rajya sabha से जुड़ी ताज़ा खबरें \| खबर हरतरफ (44) | 62 | self | 1 | noindex |
| /topic/state-assembly | 200 | page | state assembly से जुड़ी ताज़ा खबरें \| खबर हरतरफ (47) | 65 | self | 1 | noindex |
| /topic/suprim-kort | 200 | page | suprim kort से जुड़ी ताज़ा खबरें \| खबर हरतरफ (44) | 62 | self | 1 | noindex |
| /topic/tamilanadu | 200 | page | tamilanadu से जुड़ी ताज़ा खबरें \| खबर हरतरफ (43) | 61 | self | 1 | noindex |
| /topic/thiruparanakundram | 200 | page | thiruparanakundram से जुड़ी ताज़ा खबरें \| खबर हरतरफ (51) | 69 | self | 1 | noindex |
| /topic/tranp-ded-ikonami | 200 | page | tranp ded ikonami से जुड़ी ताज़ा खबरें \| खबर हरतरफ (50) | 68 | self | 1 | noindex |
| /topic/tranp-modi-phain | 200 | page | tranp modi phain से जुड़ी ताज़ा खबरें \| खबर हरतरफ (49) | 67 | self | 1 | noindex |
| /topic/womens-reservation | 200 | page | womens reservation से जुड़ी ताज़ा खबरें \| खबर हरतरफ (51) | 69 | self | 1 | noindex |
| /trending | 200 | page | ट्रेंडिंग खबरें \| खबर हरतरफ (27) | 35 | self | 1 | index |
| /trump-big-modi-fan-india-economy-praise/2 | 200 | page | 'मैं मोदी का बड़ा फैन हूँ': भारत की इकॉनमी पर ट्रंप ने की तारीफ \| खबर हरतरफ (75) | 156 | self | 1 | index |
| /video | 200 | page | वीडियो \| खबर हरतरफ (18) | 81 | self | 1 | index |

## Appendix B — host variants

| Requested | Result |
|---|---|
| `http://khabarhartaraf.in/` | 301 → `https://khabarhartaraf.in/` → **200 (duplicate site, issue 1)** |
| `https://khabarhartaraf.in/` | **200 (duplicate site, issue 1)** |
| `http://www.khabarhartaraf.in/` | 301 → `https://www.khabarhartaraf.in/` → 200 |
| `https://www.khabarhartaraf.in/` | 200 |
| `https://www.khabarhartaraf.in/latest/` | 308 → `/latest` → 200 |
| `https://www.khabarhartaraf.in/LATEST` | 404 |

## Appendix C — external links

| Link | Status | Redirect hops |
|---|---|---|
| https://www.facebook.com/khabarhartaraf | 200 | 0 |
| https://www.instagram.com/khabarhartaraf/ | 200 | 0 |
| https://x.com/Khabarhartaraf | 200 | 0 |
| https://www.youtube.com/@KhabarHartaraf | 200 | 0 |
| https://whatsapp.com/channel/0029VakFbwaJkK7ECopry31l | 200 | 1 (→ www.whatsapp.com); could link the www address directly |
| https://www.aisegment.me/ | 200 | 0 |
| https://en.wikipedia.org/wiki/Mohan_Yadav | 200 | 0 |
| https://policies.google.com/technologies/ads | 200 | 0 |
| https://myadcenter.google.com/ | 200 | 4 (Google's own sign-in redirects; nothing to fix) |
