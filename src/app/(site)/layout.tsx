import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { BottomNav } from "@/components/site/BottomNav";
import { CookieConsent } from "@/components/site/CookieConsent";
import { InstallPrompt } from "@/components/site/InstallPrompt";
import { AdSenseLoader, TrackingCodes } from "@/components/site/ClientCode";
import { getSettings } from "@/lib/data";
import { ViewTransition } from "react";
import { CoverMorph } from "@/components/site/CoverMorph";
import { NavProgress } from "@/components/ui/NavProgress";
import { Toaster } from "@/components/ui/Toaster";
import { WebMcpTools } from "@/components/site/WebMcpTools";

const ADSENSE_CLIENT = "ca-pub-3308512152073182";

export default async function SiteLayout({ children }: LayoutProps<"/">) {
  const settings = await getSettings();
  return (
    <>
      {/* AdSense site ownership (React hoists <meta> into <head>). The ad script itself
          loads only after cookie consent — see AdSenseLoader. */}
      <meta name="google-adsense-account" content={ADSENSE_CLIENT} />
      <NavProgress />
      <Header />
      <main id="main" tabIndex={-1} className="mx-auto max-w-site px-4 pb-6 pt-4 outline-none sm:pt-5 lg:px-6">
        {/* Page content cross-fades on navigation ("page" class, see globals.css); the header stays still. */}
        <ViewTransition default="page">
          <div>{children}</div>
        </ViewTransition>
      </main>
      <Footer />
      <BottomNav whatsappUrl={settings.whatsapp_url} />
      <CookieConsent />
      <InstallPrompt />
      <CoverMorph />
      <Toaster />
      <WebMcpTools />
      <AdSenseLoader client={ADSENSE_CLIENT} />
      <TrackingCodes gaId={settings.ga_measurement_id} headCode={settings.head_code} />
    </>
  );
}
