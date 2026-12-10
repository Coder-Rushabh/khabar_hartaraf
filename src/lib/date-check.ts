/**
 * Date hygiene for news copy: relative day words ("आज", "कल", "today") and day
 * names that don't match their date ("सोमवार, 8 दिसंबर" when 8 Dec is a Tuesday).
 *
 * A story stays online for years, and desk stories are published hours after
 * they are written, so "आज" is wrong for almost every reader. Day names are
 * the classic writer (and AI) slip. Used by the News Desk worker
 * (scripts/desk-worker.mts) and by the publish step in the admin, so it has no
 * imports and no "server-only".
 */

const IST = "Asia/Kolkata";

const WEEKDAYS_HI = ["रविवार", "सोमवार", "मंगलवार", "बुधवार", "गुरुवार", "शुक्रवार", "शनिवार"];
const WEEKDAYS_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
/** Every spelling → weekday index (0 = Sunday). */
const WEEKDAY_INDEX: Record<string, number> = {
  ...Object.fromEntries(WEEKDAYS_HI.map((w, i) => [w, i])),
  ...Object.fromEntries(WEEKDAYS_EN.map((w, i) => [w.toLowerCase(), i])),
  बृहस्पतिवार: 4,
  वीरवार: 4,
  // Marathi
  मंगळवार: 2,
};

const MONTH_INDEX: Record<string, number> = {};
[
  ["जनवरी", "january", "jan"],
  ["फरवरी", "फ़रवरी", "फेब्रुवारी", "february", "feb"],
  ["मार्च", "march", "mar"],
  ["अप्रैल", "एप्रिल", "april", "apr"],
  ["मई", "मे", "may"],
  ["जून", "june", "jun"],
  ["जुलाई", "जुलै", "july", "jul"],
  ["अगस्त", "ऑगस्ट", "august", "aug"],
  ["सितंबर", "सितम्बर", "सप्टेंबर", "september", "sept", "sep"],
  ["अक्टूबर", "अक्तूबर", "ऑक्टोबर", "october", "oct"],
  ["नवंबर", "नवम्बर", "नोव्हेंबर", "november", "nov"],
  ["दिसंबर", "दिसम्बर", "डिसेंबर", "december", "dec"],
].forEach((names, m) => names.forEach((n) => (MONTH_INDEX[n] = m)));

const HINDI_MONTHS = ["जनवरी", "फरवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर"];

/** Words that only make sense on the day of writing. Longer phrases first. */
const RELATIVE = [
  "आज सुबह", "आज शाम", "आज रात", "आज दोपहर", "बीती रात", "बीते दिन", "बीते सोमवार", "कल रात", "कल सुबह", "कल शाम",
  "इस हफ्ते", "इस हफ़्ते", "इस सप्ताह", "पिछले हफ्ते", "पिछले हफ़्ते", "पिछले सप्ताह", "अगले हफ्ते", "अगले हफ़्ते", "अगले सप्ताह",
  "आज", "कल", "परसों", "उद्या", // उद्या = tomorrow (Marathi)
  "this morning", "this evening", "last night", "this week", "last week", "next week",
  "today", "tonight", "yesterday", "tomorrow",
];

const L = "\\p{L}\\p{M}"; // letters + combining marks (Devanagari vowel signs)
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const word = (alts: string[]) => new RegExp(`(?<![${L}])(?:${alts.map(esc).join("|")})(?![${L}])`, "giu");

const RELATIVE_RE = word(RELATIVE);
const WEEKDAY_RE = word(Object.keys(WEEKDAY_INDEX));
const MONTHS = Object.keys(MONTH_INDEX).sort((a, b) => b.length - a.length).map(esc).join("|");
// "8 दिसंबर", "8 दिसंबर 2026", "8 December, 2026", "December 8, 2026"
const DATE_RE = new RegExp(
  `(?<![\\d])(\\d{1,2})\\s*(${MONTHS})\\.?(?![${L}])(?:,?\\s*(\\d{4}))?|(?<![${L}])(${MONTHS})\\.?\\s+(\\d{1,2})(?!\\d)(?:,?\\s*(\\d{4}))?`,
  "giu",
);

export type DateProblem = {
  kind: "relative" | "weekday-mismatch" | "weekday-alone";
  /** The words found, as written. */
  text: string;
  /** What to do, in plain words for an editor. */
  message: string;
};

/** Year, month (0–11), day and weekday of an instant, in India time. */
export function istParts(d: Date) {
  const p = new Intl.DateTimeFormat("en-US", { timeZone: IST, year: "numeric", month: "numeric", day: "numeric", weekday: "short" })
    .formatToParts(d)
    .reduce<Record<string, string>>((a, x) => ((a[x.type] = x.value), a), {});
  return {
    year: Number(p.year),
    month: Number(p.month) - 1,
    day: Number(p.day),
    weekday: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday),
  };
}

/** Weekday (0 = Sunday) of a calendar date; independent of time zone. */
function weekdayOf(year: number, month: number, day: number) {
  return new Date(Date.UTC(year, month, day)).getUTCDay();
}

/** "गुरुवार, 10 दिसंबर 2026 (Thursday)" */
export function describeDay(d: Date) {
  const { year, month, day, weekday } = istParts(d);
  return `${WEEKDAYS_HI[weekday]}, ${day} ${HINDI_MONTHS[month]} ${year} (${WEEKDAYS_EN[weekday]})`;
}

/** The last week and the next few days with their day names, for a writer to look up instead of guess. */
export function calendarLines(now = new Date(), back = 7, ahead = 3) {
  const lines: string[] = [];
  for (let i = -back; i <= ahead; i++) {
    const d = new Date(now.getTime() + i * 86_400_000);
    lines.push(`- ${describeDay(d)}${i === 0 ? "  ← today" : ""}`);
  }
  return lines;
}

function htmlToText(html: string) {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/&[a-z]+;|&#\d+;/gi, " ")
    .replace(/\s+/g, " ");
}

/** Quoted speech may say "आज" — it was true when said. Leave it out of the check. */
function withoutQuotes(text: string) {
  return text.replace(/“[^”]{0,600}”|"[^"]{0,600}"|‘[^’]{0,600}’/g, " ");
}

/**
 * Problems in a story's text (HTML or plain). `reference` is the story's own
 * date (its publish time), used to pick the year when a date leaves it out.
 */
export function findDateProblems(content: string, reference: Date = new Date()): DateProblem[] {
  const text = withoutQuotes(htmlToText(content));
  const problems: DateProblem[] = [];
  const seen = new Set<string>();
  const add = (p: DateProblem) => {
    const key = `${p.kind}:${p.text.toLowerCase()}`;
    if (seen.has(key)) return;
    seen.add(key);
    problems.push(p);
  };

  for (const m of text.matchAll(RELATIVE_RE)) {
    add({ kind: "relative", text: m[0], message: `“${m[0]}” — write the date instead (e.g. “${describeDay(reference).split(" (")[0]} को”).` });
  }

  const dates = [...text.matchAll(DATE_RE)].map((m) => {
    const day = Number(m[1] ?? m[5]);
    const month = MONTH_INDEX[(m[2] ?? m[4]).toLowerCase()];
    const ref = istParts(reference);
    let year = Number(m[3] ?? m[6]) || ref.year;
    // No year given: the nearest one (a "28 दिसंबर" story read on 2 January means last year).
    if (!(m[3] ?? m[6])) {
      const diff = (month - ref.month) * 31 + (day - ref.day);
      if (diff > 183) year--;
      else if (diff < -183) year++;
    }
    return { start: m.index!, end: m.index! + m[0].length, day, month, year, text: m[0] };
  });

  for (const w of text.matchAll(WEEKDAY_RE)) {
    const wd = WEEKDAY_INDEX[w[0].toLowerCase()] ?? WEEKDAY_INDEX[w[0]];
    const ws = w.index!;
    const we = ws + w[0].length;
    // The date written next to this day name, in the same sentence, within a few words.
    const near = dates
      .map((d) => ({ d, gap: d.start >= we ? d.start - we : ws - d.end }))
      .filter(({ d, gap }) => gap >= 0 && gap <= 25 && !/[।.!?|]/.test(text.slice(Math.min(we, d.end), Math.max(ws, d.start))))
      .sort((a, b) => a.gap - b.gap)[0]?.d;
    if (!near) {
      add({ kind: "weekday-alone", text: w[0], message: `“${w[0]}” without a date — add the date next to it, or write the date alone.` });
      continue;
    }
    if (near.day < 1 || near.day > 31) continue;
    const actual = weekdayOf(near.year, near.month, near.day);
    if (actual !== wd) {
      add({
        kind: "weekday-mismatch",
        text: `${w[0]} / ${near.text}`,
        message: `${near.text} ${near.year} falls on a ${WEEKDAYS_EN[actual]} (${WEEKDAYS_HI[actual]}), not ${w[0]}.`,
      });
    }
  }
  return problems;
}

/** One line per problem, for editor notes and error messages. */
export function describeProblems(problems: DateProblem[]) {
  return problems.map((p) => `• ${p.message}`).join("\n");
}
