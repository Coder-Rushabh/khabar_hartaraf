import { TrustPageView, trustMetadata } from "@/lib/trust-pages";

export const generateMetadata = () => trustMetadata("about");

export default function Page() {
  return <TrustPageView slug="about" />;
}
