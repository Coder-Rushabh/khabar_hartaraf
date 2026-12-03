/**
 * Phonetic English → Hindi (Devanagari) typing, used by the admin editor's
 * "हिंदी" mode. Runs entirely in the browser (nothing is sent anywhere).
 *
 * Type a word the way it sounds, press space / punctuation, and it becomes
 * Devanagari:  bharat → भारत, sarkar → सरकार, pradhanmantri → प्रधानमंत्री.
 * For exact spellings use the long forms:
 *   aa ा  ii/ee ी  uu/oo ू  e े  ai ै  o ो  au ौ   M ं  ~ ँ  H ः
 *   T ट  Th ठ  D ड  Dh ढ  N ण  Sh ष  R ड़  Rh ढ़  f फ़  z ज़  q क़  x क्ष  gy ज्ञ
 * A few very common words come from a small dictionary (COMMON) because the
 * rules alone would spell them differently.
 */

const VOWELS: [string, string, string][] = [
  // latin, independent, matra
  ["aa", "आ", "ा"], ["A", "आ", "ा"],
  ["ai", "ऐ", "ै"], ["ei", "ए", "े"], ["au", "औ", "ौ"], ["ou", "औ", "ौ"],
  ["ii", "ई", "ी"], ["ee", "ई", "ी"], ["I", "ई", "ी"],
  ["uu", "ऊ", "ू"], ["oo", "ऊ", "ू"], ["U", "ऊ", "ू"],
  ["Ri", "ऋ", "ृ"],
  ["a", "अ", ""], ["i", "इ", "ि"], ["u", "उ", "ु"], ["e", "ए", "े"], ["o", "ओ", "ो"],
];

const CONSONANTS: [string, string][] = [
  ["chh", "छ"], ["shr", "श्र"], ["ksh", "क्ष"],
  ["kh", "ख"], ["gh", "घ"], ["ch", "च"], ["jh", "झ"], ["Th", "ठ"], ["Dh", "ढ"], ["Rh", "ढ़"],
  ["th", "थ"], ["dh", "ध"], ["ph", "फ"], ["bh", "भ"], ["sh", "श"], ["Sh", "ष"], ["gy", "ज्ञ"],
  ["k", "क"], ["g", "ग"], ["c", "क"], ["j", "ज"], ["T", "ट"], ["D", "ड"], ["N", "ण"], ["R", "ड़"],
  ["t", "त"], ["d", "द"], ["n", "न"], ["p", "प"], ["f", "फ़"], ["b", "ब"], ["m", "म"],
  ["y", "य"], ["r", "र"], ["l", "ल"], ["v", "व"], ["w", "व"], ["s", "स"], ["h", "ह"],
  ["q", "क़"], ["z", "ज़"], ["x", "क्ष"],
];

const SIGNS: [string, string][] = [["M", "ं"], ["~", "ँ"], ["H", "ः"]];

const HALANT = "्";

/** Very common words whose usual spelling the rules can't guess. */
const COMMON: Record<string, string> = {
  hai: "है", hain: "हैं", ka: "का", ki: "की", ke: "के", ko: "को", se: "से", me: "में", mein: "में",
  aur: "और", ya: "या", bhi: "भी", nahi: "नहीं", nahin: "नहीं", kya: "क्या", kyon: "क्यों", kyun: "क्यों",
  yah: "यह", yeh: "यह", ye: "ये", vah: "वह", woh: "वह", wo: "वो", ek: "एक", par: "पर", tak: "तक",
  liye: "लिए", diya: "दिया", kiya: "किया", gaya: "गया", gayi: "गई", gai: "गई", tha: "था", thi: "थी", the: "थे",
  hoga: "होगा", hogi: "होगी", raha: "रहा", rahi: "रही", rahe: "रहे", ab: "अब", jab: "जब", tab: "तब",
  main: "मैं", hum: "हम", aap: "आप", unhone: "उन्होंने", unhonne: "उन्होंने", isliye: "इसलिए",
  bharat: "भारत", sarkar: "सरकार", desh: "देश", rajya: "राज्य", pradesh: "प्रदेश", mantri: "मंत्री",
  pradhanmantri: "प्रधानमंत्री", mukhyamantri: "मुख्यमंत्री", rashtrapati: "राष्ट्रपति", chunav: "चुनाव",
  khabar: "खबर", samachar: "समाचार", police: "पुलिस", court: "कोर्ट", congress: "कांग्रेस", bjp: "भाजपा",
  delhi: "दिल्ली", dilli: "दिल्ली", mumbai: "मुंबई", hindi: "हिंदी", hindu: "हिंदू", log: "लोग", logon: "लोगों",
  ji: "जी", kahin: "कहीं", yahin: "यहीं", vahin: "वहीं", wahin: "वहीं", kabhi: "कभी", sabhi: "सभी", saal: "साल", din: "दिन", lekin: "लेकिन", kaha: "कहा", kahan: "कहां", yahan: "यहां", vahan: "वहां", wahan: "वहां",
};

function matchFrom<T extends [string, ...string[]]>(table: T[], word: string, i: number): T | null {
  for (const row of table) if (word.startsWith(row[0], i)) return row;
  return null;
}

/** Transliterate one Latin word to Devanagari. Non-letters pass through. */
export function toHindi(input: string): string {
  if (!/^[A-Za-z~]+$/.test(input)) return input;
  // Capitals mean retroflex letters (T ट, D ड, N ण…), except a capitalised first
  // letter (sentence start) or ALL CAPS, which are just English habits.
  const word = /^[A-Z]?[a-z~]*$/.test(input) || input === input.toUpperCase() ? input.toLowerCase() : input;
  const common = COMMON[word.toLowerCase()];
  if (common && word === word.toLowerCase()) return common;

  let out = "";
  let i = 0;
  let afterConsonant = false;
  while (i < word.length) {
    const sign = matchFrom(SIGNS, word, i);
    if (sign && out) {
      out += sign[1];
      i += 1;
      afterConsonant = false;
      continue;
    }
    const v = matchFrom(VOWELS, word, i);
    if (v) {
      const [lat, indep, matra] = v;
      const end = i + lat.length === word.length;
      // Word-final short a / i after a consonant: Hindi usually writes the long vowel (kya → क्या, ki → की).
      let m = matra;
      // …but not after an r-conjunct: kshetra → क्षेत्र, mantra → मंत्र.
      if (end && afterConsonant && lat === "a" && i > 1 && !out.endsWith(HALANT + "र")) m = "ा";
      if (end && afterConsonant && lat === "i" && i > 1) m = "ी";
      out += afterConsonant ? m : indep;
      i += lat.length;
      afterConsonant = false;
      continue;
    }
    const c = matchFrom(CONSONANTS, word, i);
    if (c) {
      const [lat, deva] = c;
      const next = word.slice(i + lat.length);
      const nextIsConsonant = !!next && !matchFrom(VOWELS, word, i + lat.length) && !matchFrom(SIGNS, word, i + lat.length);
      // n before most consonants → anusvara (hindi → हिंदी), m before p/b → anusvara (champa → चंपा).
      if (
        out &&
        ((lat === "n" && nextIsConsonant && !/^[nyrvwh]/i.test(next)) || (lat === "m" && /^(p|b)/.test(next)))
      ) {
        out += "ं";
        i += 1;
        afterConsonant = false;
        continue;
      }
      // Nasal word endings: main → मैं, hain → हैं, logon → लोगों, hoon → हूँ.
      if (lat === "n" && !next && i > 1 && !afterConsonant) {
        const before = word.slice(0, i).toLowerCase();
        if (/(oo|uu)$/.test(before)) {
          out += "ँ";
          i += 1;
          continue;
        }
        if (/(ai|ei|e|o)$/.test(before) && !/(au|ou)$/.test(before)) {
          out += "ं";
          i += 1;
          continue;
        }
      }
      if (afterConsonant) out += HALANT;
      out += deva;
      i += lat.length;
      afterConsonant = true;
      continue;
    }
    // Unknown character: keep it.
    out += word[i];
    i += 1;
    afterConsonant = false;
  }
  return out;
}
