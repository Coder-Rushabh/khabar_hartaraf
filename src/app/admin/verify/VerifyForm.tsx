"use client";

import { verifyTwoStep } from "../two-step-actions";
import { ActionForm, SubmitButton, inputCls, labelCls } from "@/components/admin/forms";

export function VerifyForm() {
  return (
    <ActionForm action={verifyTwoStep} className="space-y-4">
      <div>
        <label className={labelCls} htmlFor="code">6-digit code</label>
        <input
          id="code"
          name="code"
          required
          autoFocus
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9 ]{6,7}"
          maxLength={7}
          className={`${inputCls} text-center font-mono text-2xl tracking-[0.4em]`}
        />
      </div>
      <SubmitButton className="min-h-11 w-full">Verify</SubmitButton>
    </ActionForm>
  );
}
