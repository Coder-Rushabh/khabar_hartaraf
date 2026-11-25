"use client";

import { signIn } from "../actions";
import { ActionForm, SubmitButton, inputCls, labelCls } from "@/components/admin/forms";

export function LoginForm() {
  return (
    <ActionForm action={signIn} className="space-y-4">
      <div>
        <label className={labelCls} htmlFor="email">ईमेल</label>
        <input id="email" name="email" type="email" required autoComplete="email" className={inputCls} />
      </div>
      <div>
        <label className={labelCls} htmlFor="password">पासवर्ड</label>
        <input id="password" name="password" type="password" required autoComplete="current-password" className={inputCls} />
      </div>
      <SubmitButton className="w-full py-2.5">लॉगिन</SubmitButton>
    </ActionForm>
  );
}
