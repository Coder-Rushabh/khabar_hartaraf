import { LatestListing, latestMetadata } from "./listing";

// Fully prerendered: never reads the request. ?page=N is rewritten to ./p/[n] by src/proxy.ts.
export const instant = false;
export const ensureStatic = "navigation";

export const metadata = latestMetadata(1);

export default function LatestPage() {
  return <LatestListing page={1} />;
}
