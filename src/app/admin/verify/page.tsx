import type { Metadata } from "next";
import { signOut } from "../actions";
import { AuthCard } from "../AuthCard";
import { VerifyForm } from "./VerifyForm";

export const metadata: Metadata = { title: "Enter code" };

/** Sign-in, step 2. The proxy sends visitors without a session to the login page. */
export default function VerifyPage() {
  return (
    <AuthCard title="Two-step login" intro="Open your authenticator app and enter the 6-digit code for Khabar Hartaraf.">
      <VerifyForm />
      <form action={signOut} className="mt-4 text-center">
        <button className="min-h-11 text-sm text-muted hover:text-ink">Cancel and log out</button>
      </form>
      <p className="mt-4 text-xs text-muted">
        Lost your phone? Ask a news admin. They can reset two-step login for your account in Supabase
        (Authentication → Users), then you sign in with your password and set it up again.
      </p>
    </AuthCard>
  );
}
