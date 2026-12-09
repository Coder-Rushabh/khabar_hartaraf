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

const isProd = process.env.NODE_ENV === "production";

// Applied to every response. The public site's script sources can't be pinned
// (ad networks, Google Analytics and custom head code are pasted in by admins),
// so its CSP locks down framing, plugins, <base> and form targets instead.
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  {
    key: "Content-Security-Policy",
    value: ["frame-ancestors 'self'", "base-uri 'self'", "object-src 'none'", "form-action 'self'", ...(isProd ? ["upgrade-insecure-requests"] : [])].join("; "),
  },
  ...(isProd ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }] : []),
];

// The admin panel runs only our own code: no third-party scripts, never framed, never indexed.
const adminHeaders = [
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"}`,
      "style-src 'self' 'unsafe-inline'",
      `img-src 'self' data: blob: https:${isProd ? "" : " http://127.0.0.1:* http://localhost:*"}`,
      "font-src 'self' data:",
      `connect-src 'self' https: ${isProd ? "" : "http://127.0.0.1:* http://localhost:* ws:"}`.trim(),
      // Editor previews of embeds; keep in sync with EMBED_FRAME_HOSTS in src/lib/embeds.ts.
      "frame-src https://www.youtube.com https://www.youtube-nocookie.com https://platform.twitter.com https://www.instagram.com https://www.facebook.com https://www.threads.net https://www.threads.com https://player.vimeo.com https://www.dailymotion.com",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "object-src 'none'",
      "form-action 'self'",
    ].join("; "),
  },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false, // don't advertise the framework
  productionBrowserSourceMaps: false, // never ship source maps to visitors
  async headers() {
    // Later entries override earlier ones for the same header key.
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/admin", headers: adminHeaders },
      { source: "/admin/:path*", headers: adminHeaders },
    ];
  },
  cacheComponents: true,
  // Lists, trending and ticker (src/lib/data.ts). Admin edits refresh instantly via
  // updateTag("content"); this only bounds how stale time-based data can get.
  cacheLife: {
    news: { stale: 300, revalidate: 900, expire: 86400 },
  },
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
    // Inline the (small, Tailwind) stylesheet into the HTML: removes the
    // render-blocking CSS request that delays first paint and LCP on mobile.
    inlineCss: true,
  },
};

export default nextConfig;
