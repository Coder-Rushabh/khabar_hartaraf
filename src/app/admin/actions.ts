"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { sanitizeContent } from "@/lib/links";
import { requireAdmin, requireEditor, requireGate, requireStaff } from "@/lib/auth";
import { CONTENT_TAG } from "@/lib/data";
import { InvalidField, bool, email, nullable, str, text, url, youtubeId, type FormState } from "@/lib/form";
import { clientIp } from "@/lib/rate-limit";
import { clearFailures, countFailure, lockedMessage, logAuthEvent, loginWait } from "@/lib/auth-guard";
import { describeProblems, findDateProblems } from "@/lib/date-check";
import { createClient } from "@/lib/supabase/server";
import { ensurePlaceholder } from "@/lib/placeholder";
import { removeAvif } from "@/lib/avif";
import { RESERVED_SLUGS, SLUG_RE, TRUST_PAGE_SLUGS, articlePath, categoryPath, slugify, tagSlug } from "@/lib/utils";

function refreshSite() {
  updateTag(CONTENT_TAG);
}

function friendly(error: { message: string; code?: string }) {
  if (error.code === "23505") return "That slug (URL) is already used — choose a different one.";
  if (error.code === "23514") return "The slug may only contain lowercase English letters, numbers and hyphens.";
  return error.message;
}

/** Resolve the slug field: explicit value or derived from the title; Roman lowercase-hyphen only. */
function cleanSlug(raw: string, fallback: string): { slug: string } | { error: string } {
  const slug = slugify(raw || fallback);
  if (!slug) return { error: "Please enter a URL slug in English letters (e.g. delhi-weather-update)." };
  if (!SLUG_RE.test(slug)) return { error: "The slug may only contain lowercase English letters, numbers and hyphens." };
  return { slug };
}

/**
 * Record a permanent redirect (old → new) and re-point older redirects to the new
 * address so there are never redirect chains. Addresses never die after publishing.
 */
async function addRedirect(supabase: SupabaseClient, from: string, to: string) {
  if (from === to) return;
  await supabase.from("news_redirects").delete().eq("from_path", to); // going back to an old address
  await supabase.from("news_redirects").update({ to_path: to }).eq("to_path", from);
  await supabase.from("news_redirects").upsert({ from_path: from, to_path: to });
}

// ---------------------------------------------------------------- auth

// Brute-force protection (src/lib/auth-guard.ts). Supabase Auth also rate-limits,
// but it sees every sign-in as coming from this server, so per-visitor limits live here.
export async function signIn(_: FormState, fd: FormData): Promise<FormState> {
  await requireGate(); // hidden admin: no gate cookie, no login endpoint
  const email = str(fd, "email").toLowerCase().slice(0, 200);
  const raw = fd.get("password");
  const password = typeof raw === "string" ? raw.slice(0, 200) : "";
  if (!email || !password) return { error: "Enter your email and password." };

  const ip = await clientIp();
  const wait = await loginWait(email, ip);
  if (wait > 0) {
    await logAuthEvent("login_locked", email, ip);
    return { error: lockedMessage(wait) };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    countFailure(email, ip);
    await logAuthEvent("login_failed", email, ip);
    return { error: "Incorrect email or password." };
  }

  // Two-step login: the password alone isn't enough once an authenticator is set up.
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.nextLevel === "aal2" && aal.currentLevel !== "aal2") redirect("/admin/verify");

  clearFailures(email);
  await logAuthEvent("login_ok", email, ip);
  redirect("/admin");
}

/** Run validation that throws InvalidField; return its message as a form error. */
function validate<T>(build: () => T): T | { error: string } {
  try {
    return build();
  } catch (e) {
    if (e instanceof InvalidField) return { error: e.message };
    throw e;
  }
}
const failed = (v: unknown): v is { error: string } => typeof v === "object" && v !== null && "error" in v;

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/admin/login");
}

// ---------------------------------------------------------------- articles

const cleanContent = sanitizeContent;

type PathRow = {
  slug: string;
  article_no: number | null;
  status: string;
  category: { slug: string; parent: { slug: string } | null } | null;
};
const PATH_FIELDS = "slug,article_no,status,category:news_categories(slug,parent:parent_id(slug))";

export async function saveArticle(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase, user, profile } = await requireStaff();
  const id = str(fd, "id");
  const title = str(fd, "title");
  if (!title) return { error: "Headline is required." };
  if (title.length > 300) return { error: "Headline is too long (max 300 characters)." };
  const urls = validate(() => ({
    cover_image_url: url(fd, "cover_image_url", "Cover image"),
    canonical_url: url(fd, "canonical_url", "Canonical URL"),
    og_image_url: url(fd, "og_image_url", "Social image"),
  }));
  if (failed(urls)) return urls;
  const published_raw = nullable(fd, "published_at");
  if (published_raw && Number.isNaN(new Date(published_raw).getTime())) return { error: "Publish date is not a valid date." };

  const s = cleanSlug(str(fd, "slug"), title);
  if ("error" in s) return s;
  const slug = s.slug;

  // A sub-category with the same slug would shadow /<section>/<slug>.
  const { data: clash } = await supabase.from("news_categories").select("id").eq("slug", slug).maybeSingle();
  if (clash) return { error: `"${slug}" is used by a category. Choose a different slug.` };

  // Status flow: draft → review → scheduled / published → unpublished
  const STATUSES = ["draft", "review", "scheduled", "published", "unpublished"] as const;
  type Status = (typeof STATUSES)[number];
  let status = (STATUSES as readonly string[]).includes(str(fd, "status")) ? (str(fd, "status") as Status) : "draft";
  if (profile.role === "reporter" && !["draft", "review"].includes(status)) {
    return { error: "Reporters can save drafts or submit for review. An editor will publish the story." };
  }
  let published_at = nullable(fd, "published_at");
  const future = published_at ? new Date(published_at).getTime() > Date.now() + 30_000 : false;
  if (status === "published" && future) status = "scheduled"; // a future time means "schedule it"
  if (status === "scheduled" && !published_at) return { error: "Choose a publish date and time to schedule this story." };
  if (status === "scheduled" && !future) status = "published"; // time already passed → publish now
  if (status === "published" && !published_at) published_at = new Date().toISOString();

  // Website tags (re-using existing ones, creating new ones with their names).
  const { slugs: tags, migrated } = await resolveTags(supabase, str(fd, "tags"));

  const row = {
    title,
    slug,
    excerpt: text(fd, "excerpt", 1000),
    content: cleanContent(str(fd, "content").slice(0, 500_000)),
    cover_image_url: urls.cover_image_url,
    image_caption: text(fd, "image_caption", 500),
    image_credit: text(fd, "image_credit", 200),
    category_id: nullable(fd, "category_id"),
    author_name: text(fd, "author_name", 120),
    tags,
    status,
    is_lead: bool(fd, "is_lead"),
    is_featured: bool(fd, "is_featured"),
    is_breaking: bool(fd, "is_breaking"),
    is_special: bool(fd, "is_special"),
    is_pinned: bool(fd, "is_pinned"),
    seo_title: text(fd, "seo_title", 200),
    seo_description: text(fd, "seo_description", 500),
    canonical_url: urls.canonical_url,
    og_image_url: urls.og_image_url,
    published_at,
    // Only when the form showed the AI box (the column exists) and an editor saved it;
    // undefined is left out of the request, so the column is untouched otherwise.
    ai_assisted: str(fd, "ai_assisted_field") === "1" && profile.role !== "reporter" ? bool(fd, "ai_assisted") : undefined,
    // Social hashtags are independent of website tags; left out before the migration has run.
    social_hashtags: migrated && fd.has("social_hashtags") ? parseHashtags(str(fd, "social_hashtags")) : undefined,
  };

  // Remember the old public address before saving.
  const before = id
    ? ((await supabase.from("news_articles").select(PATH_FIELDS).eq("id", id).maybeSingle()).data as PathRow | null)
    : null;

  // Editor review rule: a story goes live only with real dates. "आज"/"कल" is wrong
  // for every later reader, and a day name must match its date. The editor can
  // override after checking (e.g. "आज" inside a quote).
  const goingLive = (status === "published" || status === "scheduled") && !["published", "scheduled"].includes(before?.status ?? "");
  if (goingLive && !bool(fd, "dates_checked")) {
    const problems = findDateProblems(`${title} ${row.excerpt ?? ""} ${row.content}`, published_at ? new Date(published_at) : new Date());
    if (problems.length) {
      return {
        error: `Check the dates before publishing:\n${describeProblems(problems)}\nFix them, or tick “Dates checked” if they are right.`,
      };
    }
  }

  // New stories carry an idempotency key from the form: a retried submit (lost
  // response on a flaky connection, double tap) opens the story already created
  // instead of making a second copy.
  const idemKey = !id && /^[0-9a-f-]{36}$/i.test(str(fd, "idempotency_key")) ? str(fd, "idempotency_key") : null;
  if (idemKey) {
    const { data: existing } = await supabase.from("news_articles").select("id").eq("idempotency_key", idemKey).maybeSingle();
    if (existing) redirect(`/admin/articles/${existing.id}?saved=1`);
  }

  const insertRow = { ...row, author_id: user.id, author_name: row.author_name ?? profile.full_name };
  let { data, error } = id
    ? await supabase.from("news_articles").update(row).eq("id", id).select(PATH_FIELDS).single()
    : await supabase
        .from("news_articles")
        .insert({ ...insertRow, ...(idemKey ? { idempotency_key: idemKey } : {}) })
        .select(`id,${PATH_FIELDS}`)
        .single();
  // Migration 20261203000000_ux.sql not run yet: save without the key.
  if (error && idemKey && /idempotency_key/.test(error.message)) {
    ({ data, error } = await supabase.from("news_articles").insert(insertRow).select(`id,${PATH_FIELDS}`).single());
  }
  // Two copies of the same submit raced: the unique key let one through, open that one.
  if (error?.code === "23505" && idemKey) {
    const { data: first } = await supabase.from("news_articles").select("id").eq("idempotency_key", idemKey).maybeSingle();
    if (first) redirect(`/admin/articles/${first.id}?saved=1`);
  }
  if (error) return { error: friendly(error) };

  // Blurred preview of the cover for readers on slow connections (skipped if it already exists).
  await ensurePlaceholder(supabase, row.cover_image_url);

  // Only one lead story at a time.
  if (row.is_lead) {
    const savedId = id || (data as unknown as { id: string }).id;
    await supabase.from("news_articles").update({ is_lead: false }).eq("is_lead", true).neq("id", savedId);
  }

  let note = "";
  if (before && ["published", "scheduled"].includes(before.status)) {
    const from = articlePath(before);
    const to = articlePath(data as unknown as PathRow);
    if (from !== to) {
      await addRedirect(supabase, from, to);
      note = ` Old address ${from} now permanently redirects to ${to}.`;
    }
  }

  refreshSite();
  if (!id) redirect(`/admin/articles/${(data as unknown as { id: string }).id}?saved=1`);
  const label: Record<Status, string> = {
    draft: "Draft saved ✓",
    review: "Submitted for review ✓",
    scheduled: `Scheduled ✓ — goes live ${new Date(published_at!).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })} IST (lists and the homepage pick it up within about 15 minutes)`,
    published: "Story published / updated ✓",
    unpublished: "Story unpublished — it is no longer visible on the site ✓",
  };
  return { ok: true, message: label[status] + note };
}

const MAX_TAGS = 15;
const tagNameKey = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();

/**
 * Website tags from the editor: a JSON list of { slug, name } (or, from older
 * forms / scripts, comma-separated names). An existing tag is re-used when the
 * name (any capitalisation/spacing) or the slug matches, so the same topic
 * never becomes two tags; new ones are created with the name the editor typed.
 * `migrated` is false until the tags migration has run (only slugs are saved).
 */
async function resolveTags(supabase: SupabaseClient, raw: string): Promise<{ slugs: string[]; migrated: boolean }> {
  let wanted: { slug: string; name: string }[] = [];
  try {
    const parsed = JSON.parse(raw || "[]");
    if (Array.isArray(parsed)) {
      wanted = parsed
        .filter((t): t is { slug?: unknown; name?: unknown } => !!t && typeof t === "object")
        .map((t) => ({ slug: typeof t.slug === "string" ? t.slug : "", name: typeof t.name === "string" ? t.name : "" }));
    }
  } catch {
    wanted = raw.split(",").map((name) => ({ slug: "", name }));
  }
  wanted = wanted
    .map((t) => {
      const name = t.name.replace(/^#+/, "").replace(/\s+/g, " ").trim().slice(0, 80);
      return { name, slug: tagSlug(t.slug || name) };
    })
    .filter((t) => t.slug && SLUG_RE.test(t.slug))
    .slice(0, MAX_TAGS * 2);

  const { data, error } = await supabase.from("news_tags").select("slug,name").limit(10000);
  if (error) {
    return { slugs: Array.from(new Set(wanted.map((t) => t.slug))).slice(0, MAX_TAGS), migrated: false };
  }
  const existing = (data as { slug: string; name: string }[]) ?? [];
  const bySlug = new Set(existing.map((t) => t.slug));
  const byName = new Map(existing.map((t) => [tagNameKey(t.name), t.slug]));

  const slugs: string[] = [];
  const create: { slug: string; name: string }[] = [];
  for (const t of wanted) {
    const slug = byName.get(tagNameKey(t.name || t.slug)) ?? t.slug;
    if (slugs.includes(slug)) continue;
    slugs.push(slug);
    if (!bySlug.has(slug)) {
      create.push({ slug, name: t.name || slug.replace(/-/g, " ") });
      bySlug.add(slug);
    }
    if (slugs.length >= MAX_TAGS) break;
  }
  // ignoreDuplicates: a tag created at the same moment by someone else is simply re-used.
  if (create.length) await supabase.from("news_tags").upsert(create, { onConflict: "slug", ignoreDuplicates: true });
  return { slugs, migrated: true };
}

/** "#NarendraModi, #BreakingNews MaharashtraNews" → ["NarendraModi", "BreakingNews", "MaharashtraNews"] */
function parseHashtags(raw: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(/[\s,]+/)) {
    const h = part.replace(/^#+/, "").trim();
    if (!h || h.length > 50 || !/^[\p{L}\p{M}\p{N}_]+$/u.test(h) || seen.has(h.toLowerCase())) continue;
    seen.add(h.toLowerCase());
    out.push(h);
    if (out.length >= 15) break;
  }
  return out;
}

/** Blurred preview for a freshly uploaded library image (called by the media uploader). */
export async function registerPlaceholder(imageUrl: string) {
  const { supabase } = await requireStaff();
  await ensurePlaceholder(supabase, imageUrl, 8000);
}

export async function deleteArticle(fd: FormData) {
  const { supabase } = await requireEditor();
  await supabase.from("news_articles").delete().eq("id", str(fd, "id"));
  refreshSite();
  redirect("/admin/articles");
}

// ---------------------------------------------------------------- categories

export async function saveCategory(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await requireEditor();
  const id = str(fd, "id");
  const name = str(fd, "name");
  if (!name) return { error: "Name is required." };
  const s = cleanSlug(str(fd, "slug"), name);
  if ("error" in s) return s;
  const slug = s.slug;
  if (RESERVED_SLUGS.has(slug)) return { error: `"${slug}" is reserved for a site page. Choose a different slug.` };

  const parent_id = nullable(fd, "parent_id");
  if (parent_id) {
    if (parent_id === id) return { error: "A category can't be its own parent." };
    const { data: parent } = await supabase.from("news_categories").select("parent_id").eq("id", parent_id).maybeSingle();
    if (parent?.parent_id) return { error: "Sub-categories can only go one level deep (choose a top-level parent)." };
    if (id) {
      const { count } = await supabase.from("news_categories").select("id", { count: "exact", head: true }).eq("parent_id", id);
      if (count) return { error: "This category has sub-categories, so it can't become a sub-category itself." };
    }
  }
  const { data: clash } = await supabase.from("news_articles").select("id").eq("slug", slug).maybeSingle();
  if (clash) return { error: `"${slug}" is already used as a story slug. Choose a different slug.` };

  const row = {
    name,
    slug,
    parent_id,
    description: text(fd, "description", 1000),
    color: /^#[0-9a-f]{3,8}$/i.test(str(fd, "color")) ? str(fd, "color") : "#D7141A",
    sort_order: Number(str(fd, "sort_order")) || 0,
    show_in_nav: bool(fd, "show_in_nav"),
    show_on_home: bool(fd, "show_on_home"),
  };

  type CatPath = { slug: string; parent: { slug: string } | null };
  const before = id
    ? ((await supabase.from("news_categories").select("slug,parent:parent_id(slug)").eq("id", id).maybeSingle()).data as CatPath | null)
    : null;

  const { error } = id
    ? await supabase.from("news_categories").update(row).eq("id", id)
    : await supabase.from("news_categories").insert(row);
  if (error) return { error: friendly(error) };

  let note = "";
  if (id && before) {
    const { data: after } = await supabase.from("news_categories").select("slug,parent:parent_id(slug)").eq("id", id).single();
    const from = categoryPath(before);
    const to = categoryPath(after as unknown as CatPath);
    if (from !== to) {
      await addRedirect(supabase, from, to);
      note = ` ${from} now permanently redirects to ${to}.`;
    }
  }
  refreshSite();
  return { ok: true, message: "Saved ✓" + note };
}

export async function deleteCategory(fd: FormData) {
  const { supabase } = await requireEditor();
  await supabase.from("news_categories").delete().eq("id", str(fd, "id"));
  refreshSite();
}

// ---------------------------------------------------------------- videos

export async function saveVideo(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await requireEditor();
  const id = str(fd, "id");
  const yt = youtubeId(str(fd, "youtube"));
  if (!yt) return { error: "Please paste a valid YouTube link." };
  const title = str(fd, "title");
  if (!title) return { error: "Title is required." };
  const s = cleanSlug(str(fd, "slug"), title);
  if ("error" in s) return s;
  const row = {
    title,
    slug: s.slug,
    youtube_id: yt,
    show_name: nullable(fd, "show_name"),
    description: nullable(fd, "description"),
    sort_order: Number(str(fd, "sort_order")) || 0,
    is_published: bool(fd, "is_published"),
  };
  const before = id
    ? ((await supabase.from("news_videos").select("slug,is_published").eq("id", id).maybeSingle()).data as {
        slug: string;
        is_published: boolean;
      } | null)
    : null;
  const { error } = id
    ? await supabase.from("news_videos").update(row).eq("id", id)
    : await supabase.from("news_videos").insert(row);
  if (error) return { error: friendly(error) };
  if (before?.is_published && before.slug !== row.slug) {
    await addRedirect(supabase, `/video/${before.slug}`, `/video/${row.slug}`);
  }
  refreshSite();
  return { ok: true, message: "Saved ✓" };
}

export async function deleteVideo(fd: FormData) {
  const { supabase } = await requireEditor();
  await supabase.from("news_videos").delete().eq("id", str(fd, "id"));
  refreshSite();
}

// ---------------------------------------------------------------- settings

export async function saveSettings(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await requireAdmin();
  const textKeys = [
    "tagline", "about", "org_legal_name", "org_address", "org_phone", "org_founded",
    "grievance_officer", "registration_details", "robots_extra",
  ] as const;
  const urlKeys = ["facebook_url", "instagram_url", "twitter_url", "youtube_url", "whatsapp_url", "telegram_url"] as const;
  const checked = validate(() => ({
    ...Object.fromEntries(urlKeys.map((k) => [k, url(fd, k, k.replace("_url", "").replace(/^./, (c) => c.toUpperCase()) + " link")])),
    contact_email: email(fd, "contact_email", "Contact email"),
    grievance_email: email(fd, "grievance_email", "Grievance email"),
  }));
  if (failed(checked)) return checked;
  const ga = str(fd, "ga_measurement_id");
  if (ga && !/^G-[A-Z0-9]{4,20}$/i.test(ga)) return { error: "Google Analytics ID should look like G-XXXXXXXXXX." };
  const headCode = str(fd, "head_code");
  if (headCode.length > 20_000) return { error: "Custom head code is too long (max 20,000 characters)." };

  const row: Record<string, string | boolean | null> = {
    site_name: str(fd, "site_name").slice(0, 120) || "खबर हरतरफ",
    show_breaking: bool(fd, "show_breaking"),
    robots_block_all: bool(fd, "robots_block_all"),
    ...checked,
    ga_measurement_id: ga || null,
    head_code: headCode || null,
  };
  for (const k of textKeys) row[k] = text(fd, k, 5000);
  row.copyright_text = text(fd, "copyright_text", 500);
  let { error } = await supabase.from("news_site_settings").update(row).eq("id", 1);
  if (error && /copyright_text/.test(error.message)) {
    // Footer copyright migration not run yet: save everything else.
    delete row.copyright_text;
    ({ error } = await supabase.from("news_site_settings").update(row).eq("id", 1));
    if (!error) {
      refreshSite();
      return { error: "Other settings saved, but the footer copyright needs the database update (supabase/migrations/20261205000000_footer_copyright.sql)." };
    }
  }
  if (error) return { error: error.message };
  refreshSite();
  return { ok: true, message: "Settings saved ✓" };
}

// ---------------------------------------------------------------- team & authors

export async function setUserRole(fd: FormData) {
  const { supabase, user } = await requireAdmin();
  const id = str(fd, "id");
  const role = str(fd, "role");
  if (id === user.id || !["admin", "editor", "reporter"].includes(role)) return;
  await supabase.from("news_profiles").update({ role }).eq("id", id); // last-admin guard + audit log run in the database
}

/** Grants news access to an existing login (shared Supabase project) by email. */
export async function addStaff(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await requireAdmin();
  const email = str(fd, "email");
  const role = ["admin", "editor", "reporter"].includes(str(fd, "role")) ? str(fd, "role") : "editor";
  if (!email) return { error: "Please enter an email." };
  const { error } = await supabase.rpc("news_add_staff", { p_email: email, p_role: role });
  if (error) {
    return {
      error: error.message.includes("no account")
        ? "No account found for this email. Create the user first in Supabase → Authentication → Add user."
        : error.message,
    };
  }
  return { ok: true, message: `${email} added as ${role} ✓` };
}

export async function removeStaff(fd: FormData) {
  const { supabase, user } = await requireAdmin();
  const id = str(fd, "id");
  if (id === user.id) return;
  await supabase.from("news_profiles").delete().eq("id", id); // last-admin guard + audit log run in the database
}

/** Public author profile → /author/<slug>. */
export async function saveAuthorProfile(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await requireAdmin();
  const id = str(fd, "id");
  const full_name = str(fd, "full_name").slice(0, 120);
  if (!full_name) return { error: "Display name is required." };
  const s = cleanSlug(str(fd, "slug"), full_name);
  if ("error" in s) return s;
  const avatar = validate(() => url(fd, "avatar_url", "Photo link"));
  if (failed(avatar)) return avatar;
  const { data: before } = await supabase.from("news_profiles").select("slug").eq("id", id).maybeSingle();
  const { error } = await supabase
    .from("news_profiles")
    .update({ full_name, slug: s.slug, bio: text(fd, "bio", 2000), avatar_url: avatar })
    .eq("id", id);
  if (error) return { error: friendly(error) };
  if (before?.slug && before.slug !== s.slug) await addRedirect(supabase, `/author/${before.slug}`, `/author/${s.slug}`);
  refreshSite();
  return { ok: true, message: `Profile saved ✓ — public page: /author/${s.slug}` };
}

// ---------------------------------------------------------------- edit history

const RESTORABLE = [
  "title", "excerpt", "content", "cover_image_url", "image_caption", "image_credit", "category_id",
  "author_name", "tags", "social_hashtags", "seo_title", "seo_description", "canonical_url", "og_image_url",
] as const;

/** Restore the editorial content of an old version (status and URL stay as they are now). */
export async function restoreRevision(fd: FormData) {
  const { supabase } = await requireEditor();
  const id = Number(str(fd, "revision_id"));
  const { data: rev } = await supabase.from("news_article_revisions").select("article_id,snapshot").eq("id", id).maybeSingle();
  if (!rev) return;
  const snap = rev.snapshot as Record<string, unknown>;
  const row = Object.fromEntries(RESTORABLE.filter((k) => k in snap).map((k) => [k, snap[k]]));
  await supabase.from("news_articles").update(row).eq("id", rev.article_id);
  refreshSite();
  redirect(`/admin/articles/${rev.article_id}?restored=1`);
}

// ---------------------------------------------------------------- update & correction notes

export async function addArticleNote(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase, user } = await requireEditor();
  const kind = str(fd, "kind") === "correction" ? "correction" : "update";
  const body = str(fd, "body");
  if (body.length < 3) return { error: "Please write the note." };
  const { error } = await supabase
    .from("news_article_notes")
    .insert({ article_id: str(fd, "article_id"), kind, body, created_by: user.id });
  if (error) return { error: error.message };
  refreshSite();
  return { ok: true, message: kind === "correction" ? "Correction added ✓" : "Update note added ✓" };
}

export async function deleteArticleNote(fd: FormData) {
  const { supabase } = await requireEditor();
  await supabase.from("news_article_notes").delete().eq("id", str(fd, "id"));
  refreshSite();
}

// ---------------------------------------------------------------- homepage control

/** Re-number a list after moving one item up or down. */
async function reorder(
  supabase: SupabaseClient,
  table: string,
  column: string,
  ids: string[],
  id: string,
  dir: "up" | "down",
) {
  const i = ids.indexOf(id);
  const j = dir === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= ids.length) return;
  [ids[i], ids[j]] = [ids[j], ids[i]];
  await Promise.all(ids.map((rowId, n) => supabase.from(table).update({ [column]: (n + 1) * 10 }).eq("id", rowId)));
}

export async function setLeadStory(fd: FormData) {
  const { supabase } = await requireEditor();
  const id = str(fd, "id");
  await supabase.from("news_articles").update({ is_lead: false }).eq("is_lead", true);
  if (id) await supabase.from("news_articles").update({ is_lead: true }).eq("id", id);
  refreshSite();
}

export async function addTopStory(fd: FormData) {
  const { supabase } = await requireEditor();
  await supabase.from("news_articles").update({ is_featured: true, featured_rank: 0 }).eq("id", str(fd, "id"));
  refreshSite();
}

export async function removeTopStory(fd: FormData) {
  const { supabase } = await requireEditor();
  await supabase.from("news_articles").update({ is_featured: false, featured_rank: null }).eq("id", str(fd, "id"));
  refreshSite();
}

export async function moveTopStory(fd: FormData) {
  const { supabase } = await requireEditor();
  const ids = str(fd, "order").split(",").filter(Boolean);
  await reorder(supabase, "news_articles", "featured_rank", ids, str(fd, "id"), str(fd, "dir") === "up" ? "up" : "down");
  refreshSite();
}

export async function moveHomeSection(fd: FormData) {
  const { supabase } = await requireEditor();
  const ids = str(fd, "order").split(",").filter(Boolean);
  await reorder(supabase, "news_categories", "home_sort", ids, str(fd, "id"), str(fd, "dir") === "up" ? "up" : "down");
  refreshSite();
}

export async function toggleHomeSection(fd: FormData) {
  const { supabase } = await requireEditor();
  await supabase.from("news_categories").update({ show_on_home: str(fd, "show") === "1" }).eq("id", str(fd, "id"));
  refreshSite();
}

export async function setBreakingStrip(fd: FormData) {
  const { supabase } = await requireEditor();
  await supabase.from("news_site_settings").update({ show_breaking: str(fd, "on") === "1" }).eq("id", 1);
  refreshSite();
}

// ---------------------------------------------------------------- breaking headlines

/** "Auto-remove after" choice → expires_at. "keep" (edit form) leaves it unchanged. */
function breakingExpiry(fd: FormData): { expires_at: string | null } | Record<string, never> {
  const v = str(fd, "expires");
  if (v === "keep" || v === "") return {};
  const hours = Number(v);
  if (v === "never" || !Number.isFinite(hours) || hours <= 0) return { expires_at: null };
  return { expires_at: new Date(Date.now() + Math.min(hours, 24 * 30) * 3600_000).toISOString() };
}

export async function saveBreakingItem(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await requireEditor();
  const id = str(fd, "id");
  const text = str(fd, "text").replace(/\s+/g, " ").slice(0, 300);
  if (!text) return { error: "Write the headline." };
  const link = validate(() => url(fd, "url", "Link", { allowPath: true }));
  if (failed(link)) return { error: "Links must start with / (this site) or https://" };
  const row = { text, url: link, is_active: id ? bool(fd, "is_active") : true, ...breakingExpiry(fd) };
  const { error } = id
    ? await supabase.from("news_breaking_items").update(row).eq("id", id)
    // New headlines go to the front of the ticker.
    : await supabase.from("news_breaking_items").insert({ ...row, sort_order: 0 });
  if (error) {
    if (/news_breaking_items/.test(error.message)) {
      return { error: "Run the database update first: supabase/migrations/20261206000000_breaking_headlines.sql" };
    }
    return { error: error.message };
  }
  refreshSite();
  return { ok: true, message: id ? "Headline updated ✓" : "Headline added to the ticker ✓" };
}

export async function deleteBreakingItem(fd: FormData) {
  const { supabase } = await requireEditor();
  await supabase.from("news_breaking_items").delete().eq("id", str(fd, "id"));
  refreshSite();
}

export async function moveBreakingItem(fd: FormData) {
  const { supabase } = await requireEditor();
  const ids = str(fd, "order").split(",").filter(Boolean);
  await reorder(supabase, "news_breaking_items", "sort_order", ids, str(fd, "id"), str(fd, "dir") === "up" ? "up" : "down");
  refreshSite();
}

export async function togglePinned(fd: FormData) {
  const { supabase } = await requireEditor();
  await supabase.from("news_articles").update({ is_pinned: str(fd, "pin") === "1" }).eq("id", str(fd, "id"));
  refreshSite();
}

// ---------------------------------------------------------------- media library

export async function saveMediaMeta(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await requireStaff();
  const { error } = await supabase
    .from("news_media")
    .update({ alt: nullable(fd, "alt"), caption: nullable(fd, "caption"), credit: nullable(fd, "credit") })
    .eq("id", str(fd, "id"));
  if (error) return { error: error.message };
  return { ok: true, message: "Saved ✓" };
}

export async function deleteMedia(fd: FormData) {
  const { supabase } = await requireEditor();
  const { data } = await supabase.from("news_media").select("path,url").eq("id", str(fd, "id")).maybeSingle();
  if (data?.url) await removeAvif(supabase, data.url as string); // its AVIF copies too
  if (data?.path) await supabase.storage.from("news-media").remove([data.path]);
  await supabase.from("news_media").delete().eq("id", str(fd, "id"));
}

/** AVIF converter settings (Admin → Media library). */
export async function saveAvifSettings(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await requireAdmin();
  const quality = Number(str(fd, "avif_quality"));
  const effort = Number(str(fd, "avif_effort"));
  if (!Number.isInteger(quality) || quality < 30 || quality > 90) return { error: "Quality must be a whole number from 30 to 90." };
  if (!Number.isInteger(effort) || effort < 0 || effort > 9) return { error: "Compression effort must be a whole number from 0 to 9." };
  const { error } = await supabase
    .from("news_site_settings")
    .update({ avif_enabled: bool(fd, "avif_enabled"), avif_quality: quality, avif_effort: effort })
    .eq("id", 1);
  if (error) {
    return /avif_/.test(error.message)
      ? { error: "Run the database update supabase/migrations/20261207000000_avif_and_tags.sql first." }
      : { error: error.message };
  }
  refresh(); // the media page recounts which images need converting
  return { ok: true, message: "AVIF settings saved ✓ — convert the listed images to apply them to existing ones." };
}

// ---------------------------------------------------------------- tags

const INDEX_MODES = ["auto", "index", "noindex"] as const;

/** Fields of a website tag from the Tags form, validated. */
function tagFields(fd: FormData) {
  const name = str(fd, "name").replace(/^#+/, "").replace(/\s+/g, " ").trim();
  if (!name) return { error: "Enter the tag name (e.g. नरेंद्र मोदी or Supreme Court)." } as const;
  if (name.length > 80) return { error: "Tag name is too long (max 80 characters)." } as const;
  const slug = tagSlug(str(fd, "slug") || name);
  if (!slug || !SLUG_RE.test(slug)) return { error: "Enter a URL slug in English letters (e.g. narendra-modi)." } as const;
  const mode = str(fd, "index_mode");
  return {
    slug,
    row: {
      name,
      description: text(fd, "description", 1000),
      seo_title: text(fd, "seo_title", 200),
      seo_description: text(fd, "seo_description", 300),
      index_mode: (INDEX_MODES as readonly string[]).includes(mode) ? (mode as (typeof INDEX_MODES)[number]) : "auto",
      updated_at: new Date().toISOString(),
    },
  } as const;
}

function tagError(error: { message: string; code?: string }) {
  if (error.code === "23505") return /name/.test(error.message) ? "Another tag already has this name — merge into it instead (set its slug)." : "That slug is already used by another tag.";
  if (/news_tags/.test(error.message)) return "Run the database update supabase/migrations/20261207000000_avif_and_tags.sql first.";
  return error.message;
}

export async function createTag(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await requireEditor();
  const f = tagFields(fd);
  if ("error" in f) return { error: f.error ?? "Invalid tag." };
  const { error } = await supabase.from("news_tags").insert({ slug: f.slug, ...f.row });
  if (error) return { error: tagError(error) };
  refreshSite();
  return { ok: true, message: `Tag “${f.row.name}” created ✓ — /topic/${f.slug}` };
}

/**
 * Edit a tag: name, description, SEO, indexing — and its slug. A new slug
 * renames the tag on every story (old /topic page permanently redirects); a
 * slug that belongs to another tag merges this tag into that one.
 */
export async function saveTag(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await requireEditor();
  const from = str(fd, "original_slug");
  const f = tagFields(fd);
  if ("error" in f) return { error: f.error ?? "Invalid tag." };
  const to = f.slug;

  if (to === from) {
    const { error } = await supabase.from("news_tags").update(f.row).eq("slug", from);
    if (error) return { error: tagError(error) };
    refreshSite();
    return { ok: true, message: "Tag saved ✓" };
  }

  const { data: target } = await supabase.from("news_tags").select("slug,name").eq("slug", to).maybeSingle();
  if (!target) {
    // Rename: free the name, add the new row (so stories moved to it keep these details), move stories.
    await supabase.from("news_tags").update({ name: `${f.row.name} (old ${from})`.slice(0, 80) }).eq("slug", from);
    const { error } = await supabase.from("news_tags").insert({ slug: to, ...f.row });
    if (error) {
      await supabase.from("news_tags").update({ name: f.row.name }).eq("slug", from);
      return { error: tagError(error) };
    }
  }
  const { data: changed, error } = await supabase.rpc("news_rename_tag", { p_from: from, p_to: to });
  if (error) return { error: error.message };
  await supabase.from("news_tags").delete().eq("slug", from);
  await addRedirect(supabase, `/topic/${from}`, `/topic/${to}`);
  refreshSite();
  return {
    ok: true,
    message: target
      ? `Merged into “${target.name}” on ${changed ?? 0} stories ✓ (old topic page redirects)`
      : `Renamed to /topic/${to} on ${changed ?? 0} stories ✓ (old topic page redirects)`,
  };
}

/** Remove a tag from every story and delete it. */
export async function deleteTag(fd: FormData) {
  const { supabase } = await requireEditor();
  const tag = str(fd, "id"); // ConfirmForm sends the tag slug as "id"
  await supabase.rpc("news_delete_tag", { p_tag: tag });
  await supabase.from("news_tags").delete().eq("slug", tag);
  refreshSite();
}

// ---------------------------------------------------------------- static pages

export async function savePage(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await requireEditor();
  const original = str(fd, "original_slug");
  const title = str(fd, "title");
  if (!title) return { error: "Title is required." };
  const s = cleanSlug(str(fd, "slug"), title);
  if ("error" in s) return s;
  if (!original) {
    const { data: cat } = await supabase.from("news_categories").select("id").eq("slug", s.slug).maybeSingle();
    if (cat) return { error: `"${s.slug}" is already a category address.` };
    if (RESERVED_SLUGS.has(s.slug) && !TRUST_PAGE_SLUGS.includes(s.slug as (typeof TRUST_PAGE_SLUGS)[number])) {
      return { error: `"${s.slug}" is reserved for a site page.` };
    }
  }
  const row = {
    slug: original || s.slug, // a page's address is fixed once created
    title,
    body: cleanContent(str(fd, "body")),
    seo_description: nullable(fd, "seo_description"),
    is_published: bool(fd, "is_published"),
    updated_at: new Date().toISOString(),
  };
  const { error } = await supabase.from("news_pages").upsert(row);
  if (error) return { error: friendly(error) };
  refreshSite();
  if (!original) redirect(`/admin/pages/${row.slug}?saved=1`);
  return { ok: true, message: `Saved ✓ — live at /${row.slug}` };
}

export async function deletePage(fd: FormData) {
  const { supabase } = await requireEditor();
  await supabase.from("news_pages").delete().eq("slug", str(fd, "id")); // ConfirmForm sends "id"
  refreshSite();
  redirect("/admin/pages");
}

// ---------------------------------------------------------------- menus

export async function saveMenuItem(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await requireEditor();
  const id = str(fd, "id");
  const label = str(fd, "label").slice(0, 80);
  const link = validate(() => url(fd, "url", "Link", { allowPath: true }));
  if (failed(link)) return { error: "Links must start with / (this site) or https://" };
  if (!label || !link) return { error: "Label and link are required." };
  const row = { menu: str(fd, "menu") === "footer" ? "footer" : "header", label, url: link, new_tab: bool(fd, "new_tab") };
  const { error } = id
    ? await supabase.from("news_menu_items").update(row).eq("id", id)
    : await supabase.from("news_menu_items").insert({ ...row, sort_order: 1000 });
  if (error) return { error: error.message };
  refreshSite();
  return { ok: true, message: "Saved ✓" };
}

export async function deleteMenuItem(fd: FormData) {
  const { supabase } = await requireEditor();
  await supabase.from("news_menu_items").delete().eq("id", str(fd, "id"));
  refreshSite();
}

export async function moveMenuItem(fd: FormData) {
  const { supabase } = await requireEditor();
  const ids = str(fd, "order").split(",").filter(Boolean);
  await reorder(supabase, "news_menu_items", "sort_order", ids, str(fd, "id"), str(fd, "dir") === "up" ? "up" : "down");
  refreshSite();
}

// ---------------------------------------------------------------- ad slots

export async function saveAdSlot(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await requireAdmin();
  const { error } = await supabase
    .from("news_ad_slots")
    .update({ code: nullable(fd, "code"), is_active: bool(fd, "is_active"), updated_at: new Date().toISOString() })
    .eq("key", str(fd, "key"));
  if (error) return { error: error.message };
  refreshSite();
  return { ok: true, message: "Saved ✓" };
}

// ---------------------------------------------------------------- redirects

function cleanPath(p: string) {
  const t = p.trim();
  if (/^https?:\/\//.test(t)) {
    try {
      return new URL(t).pathname.replace(/\/+$/, "") || "/";
    } catch {
      return "";
    }
  }
  return ("/" + t.replace(/^\/+/, "")).replace(/\/+$/, "") || "/";
}

export async function saveRedirect(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await requireEditor();
  const from = cleanPath(str(fd, "from"));
  const toRaw = str(fd, "to").trim();
  const to = /^https?:\/\//.test(toRaw) ? toRaw : cleanPath(toRaw);
  const code = str(fd, "status_code") === "302" ? 302 : 301;
  if (!from || from === "/" || !to) return { error: "Enter both the old address and the new one." };
  if (from === to) return { error: "Old and new addresses are the same." };
  if (from.startsWith("/admin")) return { error: "Admin addresses cannot be redirected." };
  const { error } = await supabase.from("news_redirects").upsert({ from_path: from, to_path: to, status_code: code });
  if (error) return { error: error.message };
  refreshSite();
  return { ok: true, message: `${from} → ${to} (${code}) ✓ — active within a minute` };
}

export async function deleteRedirect(fd: FormData) {
  const { supabase } = await requireEditor();
  await supabase.from("news_redirects").delete().eq("from_path", str(fd, "id")); // ConfirmForm sends "id"
  refreshSite();
}

// ---------------------------------------------------------------- inbox

export async function markMessage(fd: FormData) {
  const { supabase } = await requireEditor();
  await supabase.from("news_contact_messages").update({ is_read: str(fd, "read") === "1" }).eq("id", str(fd, "id"));
}

export async function deleteMessage(fd: FormData) {
  const { supabase } = await requireAdmin();
  await supabase.from("news_contact_messages").delete().eq("id", str(fd, "id"));
}

/** Data deletion request: erase every message one person sent (ConfirmForm sends the address as "id"). */
export async function deleteMessagesFrom(fd: FormData) {
  const { supabase } = await requireAdmin();
  const address = str(fd, "id").toLowerCase();
  if (!address.includes("@")) return;
  await supabase.from("news_contact_messages").delete().ilike("email", address.replace(/[\\%_]/g, "\\$&")); // exact match, any case
  refresh();
}
