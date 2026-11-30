"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { GridIcon, HomeIcon, PlayIcon, SearchIcon, WhatsappIcon } from "./icons";

export function BottomNav({ whatsappUrl }: { whatsappUrl: string | null }) {
  const pathname = usePathname();
  const items = [
    { href: "/", label: "होम", Icon: HomeIcon, active: pathname === "/" },
    { href: "/latest", label: "ताज़ा", Icon: GridIcon, active: pathname.startsWith("/latest") },
    { href: "/video", label: "वीडियो", Icon: PlayIcon, active: pathname.startsWith("/video") },
    { href: "/search", label: "खोज", Icon: SearchIcon, active: pathname.startsWith("/search") },
  ];
  return (
    <nav
      className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 backdrop-blur md:hidden"
      aria-label="मोबाइल मेन्यू"
    >
      <ul className="grid grid-cols-5 pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] text-[11px] font-semibold">
        {items.map(({ href, label, Icon, active }) => (
          <li key={label}>
            <Link href={href} aria-current={active ? "page" : undefined}
              className={cn("flex min-h-12 flex-col items-center justify-center gap-0.5 py-2", active ? "text-brand" : "text-muted")}>
              <Icon width={20} height={20} />
              {label}
            </Link>
          </li>
        ))}
        <li>
          <a
            href={whatsappUrl ?? "#"}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-col items-center gap-0.5 py-2 text-[#15803d] dark:text-[#4ade80]"
          >
            <WhatsappIcon width={20} height={20} />
            व्हाट्सएप
          </a>
        </li>
      </ul>
    </nav>
  );
}
