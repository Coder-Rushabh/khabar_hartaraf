import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · Admin · Khabar Hartaraf" },
  robots: { index: false, follow: false },
};

export default function AdminRootLayout({ children }: LayoutProps<"/admin">) {
  // The public site is Hindi; the admin panel is English.
  return (
    <div lang="en" className="min-h-dvh bg-page">
      {children}
    </div>
  );
}
