import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "खबर हरतरफ – हिंदी समाचार",
    short_name: "खबर हरतरफ",
    description: "देश, दुनिया, राजनीति, खेल, मनोरंजन और बिजनेस की ताज़ा हिंदी खबरें।",
    lang: "hi",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#D7141A",
    icons: [
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/brand/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
