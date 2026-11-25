"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export function AdminNav({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  const items = [
    { href: "/admin", label: "डैशबोर्ड", exact: true },
    { href: "/admin/articles", label: "सभी खबरें", exact: true },
    { href: "/admin/articles/new", label: "+ नई खबर", exact: true },
    { href: "/admin/categories", label: "श्रेणियाँ" },
    { href: "/admin/videos", label: "वीडियो" },
    ...(isAdmin
      ? [
          { href: "/admin/settings", label: "साइट सेटिंग्स" },
          { href: "/admin/users", label: "यूज़र्स" },
        ]
      : []),
  ];
  return (
    <nav className="no-scrollbar flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:overflow-visible">
      {items.map((item) => {
        const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
        const editing = item.href === "/admin/articles" && /^\/admin\/articles\/(?!new)/.test(pathname);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "whitespace-nowrap rounded-md px-3 py-2 text-[15px] font-semibold transition hover:bg-white/10",
              (active || editing) && "bg-brand text-white hover:bg-brand",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
