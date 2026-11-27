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
};

export type CategoryRef = Pick<Category, "name" | "slug" | "color"> & {
  parent?: { name: string; slug: string } | null;
};

export type ArticleCard = {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  cover_image_url: string | null;
  published_at: string | null;
  views: number;
  category: CategoryRef | null;
};

export type Article = ArticleCard & {
  content: string;
  image_credit: string | null;
  image_caption: string | null;
  category_id: string | null;
  author_id: string | null;
  author_name: string | null;
  tags: string[];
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
  ga_measurement_id: string | null;
  head_code: string | null;
  org_legal_name: string | null;
  org_address: string | null;
  org_phone: string | null;
  org_founded: string | null;
  grievance_officer: string | null;
  grievance_email: string | null;
  registration_details: string | null;
};

export type ContactMessage = {
  id: string; name: string; email: string; phone: string | null; topic: string; message: string; is_read: boolean; created_at: string;
};

export type ArticleNote = { id: string; kind: "update" | "correction"; body: string; created_at: string };
export type AdSlotRow = { key: string; name: string; size_hint: string | null; code: string | null; is_active: boolean };
export type StaticPage = { slug: string; title: string; body: string; seo_description: string | null; is_published: boolean; updated_at: string };
export type MenuItem = { id: string; menu: "header" | "footer"; label: string; url: string; sort_order: number; new_tab: boolean };
export type MediaItem = {
  id: string; url: string; path: string; file_name: string | null; alt: string | null; caption: string | null;
  credit: string | null; width: number | null; height: number | null; bytes: number | null; created_at: string;
};
