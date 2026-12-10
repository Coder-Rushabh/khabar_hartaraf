import Link from "next/link";
import { Suspense } from "react";
import { requireStaff } from "@/lib/auth";
import { signOut } from "../actions";
import { AdminNav } from "./AdminNav";
import { AdminCommands } from "./AdminCommands";
import { NavProgress } from "@/components/ui/NavProgress";
import { Toaster } from "@/components/ui/Toaster";
import { Logo } from "@/components/site/Logo";
import { AdminSkeleton } from "@/components/ui/Skeleton";

export default function PanelLayout({ children }: LayoutProps<"/admin">) {
  return (
    <>
      <NavProgress color="var(--brand)" />
      <Suspense fallback={<PanelSkeleton />}>
        <Shell>{children}</Shell>
      </Suspense>
      <Toaster />
    </>
  );
}

async function Shell({ children }: { children: React.ReactNode }) {
  const { supabase, profile } = await requireStaff();
  const { count: unread } =
    profile.role === "reporter"
      ? { count: 0 }
      : await supabase.from("news_contact_messages").select("id", { count: "exact", head: true }).eq("is_read", false);
  return (
    <div className="md:grid md:min-h-dvh md:grid-cols-[230px_minmax(0,1fr)]">
      <aside className="bg-[#151515] text-white/85 md:sticky md:top-0 md:flex md:h-dvh md:flex-col">
        <div className="flex items-center justify-between px-5 py-4 md:block">
          <Link href="/admin" aria-label="Admin dashboard"><Logo tone="light" className="h-9" alt="Khabar Hartaraf" /></Link>
          <p className="text-xs text-white/50 md:mt-1">Admin panel</p>
        </div>
        <AdminNav role={profile.role} unread={unread ?? 0} />
      </aside>

      <div className="min-w-0">
        <header className="flex items-center justify-between gap-3 border-b border-line bg-surface px-5 py-3">
          <div className="flex items-center gap-4">
            <AdminCommands role={profile.role} />
            <Link href="/" target="_blank" className="hidden text-sm font-semibold text-brand hover:underline sm:inline">
              View website ↗
            </Link>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden text-right sm:block">
              <span className="block font-semibold">{profile.full_name ?? profile.email}</span>
              <span className="block text-xs capitalize text-muted">{profile.role}</span>
            </span>
            <Link href="/admin/two-step" className="hidden min-h-10 items-center rounded-md px-2 text-xs font-semibold text-muted hover:text-ink sm:inline-flex">
              Two-step login
            </Link>
            <form action={signOut}>
              <button className="min-h-10 rounded-md border border-line px-3 font-semibold hover:border-brand">Log out</button>
            </form>
          </div>
        </header>
        <div className="p-5 lg:p-8">{children}</div>
      </div>
    </div>
  );
}

/** The panel's own shape (sidebar, top bar, table) instead of a spinner. */
function PanelSkeleton() {
  return (
    <div className="md:grid md:min-h-dvh md:grid-cols-[230px_minmax(0,1fr)]">
      <aside className="hidden space-y-2 bg-[#151515] p-5 md:block">
        <div className="mb-6 h-9 w-32 rounded-md bg-white/10" />
        {Array.from({ length: 10 }, (_, i) => (
          <div key={i} className="h-7 rounded-md bg-white/5" />
        ))}
      </aside>
      <div>
        <div className="h-[61px] border-b border-line bg-surface" />
        <div className="p-5 lg:p-8">
          <AdminSkeleton />
        </div>
      </div>
    </div>
  );
}
