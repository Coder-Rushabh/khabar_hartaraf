import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { BottomNav } from "@/components/site/BottomNav";
import { CookieConsent } from "@/components/site/CookieConsent";
import { TrackingCodes } from "@/components/site/ClientCode";
import { getSettings } from "@/lib/data";

export default async function SiteLayout({ children }: LayoutProps<"/">) {
  const settings = await getSettings();
  return (
    <>
      <Header />
      <main id="main" tabIndex={-1} className="mx-auto max-w-site px-4 pb-6 pt-4 outline-none sm:pt-5 lg:px-6">{children}</main>
      <Footer />
      <BottomNav whatsappUrl={settings.whatsapp_url} />
      <CookieConsent />
      <TrackingCodes gaId={settings.ga_measurement_id} headCode={settings.head_code} />
    </>
  );
}
