import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { TWO_STEP_ROLES, requireStaff } from "@/lib/auth";
import { removeTwoStep } from "../two-step-actions";
import { signOut } from "../actions";
import { AuthCard } from "../AuthCard";
import { EnrollTwoStep } from "./EnrollTwoStep";

export const metadata: Metadata = { title: "Two-step login" };

export default function TwoStepPage(props: PageProps<"/admin/two-step">) {
  return (
    <AuthCard title="Two-step login" intro="A code from an app on your phone, as well as your password, each time you sign in.">
      <Suspense fallback={<p className="text-center text-sm text-muted">Loading…</p>}>
        <Body searchParams={props.searchParams} />
      </Suspense>
    </AuthCard>
  );
}

async function Body({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ supabase, profile, hasTwoStep }, sp] = await Promise.all([requireStaff({ setup: true }), searchParams]);
  const required = TWO_STEP_ROLES.includes(profile.role);

  if (hasTwoStep) {
    const { data } = await supabase.auth.mfa.listFactors();
    const factor = data?.totp[0];
    return (
      <div className="space-y-4 text-sm">
        <p className="rounded-md bg-green-500/10 p-3 font-semibold text-green-700 dark:text-green-400">
          {sp.done ? "Done — two-step login is on for your account." : "Two-step login is on for your account."}
        </p>
        {sp.error === "remove" && (
          <p className="rounded-md bg-red-500/10 p-3 font-semibold text-red-600">
            Couldn’t remove it. Log out, sign in again with your code, then try again.
          </p>
        )}
        <Link href="/admin" className="flex min-h-11 items-center justify-center rounded-md bg-brand font-bold text-white">
          Go to the dashboard
        </Link>
        {factor && (
          <form action={removeTwoStep} className="border-t border-line pt-4">
            <input type="hidden" name="factor_id" value={factor.id} />
            <p className="text-muted">
              Moving to a new phone? Remove it here and you’ll be signed out.
              {required ? " Set it up again on the new phone when you next sign in." : ""}
            </p>
            <button className="mt-2 min-h-11 w-full rounded-md border border-line font-bold hover:border-red-500 hover:text-red-600">
              Remove two-step login
            </button>
          </form>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4 text-sm">
      {required && (
        <p className="rounded-md bg-amber-500/10 p-3 font-semibold text-amber-800 dark:text-amber-300">
          {profile.role === "admin" ? "Admins" : profile.role === "editor" ? "Editors" : "Your role"} must use two-step login.
          Set it up to continue to the admin panel.
        </p>
      )}
      <EnrollTwoStep />
      <div className="flex items-center justify-between border-t border-line pt-4">
        {required ? <span /> : <Link href="/admin" className="min-h-11 py-3 text-muted hover:text-ink">Not now</Link>}
        <form action={signOut}>
          <button className="min-h-11 text-muted hover:text-ink">Log out</button>
        </form>
      </div>
    </div>
  );
}
