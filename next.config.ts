import type { NextConfig } from "next";

const supabaseHost = (() => {
  try {
    return process.env.NEXT_PUBLIC_SUPABASE_URL
      ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname
      : undefined;
  } catch {
    return undefined;
  }
})();

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    // AVIF first (~20–30% smaller than WebP), WebP fallback for older browsers.
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      { protocol: "https", hostname: "*.supabase.co" },
      ...(supabaseHost ? [{ protocol: "https" as const, hostname: supabaseHost }] : []),
      { protocol: "https", hostname: "i.ytimg.com" },
      // demo images used by supabase/seed.sql — remove once you have real content
      { protocol: "https", hostname: "picsum.photos" },
      { protocol: "https", hostname: "fastly.picsum.photos" },
    ],
  },
  // Old URL scheme → /<category>. Old /news/<post> links are redirected by the
  // article page itself, since the target needs the post's category.
  async redirects() {
    return [
      { source: "/category/:slug", destination: "/:slug", permanent: true },
      { source: "/tag/:tag", destination: "/topic/:tag", permanent: true },
      { source: "/videos", destination: "/video", permanent: true },
      { source: "/info/:page", destination: "/:page", permanent: true },
    ];
  },
  experimental: {
    serverActions: { bodySizeLimit: "4mb" },
  },
};

export default nextConfig;
