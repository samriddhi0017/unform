/**
 * Text normalization for Hindi / English / Hinglish transcripts.
 * Converts Devanagari digits, maps common Devanagari words to canonical
 * romanized tokens and folds Hinglish spelling variants, WITHOUT touching
 * product names (matching against the catalog happens on the folded text,
 * while the original transcript is kept for display).
 */

const DEVANAGARI_DIGITS = "०१२३४५६७८९";

/** Devanagari word -> canonical romanized token(s). Keys are nukta-stripped. */
const DEVANAGARI_LEXICON: Record<string, string> = {
  मुझे: "mujhe", मुझको: "mujhe", हमें: "mujhe", मैं: "main", मेरा: "mera", मेरे: "mera",
  फोन: "phone", फोनों: "phones", फोन्स: "phones", मोबाइल: "phone", मोबाईल: "phone", स्मार्टफोन: "phone",
  चाहिए: "chahiye", चाहिये: "chahiye", चाहते: "chahiye", चाहता: "chahiye", चाहती: "chahiye",
  बैटरी: "battery", बेटरी: "battery", कैमरा: "camera", कैमरे: "camera", सेल्फी: "selfie", फोटो: "photo",
  अच्छी: "achhi", अच्छा: "achha", अच्छे: "achhe", बढ़िया: "badhiya", बढिया: "badhiya", डिसेंट: "decent", ठीक: "theek", ठीकठाक: "theek",
  तक: "tak", रुपये: "rupaye", रुपए: "rupaye", रूपये: "rupaye", रूपए: "rupaye", रुपया: "rupaye", रुपयों: "rupaye",
  हजार: "hazaar", हज़ार: "hazaar", लाख: "lakh", डेढ़: "dedh", डेढ: "dedh", ढाई: "dhai",
  बजट: "budget", कीमत: "price", दाम: "price", प्राइस: "price",
  कर: "kar", करो: "karo", करें: "karo", करिए: "karo", कीजिए: "karo", दो: "do", दीजिए: "do", दें: "do",
  मत: "mat", नहीं: "nahi", नही: "nahi", ना: "na", न: "na", बिना: "bina", हटा: "hata", हटाओ: "hatao", छोड़कर: "except", छोडकर: "except", सिवाय: "except",
  दिखाना: "dikhana", दिखाओ: "dikhao", दिखाइए: "dikhao", दिखा: "dikha", दिखाएं: "dikhao", दिखाये: "dikhao", बताओ: "batao", बताइए: "batao", बताना: "batao",
  पहला: "pehla", पहले: "pehle", पहली: "pehli", दूसरा: "dusra", दूसरे: "dusre", दूसरी: "dusri", तीसरा: "teesra", तीसरे: "teesre", तीसरी: "teesri",
  चौथा: "chautha", चौथे: "chauthe", पांचवा: "paanchva", पाँचवा: "paanchva", पांचवां: "paanchva", आखिरी: "aakhri", अंतिम: "aakhri", लास्ट: "last",
  तुलना: "compare", कंपेयर: "compare", कम्पेयर: "compare", कंपेर: "compare", कंपेरिजन: "comparison", कम्पेरिजन: "comparison", कंपैरिजन: "comparison", फर्क: "farak", फरक: "farak", अंतर: "antar",
  प्रोसेसर: "processor", चिपसेट: "chipset", रैम: "ram", स्टोरेज: "storage", मेमोरी: "memory", डिस्प्ले: "display", स्क्रीन: "screen", परफॉर्मेंस: "performance", परफॉरमेंस: "performance", गेमिंग: "gaming",
  क्या: "kya", होता: "hota", होती: "hoti", होते: "hote", है: "hai", हैं: "hain", हो: "ho", था: "tha", मतलब: "matlab", समझाओ: "samjhao", समझाइए: "samjhao", कौन: "kaun", कौनसा: "kaunsa", कौन्सा: "kaunsa", किसकी: "kiski", किसका: "kiska", क्यों: "kyun", कैसे: "kaise",
  वाला: "wala", वाले: "wale", वाली: "wali", यह: "yeh", ये: "ye", इसे: "ise", इसको: "isko", उसे: "use",
  सिलेक्ट: "select", सेलेक्ट: "select", चुनो: "chuno", चुनिए: "chuno", चुन: "chun", लेना: "lena", लूंगा: "lunga", लूँगा: "lunga", लूंगी: "lunga", खरीदना: "kharidna", खरीदो: "kharido", ऑर्डर: "order", आर्डर: "order",
  एक: "ek", तीन: "teen", चार: "chaar", पांच: "paanch", पाँच: "paanch", छह: "chhe", छः: "chhe", सात: "saat", आठ: "aath", नौ: "nau", दस: "das",
  पंद्रह: "pandrah", बीस: "bees", पच्चीस: "pachees", तीस: "tees", पैंतीस: "paintees", चालीस: "chalees", पचास: "pachaas",
  डिटेल्स: "details", डिटेल: "details", जानकारी: "jaankari", वापस: "wapas", मदद: "madad", नमस्ते: "namaste", याद: "yaad", बोला: "bola", कहा: "kaha", पेज: "page", खोलो: "kholo", खोलिए: "kholo", आर्डर्स: "orders", ऑर्डर्स: "orders", पिछला: "pichla", सकते: "sakte",
  हाँ: "haan", हां: "haan", हाँजी: "haan", जी: "ji", कन्फर्म: "confirm", पक्का: "pakka", ओके: "ok", कैंसल: "cancel", रद्द: "cancel", रहने: "rehne", दे: "de",
  और: "aur", लेकिन: "lekin", पर: "par", मगर: "lekin", भी: "bhi", के: "ke", का: "ka", की: "ki", को: "ko", से: "se", में: "mein", सिर्फ: "sirf", केवल: "sirf", ही: "hi",
  कम: "kam", ज्यादा: "zyada", ज़्यादा: "zyada", ऊपर: "upar", नीचे: "neeche", अंदर: "andar", बीच: "beech", सस्ता: "sasta", सस्ते: "saste", सबसे: "sabse", बेहतर: "behtar",
  अब: "ab", बदल: "badal", बढ़ा: "badha", बढा: "badha", घटा: "ghata", नया: "naya", शुरू: "shuru",
  सैमसंग: "samsung", रेडमी: "redmi", शाओमी: "xiaomi", रियलमी: "realme", मोटोरोला: "motorola", मोटो: "moto", वनप्लस: "oneplus", वीवो: "vivo", विवो: "vivo", ओप्पो: "oppo", पोको: "poco",
  नथिंग: "nothing", लावा: "lava", इनफिनिक्स: "infinix", टेक्नो: "tecno", आईकू: "iqoo",
};

/** Hinglish/English variant -> canonical token. */
const VARIANTS: Record<string, string> = {
  mujhko: "mujhe", muje: "mujhe", mjhe: "mujhe",
  chaiye: "chahiye", chahie: "chahiye", chahiyee: "chahiye", chaahiye: "chahiye", chahiya: "chahiye",
  acchi: "achhi", achchi: "achhi", achi: "achhi", achhi: "achhi", accha: "achha", acha: "achha", achcha: "achha", acche: "achhe", ache: "achhe",
  rupay: "rupaye", rupees: "rupaye", rupee: "rupaye", rupaiye: "rupaye", rupiya: "rupaye", rupaye: "rupaye", rupye: "rupaye", rs: "rupaye", inr: "rupaye",
  hazar: "hazaar", hajar: "hazaar", hazaar: "hazaar", hazzar: "hazaar", thousand: "hazaar", lac: "lakh", lakhs: "lakh",
  pahla: "pehla", pahle: "pehle", pehela: "pehla", pahli: "pehli", doosra: "dusra", doosre: "dusre", dusri: "dusri", tisra: "teesra", tisre: "teesre", tisri: "teesri", teesri: "teesri",
  akhri: "aakhri", aakhiri: "aakhri",
  dikhaao: "dikhao", dikhaiye: "dikhao", dikhayo: "dikhao", dikhaye: "dikhao",
  nahin: "nahi", nhi: "nahi", nai: "nahi", nahee: "nahi",
  han: "haan", haa: "haan", haanji: "haan",
  krdo: "kar do", kardo: "kar do", krna: "karna", kro: "karo",
  comparision: "comparison", compair: "compare", campare: "compare", "vs.": "vs",
  procesor: "processor", processer: "processor",
  baterry: "battery", battey: "battery", batery: "battery", camra: "camera", kamera: "camera",
  plz: "please", pls: "please",
  "one-plus": "oneplus", oneplus: "oneplus", "i-qoo": "iqoo",
};

export interface NormalizedText {
  original: string;
  /** Lowercased, folded, romanized token string. */
  text: string;
  tokens: string[];
  hasDevanagari: boolean;
}

const NUKTA = /\u093C/g;

export function normalizeTranscript(input: string): NormalizedText {
  const original = input.normalize("NFC").trim();
  const hasDevanagari = /[\u0900-\u097F]/.test(original);
  let s = original;
  s = s.replace(/[०-९]/g, (d) => String(DEVANAGARI_DIGITS.indexOf(d)));
  s = s.replace(/₹\s*/g, " rupaye ");
  // Remove thousands separators (Indian and Western grouping) between digits.
  s = s.replace(/(\d)[,\u066C](?=\d)/g, "$1");
  s = s.toLowerCase();
  // Split number+unit glued forms: 20k, 25000rs, 8gb, 5000mah, 1.5lakh.
  s = s.replace(/(\d)(k|rs|gb|mp|mah|lakh|lac|hz)\b/g, "$1 $2");
  s = s.replace(/\bone plus\b/g, "oneplus").replace(/\bi qoo\b/g, "iqoo");
  const rawTokens = s.split(/[\s,!?।|;:"“”()\[\]{}]+/).filter(Boolean);
  const tokens: string[] = [];
  for (let tok of rawTokens) {
    tok = tok.replace(/^[.'’-]+|[.'’-]+$/g, "");
    if (!tok) continue;
    if (/[\u0900-\u097F]/.test(tok)) {
      const key = tok.replace(NUKTA, "");
      const mapped = DEVANAGARI_LEXICON[tok] ?? DEVANAGARI_LEXICON[key];
      tokens.push(...(mapped ?? tok).split(" "));
      continue;
    }
    const v = VARIANTS[tok];
    tokens.push(...(v ?? tok).split(" "));
  }
  return { original, text: tokens.join(" "), tokens, hasDevanagari };
}

const HINDI_MARKERS = new Set([
  "mujhe", "chahiye", "karo", "kar", "dikhao", "dikhana", "mat", "kya", "hai", "hota", "hoti", "wala", "wale", "wali",
  "aur", "lekin", "bhi", "haan", "nahi", "ke", "ka", "ki", "tak", "achhi", "achha", "theek", "batao", "samjhao", "matlab",
  "rupaye", "hazaar", "pehla", "pehle", "dusra", "dusre", "teesra", "teesre", "sirf", "kaunsa", "sabse", "ab", "lunga", "chuno",
]);

export function detectLocale(n: NormalizedText): "hi-IN" | "en-IN" {
  if (n.hasDevanagari) return "hi-IN";
  let hits = 0;
  for (const t of n.tokens) if (HINDI_MARKERS.has(t)) hits++;
  return hits >= 1 ? "hi-IN" : "en-IN";
}

/* ----------------------------- Numbers ----------------------------- */

export const NUMBER_WORDS: Record<string, number> = {
  ek: 1, one: 1, do: 2, two: 2, teen: 3, three: 3, chaar: 4, char: 4, four: 4, paanch: 5, panch: 5, five: 5,
  chhe: 6, cheh: 6, six: 6, saat: 7, seven: 7, aath: 8, eight: 8, nau: 9, nine: 9, das: 10, ten: 10,
  gyarah: 11, eleven: 11, barah: 12, baarah: 12, twelve: 12, terah: 13, chaudah: 14, pandrah: 15, fifteen: 15, solah: 16, satrah: 17, atharah: 18, unnis: 19,
  bees: 20, twenty: 20, ikkis: 21, baais: 22, teis: 23, chaubis: 24, pachees: 25, pachis: 25, chhabbis: 26, sattais: 27, atthais: 28, untees: 29,
  tees: 30, thirty: 30, paintees: 35, chalees: 40, chalis: 40, forty: 40, pachaas: 50, pachas: 50, fifty: 50,
  dedh: 1.5, dhai: 2.5,
};

/** Small quantity words only (to avoid treating "do" in other senses as a number elsewhere). */
export function quantityFromToken(tok: string | undefined): number | null {
  if (!tok) return null;
  if (/^\d{1,2}$/.test(tok)) return Number(tok);
  const map: Record<string, number> = {
    ek: 1, one: 1, single: 1, do: 2, two: 2, teen: 3, three: 3, chaar: 4, char: 4, four: 4, paanch: 5, panch: 5, five: 5,
    chhe: 6, six: 6, saat: 7, seven: 7, aath: 8, eight: 8, nau: 9, nine: 9, das: 10, ten: 10,
  };
  return map[tok] ?? null;
}

export interface AmountMention {
  /** Interpreted value in INR (may be a guess if ambiguous). */
  value: number;
  /** True when the unit was stated or the number is clearly rupees (>= 1000). */
  certain: boolean;
  /** Token index range in the normalized token list. */
  start: number;
  end: number;
  raw: string;
}

const SPEC_UNITS = new Set(["gb", "mp", "mah", "hz", "tb", "megapixel", "inch", "inches", "nm", "%", "percent", "w", "watt"]);

/**
 * Find monetary amounts in normalized tokens. Numbers followed by a spec
 * unit (GB, MP, mAh...) are ignored.
 */
export function findAmounts(tokens: string[]): AmountMention[] {
  const out: AmountMention[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    let base: number | null = null;
    if (/^\d+(\.\d+)?$/.test(tok)) base = Number(tok);
    else if (tok in NUMBER_WORDS && tokens[i + 1] && ["hazaar", "k", "lakh"].includes(tokens[i + 1])) base = NUMBER_WORDS[tok];
    if (base === null) continue;
    const next = tokens[i + 1];
    if (next && SPEC_UNITS.has(next)) continue;
    if (/^\d+$/.test(tok) && next === "ram") continue;
    let value = base;
    let certain = false;
    let end = i;
    if (next === "k" || next === "hazaar") {
      value = base * 1000;
      certain = true;
      end = i + 1;
    } else if (next === "lakh") {
      value = base * 100000;
      certain = true;
      end = i + 1;
    } else if (base >= 1000) {
      certain = true;
    }
    if (tokens[end + 1] === "rupaye") {
      end += 1;
      if (base >= 1000) certain = true;
    }
    if (i > 0 && tokens[i - 1] === "rupaye" && base >= 1000) certain = true;
    out.push({ value: Math.round(value), certain, start: i, end, raw: tokens.slice(i, end + 1).join(" ") });
    i = end;
  }
  return out;
}

export function hasAny(tokens: string[], words: Iterable<string>): boolean {
  const set = words instanceof Set ? words : new Set(words);
  return tokens.some((t) => set.has(t));
}

export function hasPhrase(text: string, phrases: string[]): boolean {
  const padded = ` ${text} `;
  return phrases.some((p) => padded.includes(` ${p} `));
}
