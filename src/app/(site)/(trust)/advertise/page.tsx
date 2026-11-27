import { TrustPageView, trustMetadata } from "@/lib/trust-pages";

export const generateMetadata = () => trustMetadata("advertise");

export default function Page() {
  return <TrustPageView slug="advertise" />;
}
