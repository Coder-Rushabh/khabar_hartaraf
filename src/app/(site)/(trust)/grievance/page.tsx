import { TrustPageView, trustMetadata } from "@/lib/trust-pages";

export const generateMetadata = () => trustMetadata("grievance");

export default function Page() {
  return <TrustPageView slug="grievance" />;
}
