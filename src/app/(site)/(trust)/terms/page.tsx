import { TrustPageView, trustMetadata } from "@/lib/trust-pages";

export const generateMetadata = () => trustMetadata("terms");

export default function Page() {
  return <TrustPageView slug="terms" />;
}
