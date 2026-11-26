import { TrustPageView, trustMetadata } from "@/lib/trust-pages";

export const generateMetadata = () => trustMetadata("cookie-policy");

export default function Page() {
  return <TrustPageView slug="cookie-policy" />;
}
