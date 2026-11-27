import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { NotFoundContent } from "@/components/site/NotFoundContent";

/** For URLs outside every route (e.g. /a/b/c): same friendly 404 with the site chrome. */
export default function NotFound() {
  return (
    <>
      <Header />
      <main id="main" className="mx-auto max-w-site px-4 lg:px-6">
        <NotFoundContent />
      </main>
      <Footer />
    </>
  );
}
