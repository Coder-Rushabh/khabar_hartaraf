import Link from "next/link";
import { Suspense } from "react";
import { requireStaff } from "@/lib/auth";
import { signOut } from "../actions";
import { AdminNav } from "./AdminNav";

export default function PanelLayout({ children }: LayoutProps<"/admin">) {
  return (
    <Suspense fallback={<PanelSkeleton />}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}

async function Shell({ children }: { children: React.ReactNode }) {
  const { profile } = await requireStaff();
  return (
    <div className="md:grid md:min-h-dvh md:grid-cols-[230px_minmax(0,1fr)]">
      <aside className="bg-[#151515] text-white/85 md:sticky md:top-0 md:h-dvh">
        <div className="flex items-center justify-between px-5 py-4 md:block">
          <Link href="/admin" className="text-2xl font-extrabold text-white">खबर हरतरफ</Link>
          <p className="text-xs text-white/50 md:mt-0.5">एडमिन पैनल</p>
        </div>
        <AdminNav isAdmin={profile.role === "admin"} />
      </aside>

      <div className="min-w-0">
        <header className="flex items-center justify-between gap-3 border-b border-line bg-surface px-5 py-3">
          <Link href="/" target="_blank" className="text-sm font-semibold text-brand hover:underline">
            वेबसाइट देखें ↗
          </Link>
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden text-right sm:block">
              <span className="block font-semibold">{profile.full_name ?? profile.email}</span>
              <span className="block text-xs capitalize text-muted">{profile.role}</span>
            </span>
            <form action={signOut}>
              <button className="rounded-md border border-line px-3 py-1.5 font-semibold hover:border-brand">लॉगआउट</button>
            </form>
          </div>
        </header>
        <div className="p-5 lg:p-8">{children}</div>
      </div>
    </div>
  );
}

function PanelSkeleton() {
  return (
    <div className="grid min-h-dvh place-items-center text-muted">
      <span className="animate-pulse">लोड हो रहा है…</span>
    </div>
  );
}
