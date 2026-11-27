"use server";

import { str, type FormState } from "@/lib/form";
import { createPublicClient } from "@/lib/supabase/public";

const TOPICS = ["general", "news-tip", "correction", "grievance", "advertising", "careers"];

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
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "कृपया सही ईमेल पता लिखें।" };
  if (message.length < 5) return { error: "कृपया अपना संदेश लिखें।" };

  const db = createPublicClient();
  if (!db) return { error: "अभी संदेश नहीं भेजा जा सका। कृपया बाद में कोशिश करें।" };
  const { error } = await db.from("news_contact_messages").insert({ name, email, phone, topic, message });
  if (error) return { error: "अभी संदेश नहीं भेजा जा सका। कृपया बाद में कोशिश करें।" };
  return { ok: true, message: "धन्यवाद! आपका संदेश मिल गया। हम जल्द जवाब देंगे।" };
}
