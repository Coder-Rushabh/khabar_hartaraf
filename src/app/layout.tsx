import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { SITE_URL } from "@/lib/supabase/env";
import { HOME_TITLE, OG_BASE, SITE_DESCRIPTION, SITE_NAME } from "@/lib/seo";
import "./globals.css";

// Brand font: Poppins (Devanagari + Latin), self-hosted. SIL OFL — see src/fonts/OFL-Poppins.txt.
// Subset to Devanagari + Latin + ₹, WOFF2. Weights 400–800; browsers fetch only what a page uses.
const poppins = localFont({
  src: [
    { path: "../fonts/Poppins-Regular.woff2", weight: "400", style: "normal" },
    { path: "../fonts/Poppins-Medium.woff2", weight: "500", style: "normal" },
    { path: "../fonts/Poppins-SemiBold.woff2", weight: "600", style: "normal" },
    { path: "../fonts/Poppins-Bold.woff2", weight: "700", style: "normal" },
    { path: "../fonts/Poppins-ExtraBold.woff2", weight: "800", style: "normal" },
  ],
  variable: "--font-poppins",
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
    <html lang="hi" className={`${poppins.variable} antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-dvh bg-page text-ink">{children}</body>
    </html>
  );
}
