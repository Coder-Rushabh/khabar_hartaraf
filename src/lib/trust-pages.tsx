import type { Metadata } from "next";
import { getPage, getSettings } from "./data";
import { SITE_URL } from "./supabase/env";
import { applyLinkPolicy } from "./links";
import type { SiteSettings } from "./types";
import { formatDate } from "./utils";
import { ContactForm } from "@/components/site/ContactForm";

/**
 * Trust pages (/about, /contact, …). The text here is starter content used until
 * an editor saves the page in Admin → Pages, which then takes over.
 */
type TrustPage = { title: string; description: string; body: (s: SiteSettings) => string[] };

const contactLines = (s: SiteSettings) =>
  [
    s.org_legal_name && `प्रकाशक: ${s.org_legal_name}`,
    s.org_address && `पता: ${s.org_address}`,
    s.org_phone && `फ़ोन: ${s.org_phone}`,
    s.contact_email ? `ईमेल: ${s.contact_email}` : "ईमेल: (Admin → Site settings → Contact email में जोड़ें)",
  ].filter(Boolean) as string[];

export const TRUST_PAGES: Record<string, TrustPage> = {
  about: {
    title: "हमारे बारे में",
    description: "खबर हरतरफ कौन है, हमारा मिशन और हमारी टीम।",
    body: (s) => [
      `${s.site_name} एक स्वतंत्र हिंदी डिजिटल समाचार मंच है। हमारा लक्ष्य देश-दुनिया की हर ज़रूरी खबर सरल भाषा में, तेज़ी से और सटीकता के साथ आप तक पहुँचाना है।`,
      "हमारी संपादकीय टीम खबरों की पुष्टि के बाद ही उन्हें प्रकाशित करती है। किसी भी त्रुटि की जानकारी मिलने पर हम उसे तुरंत सुधारते हैं।",
      s.org_founded ? `स्थापना: ${s.org_founded}` : "स्थापना वर्ष: (Admin → Site settings में जोड़ें)",
      "हमारी टीम और लेखकों के बारे में जानने के लिए किसी भी खबर पर लेखक के नाम पर क्लिक करें।",
      ...contactLines(s),
    ],
  },
  contact: {
    title: "संपर्क करें",
    description: "खबर भेजने, सुझाव या शिकायत के लिए हमसे संपर्क करें।",
    body: (s) => [`${s.site_name} से जुड़ने, खबर भेजने या किसी सुझाव के लिए हमें लिखें।`, ...contactLines(s)],
  },
  "editorial-policy": {
    title: "संपादकीय नीति",
    description: "हम खबरें कैसे चुनते, जाँचते और प्रकाशित करते हैं।",
    body: (s) => [
      `${s.site_name} निष्पक्षता, सटीकता और पारदर्शिता को सर्वोपरि मानता है। हर खबर कम से कम एक विश्वसनीय स्रोत से पुष्टि के बाद ही प्रकाशित की जाती है।`,
      "राय (ओपिनियन) लेख स्पष्ट रूप से चिह्नित किए जाते हैं और वे लेखक के निजी विचार होते हैं। प्रायोजित सामग्री को हमेशा “प्रायोजित” के रूप में दिखाया जाता है।",
      "हम पीड़ितों की निजता का सम्मान करते हैं और नाबालिगों व यौन हिंसा पीड़ितों की पहचान उजागर नहीं करते।",
    ],
  },
  "fact-checking-policy": {
    title: "फ़ैक्ट-चेक और AI उपयोग नीति",
    description: "हम तथ्यों की जाँच कैसे करते हैं और AI टूल्स का उपयोग कैसे करते हैं।",
    body: () => [
      "हर दावे को प्रकाशित करने से पहले हम मूल स्रोत—सरकारी दस्तावेज़, आधिकारिक बयान, अदालती रिकॉर्ड या प्रत्यक्ष गवाह—से जाँचते हैं।",
      "सोशल मीडिया से ली गई तस्वीरों और वीडियो की प्रामाणिकता रिवर्स-इमेज सर्च और मूल स्रोत से पुष्टि करके जाँची जाती है।",
      "जहाँ तथ्य अभी स्पष्ट नहीं हैं, वहाँ हम यह साफ़ लिखते हैं कि जानकारी की पुष्टि होनी बाकी है।",
      "AI का उपयोग: हम अनुवाद, वर्तनी जाँच या शीर्षक सुझाव जैसे कामों में AI टूल्स की मदद ले सकते हैं, लेकिन हर खबर एक इंसान संपादक द्वारा लिखी, जाँची और स्वीकृत की जाती है। AI से बनी तस्वीरों को हमेशा “AI से बनी तस्वीर” के रूप में चिह्नित किया जाता है।",
    ],
  },
  corrections: {
    title: "सुधार नीति",
    description: "गलती मिलने पर हम उसे कैसे सुधारते हैं।",
    body: (s) => [
      "गलती होने पर हम उसे जल्द से जल्द सुधारते हैं और लेख पर “सुधार:” नोट के साथ बताते हैं कि क्या बदला गया।",
      "किसी खबर में तथ्यात्मक त्रुटि दिखे तो हमें लिखें।",
      ...contactLines(s),
    ],
  },
  ownership: {
    title: "स्वामित्व और फ़ंडिंग",
    description: "खबर हरतरफ का मालिक कौन है और इसका खर्च कैसे चलता है।",
    body: (s) => [
      s.org_legal_name
        ? `${s.site_name} का प्रकाशन ${s.org_legal_name} द्वारा किया जाता है।`
        : `${s.site_name} के प्रकाशक का नाम: (Admin → Site settings → Legal name में जोड़ें)`,
      "हमारी आय का मुख्य स्रोत डिजिटल विज्ञापन है। विज्ञापनदाताओं का हमारी संपादकीय सामग्री पर कोई नियंत्रण नहीं होता।",
    ],
  },
  "privacy-policy": {
    title: "प्राइवेसी पॉलिसी",
    description: "हम कौन-सी जानकारी लेते हैं और उसका उपयोग कैसे करते हैं।",
    body: (s) => [
      `${s.site_name} आपकी निजता का सम्मान करता है। हम साइट के उपयोग को समझने के लिए सीमित तकनीकी जानकारी (जैसे ब्राउज़र प्रकार, पढ़ी गई खबरें) एकत्र कर सकते हैं।`,
      "हम आपकी व्यक्तिगत जानकारी किसी तीसरे पक्ष को नहीं बेचते। विज्ञापन व एनालिटिक्स कुकीज़ केवल आपकी सहमति के बाद लोड होती हैं।",
      "संपर्क फ़ॉर्म से भेजी गई जानकारी (नाम, ईमेल, फ़ोन, संदेश) केवल आपके संदेश का जवाब देने के लिए रखी जाती है।",
      "अपना डेटा देखने, सुधारने या हटाने का अनुरोध करने के लिए हमें लिखें; हम उचित समय-सीमा में जवाब देंगे।",
      ...contactLines(s),
    ],
  },
  "cookie-policy": {
    title: "कुकी नीति",
    description: "हम कुकीज़ का उपयोग कैसे करते हैं।",
    body: () => [
      "ज़रूरी कुकीज़/स्टोरेज: आपकी पसंद (जैसे डार्क मोड और कुकी सहमति) याद रखने के लिए। इन्हें बंद नहीं किया जा सकता।",
      "एनालिटिक्स व विज्ञापन कुकीज़: केवल तभी लोड होती हैं जब आप कुकी बैनर में “ठीक है” चुनते हैं।",
      "अपनी पसंद बदलने के लिए ब्राउज़र में इस साइट का डेटा साफ़ करें; अगली बार बैनर फिर दिखेगा।",
    ],
  },
  "copyright-policy": {
    title: "कॉपीराइट और तस्वीर क्रेडिट नीति",
    description: "हम किन तस्वीरों का उपयोग करते हैं और उन्हें श्रेय कैसे देते हैं।",
    body: (s) => [
      "हम केवल वही तस्वीरें और वीडियो इस्तेमाल करते हैं जो हमारी अपनी हैं, जिनका लाइसेंस हमारे पास है, या जो उपयोग के लिए मुफ़्त हैं।",
      "हर तस्वीर के साथ उसका क्रेडिट (फ़ोटोग्राफ़र, एजेंसी या स्रोत) दिया जाता है।",
      `अगर आपको लगता है कि हमने आपकी सामग्री बिना अनुमति इस्तेमाल की है, तो हमें लिखें; जाँच के बाद हम उसे हटा देंगे या उचित श्रेय देंगे।`,
      ...contactLines(s),
    ],
  },
  grievance: {
    title: "शिकायत निवारण",
    description: "शिकायत अधिकारी और पंजीकरण की जानकारी।",
    body: (s) => [
      "किसी भी सामग्री से जुड़ी शिकायत के लिए नीचे दिए गए शिकायत अधिकारी से संपर्क करें, या संपर्क पेज पर “शिकायत” विषय चुनकर फ़ॉर्म भेजें।",
      s.grievance_officer ? `शिकायत अधिकारी: ${s.grievance_officer}` : "शिकायत अधिकारी: (Admin → Site settings में जोड़ें)",
      s.grievance_email ? `ईमेल: ${s.grievance_email}` : "शिकायत ईमेल: (Admin → Site settings में जोड़ें)",
      s.registration_details ? `पंजीकरण: ${s.registration_details}` : "पंजीकरण विवरण: (लागू हो तो Admin → Site settings में जोड़ें)",
      "हम शिकायत मिलने की पुष्टि करेंगे और नियमों के अनुसार तय समय-सीमा में उसका निपटारा करेंगे।",
    ],
  },
  terms: {
    title: "नियम और शर्तें",
    description: "इस वेबसाइट के उपयोग की शर्तें।",
    body: (s) => [
      `${s.site_name} की सामग्री कॉपीराइट द्वारा सुरक्षित है। बिना अनुमति पूरी खबर की नकल या पुनर्प्रकाशन न करें; उचित श्रेय और लिंक के साथ अंश साझा किए जा सकते हैं।`,
      "इस वेबसाइट का उपयोग करके आप इन शर्तों से सहमत होते हैं।",
    ],
  },
  disclaimer: {
    title: "अस्वीकरण",
    description: "वेबसाइट पर दी गई जानकारी से जुड़ा अस्वीकरण।",
    body: (s) => [
      `${s.site_name} पर प्रकाशित जानकारी केवल सामान्य सूचना के उद्देश्य से है। हम सटीकता का पूरा प्रयास करते हैं, फिर भी किसी त्रुटि के लिए उत्तरदायी नहीं हैं।`,
      "लेखों में व्यक्त विचार लेखकों के निजी विचार हैं।",
    ],
  },
  advertise: {
    title: "विज्ञापन दें",
    description: "खबर हरतरफ पर विज्ञापन और ब्रांड साझेदारी।",
    body: (s) => [`${s.site_name} पर डिस्प्ले विज्ञापन, प्रायोजित लेख और ब्रांड साझेदारी के लिए हमसे संपर्क करें।`, ...contactLines(s)],
  },
  careers: {
    title: "करियर",
    description: "खबर हरतरफ की टीम से जुड़ें।",
    body: (s) => [
      `${s.site_name} में रिपोर्टर, कॉपी एडिटर और वीडियो प्रोड्यूसर के लिए अवसर समय-समय पर खुलते हैं।`,
      "अपना सीवी और काम के नमूने भेजें।",
      ...contactLines(s),
    ],
  },
};

const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Default page HTML (used to pre-fill the admin editor too). */
export function defaultPageHtml(slug: string, s: SiteSettings) {
  const p = TRUST_PAGES[slug];
  return p ? p.body(s).map((t) => `<p>${esc(t)}</p>`).join("") : "";
}

export async function trustMetadata(slug: string): Promise<Metadata> {
  const saved = await getPage(slug);
  const p = TRUST_PAGES[slug];
  return {
    title: saved?.title ?? p.title,
    description: saved?.seo_description ?? p.description,
    alternates: { canonical: `/${slug}` },
  };
}

/** Renders a trust page or a custom page: saved content from Admin → Pages wins over the default. */
export async function TrustPageView({ slug }: { slug: string }) {
  const [saved, settings] = await Promise.all([getPage(slug), getSettings()]);
  const fallback = TRUST_PAGES[slug];
  const title = saved?.title ?? fallback?.title ?? slug;
  const html = saved?.body || defaultPageHtml(slug, settings);
  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "होम", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: title, item: `${SITE_URL}/${slug}` },
    ],
  };
  return (
    <article className="mx-auto max-w-3xl sm:rounded-lg sm:bg-surface sm:p-10 sm:shadow-sm">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb).replace(/</g, "\\u003c") }} />
      <h1 className="text-3xl font-extrabold">{title}</h1>
      <div className="article-body mt-6" dangerouslySetInnerHTML={{ __html: applyLinkPolicy(html) }} />
      {slug === "contact" && <ContactForm />}
      {saved && <p className="mt-8 text-xs text-muted">अंतिम अपडेट: {formatDate(saved.updated_at)}</p>}
    </article>
  );
}
