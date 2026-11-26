import { TrustPageView, trustMetadata } from "@/lib/trust-pages";

export const generateMetadata = () => trustMetadata("corrections");

export default function Page() {
  return <TrustPageView slug="corrections" />;
}
