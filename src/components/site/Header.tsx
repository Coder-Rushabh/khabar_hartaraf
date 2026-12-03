import Link from "next/link";
import { getCategories, getFlagged, getMenu, getSettings } from "@/lib/data";
import { SocialLinks } from "./SocialLinks";
import { ThemeToggle, TodayDate } from "./ClientBits";
import { SearchIcon } from "./icons";
import { Logo, Monogram } from "./Logo";
import { MobileMenu, type MenuSection } from "./MobileMenu";
import { FlyoutNav } from "./FlyoutNav";
import { SiteCommands } from "./SiteCommands";
import { ShortcutHint } from "@/components/ui/CommandPalette";
import { articlePath, categoryPath } from "@/lib/utils";

export async function Header() {
  const [settings, categories, headerMenu] = await Promise.all([getSettings(), getCategories(), getMenu("header")]);
  const top = categories.filter((c) => !c.parent_id);
  const nav = top.filter((c) => c.show_in_nav);
  const sections: MenuSection[] = top.map((c) => ({
    name: c.name,
    href: categoryPath(c.slug),
    children: categories
      .filter((s) => s.parent_id === c.id)
      .map((s) => ({ name: s.name, href: categoryPath({ slug: s.slug, parent: { slug: c.slug } }) })),
  }));

  // The sticky nav must NOT live inside <header>: a sticky element can't leave
  // its parent, so it would scroll away together with the header.
  return (
    <>
    <header>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-surface focus:px-3 focus:py-2">
        मुख्य सामग्री पर जाएँ
      </a>

      {/* Top bar (desktop only — keeps the phone header small) */}
      <div className="hidden border-b border-line bg-page text-muted md:block">
        <div className="mx-auto flex h-9 max-w-site items-center justify-between gap-4 px-4 text-[13px] font-medium lg:px-6">
          <TodayDate />
          <div className="flex items-center gap-4">
            <SocialLinks settings={settings} />
            <ThemeToggle />
          </div>
        </div>
      </div>

      {/* Logo row: menu · logo · search */}
      <div className="border-b border-line bg-surface">
        {/* Phones: 3 equal-sided columns (menu | logo | search) so the logo sits dead centre.
            md and up: logo left, search right. */}
        <div className="mx-auto grid max-w-site grid-cols-[1fr_auto_1fr] items-center gap-2 px-2 py-2 sm:px-4 md:flex md:justify-between md:py-4 lg:px-6">
          <div className="contents md:flex md:items-center md:gap-1">
            <div className="justify-self-start">
              <MobileMenu sections={sections} />
            </div>
            <Link href="/" className="flex items-end gap-3 justify-self-center" aria-label={`${settings.site_name} — होम`}>
              <Logo priority className="h-10 sm:h-12 lg:h-16" alt={settings.site_name} />
              {settings.tagline && (
                <span className="mb-1 hidden border-l-2 border-brand pl-3 text-sm font-semibold text-muted xl:inline">
                  {settings.tagline}
                </span>
              )}
            </Link>
          </div>
          <form action="/search" role="search" className="hidden items-center overflow-hidden rounded-full border border-line bg-page focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/30 md:flex">
            <input name="q" placeholder="खबरें खोजें…" aria-label="खबरें खोजें" className="w-56 bg-transparent px-4 py-2 outline-none" />
            <ShortcutHint keys={["mod", "K"]} className="pointer-events-none shrink-0" />
            <button className="grid size-11 place-items-center text-muted hover:text-brand" aria-label="खोजें">
              <SearchIcon />
            </button>
          </form>
          <Link href="/search" className="grid size-11 place-items-center justify-self-end rounded-md hover:bg-page md:hidden" aria-label="खोजें">
            <SearchIcon width={22} height={22} />
          </Link>
        </div>
      </div>
    </header>

      {/* Sticky category row — stays pinned to the top on every screen size */}
      <nav id="site-nav" className="sticky top-0 z-30 bg-brand text-white shadow-md" aria-label="मुख्य सेक्शन">
        <ul className="no-scrollbar mx-auto flex max-w-site items-center overflow-x-auto px-1 text-[15px] font-semibold lg:px-4">
          <li className="shrink-0">
            <Link href="/" aria-label="होम" className="flex h-11 items-center px-2 hover:bg-black/15">
              <Monogram size={28} className="rounded-md ring-1 ring-white/40" />
            </Link>
          </li>
          {headerMenu.length > 0
            ? // Admin → Menus (header) overrides the automatic category menu
              headerMenu.map((m) => (
                <li key={m.id} className="shrink-0">
                  <Link
                    href={m.url}
                    target={m.new_tab ? "_blank" : undefined}
                    className="flex h-11 items-center whitespace-nowrap px-3 hover:bg-black/15"
                  >
                    {m.label}
                  </Link>
                </li>
              ))
            : [
                <FlyoutNav
                  key="sections"
                  items={nav.map((c) => ({
                    key: c.id,
                    name: c.name,
                    href: categoryPath(c.slug),
                    children: sections.find((s) => s.href === categoryPath(c.slug))?.children ?? [],
                  }))}
                />,
                <li key="video" className="shrink-0">
                  <Link href="/video" className="flex h-11 items-center whitespace-nowrap px-3 hover:bg-black/15">वीडियो</Link>
                </li>,
              ]}
        </ul>
      </nav>

      {settings.show_breaking && <BreakingTicker />}
      <SiteCommands sections={sections} />
    </>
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
          <span className="size-2 animate-pulse rounded-full bg-white motion-reduce:animate-none" aria-hidden />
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
