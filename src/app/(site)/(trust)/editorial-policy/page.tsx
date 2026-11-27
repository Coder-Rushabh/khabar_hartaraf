import { TrustPageView, trustMetadata } from "@/lib/trust-pages";

export const generateMetadata = () => trustMetadata("editorial-policy");

export default function Page() {
  return <TrustPageView slug="editorial-policy" />;
}
