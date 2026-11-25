import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { SITE_URL } from "@/lib/supabase/env";
import "./globals.css";

// Self-hosted Noto Devanagari (SIL OFL, see src/fonts/OFL-*.txt).
// Subset to Devanagari + Latin, variable weight 100–900, includes Marathi (MAR) letterforms.
const bodyFont = localFont({
  src: "../fonts/NotoSansDevanagari.woff2",
  variable: "--font-body",
  weight: "100 900",
  display: "swap",
  fallback: ["Nirmala UI", "Mangal", "system-ui", "sans-serif"],
});

const headlineFont = localFont({
  src: "../fonts/NotoSerifDevanagari.woff2",
  variable: "--font-serif-dev",
  weight: "100 900",
  display: "swap",
  fallback: ["Nirmala UI", "Mangal", "Georgia", "serif"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "खबर हरतरफ – Hindi News, ताज़ा खबरें, Breaking News in Hindi",
    template: "%s | खबर हरतरफ",
  },
  description:
    "खबर हरतरफ पर पढ़ें देश, दुनिया, राजनीति, खेल, मनोरंजन और बिजनेस की ताज़ा हिंदी खबरें।",
  alternates: { types: { "application/rss+xml": "/feed.xml" } },
  openGraph: { type: "website", locale: "hi_IN", siteName: "खबर हरतरफ" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#c62828" },
    { media: "(prefers-color-scheme: dark)", color: "#111111" },
  ],
};

// Applies the saved theme before first paint to avoid a light/dark flash.
const themeScript = `(function(){try{var t=localStorage.getItem('theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="hi" className={`${bodyFont.variable} ${headlineFont.variable} antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-dvh bg-page text-ink">{children}</body>
    </html>
  );
}
