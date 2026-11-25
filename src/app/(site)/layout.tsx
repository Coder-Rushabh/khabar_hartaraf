import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { BottomNav } from "@/components/site/BottomNav";
import { getSettings } from "@/lib/data";

export default async function SiteLayout({ children }: LayoutProps<"/">) {
  const settings = await getSettings();
  return (
    <>
      <Header />
      <main className="mx-auto max-w-site px-4 lg:px-6 pt-5">{children}</main>
      <Footer />
      <BottomNav whatsappUrl={settings.whatsapp_url} />
    </>
  );
}
