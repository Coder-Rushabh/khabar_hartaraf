"use server";

import { redirect } from "next/navigation";
import { requireGate, requireStaff } from "@/lib/auth";
import { clearFailures, countFailure, lockedMessage, logAuthEvent, loginWait } from "@/lib/auth-guard";
import { str, type FormState } from "@/lib/form";
import { clientIp } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";

const CODE_RE = /^\d{6}$/;
const cleanCode = (fd: FormData) => str(fd, "code").replace(/\s+/g, "");

/** Sign-in, step 2: the 6-digit code from the authenticator app. */
export async function verifyTwoStep(_: FormState, fd: FormData): Promise<FormState> {
  await requireGate();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/admin/login");
  const email = user.email ?? user.id;

  const code = cleanCode(fd);
  if (!CODE_RE.test(code)) return { error: "Enter the 6-digit code from your authenticator app." };

  const ip = await clientIp();
  const wait = await loginWait(email, ip);
  if (wait > 0) {
    await logAuthEvent("login_locked", email, ip);
    // Locked: end the half-signed-in session so the password is needed again too.
    await supabase.auth.signOut();
    return { error: lockedMessage(wait) };
  }

  const { data: factors } = await supabase.auth.mfa.listFactors();
  const factor = factors?.totp[0];
  if (!factor) redirect("/admin");

  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
  if (error) {
    countFailure(email, ip);
    await logAuthEvent("mfa_failed", email, ip);
    return { error: "That code didn’t work. Codes change every 30 seconds — enter the current one." };
  }
  clearFailures(email);
  await logAuthEvent("login_ok", email, ip);
  redirect("/admin");
}

export type EnrollState = NonNullable<FormState> & { factorId?: string; qr?: string; secret?: string };

/** Setup, step 1: create an authenticator and show its QR code. */
export async function startTwoStep(): Promise<EnrollState> {
  const { supabase } = await requireStaff({ setup: true });
  // Half-finished setups from earlier would block a new one.
  const { data: list } = await supabase.auth.mfa.listFactors();
  for (const f of list?.all ?? []) {
    if (f.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: f.id });
  }
  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: "totp",
    issuer: "Khabar Hartaraf",
    friendlyName: `Authenticator ${new Date().toISOString().slice(0, 10)}`,
  });
  if (error || !data) {
    return {
      error: /disabled|not enabled/i.test(error?.message ?? "")
        ? "Two-step login is switched off in Supabase. Turn on Authentication → Multi-Factor → TOTP, then try again."
        : `Couldn’t start setup: ${error?.message ?? "unknown error"}`,
    };
  }
  return { factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret };
}

/** Setup, step 2: confirm with a code from the app, which switches two-step login on. */
export async function confirmTwoStep(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase, user } = await requireStaff({ setup: true });
  const factorId = str(fd, "factor_id");
  const code = cleanCode(fd);
  if (!factorId) return { error: "Start the setup again." };
  if (!CODE_RE.test(code)) return { error: "Enter the 6-digit code your app shows for Khabar Hartaraf." };

  const ip = await clientIp();
  const email = user.email ?? user.id;
  const wait = await loginWait(email, ip);
  if (wait > 0) return { error: lockedMessage(wait) };

  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
  if (error) {
    countFailure(email, ip);
    await logAuthEvent("mfa_failed", email, ip, supabase);
    return { error: "That code didn’t work. Check the phone’s clock is set automatically, then enter the current code." };
  }
  await logAuthEvent("mfa_enrolled", email, ip, supabase);
  redirect("/admin/two-step?done=1");
}

/**
 * Remove the authenticator (e.g. to move to a new phone). Needs a session that
 * passed the code step; Supabase refuses otherwise.
 */
export async function removeTwoStep(fd: FormData) {
  const { supabase, user, hasTwoStep } = await requireStaff({ setup: true });
  const factorId = str(fd, "factor_id");
  if (!hasTwoStep || !factorId) redirect("/admin/two-step");
  const { error } = await supabase.auth.mfa.unenroll({ factorId });
  if (error) redirect("/admin/two-step?error=remove");
  await logAuthEvent("mfa_removed", user.email ?? user.id, await clientIp(), supabase);
  // The session still says "passed the code step"; sign out so the next login matches the new setting.
  await supabase.auth.signOut();
  redirect("/admin/login");
}
