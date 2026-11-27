import { TrustPageView, trustMetadata } from "@/lib/trust-pages";

export const generateMetadata = () => trustMetadata("disclaimer");

export default function Page() {
  return <TrustPageView slug="disclaimer" />;
}
