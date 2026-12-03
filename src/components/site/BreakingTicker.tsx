import Link from "next/link";
import type { TickerItem } from "@/lib/data";
import { linkAttribs } from "@/lib/links";

/**
 * The one breaking-news strip on the site (homepage, under the header).
 * Headlines scroll right-to-left in a seamless loop: the list is rendered
 * twice and the track slides by exactly one copy (see .ticker-track in
 * globals.css). Speed stays the same however many headlines there are.
 * Pauses on hover / keyboard focus; with "reduce motion" it doesn't move and
 * can be scrolled sideways instead.
 */
export function BreakingTicker({ items }: { items: TickerItem[] }) {
  if (items.length === 0) return null;
  const chars = items.reduce((n, i) => n + i.text.length, 0);
  // ~7 characters a second reads comfortably; never faster than 20s a loop.
  const duration = Math.max(20, Math.round(chars / 7));
  return (
    <section
      aria-labelledby="breaking-h"
      className="-mx-4 flex items-stretch overflow-hidden border-y border-brand/30 bg-surface sm:mx-0 sm:rounded-lg sm:border"
    >
      <h2
        id="breaking-h"
        className="z-10 flex shrink-0 items-center gap-2 bg-brand px-3 text-sm font-bold text-white sm:px-4 sm:text-base"
      >
        <span className="size-2 animate-pulse rounded-full bg-white motion-reduce:animate-none" aria-hidden />
        ब्रेकिंग<span className="hidden sm:inline"> न्यूज़</span>
      </h2>
      <div className="ticker-viewport relative min-w-0 flex-1 overflow-hidden">
        <div className="ticker-track flex w-max" style={{ "--ticker-duration": `${duration}s` } as React.CSSProperties}>
          {[0, 1].map((copy) => (
            <ul key={copy} aria-hidden={copy === 1 || undefined} className="flex shrink-0 items-center">
              {items.map((item) => (
                <li key={item.key} className="flex items-center whitespace-nowrap py-2.5 pr-8 pl-2 text-[15px] font-semibold sm:py-3 sm:text-base">
                  <span className="mr-3 size-1.5 shrink-0 rounded-full bg-brand" aria-hidden />
                  {item.href ? (
                    <TickerLink href={item.href} hidden={copy === 1}>{item.text}</TickerLink>
                  ) : (
                    <span>{item.text}</span>
                  )}
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>
    </section>
  );
}

function TickerLink({ href, hidden, children }: { href: string; hidden: boolean; children: string }) {
  const tab = hidden ? -1 : undefined;
  const cls = "hover:text-brand hover:underline focus-visible:underline";
  if (href.startsWith("/")) return <Link href={href} tabIndex={tab} className={cls}>{children}</Link>;
  // Outside link: same NoFollow / new-tab policy as links in stories.
  const { target, rel } = linkAttribs({ href });
  return <a href={href} target={target} rel={rel} tabIndex={tab} className={cls}>{children}</a>;
}
