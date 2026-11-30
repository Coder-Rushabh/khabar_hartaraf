import sanitizeHtml from "sanitize-html";
import { isInternalHref, normalizeHref } from "./link-policy";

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

/** Re-apply the link policy to already-sanitized HTML (render time). */
export function applyLinkPolicy(html: string) {
  if (!html || !html.includes("<a")) return html;
  return sanitizeHtml(html, {
    allowedTags: false,
    allowedAttributes: false,
    allowVulnerableTags: true, // input was sanitized on save; this pass only rewrites <a>
    transformTags: { a: (tagName, attribs) => ({ tagName, attribs: linkAttribs(attribs) }) },
  });
}
