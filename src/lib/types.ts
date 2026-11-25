export type Role = "admin" | "editor";

export type Profile = {
  id: string;
  email: string | null;
  full_name: string | null;
  role: Role;
  created_at: string;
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
};

export type CategoryRef = Pick<Category, "name" | "slug" | "color">;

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
  category_id: string | null;
  author_id: string | null;
  author_name: string | null;
  tags: string[];
  status: "draft" | "published";
  is_featured: boolean;
  is_breaking: boolean;
  is_special: boolean;
  seo_title: string | null;
  seo_description: string | null;
  created_at: string;
  updated_at: string;
};

export type Video = {
  id: string;
  title: string;
  youtube_id: string;
  show_name: string | null;
  is_published: boolean;
  sort_order: number;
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
};
