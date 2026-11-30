"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Role } from "@/lib/types";
import { cn } from "@/lib/utils";

type Item = { href: string; label: string; exact?: boolean; min: Role };
export const RANK: Record<Role, number> = { reporter: 0, editor: 1, admin: 2 };

export const GROUPS: { title: string; items: Item[] }[] = [
  {
    title: "Content",
    items: [
      { href: "/admin", label: "Dashboard", exact: true, min: "reporter" },
      { href: "/admin/articles", label: "All stories", exact: true, min: "reporter" },
      { href: "/admin/articles/new", label: "+ New story", exact: true, min: "reporter" },
      { href: "/admin/desk", label: "News Desk", min: "editor" },
      { href: "/admin/media", label: "Media library", min: "reporter" },
      { href: "/admin/videos", label: "Videos", min: "editor" },
    ],
  },
  {
    title: "Site",
    items: [
      { href: "/admin/homepage", label: "Homepage", min: "editor" },
      { href: "/admin/categories", label: "Categories", min: "editor" },
      { href: "/admin/tags", label: "Tags", min: "editor" },
      { href: "/admin/pages", label: "Pages", min: "editor" },
      { href: "/admin/menus", label: "Menus", min: "editor" },
      { href: "/admin/redirects", label: "Redirects", min: "editor" },
      { href: "/admin/inbox", label: "Inbox", min: "editor" },
    ],
  },
  {
    title: "Admin",
    items: [
      { href: "/admin/ads", label: "Ad slots", min: "admin" },
      { href: "/admin/settings", label: "Site settings", min: "admin" },
      { href: "/admin/users", label: "Team & authors", min: "admin" },
      { href: "/admin/security", label: "Security log", min: "admin" },
    ],
  },
];

export function AdminNav({ role, unread }: { role: Role; unread: number }) {
  const pathname = usePathname();
  return (
    <nav className="no-scrollbar flex gap-1 overflow-x-auto px-3 pb-3 md:block md:space-y-4 md:overflow-y-auto" aria-label="Admin">
      {GROUPS.map((g) => {
        const items = g.items.filter((i) => RANK[role] >= RANK[i.min]);
        if (items.length === 0) return null;
        return (
          <div key={g.title} className="flex gap-1 md:block md:space-y-0.5">
            <p className="hidden px-3 pb-1 text-[11px] font-bold uppercase tracking-wider text-white/40 md:block">{g.title}</p>
            {items.map((item) => {
              const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
              const editing = item.href === "/admin/articles" && /^\/admin\/articles\/(?!new)/.test(pathname);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active || editing ? "page" : undefined}
                  className={cn(
                    "flex items-center justify-between gap-2 whitespace-nowrap rounded-md px-3 py-1.5 text-[15px] font-semibold transition hover:bg-white/10",
                    (active || editing) && "bg-brand text-white hover:bg-brand",
                  )}
                >
                  {item.label}
                  {item.href === "/admin/inbox" && unread > 0 && (
                    <span className="rounded-full bg-white px-1.5 text-xs font-bold text-brand">{unread}</span>
                  )}
                </Link>
              );
            })}
          </div>
        );
      })}
    </nav>
  );
}
