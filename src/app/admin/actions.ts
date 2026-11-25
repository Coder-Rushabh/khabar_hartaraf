"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import sanitizeHtml from "sanitize-html";
import { requireAdmin, requireStaff } from "@/lib/auth";
import { CONTENT_TAG } from "@/lib/data";
import { bool, nullable, str, youtubeId, type FormState } from "@/lib/form";
import { createClient } from "@/lib/supabase/server";
import { RESERVED_SLUGS, slugify } from "@/lib/utils";

function refreshSite() {
  updateTag(CONTENT_TAG);
}

function friendly(error: { message: string; code?: string }) {
  if (error.code === "23505") return "यह स्लग पहले से मौजूद है — कोई दूसरा स्लग चुनें।";
  return error.message;
}

// ---------------------------------------------------------------- auth

export async function signIn(_: FormState, fd: FormData): Promise<FormState> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: str(fd, "email"),
    password: str(fd, "password"),
  });
  if (error) return { error: "ईमेल या पासवर्ड गलत है।" };
  redirect("/admin");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/admin/login");
}

// ---------------------------------------------------------------- articles

function cleanContent(html: string) {
  return sanitizeHtml(html, {
    allowedTags: [
      "p", "br", "hr", "h2", "h3", "h4", "strong", "b", "em", "i", "u", "s", "a",
      "ul", "ol", "li", "blockquote", "code", "pre", "img", "figure", "figcaption", "iframe",
    ],
    allowedAttributes: {
      a: ["href", "target", "rel"],
      img: ["src", "alt", "title", "width", "height"],
      iframe: ["src", "title", "allow", "allowfullscreen", "frameborder"],
    },
    allowedSchemes: ["https", "http", "mailto"],
    allowedIframeHostnames: ["www.youtube.com", "www.youtube-nocookie.com", "youtube.com"],
    transformTags: {
      a: (tagName, attribs) => ({
        tagName,
        attribs: { ...attribs, rel: "noopener noreferrer", ...(attribs.href?.startsWith("http") ? { target: "_blank" } : {}) },
      }),
    },
  });
}

export async function saveArticle(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase, user, profile } = await requireStaff();
  const id = str(fd, "id");
  const title = str(fd, "title");
  if (!title) return { error: "शीर्षक ज़रूरी है।" };

  const slug = slugify(str(fd, "slug") || title);
  if (!slug) return { error: "स्लग खाली नहीं हो सकता।" };

  const status = str(fd, "status") === "published" ? "published" : "draft";
  let published_at = nullable(fd, "published_at");
  if (status === "published" && !published_at) published_at = new Date().toISOString();

  const row = {
    title,
    slug,
    excerpt: nullable(fd, "excerpt"),
    content: cleanContent(str(fd, "content")),
    cover_image_url: nullable(fd, "cover_image_url"),
    image_credit: nullable(fd, "image_credit"),
    category_id: nullable(fd, "category_id"),
    author_name: nullable(fd, "author_name") ?? profile.full_name,
    tags: str(fd, "tags")
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 15),
    status,
    is_featured: bool(fd, "is_featured"),
    is_breaking: bool(fd, "is_breaking"),
    is_special: bool(fd, "is_special"),
    seo_title: nullable(fd, "seo_title"),
    seo_description: nullable(fd, "seo_description"),
    published_at,
  };

  const { data, error } = id
    ? await supabase.from("news_articles").update(row).eq("id", id).select("id").single()
    : await supabase.from("news_articles").insert({ ...row, author_id: user.id }).select("id").single();

  if (error) return { error: friendly(error) };
  refreshSite();
  if (!id) redirect(`/admin/articles/${data.id}?saved=1`);
  return { ok: true, message: status === "published" ? "खबर प्रकाशित/अपडेट हो गई ✓" : "ड्राफ़्ट सेव हो गया ✓" };
}

export async function deleteArticle(fd: FormData) {
  const { supabase } = await requireStaff();
  await supabase.from("news_articles").delete().eq("id", str(fd, "id"));
  refreshSite();
  redirect("/admin/articles");
}

// ---------------------------------------------------------------- categories

export async function saveCategory(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await requireStaff();
  const id = str(fd, "id");
  const name = str(fd, "name");
  if (!name) return { error: "नाम ज़रूरी है।" };
  const slug = slugify(str(fd, "slug") || name);
  if (!slug) return { error: "स्लग खाली नहीं हो सकता।" };
  if (RESERVED_SLUGS.has(slug)) return { error: `"${slug}" आरक्षित है — कोई दूसरा स्लग चुनें।` };
  const row = {
    name,
    slug,
    description: nullable(fd, "description"),
    color: str(fd, "color") || "#c62828",
    sort_order: Number(str(fd, "sort_order")) || 0,
    show_in_nav: bool(fd, "show_in_nav"),
    show_on_home: bool(fd, "show_on_home"),
  };
  const { error } = id
    ? await supabase.from("news_categories").update(row).eq("id", id)
    : await supabase.from("news_categories").insert(row);
  if (error) return { error: friendly(error) };
  refreshSite();
  return { ok: true, message: "सेव हो गया ✓" };
}

export async function deleteCategory(fd: FormData) {
  const { supabase } = await requireStaff();
  await supabase.from("news_categories").delete().eq("id", str(fd, "id"));
  refreshSite();
}

// ---------------------------------------------------------------- videos

export async function saveVideo(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await requireStaff();
  const id = str(fd, "id");
  const yt = youtubeId(str(fd, "youtube"));
  if (!yt) return { error: "सही YouTube लिंक डालें।" };
  const row = {
    title: str(fd, "title") || "वीडियो",
    youtube_id: yt,
    show_name: nullable(fd, "show_name"),
    sort_order: Number(str(fd, "sort_order")) || 0,
    is_published: bool(fd, "is_published"),
  };
  const { error } = id
    ? await supabase.from("news_videos").update(row).eq("id", id)
    : await supabase.from("news_videos").insert(row);
  if (error) return { error: friendly(error) };
  refreshSite();
  return { ok: true, message: "सेव हो गया ✓" };
}

export async function deleteVideo(fd: FormData) {
  const { supabase } = await requireStaff();
  await supabase.from("news_videos").delete().eq("id", str(fd, "id"));
  refreshSite();
}

// ---------------------------------------------------------------- settings & users

export async function saveSettings(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await requireAdmin();
  const keys = [
    "tagline", "about", "contact_email", "facebook_url", "instagram_url",
    "twitter_url", "youtube_url", "whatsapp_url", "telegram_url",
  ] as const;
  const row: Record<string, string | null> = { site_name: str(fd, "site_name") || "खबर हरतरफ" };
  for (const k of keys) row[k] = nullable(fd, k);
  const { error } = await supabase.from("news_site_settings").update(row).eq("id", 1);
  if (error) return { error: error.message };
  refreshSite();
  return { ok: true, message: "सेटिंग्स सेव हो गईं ✓" };
}

export async function setUserRole(fd: FormData) {
  const { supabase, user } = await requireAdmin();
  const id = str(fd, "id");
  const role = str(fd, "role");
  if (id === user.id || !["admin", "editor"].includes(role)) return;
  await supabase.from("news_profiles").update({ role }).eq("id", id);
}

/** Grants news access to an existing login (shared Supabase project) by email. */
export async function addStaff(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await requireAdmin();
  const email = str(fd, "email");
  const role = str(fd, "role") === "admin" ? "admin" : "editor";
  if (!email) return { error: "ईमेल डालें।" };
  const { error } = await supabase.rpc("news_add_staff", { p_email: email, p_role: role });
  if (error) {
    return {
      error: error.message.includes("no account")
        ? "इस ईमेल का कोई अकाउंट नहीं मिला। पहले Supabase → Authentication में यूज़र बनाएँ।"
        : error.message,
    };
  }
  return { ok: true, message: `${email} को ${role} बना दिया गया ✓` };
}

export async function removeStaff(fd: FormData) {
  const { supabase, user } = await requireAdmin();
  const id = str(fd, "id");
  if (id === user.id) return;
  await supabase.from("news_profiles").delete().eq("id", id);
}
