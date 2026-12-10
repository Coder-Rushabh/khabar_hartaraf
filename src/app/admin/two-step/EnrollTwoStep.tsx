"use client";

import { useState, useTransition } from "react";
import { confirmTwoStep, startTwoStep, type EnrollState } from "../two-step-actions";
import { ActionForm, FormMessage, SubmitButton, inputCls, labelCls } from "@/components/admin/forms";

/** Start → scan the QR code (or type the key) → confirm with a code. */
export function EnrollTwoStep() {
  const [setup, setSetup] = useState<EnrollState | null>(null);
  const [pending, start] = useTransition();

  if (!setup?.factorId) {
    return (
      <div className="space-y-3">
        <ol className="list-decimal space-y-1 pl-5 text-muted">
          <li>Install an authenticator app on your phone: Google Authenticator, Microsoft Authenticator or 2FAS.</li>
          <li>Press the button below and scan the QR code with the app.</li>
          <li>Type the 6-digit code the app shows.</li>
        </ol>
        <button
          type="button"
          disabled={pending}
          onClick={() => start(async () => setSetup(await startTwoStep()))}
          className="min-h-11 w-full rounded-md bg-brand font-bold text-white disabled:opacity-60"
        >
          {pending ? "Starting…" : "Set up two-step login"}
        </button>
        <FormMessage state={setup} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-muted">Scan this with your authenticator app:</p>
      {/* Supabase returns the QR code as an SVG data URL; next/image can't optimise it. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={setup.qr} alt="QR code for your authenticator app" width={200} height={200} className="mx-auto rounded-md bg-white p-2" />
      <details className="text-xs">
        <summary className="cursor-pointer text-muted">Can’t scan? Type this key instead</summary>
        <code className="mt-2 block select-all break-all rounded bg-page p-2 font-mono text-sm">{setup.secret}</code>
      </details>
      <ActionForm action={confirmTwoStep} className="space-y-3">
        <input type="hidden" name="factor_id" value={setup.factorId} />
        <div>
          <label className={labelCls} htmlFor="code">Code from the app</label>
          <input
            id="code"
            name="code"
            required
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9 ]{6,7}"
            maxLength={7}
            className={`${inputCls} text-center font-mono text-2xl tracking-[0.4em]`}
          />
        </div>
        <SubmitButton className="min-h-11 w-full">Turn on two-step login</SubmitButton>
      </ActionForm>
    </div>
  );
}
