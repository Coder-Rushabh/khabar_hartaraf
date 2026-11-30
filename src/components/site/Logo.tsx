import Image from "next/image";
import { cn } from "@/lib/utils";

/** Source size of public/brand/logo*.png (2x of the largest display height). */
const W = 748;
const H = 176;

/**
 * Banner wordmark "खबर हरतरफ".
 *  - tone="auto":  black-text version on light theme, white-text version in dark mode
 *  - tone="light": always the white-text version (for dark surfaces like the footer)
 */
export function Logo({
  className,
  priority,
  tone = "auto",
  alt = "खबर हरतरफ",
}: {
  className?: string;
  priority?: boolean;
  tone?: "auto" | "light";
  alt?: string;
}) {
  const img = "h-full w-auto";
  if (tone === "light") {
    return (
      <span className={cn("inline-block", className)}>
        <Image src="/brand/logo-dark.png" alt={alt} width={W} height={H} loading={priority ? "eager" : undefined} className={img} />
      </span>
    );
  }
  return (
    <span className={cn("inline-block", className)}>
      <Image src="/brand/logo.png" alt={alt} width={W} height={H} loading={priority ? "eager" : undefined} className={cn(img, "dark:hidden")} />
      {/* Dark variant stays lazy: it's hidden in light mode, so don't preload it. */}
      <Image src="/brand/logo-dark.png" alt={alt} width={W} height={H} className={cn(img, "hidden dark:block")} />
    </span>
  );
}

/** Square "ख़ह" monogram (app icon style). */
export function Monogram({ className, size = 40 }: { className?: string; size?: number }) {
  return <Image src="/brand/monogram.png" alt="" width={size} height={size} className={className} />;
}
