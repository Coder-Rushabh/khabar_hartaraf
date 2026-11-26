"use client";

import { useActionState } from "react";
import { sendContactMessage } from "@/app/(site)/actions";

const field = "w-full min-h-11 rounded-md border border-line bg-surface px-3 py-2 outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";

export function ContactForm() {
  const [state, action, pending] = useActionState(sendContactMessage, null);
  if (state?.ok) {
    return <p className="mt-8 rounded-lg bg-green-500/10 p-4 font-semibold text-green-700 dark:text-green-400" role="status">{state.message}</p>;
  }
  return (
    <form action={action} className="mt-8 space-y-4 rounded-lg border border-line p-5">
      <h2 className="text-xl font-extrabold">हमें संदेश भेजें</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-semibold">
          नाम *
          <input name="name" required maxLength={120} autoComplete="name" className={`${field} mt-1 font-normal`} />
        </label>
        <label className="block text-sm font-semibold">
          ईमेल *
          <input name="email" type="email" required maxLength={200} autoComplete="email" className={`${field} mt-1 font-normal`} />
        </label>
        <label className="block text-sm font-semibold">
          फ़ोन (वैकल्पिक)
          <input name="phone" type="tel" maxLength={30} autoComplete="tel" className={`${field} mt-1 font-normal`} />
        </label>
        <label className="block text-sm font-semibold">
          विषय
          <select name="topic" defaultValue="general" className={`${field} mt-1 font-normal`}>
            <option value="general">सामान्य</option>
            <option value="news-tip">खबर / टिप भेजें</option>
            <option value="correction">गलती की सूचना</option>
            <option value="grievance">शिकायत</option>
            <option value="advertising">विज्ञापन</option>
            <option value="careers">करियर</option>
          </select>
        </label>
      </div>
      <label className="block text-sm font-semibold">
        संदेश *
        <textarea name="message" required minLength={5} maxLength={5000} rows={5} className={`${field} mt-1 font-normal`} />
      </label>
      {/* honeypot for bots — hidden from people and screen readers */}
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
      {state?.error && <p className="text-sm font-semibold text-red-600" role="alert">{state.error}</p>}
      <button disabled={pending} className="min-h-11 rounded-full bg-brand px-6 font-bold text-white disabled:opacity-60">
        {pending ? "भेजा जा रहा है…" : "संदेश भेजें"}
      </button>
    </form>
  );
}
