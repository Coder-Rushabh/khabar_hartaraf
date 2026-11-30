"use server";

import { EMAIL_RE, str, type FormState } from "@/lib/form";
import { clientIp, hit } from "@/lib/rate-limit";
import { createPublicClient } from "@/lib/supabase/public";

const TOPICS = ["general", "news-tip", "correction", "grievance", "advertising", "careers", "privacy"];

/** Public contact form → news_contact_messages (read in Admin → Inbox). */
export async function sendContactMessage(_: FormState, fd: FormData): Promise<FormState> {
  // Honeypot: real people never fill the hidden "website" field.
  if (str(fd, "website")) return { ok: true, message: "धन्यवाद! आपका संदेश मिल गया।" };

  const name = str(fd, "name").slice(0, 120);
  const email = str(fd, "email").slice(0, 200);
  const phone = str(fd, "phone").slice(0, 30) || null;
  const message = str(fd, "message").slice(0, 5000);
  const topic = TOPICS.includes(str(fd, "topic")) ? str(fd, "topic") : "general";

  if (!name) return { error: "कृपया अपना नाम लिखें।" };
  if (!EMAIL_RE.test(email)) return { error: "कृपया सही ईमेल पता लिखें।" };
  if (phone && !/^[0-9+()\-\s]{6,30}$/.test(phone)) return { error: "कृपया सही फ़ोन नंबर लिखें।" };
  if (message.length < 5) return { error: "कृपया अपना संदेश लिखें।" };
  // Required box: 18+ and accepts the privacy policy and terms. We don't knowingly
  // collect children's data (they're asked to have a parent or guardian write).
  if (fd.get("accept") !== "on") {
    return { error: "संदेश भेजने के लिए कृपया पुष्टि करें कि आपकी उम्र 18 वर्ष या अधिक है और आप प्राइवेसी पॉलिसी व नियम-शर्तें स्वीकार करते हैं।" };
  }

  // 3 messages per 10 minutes per visitor (the database also caps per email and overall).
  const ip = await clientIp();
  if (!hit(`contact:${ip}`, 3, 10 * 60_000).ok) {
    console.warn(JSON.stringify({ security: "contact_rate_limited", ip, at: new Date().toISOString() }));
    return { error: "आपने बहुत कम समय में कई संदेश भेजे हैं। कृपया कुछ देर बाद कोशिश करें।" };
  }

  const db = createPublicClient();
  if (!db) return { error: "अभी संदेश नहीं भेजा जा सका। कृपया बाद में कोशिश करें।" };
  const base = { name, email, phone, topic, message };
  // Idempotency key from the form: a resend after a lost response is recognised, not stored twice.
  const key = /^[0-9a-f-]{36}$/i.test(str(fd, "idempotency_key")) ? str(fd, "idempotency_key") : null;
  let { error } = await db
    .from("news_contact_messages")
    .insert({ ...base, consent_at: new Date().toISOString(), ...(key ? { idempotency_key: key } : {}) });
  if (error?.code === "23505" && key) return { ok: true, message: "धन्यवाद! आपका संदेश मिल गया। हम जल्द जवाब देंगे।" };
  // Before the compliance migration has run there is no consent_at column and no
  // "privacy" topic: save the message anyway rather than lose it.
  if (error && ["42703", "PGRST204", "23514"].includes(error.code)) {
    const isPrivacy = topic === "privacy";
    ({ error } = await db.from("news_contact_messages").insert({
      ...base,
      topic: isPrivacy ? "general" : topic,
      message: isPrivacy ? `[डेटा अनुरोध] ${message}`.slice(0, 5000) : message,
    }));
  }
  if (error?.message.startsWith("rate_limited")) {
    return { error: "आपने बहुत कम समय में कई संदेश भेजे हैं। कृपया कुछ देर बाद कोशिश करें।" };
  }
  if (error) return { error: "अभी संदेश नहीं भेजा जा सका। कृपया बाद में कोशिश करें।" };
  return { ok: true, message: "धन्यवाद! आपका संदेश मिल गया। हम जल्द जवाब देंगे।" };
}
