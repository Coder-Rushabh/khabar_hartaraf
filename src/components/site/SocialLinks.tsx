import type { SiteSettings } from "@/lib/types";
import { cn } from "@/lib/utils";
import { FacebookIcon, InstagramIcon, TelegramIcon, WhatsappIcon, XIcon, YoutubeIcon } from "./icons";

export function SocialLinks({ settings, className }: { settings: SiteSettings; className?: string }) {
  const links = [
    { href: settings.facebook_url, label: "Facebook", Icon: FacebookIcon },
    { href: settings.instagram_url, label: "Instagram", Icon: InstagramIcon },
    { href: settings.twitter_url, label: "X (Twitter)", Icon: XIcon },
    { href: settings.youtube_url, label: "YouTube", Icon: YoutubeIcon },
    { href: settings.whatsapp_url, label: "WhatsApp", Icon: WhatsappIcon },
    { href: settings.telegram_url, label: "Telegram", Icon: TelegramIcon },
  ].filter((l) => l.href);

  if (links.length === 0) return null;
  return (
    <ul className={cn("flex items-center gap-3", className)}>
      {links.map(({ href, label, Icon }) => (
        <li key={label}>
          <a href={href!} target="_blank" rel="noopener noreferrer" aria-label={label} className="hit-slop block opacity-85 transition [--slop:6px] hover:opacity-100">
            <Icon />
          </a>
        </li>
      ))}
    </ul>
  );
}
