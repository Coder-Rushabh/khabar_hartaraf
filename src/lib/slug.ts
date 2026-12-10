// ---------------------------------------------------------------------------
// URL slugs: lowercase Roman letters/digits joined by single hyphens, no
// spaces or symbols. Hindi is transliterated. No imports, so the News Desk
// worker (scripts/desk-worker.mts, plain Node) uses this same file.
//
// TAG SLUG RULE (topic pages, /topic/<slug>):
//   1. a–z, 0–9 and single hyphens; at most 60 characters, cut at a word.
//   2. People, places, organisations and English loanwords use their
//      established English spelling: supreme-court, tamil-nadu, donald-trump,
//      bjp, trade-deal. ENGLISH_SPELLINGS below maps the common Hindi forms;
//      add a word there when the transliteration gets one wrong.
//   3. Other Hindi words are transliterated the way Hindi is spoken, without
//      the silent "a" (राजनीति → rajniti, चुनाव → chunav, नरेंद्र → narendra).
//   4. Apostrophes are dropped (women's → womens) and "&" becomes "and".
//   5. A tag names a topic (person, place, organisation, subject), never a
//      phrase or a headline: donald-trump + narendra-modi, not trump-modi-fan.
//   6. A published tag's slug changes only through Admin → Tags, which moves
//      every story to the new slug and 301-redirects the old topic page.
// Article slugs follow rules 1–4 (up to 80 characters).
// ---------------------------------------------------------------------------

export const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const TAG_SLUG_MAX = 60;

const VOWELS: Record<string, string> = {
  "अ": "a", "आ": "a", "इ": "i", "ई": "i", "उ": "u", "ऊ": "u", "ऋ": "ri",
  "ए": "e", "ऐ": "ai", "ओ": "o", "औ": "au", "ऑ": "o",
};
const MATRAS: Record<string, string> = {
  "ा": "a", "ि": "i", "ी": "i", "ु": "u", "ू": "u", "ृ": "ri",
  "े": "e", "ै": "ai", "ो": "o", "ौ": "au", "ॉ": "o", "ॅ": "e",
};
const CONSONANTS: Record<string, string> = {
  "क": "k", "ख": "kh", "ग": "g", "घ": "gh", "ङ": "n",
  "च": "ch", "छ": "chh", "ज": "j", "झ": "jh", "ञ": "n",
  "ट": "t", "ठ": "th", "ड": "d", "ढ": "dh", "ण": "n",
  "त": "t", "थ": "th", "द": "d", "ध": "dh", "न": "n",
  "प": "p", "फ": "ph", "ब": "b", "भ": "bh", "म": "m",
  "य": "y", "र": "r", "ल": "l", "ळ": "l", "व": "v",
  "श": "sh", "ष": "sh", "स": "s", "ह": "h",
};
// consonant + nukta (़)
const NUKTA: Record<string, string> = { "क": "q", "ख": "kh", "ग": "g", "ज": "z", "फ": "f", "ड": "r", "ढ": "rh", "य": "y" };
const VIRAMA = "्";
const NUKTA_SIGN = "़";
const LABIALS = new Set(["प", "फ", "ब", "भ", "म"]);
/** A conjunct ending in one of these keeps its final "a": नरेंद्र narendra, स्वास्थ्य svasthya, मंत्र mantra. */
const KEEP_FINAL_A = new Set(["र", "य", "व"]);

/**
 * Established English spellings of common Hindi words in news tags and
 * headlines (rule 2). Keys are Hindi words, values are slug parts.
 */
const ENGLISH_SPELLINGS: Record<string, string> = {
  // institutions & loanwords
  "सुप्रीम": "supreme", "कोर्ट": "court", "हाई": "high", "हाईकोर्ट": "high-court", "पुलिस": "police",
  "क्रिकेट": "cricket", "फुटबॉल": "football", "हॉकी": "hockey", "टेनिस": "tennis", "ओलंपिक": "olympics",
  "आईपीएल": "ipl", "बीसीसीआई": "bcci", "इसरो": "isro", "नासा": "nasa", "सीबीआई": "cbi", "ईडी": "ed",
  "एनआईए": "nia", "आरबीआई": "rbi", "सेबी": "sebi", "जीएसटी": "gst", "यूपीआई": "upi", "आईटी": "it",
  "एनडीए": "nda", "यूपीए": "upa", "बीजेपी": "bjp", "भाजपा": "bjp", "कांग्रेस": "congress",
  "सपा": "sp", "बसपा": "bsp", "टीएमसी": "tmc", "आरएसएस": "rss", "संसद": "parliament",
  "बजट": "budget", "टैक्स": "tax", "टैरिफ": "tariff", "ट्रेड": "trade", "डील": "deal", "इकोनॉमी": "economy",
  "इकॉनमी": "economy", "डेड": "dead", "बिल": "bill", "मेट्रो": "metro", "ट्रेन": "train", "रेलवे": "railway",
  "एयरपोर्ट": "airport", "स्टेशन": "station", "हॉस्पिटल": "hospital", "कॉलेज": "college", "स्कूल": "school",
  "यूनिवर्सिटी": "university", "ऑपरेशन": "operation", "मोबाइल": "mobile", "फोन": "phone", "फ़ोन": "phone",
  "इंटरनेट": "internet", "सोशल": "social", "मीडिया": "media", "फिल्म": "film", "बॉलीवुड": "bollywood",
  "बॉक्स": "box", "ऑफिस": "office", "स्टार": "star", "फैन": "fan", "मैच": "match", "टीम": "team",
  "कप": "cup", "वर्ल्ड": "world", "टेस्ट": "test", "शेयर": "share", "मार्केट": "market", "सेंसेक्स": "sensex",
  "निफ्टी": "nifty", "बैंक": "bank", "कंपनी": "company", "स्टार्टअप": "startup", "डिजिटल": "digital",
  "चुनाव आयोग": "election-commission", "न्यूज़": "news", "न्यूज": "news", "अपडेट": "update",
  "वायरल": "viral", "वीडियो": "video", "एआई": "ai", "सीएम": "cm", "पीएम": "pm", "डीएम": "dm",
  // people
  "ट्रंप": "trump", "ट्रम्प": "trump", "डोनाल्ड": "donald", "बाइडेन": "biden", "पुतिन": "putin",
  "ज़ेलेंस्की": "zelensky", "मोदी": "modi", "नरेंद्र": "narendra", "राहुल": "rahul", "गांधी": "gandhi",
  "योगी": "yogi", "आदित्यनाथ": "adityanath", "अखिलेश": "akhilesh", "केजरीवाल": "kejriwal",
  "ममता": "mamata", "बनर्जी": "banerjee", "नीतीश": "nitish", "तेजस्वी": "tejashwi", "शाह": "shah",
  "उद्धव": "uddhav", "ठाकरे": "thackeray", "शिंदे": "shinde", "फडणवीस": "fadnavis", "पवार": "pawar",
  "स्टालिन": "stalin", "कोहली": "kohli", "धोनी": "dhoni", "रोहित": "rohit", "शर्मा": "sharma",
  // places
  "भारत": "india", "अमेरिका": "america", "चीन": "china", "पाकिस्तान": "pakistan", "रूस": "russia",
  "यूक्रेन": "ukraine", "इज़राइल": "israel", "इजराइल": "israel", "ईरान": "iran", "जापान": "japan",
  "ब्रिटेन": "uk", "बांग्लादेश": "bangladesh", "नेपाल": "nepal", "श्रीलंका": "sri-lanka",
  "दिल्ली": "delhi", "मुंबई": "mumbai", "कोलकाता": "kolkata", "चेन्नई": "chennai", "बेंगलुरु": "bengaluru",
  "हैदराबाद": "hyderabad", "लखनऊ": "lucknow", "पटना": "patna", "जयपुर": "jaipur", "भोपाल": "bhopal",
  "पुणे": "pune", "अहमदाबाद": "ahmedabad", "वाराणसी": "varanasi", "अयोध्या": "ayodhya", "प्रयागराज": "prayagraj",
  "मदुरै": "madurai", "मद्रास": "madras", "तमिलनाडु": "tamil-nadu", "केरल": "kerala", "कर्नाटक": "karnataka",
  "महाराष्ट्र": "maharashtra", "गुजरात": "gujarat", "राजस्थान": "rajasthan", "पंजाब": "punjab",
  "हरियाणा": "haryana", "बिहार": "bihar", "झारखंड": "jharkhand", "बंगाल": "bengal", "ओडिशा": "odisha",
  "असम": "assam", "तेलंगाना": "telangana", "आंध्र": "andhra", "छत्तीसगढ़": "chhattisgarh",
  "उत्तराखंड": "uttarakhand", "हिमाचल": "himachal", "कश्मीर": "kashmir", "लद्दाख": "ladakh", "गोवा": "goa",
  "मणिपुर": "manipur", "थिरुपरनकुंद्रम": "thiruparankundram",
  // phrases and festivals
  "विश्व कप": "world-cup", "शेयर बाज़ार": "stock-market", "शेयर बाजार": "stock-market", "सिंदूर": "sindoor",
  "कार्तिगई": "karthigai", "दीपम": "deepam", "दीपथून": "deepathoon", "दिवाली": "diwali", "होली": "holi",
};

/** Dictionary keys and lookups ignore nukta and Unicode form (ज़ = ज़ = ज). */
const dictKey = (w: string) => w.normalize("NFD").replace(/़/g, "").normalize("NFC");
const SPELLINGS = new Map(Object.entries(ENGLISH_SPELLINGS).map(([k, v]) => [dictKey(k), v]));
// Multi-word entries ("चुनाव आयोग"), longest first.
const PHRASES = Object.keys(ENGLISH_SPELLINGS).filter((k) => k.includes(" ")).sort((a, b) => b.length - a.length);

type Unit =
  | { kind: "c"; ch: string; roman: string; vowel: string | null; virama: boolean; nasal: string; drop: boolean }
  | { kind: "v"; roman: string; nasal: string };

/** One Devanagari word → Roman, with Hindi schwa deletion. */
function romanWord(word: string): string {
  const known = SPELLINGS.get(dictKey(word));
  if (known) return known;

  const s = word.normalize("NFD"); // splits precomposed क़ → क + ़
  const units: Unit[] = [];
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (CONSONANTS[ch]) {
      let roman = CONSONANTS[ch];
      if (s[i + 1] === NUKTA_SIGN) {
        roman = NUKTA[ch] ?? roman;
        i++;
      }
      const u: Unit = { kind: "c", ch, roman, vowel: null, virama: false, nasal: "", drop: false };
      if (MATRAS[s[i + 1]]) u.vowel = MATRAS[s[++i]];
      else if (s[i + 1] === VIRAMA) {
        u.virama = true;
        i++;
      }
      while ("ंँः".includes(s[i + 1] ?? "x")) u.nasal += s[++i];
      units.push(u);
    } else if (VOWELS[ch]) {
      const u: Unit = { kind: "v", roman: VOWELS[ch], nasal: "" };
      while ("ंँः".includes(s[i + 1] ?? "x")) u.nasal += s[++i];
      units.push(u);
    } else if (MATRAS[ch]) units.push({ kind: "v", roman: MATRAS[ch], nasal: "" });
    else if (ch === "ं" || ch === "ँ") units.push({ kind: "v", roman: "", nasal: ch });
    else if (ch === "ः") units.push({ kind: "v", roman: "h", nasal: "" });
    else if (ch >= "०" && ch <= "९") units.push({ kind: "v", roman: String(ch.charCodeAt(0) - 0x0966), nasal: "" });
    // anything else inside a Devanagari word (stray virama, nukta, danda) is skipped
  }

  // Which consonants carry a spoken "a" (their inherent vowel)?
  const schwa = (u: Unit | undefined) => u?.kind === "c" && !u.virama && u.vowel === null && !u.drop;
  const voiced = (u: Unit | undefined) => !!u && (u.kind === "v" ? u.roman !== "" : !u.virama && (u.vowel !== null || !u.drop));
  const last = units.length - 1;
  const end = units[last];
  // Word-final "a" is silent (भारत bharat), except after a conjunct ending in र/य/व and in one-letter words.
  if (end?.kind === "c" && schwa(end) && !end.nasal && last > 0) {
    const prev = units[last - 1];
    if (!(prev.kind === "c" && prev.virama && KEEP_FINAL_A.has(end.ch))) end.drop = true;
  }
  // Medial: V C(a) C V → drop the "a" (right to left): राजनीति rajniti, कोलकाता kolkata, सरकार sarkar.
  for (let i = last - 1; i >= 1; i--) {
    const u = units[i];
    if (u.kind !== "c" || !schwa(u) || u.nasal) continue;
    const next = units[i + 1];
    if (voiced(units[i - 1]) && next.kind === "c" && voiced(next)) u.drop = true;
  }

  let out = "";
  units.forEach((u, i) => {
    out += u.roman;
    if (u.kind === "c" && !u.virama) out += u.vowel ?? (u.drop ? "" : "a");
    for (const n of u.nasal) {
      if (n === "ः") out += "h";
      else {
        const next = units[i + 1];
        out += next?.kind === "c" && LABIALS.has(next.ch) ? "m" : "n"; // मुंबई mumbai, संपर्क sampark
      }
    }
  });
  return out;
}

/** Hindi → Roman for URL slugs (भारत की राजनीति → india ki rajniti). Other text passes through. */
export function transliterate(input: string) {
  let text = input.normalize("NFC");
  for (const p of PHRASES) text = text.split(p).join(` ${ENGLISH_SPELLINGS[p]} `);
  return text.replace(/[ऀ-ॿ]+/g, (w) => romanWord(w));
}

/** Lowercase, Roman, hyphen-joined slug (see the rule at the top). Hindi input is transliterated first. */
export function slugify(input: string, maxLength = 80) {
  let slug = transliterate(input.trim())
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’‘`]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (slug.length > maxLength) slug = slug.slice(0, maxLength).replace(/-[^-]*$/, "") || slug.slice(0, maxLength);
  return slug;
}

/** Slug for a website tag (topic page). */
export const tagSlug = (name: string) => slugify(name.replace(/^#+/, ""), TAG_SLUG_MAX);
