"use client";

const SITE = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://example.com").replace(/^https?:\/\//, "").replace(/\/$/, "");

/** Live preview of the Google result and the WhatsApp/Facebook card. */
export function SeoPreview({ title, description, url, image }: { title: string; description: string; url: string; image: string }) {
  const t = title || "Headline";
  const d = description || "Summary line will appear here.";
  const meter = (n: number, lo: number, hi: number) =>
    n === 0 ? "text-muted" : n < lo ? "text-amber-600" : n > hi ? "text-red-600" : "text-green-600";

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div>
        <p className="mb-1 text-xs font-bold uppercase tracking-wide text-muted">Google preview</p>
        <div className="rounded-md border border-line bg-white p-3 font-[arial,sans-serif] text-[#202124]">
          <p className="truncate text-xs text-[#4d5156]">{SITE} › {url.split("/").filter(Boolean).join(" › ")}</p>
          <p className="mt-0.5 line-clamp-1 text-lg leading-snug text-[#1a0dab]">{t}</p>
          <p className="line-clamp-2 text-sm text-[#4d5156]">{d}</p>
        </div>
        <p className="mt-1 text-xs">
          <span className={meter(t.length, 30, 60)}>Title {t.length}/60</span> ·{" "}
          <span className={meter(d.length, 120, 160)}>Description {d.length}/160</span>
        </p>
      </div>
      <div>
        <p className="mb-1 text-xs font-bold uppercase tracking-wide text-muted">WhatsApp / Facebook card</p>
        <div className="overflow-hidden rounded-md border border-line bg-white text-[#202124]">
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={image} alt="" className="aspect-[1.91/1] w-full object-cover" />
          ) : (
            <div className="grid aspect-[1.91/1] place-items-center bg-zinc-100 text-xs text-zinc-500">No image</div>
          )}
          <div className="p-2">
            <p className="text-[11px] uppercase text-zinc-500">{SITE}</p>
            <p className="line-clamp-2 text-sm font-semibold">{t}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
