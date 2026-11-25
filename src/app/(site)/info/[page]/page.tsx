import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getSettings } from "@/lib/data";

const PAGES: Record<string, { title: string; body: (site: string, email: string | null) => string[] }> = {
  about: {
    title: "हमारे बारे में",
    body: (site) => [
      `${site} एक स्वतंत्र हिंदी डिजिटल समाचार मंच है। हमारा लक्ष्य देश-दुनिया की हर ज़रूरी खबर सरल भाषा में, तेज़ी से और सटीकता के साथ आप तक पहुँचाना है।`,
      "हमारी संपादकीय टीम खबरों की पुष्टि के बाद ही उन्हें प्रकाशित करती है। किसी भी त्रुटि की जानकारी मिलने पर हम उसे तुरंत सुधारते हैं।",
    ],
  },
  contact: {
    title: "संपर्क करें",
    body: (site, email) => [
      `${site} से जुड़ने, खबर भेजने या किसी सुझाव के लिए हमें लिखें।`,
      email ? `ईमेल: ${email}` : "ईमेल पता जल्द ही उपलब्ध होगा। (एडमिन पैनल → सेटिंग्स में जोड़ें)",
    ],
  },
  "privacy-policy": {
    title: "प्राइवेसी पॉलिसी",
    body: (site) => [
      `${site} आपकी निजता का सम्मान करता है। हम साइट के उपयोग को समझने के लिए सीमित तकनीकी जानकारी (जैसे ब्राउज़र प्रकार, पढ़ी गई खबरें) एकत्र कर सकते हैं।`,
      "हम आपकी व्यक्तिगत जानकारी किसी तीसरे पक्ष को नहीं बेचते। विज्ञापन सहयोगी कुकीज़ का उपयोग कर सकते हैं, जिन्हें आप अपने ब्राउज़र सेटिंग्स से नियंत्रित कर सकते हैं।",
    ],
  },
  disclaimer: {
    title: "अस्वीकरण",
    body: (site) => [
      `${site} पर प्रकाशित जानकारी केवल सामान्य सूचना के उद्देश्य से है। हम सटीकता का पूरा प्रयास करते हैं, फिर भी किसी त्रुटि के लिए उत्तरदायी नहीं हैं।`,
      "लेखों में व्यक्त विचार लेखकों के निजी विचार हैं।",
    ],
  },
};

export function generateStaticParams() {
  return Object.keys(PAGES).map((page) => ({ page }));
}

export async function generateMetadata({ params }: PageProps<"/info/[page]">): Promise<Metadata> {
  const page = PAGES[(await params).page];
  return page ? { title: page.title } : {};
}

export default function InfoPage({ params }: PageProps<"/info/[page]">) {
  return (
    <Suspense fallback={<div className="mx-auto h-64 max-w-3xl animate-pulse rounded-lg bg-surface" />}>
      <InfoContent params={params} />
    </Suspense>
  );
}

async function InfoContent({ params }: { params: Promise<{ page: string }> }) {
  const page = PAGES[(await params).page];
  if (!page) notFound();
  const settings = await getSettings();
  return (
    <article className="mx-auto max-w-3xl rounded-lg bg-surface p-6 shadow-sm sm:p-10">
      <h1 className="text-3xl font-extrabold">{page.title}</h1>
      <div className="article-body mt-6">
        {page.body(settings.site_name, settings.contact_email).map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>
    </article>
  );
}
