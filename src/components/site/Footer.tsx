import Link from "next/link";
import { getCategories, getSettings } from "@/lib/data";
import { SocialLinks } from "./SocialLinks";
import { categoryPath } from "@/lib/utils";

export async function Footer() {
  const [settings, categories] = await Promise.all([getSettings(), getCategories()]);
  return (
    <footer className="mt-12 bg-[#151515] pb-20 text-white/80 md:pb-0">
      <div className="mx-auto grid max-w-site gap-10 px-4 lg:px-6 py-12 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <p className="text-3xl font-extrabold text-white">{settings.site_name}</p>
          {settings.about && <p className="mt-3 max-w-md text-sm leading-relaxed">{settings.about}</p>}
          <SocialLinks settings={settings} className="mt-5 text-white" />
          {settings.whatsapp_url && (
            <a
              href={settings.whatsapp_url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-block rounded-full bg-[#25d366] px-5 py-2 text-sm font-bold text-white"
            >
              WhatsApp चैनल से जुड़ें
            </a>
          )}
        </div>
        <div>
          <p className="mb-3 font-bold text-white">श्रेणियाँ</p>
          <ul className="grid grid-cols-2 gap-y-2 text-sm">
            {categories.map((c) => (
              <li key={c.id}>
                <Link href={categoryPath(c.slug)} className="hover:text-white">{c.name}</Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="mb-3 font-bold text-white">जानकारी</p>
          <ul className="space-y-2 text-sm">
            <li><Link href="/info/about" className="hover:text-white">हमारे बारे में</Link></li>
            <li><Link href="/info/contact" className="hover:text-white">संपर्क करें</Link></li>
            <li><Link href="/info/privacy-policy" className="hover:text-white">प्राइवेसी पॉलिसी</Link></li>
            <li><Link href="/info/disclaimer" className="hover:text-white">अस्वीकरण</Link></li>
            <li><a href="/feed.xml" className="hover:text-white">RSS फ़ीड</a></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 py-4 text-center text-xs text-white/60">
        © {settings.site_name}. सर्वाधिकार सुरक्षित।
      </div>
    </footer>
  );
}
