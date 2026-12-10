import type { Metadata } from "next";
import { pageMetadata, pagedDescription } from "@/lib/seo";
import type { CategoryPage } from "@/lib/data";
import { categoryPath } from "@/lib/utils";

export const SUBCATEGORY_PER_PAGE = 13;

/** /<section>/<sub-category>, and ?page=N (served by p/[n] via the proxy rewrite). */
export function subcategoryMetadata(c: NonNullable<CategoryPage["category"]>, page: number): Metadata {
  return pageMetadata({
    title: `${c.name} की ताज़ा खबरें${page > 1 ? ` – पेज ${page}` : ""}`,
    description: pagedDescription(c.description || `${c.name} से जुड़ी सभी ताज़ा हिंदी खबरें।`, page),
    path: categoryPath(c) + (page > 1 ? `?page=${page}` : ""),
  });
}
