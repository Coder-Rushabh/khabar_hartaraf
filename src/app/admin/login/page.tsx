import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { signOut } from "../actions";
import { LoginForm } from "./LoginForm";
import { Logo } from "@/components/site/Logo";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage(props: PageProps<"/admin/login">) {
  const configured = Boolean(getSupabaseEnv());
  return (
    // Centered both ways; on short screens (landscape phones) the card scrolls instead of clipping.
    <main className="flex min-h-dvh flex-col items-center justify-center px-4 py-10 sm:px-6">
      <div className="w-full max-w-sm rounded-2xl border border-line bg-surface p-6 shadow-xl shadow-black/5 sm:max-w-md sm:p-9">
        <div className="flex justify-center"><Logo priority className="h-12 sm:h-14" alt="Khabar Hartaraf" /></div>
        <h1 className="mt-6 text-center text-xl font-bold">Admin login</h1>
        <p className="mb-7 mt-1 text-center text-sm text-muted">Sign in to manage stories and site settings</p>
        {configured ? (
          <Suspense fallback={<LoginForm />}>
            <LoginBody searchParams={props.searchParams} />
          </Suspense>
        ) : (
          <p className="rounded-md bg-amber-500/10 p-3 text-sm text-amber-700 dark:text-amber-300">
            Supabase is not configured. Add <code>NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
            <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to <code>.env.local</code> and restart the server.
          </p>
        )}
      </div>
      <Link href="/" className="mt-6 inline-flex min-h-11 items-center text-sm text-muted hover:text-ink">← Back to Khabar Hartaraf</Link>
    </main>
  );
}

async function LoginBody({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  if (!sp.denied) return <LoginForm />;
  return (
    <div className="space-y-4">
      <p className="rounded-md bg-red-500/10 p-3 text-sm font-semibold text-red-600">
        This account doesn&apos;t have access to the news admin. Ask a news admin to add you under “Team &amp; authors”,
        or sign in with a different account.
      </p>
      <form action={signOut}>
        <button className="min-h-11 w-full rounded-md border border-line text-sm font-bold hover:border-brand">
          Log out and use another account
        </button>
      </form>
    </div>
  );
}
