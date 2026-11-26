import type { Metadata } from "next";
import { Suspense } from "react";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { signOut } from "../actions";
import { LoginForm } from "./LoginForm";
import { Logo } from "@/components/site/Logo";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage(props: PageProps<"/admin/login">) {
  const configured = Boolean(getSupabaseEnv());
  return (
    <div className="grid min-h-dvh place-items-center px-4">
      <div className="w-full max-w-sm rounded-xl bg-surface p-7 shadow-lg">
        <div className="flex justify-center"><Logo priority className="h-12" alt="Khabar Hartaraf" /></div>
        <p className="mb-6 mt-2 text-center text-sm text-muted">Sign in to the admin panel</p>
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
    </div>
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
