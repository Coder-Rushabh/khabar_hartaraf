import { TrustPageView, trustMetadata } from "@/lib/trust-pages";

export const generateMetadata = () => trustMetadata("careers");

export default function Page() {
  return <TrustPageView slug="careers" />;
}
