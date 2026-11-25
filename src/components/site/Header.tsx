import Link from "next/link";
import { getCategories, getFlagged, getSettings } from "@/lib/data";
import { SocialLinks } from "./SocialLinks";
import { ThemeToggle, TodayDate } from "./ClientBits";
import { SearchIcon } from "./icons";
import { articlePath, categoryPath } from "@/lib/utils";

export async function Header() {
  const [settings, categories] = await Promise.all([getSettings(), getCategories()]);
  const nav = categories.filter((c) => c.show_in_nav);

  return (
    <header>
      {/* Top bar */}
      <div className="bg-brand-dark text-white">
        <div className="mx-auto flex h-9 max-w-site items-center justify-between gap-4 px-4 lg:px-6 text-[13px]">
          <TodayDate />
          <div className="flex items-center gap-4">
            <SocialLinks settings={settings} className="hidden sm:flex" />
            <ThemeToggle />
          </div>
        </div>
      </div>

      {/* Logo row */}
      <div className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-site items-center justify-between gap-4 px-4 lg:px-6 py-4">
          <Link href="/" className="group flex items-baseline gap-2">
            <span className="font-headline text-3xl font-black leading-none tracking-tight text-brand sm:text-4xl">
              {settings.site_name}
            </span>
            {settings.tagline && (
              <span className="hidden text-sm font-medium text-muted md:inline">{settings.tagline}</span>
            )}
          </Link>
          <form action="/search" className="hidden items-center overflow-hidden rounded-full border border-line bg-page md:flex">
            <input
              name="q"
              placeholder="खबरें खोजें…"
              aria-label="खबरें खोजें"
              className="w-56 bg-transparent px-4 py-2 text-sm outline-none"
            />
            <button className="px-3 text-muted hover:text-brand" aria-label="खोजें">
              <SearchIcon />
            </button>
          </form>
          <Link href="/search" className="text-ink md:hidden" aria-label="खोजें">
            <SearchIcon width={22} height={22} />
          </Link>
        </div>
      </div>

      {/* Category nav */}
      <nav className="sticky top-0 z-30 bg-brand text-white shadow-md" aria-label="मुख्य मेन्यू">
        <ul className="no-scrollbar mx-auto flex max-w-site items-center overflow-x-auto px-2 lg:px-4 text-[15px] font-semibold">
          <li>
            <Link href="/" className="block whitespace-nowrap px-3 py-2.5 hover:bg-black/15">होम</Link>
          </li>
          {nav.map((c) => (
            <li key={c.id}>
              <Link href={categoryPath(c.slug)} className="block whitespace-nowrap px-3 py-2.5 hover:bg-black/15">
                {c.name}
              </Link>
            </li>
          ))}
          <li>
            <Link href="/videos" className="block whitespace-nowrap px-3 py-2.5 hover:bg-black/15">वीडियो</Link>
          </li>
        </ul>
      </nav>

      <BreakingTicker />
    </header>
  );
}

async function BreakingTicker() {
  const items = await getFlagged("is_breaking", 8);
  if (items.length === 0) return null;
  const loop = [...items, ...items];
  return (
    <div className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-site items-stretch overflow-hidden px-4 lg:px-6">
        <span className="relative z-10 my-2 flex shrink-0 items-center gap-2 rounded bg-brand px-3 text-sm font-bold text-white">
          <span className="size-2 animate-pulse rounded-full bg-white" />
          ब्रेकिंग
        </span>
        <div className="relative flex-1 overflow-hidden">
          <ul className="ticker-track flex w-max items-center gap-10 py-2.5 pl-6 text-[15px] font-medium">
            {loop.map((a, i) => (
              <li key={`${a.id}-${i}`} aria-hidden={i >= items.length} className="flex items-center gap-3 whitespace-nowrap">
                <span className="size-1.5 rounded-full bg-brand" />
                <Link href={articlePath(a)} tabIndex={i >= items.length ? -1 : undefined} className="hover:text-brand">
                  {a.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
