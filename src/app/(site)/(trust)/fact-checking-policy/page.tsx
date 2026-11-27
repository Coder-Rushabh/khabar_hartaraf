import { TrustPageView, trustMetadata } from "@/lib/trust-pages";

export const generateMetadata = () => trustMetadata("fact-checking-policy");

export default function Page() {
  return <TrustPageView slug="fact-checking-policy" />;
}
