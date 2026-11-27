import { TrustPageView, trustMetadata } from "@/lib/trust-pages";

export const generateMetadata = () => trustMetadata("ownership");

export default function Page() {
  return <TrustPageView slug="ownership" />;
}
