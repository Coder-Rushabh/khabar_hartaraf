import { TrustPageView, trustMetadata } from "@/lib/trust-pages";

export const generateMetadata = () => trustMetadata("copyright-policy");

export default function Page() {
  return <TrustPageView slug="copyright-policy" />;
}
