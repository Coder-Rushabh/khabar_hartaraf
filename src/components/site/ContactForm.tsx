"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import { sendContactMessage } from "@/app/(site)/actions";

const field = "w-full min-h-11 rounded-md border border-line bg-surface px-3 py-2 outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";

export function ContactForm() {
  const [state, action, pending] = useActionState(sendContactMessage, null);
  // Idempotency key, made in the browser (this page is static, so it can't come from the server).
  // A resend of the same message after a lost response is recognised instead of arriving twice.
  const idem = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (idem.current && !idem.current.value) idem.current.value = crypto.randomUUID();
  }, []);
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
            <option value="privacy">मेरा डेटा: देखना / सुधारना / हटाना</option>
          </select>
        </label>
      </div>
      <label className="block text-sm font-semibold">
        संदेश *
        <textarea name="message" required minLength={5} maxLength={5000} rows={5} className={`${field} mt-1 font-normal`} />
      </label>
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" name="accept" required className="mt-0.5 size-5 shrink-0 accent-[var(--brand)]" />
        <span>
          मेरी उम्र 18 वर्ष या उससे अधिक है, और मैंने{" "}
          <Link href="/privacy-policy" target="_blank" className="font-semibold text-brand underline">प्राइवेसी पॉलिसी</Link> और{" "}
          <Link href="/terms" target="_blank" className="font-semibold text-brand underline">नियम और शर्तें</Link> पढ़कर स्वीकार की हैं। *
          <span className="mt-1 block text-xs text-muted">
            आपकी जानकारी केवल इस संदेश का जवाब देने के लिए इस्तेमाल होगी और 12 महीने बाद अपने-आप हटा दी जाएगी। 18 वर्ष से कम हैं तो माता-पिता या अभिभावक से लिखवाएँ।
          </span>
        </span>
      </label>
      {/* honeypot for bots — hidden from people and screen readers */}
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
      <input ref={idem} type="hidden" name="idempotency_key" />
      {state?.error && <p className="text-sm font-semibold text-red-600" role="alert">{state.error}</p>}
      <button disabled={pending} className="min-h-11 rounded-full bg-brand px-6 font-bold text-white disabled:opacity-60">
        {pending ? "भेजा जा रहा है…" : "संदेश भेजें"}
      </button>
    </form>
  );
}
