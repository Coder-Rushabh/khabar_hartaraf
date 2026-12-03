import sanitizeHtml from "sanitize-html";
import { isInternalHref, normalizeHref } from "./link-policy";
import { canOptimize } from "./utils";

/**
 * Link SEO policy for article / page HTML.
 *
 *  - Internal links (relative, #anchors, or our own domain): always DoFollow,
 *    no rel, same tab.
 *  - External links: NoFollow by default. The editor can switch a link to
 *    DoFollow, which is stored on the <a> as data-follow="dofollow".
 *    Either way they open in a new tab with noopener noreferrer.
 *  - mailto:/tel: links are left alone.
 *
 * Applied when content is saved AND when it is rendered, so older content and
 * anything inserted outside the editor follows the same rules.
 */
export function linkAttribs(attribs: Record<string, string>): Record<string, string> {
  // rel/target are always recomputed below, so drop whatever was stored.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { rel: _rel, target: _target, "data-follow": follow, ...rest } = attribs;
  if (rest.href) rest.href = normalizeHref(rest.href);
  if (/^(mailto|tel):/i.test(rest.href ?? "")) return rest;
  if (isInternalHref(rest.href)) return rest;
  const dofollow = follow === "dofollow";
  return {
    ...rest,
    target: "_blank",
    rel: dofollow ? "noopener noreferrer" : "nofollow noopener noreferrer",
    ...(dofollow ? { "data-follow": "dofollow" } : {}),
  };
}

/** The only HTML story and page bodies may contain. */
const CONTENT_POLICY: sanitizeHtml.IOptions = {
  allowedTags: [
    "p", "br", "hr", "h2", "h3", "h4", "strong", "b", "em", "i", "u", "s", "a",
    "ul", "ol", "li", "blockquote", "code", "pre", "img", "figure", "figcaption", "iframe", "div",
  ],
  allowedAttributes: {
    a: ["href", "target", "rel", "data-follow"],
    img: ["src", "srcset", "sizes", "alt", "title", "width", "height", "loading", "decoding"],
    iframe: ["src", "title", "allow", "allowfullscreen", "frameborder", "width", "height", "loading"],
    div: ["data-youtube-video"],
    // Embed link paragraphs (lib/embeds.ts); the site turns them into players.
    p: ["data-embed"],
  },
  allowedSchemes: ["https", "http", "mailto", "tel"],
  allowedSchemesByTag: { img: ["https", "http"], iframe: ["https"] },
  allowedIframeHostnames: ["www.youtube.com", "www.youtube-nocookie.com", "youtube.com"],
  allowProtocolRelative: false,
};

/** Sanitize editor HTML on save: allowlisted tags only, link policy applied. */
export function sanitizeContent(html: string) {
  return sanitizeHtml(html, {
    ...CONTENT_POLICY,
    transformTags: {
      // Internal → DoFollow; external → NoFollow unless the editor chose DoFollow.
      a: (tagName, attribs) => ({ tagName, attribs: linkAttribs(attribs) }),
    },
  });
}

// Must be widths from next/image's default deviceSizes, or the optimizer rejects them.
const BODY_WIDTHS = [640, 750, 828, 1080, 1200, 1920];

/**
 * In-body images from our own storage go through the Next image optimizer, like
 * covers: AVIF/WebP, and a srcset so a phone downloads a phone-sized file. The
 * article column is at most ~860px wide.
 */
function responsiveImg(src: string | undefined): Record<string, string> {
  if (!src || !canOptimize(src)) return {};
  const at = (w: number) => `/_next/image?url=${encodeURIComponent(src)}&w=${w}&q=75`;
  return {
    src: at(1080),
    srcset: BODY_WIDTHS.map((w) => `${at(w)} ${w}w`).join(", "),
    sizes: "(min-width: 1024px) 860px, 100vw",
  };
}

/**
 * Render-time pass over stored HTML. Sanitizes again with the same allowlist
 * (so content written straight through the API, or restored from an old
 * revision, can't carry scripts), re-applies the link policy, and makes
 * in-body images and embeds lazy-load so they don't compete with the cover.
 */
export function applyLinkPolicy(html: string, opts: { imgAlt?: string; avif?: Record<string, string> } = {}) {
  if (!html) return html;
  // Every in-body image needs alt text (SEO + screen readers). Older images were
  // inserted with alt="" when the media library had none: fall back to the
  // image's caption (title attribute), then to the given text (the headline).
  const altFor = (a: Record<string, string>) => a.alt?.trim() || a.title?.trim() || opts.imgAlt || a.alt || "";
  const out = sanitizeHtml(html, {
    ...CONTENT_POLICY,
    transformTags: {
      a: (tagName, attribs) => ({ tagName, attribs: linkAttribs(attribs) }),
      img: (tagName, attribs) => ({
        tagName,
        attribs: { ...attribs, alt: altFor(attribs), ...responsiveImg(attribs.src), loading: "lazy", decoding: "async" },
      }),
      iframe: (tagName, attribs) => ({ tagName, attribs: { ...attribs, loading: "lazy" } }),
    },
  });
  return opts.avif && Object.keys(opts.avif).length ? withAvifSources(out, opts.avif) : out;
}

/** Original image URLs used in story HTML (to look up their stored AVIF copies). */
export function bodyImageUrls(html: string): string[] {
  const urls = new Set<string>();
  for (const m of html.matchAll(/<img\b[^>]*?\bsrc="([^"]+)"/gi)) urls.add(m[1].replace(/&amp;/g, "&"));
  return [...urls];
}

const escAttr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;");

/**
 * Wraps each in-body <img> that has stored AVIF copies in a <picture> with an
 * AVIF <source>. Runs on already-sanitized output; the original stays as the
 * <img> fallback. `avif` maps original URL → srcset.
 */
function withAvifSources(html: string, avif: Record<string, string>) {
  return html.replace(/<img\b[^>]*>/gi, (img) => {
    const src = img.match(/\bsrc="([^"]+)"/)?.[1]?.replace(/&amp;/g, "&");
    if (!src) return img;
    // Optimizer URL (/_next/image?url=…) → the original it points at.
    const viaOptimizer = src.match(/^\/_next\/image\?url=([^&]+)/);
    let original = src;
    if (viaOptimizer) {
      try {
        original = decodeURIComponent(viaOptimizer[1]);
      } catch {
        return img;
      }
    }
    const srcset = avif[original];
    if (!srcset) return img;
    const sizes = img.match(/\bsizes="([^"]+)"/)?.[1] ?? "(min-width: 1024px) 860px, 100vw";
    return `<picture><source type="image/avif" srcset="${escAttr(srcset)}" sizes="${sizes}">${img}</picture>`;
  });
}
