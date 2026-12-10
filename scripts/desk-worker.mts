/**
 * News Desk worker — runs on the computer where Claude Code is signed in.
 *
 *   npm run desk              process every approved item once, then exit
 *   npm run desk:watch        keep running, check for approved items every minute
 *   npm run desk -- --limit 3 process at most 3 items
 *
 * For each item approved in /admin/desk it:
 *   1. claims it (status → processing)
 *   2. runs `claude -p` with only WebSearch + WebFetch to research and write an original story
 *   3. checks phrase overlap against the original article and the sources used (one automatic rewrite if too close)
 *   4. checks dates: no "आज"/"कल", and every day name matches its date (one automatic fix if not)
 *   5. inserts the story into news_articles as "review" (or "draft" if still too close or dates are off) — signed in as the
 *      News Desk reporter account, so the normal permissions apply and nothing can be published
 *   6. records the result on the item (status → drafted / failed)
 *
 * Config: .env.local (Supabase URL + anon key) and .env.desk (DESK_EMAIL, DESK_PASSWORD, optional tuning).
 */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import sanitizeHtml from "sanitize-html";
import { calendarLines, describeDay, describeProblems, findDateProblems, type DateProblem } from "../src/lib/date-check.ts";

// ------------------------------------------------------------------ config

for (const file of [".env.local", ".env.desk"]) {
  if (existsSync(file)) process.loadEnvFile(file);
}

const args = process.argv.slice(2);
const WATCH = args.includes("--watch");
const LIMIT = Number(args[args.indexOf("--limit") + 1]) || Infinity;
const argAfter = (flag: string) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : undefined);
/** `--test <article-url> [--lang hi|en|mr|same]`: research + write one story, print it, touch no database. */
const TEST_URL = argAfter("--test");

const env = (k: string, fallback?: string) => {
  const v = process.env[k]?.trim();
  if (v) return v;
  if (fallback !== undefined) return fallback;
  fail(`Missing ${k}. Put it in .env.desk (see .env.desk.example).`);
};

const MODEL = env("DESK_MODEL", "");
const EFFORT = env("DESK_EFFORT", "");
const MAX_BUDGET = env("DESK_MAX_BUDGET_USD", "3");
const MAX_OVERLAP = Number(env("DESK_MAX_OVERLAP", "0.12"));
const POLL_SECONDS = Number(env("DESK_POLL_SECONDS", "60"));
const CLAUDE_TIMEOUT_MS = Number(env("DESK_TIMEOUT_MINUTES", "15")) * 60_000;
const MAX_ATTEMPTS = 3;

const SYSTEM_PROMPT = readFileSync(path.join("scripts", "desk-prompt.md"), "utf8");
const LANGUAGE_NAME: Record<string, string> = {
  hi: "Hindi (Devanagari)",
  en: "English",
  mr: "Marathi (Devanagari)",
};

// Claude Code runs in an empty scratch folder so it never sees (or touches) this project.
const CLAUDE_CWD = path.join(os.tmpdir(), "khabar-news-desk");
mkdirSync(CLAUDE_CWD, { recursive: true });

function fail(message: string): never {
  console.error(`\n✖ ${message}\n`);
  process.exit(1);
}

const log = (...m: unknown[]) => console.log(new Date().toLocaleTimeString("en-IN", { hour12: false }), ...m);

// ------------------------------------------------------------------ types

type Source = { id: string; name: string; language: string; category_id: string | null };
type Item = {
  id: string;
  link: string;
  title: string;
  summary: string | null;
  published_at: string | null;
  attempts: number;
  source: Source | null;
};
type Category = { id: string; slug: string; name: string };
type Draft = {
  title: string;
  slug: string;
  excerpt: string;
  content_html: string;
  category: string;
  tags: string[];
  seo_title: string;
  seo_description: string;
  sources: { title: string; url: string }[];
  verified: boolean;
  editor_notes: string;
};
type ClaudeRun = { draft: Draft; cost: number; model: string; durationMs: number };

const DRAFT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["title", "slug", "excerpt", "content_html", "category", "tags", "seo_title", "seo_description", "sources", "verified", "editor_notes"],
  properties: {
    title: { type: "string" },
    slug: { type: "string" },
    excerpt: { type: "string" },
    content_html: { type: "string" },
    category: { type: "string" },
    tags: { type: "array", items: { type: "string" } },
    seo_title: { type: "string" },
    seo_description: { type: "string" },
    sources: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["title", "url"],
        properties: { title: { type: "string" }, url: { type: "string" } },
      },
    },
    verified: { type: "boolean" },
    editor_notes: { type: "string" },
  },
};

// ------------------------------------------------------------------ Claude Code CLI

/** Resolve the real claude executable (on Windows the npm shim is a .cmd, which can't take JSON args safely). */
function claudeBinary() {
  if (process.env.CLAUDE_BIN) return process.env.CLAUDE_BIN;
  if (process.platform === "win32") {
    const candidates = [
      path.join(process.env.APPDATA ?? "", "npm", "node_modules", "@anthropic-ai", "claude-code", "bin", "claude.exe"),
      path.join(os.homedir(), ".local", "bin", "claude.exe"),
    ];
    const found = candidates.find((p) => existsSync(p));
    if (found) return found;
    return "claude.exe";
  }
  return "claude";
}
const CLAUDE = claudeBinary();

function runClaude(prompt: string, opts: { tools: string[] }): Promise<ClaudeRun> {
  const argv = [
    "-p",
    "--output-format", "json",
    "--json-schema", JSON.stringify(DRAFT_SCHEMA),
    "--system-prompt", SYSTEM_PROMPT,
    "--tools", opts.tools.join(",") || "",
    ...(opts.tools.length ? ["--allowedTools", opts.tools.join(",")] : []),
    "--no-session-persistence",
    "--strict-mcp-config",
    "--setting-sources", "",
    "--disable-slash-commands",
    "--max-budget-usd", MAX_BUDGET,
    ...(MODEL ? ["--model", MODEL] : []),
    ...(EFFORT ? ["--effort", EFFORT] : []),
  ];

  return new Promise((resolve, reject) => {
    const child = spawn(CLAUDE, argv, { cwd: CLAUDE_CWD, windowsHide: true, stdio: ["pipe", "pipe", "pipe"] });
    let out = "";
    let err = "";
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`Claude did not finish within ${CLAUDE_TIMEOUT_MS / 60_000} minutes`));
    }, CLAUDE_TIMEOUT_MS);
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (err += d));
    child.on("error", (e) => {
      clearTimeout(timer);
      reject(new Error(`Could not start Claude Code (${CLAUDE}): ${e.message}. Is it installed? Set CLAUDE_BIN to its path.`));
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      let res: Record<string, unknown>;
      try {
        res = JSON.parse(out.trim().split("\n").filter(Boolean).at(-1) ?? "");
      } catch {
        return reject(new Error(`Claude exited with code ${code}: ${(err || out).trim().slice(0, 400) || "no output"}`));
      }
      if (res.is_error || res.subtype !== "success") {
        const reason = String(res.result ?? res.subtype ?? "unknown error");
        return reject(new Error(`Claude reported an error (${res.subtype}): ${reason.slice(0, 400)}`));
      }
      const draft = res.structured_output as Draft | undefined;
      if (!draft || typeof draft.content_html !== "string" || !draft.title) {
        return reject(new Error("Claude returned no story (structured output missing)"));
      }
      const models = Object.keys((res.modelUsage as Record<string, unknown>) ?? {}).filter((m) => !m.includes("haiku"));
      resolve({
        draft,
        cost: Number(res.total_cost_usd) || 0,
        model: models.join(", ") || "default",
        durationMs: Number(res.duration_ms) || 0,
      });
    });
    child.stdin.end(prompt);
  });
}

function researchPrompt(item: Item, categories: Category[]) {
  const lang = item.source?.language ?? "hi";
  const language =
    lang === "same" ? "the same language as the original article" : LANGUAGE_NAME[lang] ?? LANGUAGE_NAME.hi;
  const now = new Date();
  const published = item.published_at ? new Date(item.published_at) : null;
  return [
    `Today is ${describeDay(now)}, India time. Day names for nearby dates — copy them from here, never work them out:`,
    ...calendarLines(now),
    ``,
    `The story will be published later and read for years, so never write "आज", "कल", "today", "yesterday" or`,
    `"this week": write the date ("${describeDay(now).split(" (")[0]} को"). When a source says "today" or "yesterday",`,
    `that is relative to the SOURCE's own publish date, not to today — convert it to a date.`,
    ``,
    `Write an original news story in ${language} about this item from the "${item.source?.name ?? "unknown"}" RSS feed.`,
    ``,
    `<feed_item>`,
    `Headline: ${item.title}`,
    `Link: ${item.link}`,
    published && !Number.isNaN(published.getTime()) ? `Published: ${describeDay(published)}` : ``,
    item.summary ? `Summary: ${item.summary}` : ``,
    `</feed_item>`,
    ``,
    item.source?.category_id
      ? `Category is already chosen — return "" for category.`
      : `Choose the best category slug from: ${categories.map((c) => `${c.slug} (${c.name})`).join(", ")}.`,
    ``,
    `Research first (open the link, then search for other reports), then return the story in the required JSON fields.`,
  ]
    .join("\n");
}

function rewritePrompt(draft: Draft, phrases: string[]) {
  return [
    `This draft news story is too close to the wording of its sources. These passages match source text word for word:`,
    ``,
    ...phrases.map((p) => `- "${p}"`),
    ``,
    `Rewrite the story so the wording and sentence structure are clearly your own, keeping exactly the same facts,`,
    `language, attribution and sources. Change the order and structure of paragraphs too. Direct quotes from people may stay`,
    `only if they are attributed. Return all fields again (keep the sources list unchanged).`,
    ``,
    `<draft>`,
    JSON.stringify(draft),
    `</draft>`,
  ].join("\n");
}

function datesPrompt(draft: Draft, problems: DateProblem[]) {
  return [
    `This draft news story has date problems:`,
    ``,
    describeProblems(problems),
    ``,
    `Today is ${describeDay(new Date())}, India time. Day names for nearby dates:`,
    ...calendarLines(new Date(), 14, 7),
    ``,
    `Fix only these: replace relative words ("आज", "कल", "today"…) with the actual date, put the date next to every`,
    `day name, and correct any day name that doesn't match its date (use the list above). If you can't tell which date`,
    `an event happened on, drop the day word and say so in editor_notes. Change nothing else. Return all fields again`,
    `(keep the sources list unchanged).`,
    ``,
    `<draft>`,
    JSON.stringify(draft),
    `</draft>`,
  ].join("\n");
}

// ------------------------------------------------------------------ originality check

function words(text: string) {
  return text.toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);
}

function htmlToText(html: string) {
  return html
    .replace(/<(script|style|noscript|svg|nav|footer|header|form)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/&[a-z]+;|&#\d+;/gi, " ")
    .replace(/\s+/g, " ");
}

/** Quoted speech is allowed to match the source, so leave it out of the comparison. */
function withoutQuotes(text: string) {
  return text.replace(/“[^”]{0,400}”|"[^"]{0,400}"|‘[^’]{0,400}’/g, " ");
}

async function fetchText(url: string) {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; NewsDeskReader/1.0)", Accept: "text/html,*/*;q=0.8" },
      signal: AbortSignal.timeout(15_000),
      redirect: "follow",
    });
    if (!res.ok || !(res.headers.get("content-type") ?? "").includes("html")) return "";
    return htmlToText((await res.text()).slice(0, 2_000_000));
  } catch {
    return "";
  }
}

const N = 6;

/** Share of the story's 6-word phrases found in any source, plus the longest matching passages. */
function overlap(storyHtml: string, sourceTexts: string[]) {
  const story = words(withoutQuotes(htmlToText(storyHtml)));
  const known = new Set<string>();
  for (const t of sourceTexts) {
    const w = words(t);
    for (let i = 0; i + N <= w.length; i++) known.add(w.slice(i, i + N).join(" "));
  }
  const total = Math.max(0, story.length - N + 1);
  if (total === 0 || known.size === 0) return { score: 0, phrases: [] as string[], checked: known.size > 0 };

  const hit: boolean[] = [];
  let hits = 0;
  for (let i = 0; i < total; i++) {
    hit[i] = known.has(story.slice(i, i + N).join(" "));
    if (hit[i]) hits++;
  }
  // merge consecutive hits into passages
  const spans: string[] = [];
  for (let i = 0; i < total; ) {
    if (!hit[i]) { i++; continue; }
    let j = i;
    while (j + 1 < total && hit[j + 1]) j++;
    spans.push(story.slice(i, j + N).join(" "));
    i = j + 1;
  }
  spans.sort((a, b) => b.length - a.length);
  return { score: hits / total, phrases: spans.slice(0, 12), checked: true };
}

// ------------------------------------------------------------------ saving the story

function clean(html: string) {
  return sanitizeHtml(html, {
    allowedTags: ["p", "h2", "h3", "ul", "ol", "li", "blockquote", "strong", "b", "em", "i", "a", "br"],
    allowedAttributes: { a: ["href", "target", "rel"] },
    allowedSchemes: ["https", "http"],
    transformTags: {
      a: (tagName, attribs) => ({ tagName, attribs: { ...attribs, rel: "noopener noreferrer", target: "_blank" } }),
    },
  });
}

function toSlug(s: string, max = 80) {
  let slug = s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  if (slug.length > max) slug = slug.slice(0, max).replace(/-[^-]*$/, "");
  return slug;
}

async function uniqueSlug(supabase: SupabaseClient, wanted: string) {
  const base = toSlug(wanted) || `news-${Date.now().toString(36)}`;
  // Check all candidates in one round-trip per table instead of probing one by one.
  const candidates = Array.from({ length: 29 }, (_, i) => (i === 0 ? base : `${base}-${i + 1}`));
  const [{ data: a }, { data: c }] = await Promise.all([
    supabase.from("news_articles").select("slug").in("slug", candidates),
    supabase.from("news_categories").select("slug").in("slug", candidates),
  ]);
  const taken = new Set([...(a ?? []), ...(c ?? [])].map((r: { slug: string }) => r.slug));
  return candidates.find((s) => !taken.has(s)) ?? `${base}-${Date.now().toString(36)}`;
}

const clip = (s: string | undefined, n: number) => (s ?? "").trim().slice(0, n) || null;

// ------------------------------------------------------------------ main loop

async function signIn() {
  const SUPABASE_URL = env("NEXT_PUBLIC_SUPABASE_URL");
  const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || env("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  const DESK_EMAIL = env("DESK_EMAIL");
  const DESK_PASSWORD = env("DESK_PASSWORD");
  const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: false, autoRefreshToken: true },
  });
  const { data, error } = await supabase.auth.signInWithPassword({ email: DESK_EMAIL, password: DESK_PASSWORD });
  if (error || !data.user) fail(`Could not sign in as ${DESK_EMAIL}: ${error?.message ?? "unknown error"}`);
  const { data: profile } = await supabase.from("news_profiles").select("full_name,role").eq("id", data.user.id).maybeSingle();
  if (!profile) fail(`${DESK_EMAIL} signed in but is not on the news team. Add it under Admin → Team & authors (role: reporter).`);
  return {
    supabase,
    email: DESK_EMAIL,
    userId: data.user.id,
    byline: (profile.full_name as string | null) ?? "News Desk",
    role: profile.role as string,
  };
}

type Ctx = Awaited<ReturnType<typeof signIn>>;

/** Items left in "processing" by a worker that crashed go back to the queue. */
async function releaseStale({ supabase }: Ctx) {
  const cutoff = new Date(Date.now() - CLAUDE_TIMEOUT_MS * 2).toISOString();
  const { data } = await supabase
    .from("news_feed_items")
    .update({ status: "approved" })
    .eq("status", "processing")
    .lt("started_at", cutoff)
    .select("id");
  if (data?.length) log(`↺ Re-queued ${data.length} item(s) left unfinished by an earlier run`);
}

/** Research + write, then check originality (one automatic rewrite if too close to a source). */
async function writeStory(item: Item, categories: Category[]) {
  let run = await runClaude(researchPrompt(item, categories), { tools: ["WebSearch", "WebFetch"] });
  let cost = run.cost;
  let ms = run.durationMs;
  log(`  ✎ written (${Math.round(ms / 1000)}s, $${cost.toFixed(2)}) — checking originality…`);

  const urls = Array.from(new Set([item.link, ...run.draft.sources.map((s) => s.url)]))
    .filter((u) => /^https?:\/\//i.test(u))
    .slice(0, 6);
  const texts = (await Promise.all(urls.map(fetchText))).filter((t) => t.length > 200);
  if (item.summary) texts.push(item.summary);

  let check = overlap(run.draft.content_html, texts);
  if (check.score > MAX_OVERLAP) {
    log(`  ⚠ ${(check.score * 100).toFixed(1)}% overlap — asking for a rewrite`);
    const again = await runClaude(rewritePrompt(run.draft, check.phrases), { tools: [] });
    again.draft.sources = run.draft.sources;
    cost += again.cost;
    ms += again.durationMs;
    run = again;
    check = overlap(run.draft.content_html, texts);
  }

  // Dates: relative day words and day names that don't match their date.
  let dates = findDateProblems(`${run.draft.title} ${run.draft.excerpt} ${run.draft.content_html}`);
  if (dates.length) {
    log(`  ⚠ ${dates.length} date problem(s) — asking for a fix`);
    const fixed = await runClaude(datesPrompt(run.draft, dates), { tools: [] });
    fixed.draft.sources = run.draft.sources;
    cost += fixed.cost;
    ms += fixed.durationMs;
    // Keep the fix only if it didn't bring the wording back towards the source.
    const recheck = overlap(fixed.draft.content_html, texts);
    if (recheck.score <= Math.max(MAX_OVERLAP, check.score)) {
      run = fixed;
      check = recheck;
    }
    dates = findDateProblems(`${run.draft.title} ${run.draft.excerpt} ${run.draft.content_html}`);
  }
  return { run, cost, ms, check, dates, flagged: check.score > MAX_OVERLAP || dates.length > 0 };
}

async function processItem(ctx: Ctx, item: Item, categories: Category[]) {
  const { supabase } = ctx;
  // Claim it — only succeeds if nobody else has.
  const { data: claimed } = await supabase
    .from("news_feed_items")
    .update({ status: "processing", started_at: new Date().toISOString(), attempts: item.attempts + 1, error: null })
    .eq("id", item.id)
    .eq("status", "approved")
    .select("id");
  if (!claimed?.length) return;

  log(`▶ ${item.title}`);
  try {
    const { run, cost, ms, check, dates, flagged } = await writeStory(item, categories);
    const d = run.draft;

    const content = clean(d.content_html);
    if (content.replace(/<[^>]+>/g, "").trim().length < 200) throw new Error("The written story was too short");

    const categoryId = item.source?.category_id ?? categories.find((c) => c.slug === d.category)?.id ?? null;
    const tags = Array.from(new Set(d.tags.map((t) => toSlug(t, 40)).filter(Boolean))).slice(0, 15);
    const notes = [
      d.verified ? "" : "⚠ Core facts were NOT confirmed by two independent sources.",
      check.checked ? "" : "⚠ Originality could not be checked (sources could not be downloaded).",
      dates.length ? `⚠ Check dates before publishing:\n${describeProblems(dates)}` : "",
      d.editor_notes?.trim(),
    ]
      .filter(Boolean)
      .join("\n");

    const { data: article, error } = await supabase
      .from("news_articles")
      .insert({
        title: d.title.trim().slice(0, 300),
        slug: await uniqueSlug(supabase, d.slug || d.title),
        excerpt: clip(d.excerpt, 400),
        content,
        category_id: categoryId,
        tags,
        status: flagged ? "draft" : "review",
        seo_title: clip(d.seo_title, 70),
        seo_description: clip(d.seo_description, 170),
        author_id: ctx.userId,
        author_name: ctx.byline,
      })
      .select("id")
      .single();
    if (error) throw new Error(`Saving the story failed: ${error.message}`);

    await supabase
      .from("news_feed_items")
      .update({
        status: "drafted",
        article_id: article.id,
        processed_at: new Date().toISOString(),
        error: null,
        research: {
          sources: d.sources.filter((s) => /^https?:\/\//i.test(s.url)).slice(0, 20),
          overlap: Math.round(check.score * 1000) / 1000,
          overlap_phrases: check.phrases,
          flagged,
          cost_usd: Math.round(cost * 100) / 100,
          duration_ms: ms,
          model: run.model,
          notes,
        },
      })
      .eq("id", item.id);
    const why = [check.score > MAX_OVERLAP && "too close to source", dates.length && "dates need checking"].filter(Boolean).join(", ");
    log(`  ✔ submitted as ${flagged ? `DRAFT (${why})` : "in review"} — ${(check.score * 100).toFixed(1)}% overlap, $${cost.toFixed(2)}`);
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    log(`  ✖ ${message}`);
    await supabase
      .from("news_feed_items")
      .update({ status: "failed", error: message.slice(0, 1000), processed_at: new Date().toISOString() })
      .eq("id", item.id);
  }
}

async function runQueue(ctx: Ctx) {
  await releaseStale(ctx);
  const [{ data: items, error }, { data: cats }] = await Promise.all([
    ctx.supabase
      .from("news_feed_items")
      .select("id,link,title,summary,published_at,attempts,source:news_feed_sources(id,name,language,category_id)")
      .eq("status", "approved")
      .lt("attempts", MAX_ATTEMPTS)
      .order("approved_at", { ascending: true })
      .limit(Number.isFinite(LIMIT) ? LIMIT : 50),
    ctx.supabase.from("news_categories").select("id,slug,name").order("sort_order"),
  ]);
  if (error) fail(`Could not read the queue: ${error.message}. Has the News Desk migration been applied?`);
  const queue = (items as unknown as Item[]) ?? [];
  if (queue.length) log(`${queue.length} approved item(s) in the queue`);
  for (const item of queue) await processItem(ctx, item, (cats as Category[]) ?? []);
  return queue.length;
}

async function testRun(url: string) {
  const lang = argAfter("--lang") ?? "hi";
  log(`Test run (no database) · ${url} · language ${lang} · Claude: ${CLAUDE}`);
  const item: Item = {
    id: "test",
    link: url,
    title: "(read the headline from the link)",
    summary: null,
    published_at: null,
    attempts: 0,
    source: { id: "test", name: new URL(url).hostname, language: lang, category_id: null },
  };
  const { run, cost, ms, check, dates, flagged } = await writeStory(item, []);
  const out = path.join(CLAUDE_CWD, `test-${Date.now()}.json`);
  writeFileSync(out, JSON.stringify({ ...run.draft, content_html: clean(run.draft.content_html), check }, null, 2));
  console.log(`\n${run.draft.title}\n${"─".repeat(60)}\n${run.draft.excerpt}\n`);
  console.log(htmlToText(clean(run.draft.content_html)).trim().slice(0, 1500) + " …\n");
  console.log(`Sources (${run.draft.sources.length}):`);
  for (const src of run.draft.sources) console.log(`  - ${src.url}`);
  console.log(
    `\nVerified: ${run.draft.verified} · Overlap: ${(check.score * 100).toFixed(1)}%${flagged ? " (FLAGGED)" : ""} · ` +
      `checked against ${check.checked ? "sources" : "nothing (could not download)"} · ${Math.round(ms / 1000)}s · $${cost.toFixed(2)} · ${run.model}`,
  );
  console.log(`Editor notes: ${run.draft.editor_notes}`);
  if (dates.length) console.log(`Date problems left:\n${describeProblems(dates)}`);
  console.log(`\nFull JSON: ${out}`);
}

async function main() {
  if (TEST_URL) return testRun(TEST_URL);
  const ctx = await signIn();
  log(`News Desk worker signed in as ${ctx.email} (${ctx.role}) · Claude: ${CLAUDE}${MODEL ? ` · model ${MODEL}` : ""}`);
  if (!WATCH) {
    // Keep going until the queue is empty, so stories approved while we work are picked up too.
    let total = 0;
    for (;;) {
      const n = await runQueue(ctx);
      total += n;
      if (n === 0 || total >= LIMIT) break;
    }
    log(total === 0 ? "Nothing approved. Approve stories in Admin → News Desk." : `Done — queue is empty.`);
    return;
  }
  log(`Watching for approved stories every ${POLL_SECONDS}s. Press Ctrl+C to stop.`);
  for (;;) {
    await runQueue(ctx);
    await new Promise((r) => setTimeout(r, POLL_SECONDS * 1000));
  }
}

main().catch((e) => fail(e instanceof Error ? e.message : String(e)));
