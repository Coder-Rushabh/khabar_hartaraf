import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { default: "एडमिन पैनल", template: "%s · एडमिन" },
  robots: { index: false, follow: false },
};

export default function AdminRootLayout({ children }: LayoutProps<"/admin">) {
  return <div className="min-h-dvh bg-page">{children}</div>;
}
