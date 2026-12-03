import type { Metadata, Viewport } from "next";
import { Noto_Sans_Devanagari } from "next/font/google";
import { SITE_URL } from "@/lib/supabase/env";
import { HOME_TITLE, OG_BASE, SITE_DESCRIPTION, SITE_NAME } from "@/lib/seo";
import "./globals.css";

// Site font: Noto Sans Devanagari (Hindi + Latin), SIL OFL. next/font downloads it
// at build time and serves it from our own domain: no request to Google at runtime.
// Variable font = one file per script covering every weight; the browser fetches
// the Latin file only for pages with English text (unicode-range).
const noto = Noto_Sans_Devanagari({
  subsets: ["devanagari", "latin"],
  variable: "--font-noto-devanagari",
  display: "swap",
  fallback: ["Nirmala UI", "Mangal", "system-ui", "sans-serif"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: HOME_TITLE,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  alternates: { languages: { "hi-IN": "/" }, types: { "application/rss+xml": "/feed.xml" } },
  robots: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
  openGraph: OG_BASE,
  twitter: { card: "summary_large_image" },
  // Google Search Console ownership check (renders <meta name="google-site-verification">).
  verification: { google: "TrO0QxoYxfoT4RZB1PtYgRtK3CMuntosQ_NBUkBw7eg" },
};

export const viewport: Viewport = {
  themeColor: "#D7141A",
  // Draw edge to edge on notched phones; padding comes from env(safe-area-inset-*).
  viewportFit: "cover",
};

// Applies the saved theme before first paint to avoid a light/dark flash.
// Light mode first; dark only when the reader switched it on.
// Also keeps the browser's install offer (beforeinstallprompt), which can fire
// before React starts, for the site's own install popup (InstallPrompt).
const themeScript = `(function(){try{if(localStorage.getItem('theme')==='dark')document.documentElement.classList.add('dark')}catch(e){}window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__installPrompt=e;window.dispatchEvent(new Event('install-available'))})})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="hi" className={`${noto.variable} antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-dvh bg-page text-ink">{children}</body>
    </html>
  );
}
