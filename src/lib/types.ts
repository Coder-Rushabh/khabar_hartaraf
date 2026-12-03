export type Role = "admin" | "editor" | "reporter";

export type ArticleStatus = "draft" | "review" | "scheduled" | "published" | "unpublished";

export type Profile = {
  id: string;
  email: string | null;
  full_name: string | null;
  role: Role;
  slug: string | null;
  bio: string | null;
  avatar_url: string | null;
  created_at: string;
};

/** Public author info (from the email-free news_authors view). */
export type Author = {
  id: string;
  slug: string;
  full_name: string | null;
  bio: string | null;
  avatar_url: string | null;
};

export type Category = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  color: string;
  sort_order: number;
  show_in_nav: boolean;
  show_on_home: boolean;
  parent_id: string | null;
  home_sort: number;
  created_at?: string;
};

export type CategoryRef = Pick<Category, "name" | "slug" | "color"> & {
  parent?: { name: string; slug: string } | null;
};

export type ArticleCard = {
  id: string;
  title: string;
  slug: string;
  /** Permanent public number, given on first publish: /<slug>/<article_no>. Null for never-published drafts. */
  article_no: number | null;
  excerpt: string | null;
  cover_image_url: string | null;
  /** Tiny blurred preview (data: URL) shown while the cover loads; absent until generated. */
  cover_blur?: string | null;
  /** srcset of pre-made AVIF copies of the cover ("url 480w, …"); absent until converted. */
  cover_avif?: string | null;
  published_at: string | null;
  views: number;
  category: CategoryRef | null;
};

export type Article = ArticleCard & {
  content: string;
  /** Written with AI by the News Desk (labelled on the site; missing until the compliance migration has run). */
  ai_assisted?: boolean;
  image_credit: string | null;
  image_caption: string | null;
  category_id: string | null;
  author_id: string | null;
  author_name: string | null;
  /** Website tag slugs (see Tag). */
  tags: string[];
  /** Social-media hashtags for share captions only (without "#"); never shown on the site. Missing until the tags migration has run. */
  social_hashtags?: string[];
  status: ArticleStatus;
  is_lead: boolean;
  is_featured: boolean;
  is_breaking: boolean;
  is_special: boolean;
  seo_title: string | null;
  seo_description: string | null;
  canonical_url: string | null;
  og_image_url: string | null;
  is_pinned: boolean;
  featured_rank: number | null;
  created_at: string;
  updated_at: string;
};

export type Video = {
  id: string;
  title: string;
  slug: string;
  youtube_id: string;
  show_name: string | null;
  description: string | null;
  is_published: boolean;
  sort_order: number;
  created_at: string;
};

export type SiteSettings = {
  site_name: string;
  tagline: string | null;
  about: string | null;
  contact_email: string | null;
  facebook_url: string | null;
  instagram_url: string | null;
  twitter_url: string | null;
  youtube_url: string | null;
  whatsapp_url: string | null;
  telegram_url: string | null;
  show_breaking: boolean;
  robots_block_all: boolean;
  robots_extra: string | null;
  updated_at?: string;
  ga_measurement_id: string | null;
  head_code: string | null;
  org_legal_name: string | null;
  org_address: string | null;
  org_phone: string | null;
  org_founded: string | null;
  grievance_officer: string | null;
  grievance_email: string | null;
  registration_details: string | null;
  /** Footer copyright template; see formatCopyright() for placeholders. Null = default. */
  copyright_text: string | null;
};

export type ContactMessage = {
  id: string; name: string; email: string; phone: string | null; topic: string; message: string; is_read: boolean; created_at: string;
  /** When the sender accepted the privacy policy and terms (null before the compliance migration). */
  consent_at?: string | null;
};

export type ArticleNote = { id: string; kind: "update" | "correction"; body: string; created_at: string };
export type AdSlotRow = { key: string; name: string; size_hint: string | null; code: string | null; is_active: boolean };
export type StaticPage = { slug: string; title: string; body: string; seo_description: string | null; is_published: boolean; updated_at: string };
export type MenuItem = { id: string; menu: "header" | "footer"; label: string; url: string; sort_order: number; new_tab: boolean };
/** A website tag (internal topic), separate from social-media hashtags. Page: /topic/<slug>. */
export type Tag = {
  slug: string;
  name: string;
  description: string | null;
  seo_title: string | null;
  seo_description: string | null;
  /** auto: indexed once the topic has TAG_INDEX_MIN stories; index / noindex: forced by an editor. */
  index_mode: "auto" | "index" | "noindex";
  created_at: string;
  updated_at: string;
};

export type MediaItem = {
  id: string; url: string; path: string; file_name: string | null; alt: string | null; caption: string | null;
  credit: string | null; width: number | null; height: number | null; bytes: number | null; created_at: string;
};

// ---------------------------------------------------------------- News Desk

export type DeskLanguage = "hi" | "en" | "mr" | "same";

export type FeedSource = {
  id: string;
  name: string;
  url: string;
  category_id: string | null;
  language: DeskLanguage;
  is_active: boolean;
  last_fetched_at: string | null;
  last_error: string | null;
  created_at: string;
};

export type FeedItemStatus = "new" | "approved" | "rejected" | "processing" | "drafted" | "failed";

/** Private research record written by the worker (never shown on the site). */
export type DeskResearch = {
  sources?: { title?: string; url: string }[];
  overlap?: number;
  flagged?: boolean;
  overlap_phrases?: string[];
  cost_usd?: number;
  duration_ms?: number;
  model?: string;
  notes?: string;
};

export type FeedItem = {
  id: string;
  source_id: string;
  guid: string;
  link: string;
  title: string;
  summary: string | null;
  image_url: string | null;
  published_at: string | null;
  fetched_at: string;
  status: FeedItemStatus;
  approved_at: string | null;
  started_at: string | null;
  processed_at: string | null;
  attempts: number;
  error: string | null;
  article_id: string | null;
  research: DeskResearch | null;
  source?: Pick<FeedSource, "name" | "language"> | null;
};

/** A headline in the homepage breaking-news ticker (Admin → Homepage). */
export type BreakingItem = {
  id: string; text: string; url: string | null; is_active: boolean; sort_order: number;
  expires_at: string | null; created_at: string;
};
