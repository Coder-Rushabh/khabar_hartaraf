"use client";

import { getBrowserClient } from "@/lib/supabase/browser";

const MAX_BYTES = 5 * 1024 * 1024;

/** Uploads an image to the public "news-media" bucket and returns its public URL. */
export async function uploadImage(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("केवल इमेज फ़ाइल अपलोड करें।");
  if (file.size > MAX_BYTES) throw new Error("इमेज 5MB से छोटी होनी चाहिए।");
  const supabase = getBrowserClient();
  if (!supabase) throw new Error("Supabase कॉन्फ़िगर नहीं है।");

  const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
  const now = new Date();
  const path = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}/${crypto.randomUUID()}.${ext}`;

  const { error } = await supabase.storage.from("news-media").upload(path, file, {
    cacheControl: "31536000",
    contentType: file.type,
  });
  if (error) throw new Error(error.message);
  return supabase.storage.from("news-media").getPublicUrl(path).data.publicUrl;
}
