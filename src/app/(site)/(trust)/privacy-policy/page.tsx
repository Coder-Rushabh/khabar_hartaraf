import { TrustPageView, trustMetadata } from "@/lib/trust-pages";

export const generateMetadata = () => trustMetadata("privacy-policy");

export default function Page() {
  return <TrustPageView slug="privacy-policy" />;
}
