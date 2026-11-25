import type { Metadata } from "next";
import { Suspense } from "react";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { signOut } from "../actions";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "लॉगिन" };

export default function LoginPage(props: PageProps<"/admin/login">) {
  const configured = Boolean(getSupabaseEnv());
  return (
    <div className="grid min-h-dvh place-items-center px-4">
      <div className="w-full max-w-sm rounded-xl bg-surface p-7 shadow-lg">
        <p className="font-headline text-center text-3xl font-black text-brand">खबर हरतरफ</p>
        <p className="mb-6 mt-1 text-center text-sm text-muted">एडमिन पैनल में लॉगिन करें</p>
        {configured ? (
          <Suspense fallback={<LoginForm />}>
            <LoginBody searchParams={props.searchParams} />
          </Suspense>
        ) : (
          <p className="rounded-md bg-amber-500/10 p-3 text-sm text-amber-700 dark:text-amber-300">
            Supabase कॉन्फ़िगर नहीं है। <code>.env.local</code> में <code>NEXT_PUBLIC_SUPABASE_URL</code> और{" "}
            <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> जोड़ें और सर्वर रीस्टार्ट करें।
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
        इस अकाउंट को न्यूज़ एडमिन की अनुमति नहीं है। किसी न्यूज़ एडमिन से कहें कि वह आपको “न्यूज़ टीम” में जोड़े,
        या दूसरे अकाउंट से लॉगिन करें।
      </p>
      <form action={signOut}>
        <button className="w-full rounded-md border border-line py-2.5 text-sm font-bold hover:border-brand">
          लॉगआउट करके दूसरे अकाउंट से लॉगिन करें
        </button>
      </form>
    </div>
  );
}
