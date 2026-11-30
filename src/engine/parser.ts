/**
 * Deterministic rule-based intent parser (keyless "Local demo" mode, and
 * fallback when Gemini is unavailable). It maps supported Hindi/English/
 * Hinglish phrasings to the same validated Intent union the LLM produces.
 * Anything it does not understand becomes a clarification, never a guess.
 */
import type { FilterPatch, Intent, IntentEnvelope, PresentationPref, Priority, Product, ProductRef, SessionState } from "@/src/contracts/domain";
import { detectLocale, findAmounts, hasAny, hasPhrase, normalizeTranscript, quantityFromToken, type NormalizedText } from "./normalize";

export const BRAND_ALIASES: Record<string, string> = {
  samsung: "Samsung", galaxy: "Samsung",
  redmi: "Redmi", xiaomi: "Redmi",
  realme: "Realme", narzo: "Realme",
  motorola: "Motorola", moto: "Motorola",
  oneplus: "OnePlus",
  iqoo: "iQOO",
  vivo: "Vivo",
  oppo: "Oppo",
  poco: "Poco",
  nothing: "Nothing", cmf: "Nothing",
  lava: "Lava",
  infinix: "Infinix",
  tecno: "Tecno",
};

const NEGATORS = new Set(["mat", "nahi", "not", "no", "except", "without", "exclude", "excluding", "hata", "hatao", "hatado", "bina", "avoid", "skip", "dont", "don't", "never", "minus", "remove"]);
const ONLY_WORDS = new Set(["only", "sirf", "just", "bas", "keval"]);
const RESET_WORDS = ["naya search", "new search", "start over", "shuru se", "fresh search", "reset", "sab hata do", "clear filters", "filters hata do"];

const PRIORITY_WORDS: Record<Priority, string[]> = {
  battery: ["battery", "backup", "mah", "charging", "charge"],
  camera: ["camera", "photo", "photos", "photography", "selfie", "selfies", "picture", "pictures", "pics", "video", "videos"],
  performance: ["performance", "gaming", "game", "games", "fast", "speed", "smooth", "lag", "processor", "chipset", "powerful"],
  display: ["display", "screen", "amoled", "oled"],
  storage: ["storage", "memory", "space"],
  price: ["sasta", "saste", "sasti", "cheap", "cheapest", "affordable", "value", "budget-friendly"],
};

const COMPARE_WORDS = new Set(["compare", "comparison", "tulna", "farak", "fark", "antar", "difference", "vs", "versus", "comparing"]);
const SELECT_WORDS = new Set(["leti", "leta", "lete", "lenge", "loonga", "lungi", "finalize", "select", "chuno", "chun", "choose", "pick", "lena", "lunga", "le", "kharidna", "kharido", "buy", "book", "selected", "lelo", "chahiye"]);
const CONFIRM_WORDS = new Set(["haan", "yes", "yeah", "yep", "confirm", "confirmed", "pakka", "ok", "okay", "sure", "ji", "theek", "done", "place"]);
const CANCEL_WORDS = new Set(["nahi", "no", "cancel", "nope", "rehne", "stop", "abort", "nevermind"]);
const EXPLAIN_PHRASES = [
  "kya hota hai", "kya hoti hai", "kya hote hai", "kya hote hain", "kya hai", "kya hain", "what is", "what's", "whats", "what are", "what does",
  "meaning of", "matlab kya", "ka matlab", "ki matlab", "explain", "samjhao", "samjha do", "tell me about", "how does", "kaise kaam", "mean",
];
const BEST_PHRASES = ["sabse achhi", "sabse achha", "sabse achhe", "sabse zyada", "best", "kiski", "kiska", "kaunsa", "which", "sabse behtar", "zyada achhi", "better"];

const ORDINALS: Record<string, number> = {
  pehla: 1, pehle: 1, pehli: 1, first: 1, "1st": 1,
  dusra: 2, dusre: 2, dusri: 2, second: 2, "2nd": 2,
  teesra: 3, teesre: 3, teesri: 3, third: 3, "3rd": 3,
  chautha: 4, chauthe: 4, chauthi: 4, fourth: 4, "4th": 4,
  paanchva: 5, paanchve: 5, fifth: 5, "5th": 5,
  chhatha: 6, sixth: 6, "6th": 6,
  aakhri: -1, last: -1,
};

export interface ParseContext {
  state: SessionState;
  catalog: Product[];
}

export function mentionedBrands(n: NormalizedText): { brand: string; index: number }[] {
  const out: { brand: string; index: number }[] = [];
  n.tokens.forEach((t, i) => {
    const b = BRAND_ALIASES[t];
    if (!b) return;
    if (t === "nothing") {
      // Only treat "nothing" as the brand when it is clearly used as one.
      const near = n.tokens.slice(Math.max(0, i - 1), i + 3);
      const capitalized = /\bNothing\b/.test(n.original) && !/^Nothing\b/.test(n.original.trim());
      if (!capitalized && !near.some((x) => ["phone", "phones", "ke", "ka", "brand", "glyph"].includes(x))) return;
    }
    if (!out.some((o) => o.brand === b)) out.push({ brand: b, index: i });
  });
  return out;
}

function brandPolarity(n: NormalizedText, index: number): "exclude" | "only" | "include" {
  const before = n.tokens.slice(Math.max(0, index - 2), index);
  const after = n.tokens.slice(index + 1, index + 6);
  // Stop the "after" window at a clause boundary so "Samsung chahiye aur Redmi mat dikhao" works.
  const cut = after.findIndex((t) => ["aur", "and", "lekin", "but", "par"].includes(t) || BRAND_ALIASES[t]);
  const afterWin = cut >= 0 ? after.slice(0, cut) : after;
  if (before.some((t) => NEGATORS.has(t)) || afterWin.some((t) => NEGATORS.has(t))) return "exclude";
  if (before.some((t) => ONLY_WORDS.has(t)) || afterWin.slice(0, 2).some((t) => t === "hi" || ONLY_WORDS.has(t))) return "only";
  return "include";
}

function findOrdinals(n: NormalizedText): number[] {
  const t = n.tokens;
  // "pehle do" / "first two" / "top 3" => range
  for (let i = 0; i < t.length - 1; i++) {
    if (["pehle", "first", "top", "upar"].includes(t[i])) {
      const q = quantityFromToken(t[i + 1]);
      if (q && q >= 2 && q <= 4 && !["phone", "phones"].includes(t[i + 2] ?? "") ) {
        return Array.from({ length: q }, (_, k) => k + 1);
      }
      if (q && q >= 2 && q <= 4) return Array.from({ length: q }, (_, k) => k + 1);
    }
  }
  const out: number[] = [];
  for (let i = 0; i < t.length; i++) {
    const tok = t[i];
    if (tok in ORDINALS) {
      out.push(ORDINALS[tok]);
      continue;
    }
    if (["number", "no", "no.", "#", "option", "phone"].includes(tok) && /^\d$/.test(t[i + 1] ?? "")) {
      out.push(Number(t[i + 1]));
      i++;
      continue;
    }
    const m = /^#?(\d)$/.exec(tok);
    if (m && ["wala", "wale", "wali", "number", "aur", "and", "&"].includes(t[i + 1] ?? "")) out.push(Number(m[1]));
  }
  return [...new Set(out)];
}

/** Match catalog models mentioned by name, e.g. "Nova M35", "tide note 13 pro". */
export function findModelMentions(n: NormalizedText, catalog: Product[]): string[] {
  const text = ` ${n.text} `;
  const hits: { id: string; len: number; pos: number }[] = [];
  for (const p of catalog) {
    const model = p.model.toLowerCase();
    const variants = new Set([model, model.replace(/^galaxy /, ""), `${p.brand.toLowerCase()} ${model}`]);
    for (const v of variants) {
      const pos = text.indexOf(` ${v} `);
      if (pos >= 0) {
        hits.push({ id: p.id, len: v.length, pos });
        break;
      }
    }
  }
  // Prefer longest matches (e.g. "note 13 pro" over "note 13") at the same spot.
  hits.sort((a, b) => b.len - a.len);
  const chosen: { id: string; pos: number; len: number }[] = [];
  for (const h of hits) {
    if (chosen.some((c) => h.pos >= c.pos && h.pos < c.pos + c.len + 1)) continue;
    chosen.push(h);
  }
  return chosen.sort((a, b) => a.pos - b.pos).map((c) => c.id);
}

function priorityMentions(n: NormalizedText): Priority[] {
  const found: { p: Priority; i: number }[] = [];
  (Object.keys(PRIORITY_WORDS) as Priority[]).forEach((p) => {
    const idx = n.tokens.findIndex((t) => PRIORITY_WORDS[p].includes(t));
    if (idx >= 0) found.push({ p, i: idx });
  });
  return found.sort((a, b) => a.i - b.i).map((f) => f.p);
}

interface FilterExtraction {
  patch: FilterPatch;
  ambiguousAmount: number | null;
  touched: boolean;
}

function extractFilters(n: NormalizedText): FilterExtraction {
  const t = n.tokens;
  const patch: FilterPatch = {};
  let ambiguousAmount: number | null = null;
  let touched = false;

  // RAM / storage minimums: "8 gb ram", "256 gb storage"
  for (let i = 0; i < t.length - 1; i++) {
    if (/^\d+$/.test(t[i]) && (t[i + 1] === "gb" || t[i + 1] === "tb")) {
      const v = Number(t[i]) * (t[i + 1] === "tb" ? 1024 : 1);
      const ctx = t.slice(i + 2, i + 4);
      if (ctx.includes("ram") || (v <= 16 && !ctx.includes("storage"))) patch.minRamGb = v;
      else patch.minStorageGb = v;
      touched = true;
    }
  }

  const priceContext = hasAny(t, ["budget", "tak", "under", "below", "andar", "within", "max", "maximum", "price", "rupaye", "upto", "up", "neeche", "kam", "range", "around", "lagbhag", "se", "above", "upar", "zyada", "minimum", "least", "between", "beech"]);
  const amounts = findAmounts(t);
  if (amounts.length > 0 && (priceContext || amounts.some((a) => a.certain))) {
    const isMin = (a: { start: number; end: number }) => {
      const after = t.slice(a.end + 1, a.end + 4);
      const before = t.slice(Math.max(0, a.start - 3), a.start);
      return (
        hasAny(after, ["above", "upar", "zyada", "plus", "se"]) && !hasAny(after, ["kam", "neeche", "tak", "andar"]) && !hasPhrase(t.join(" "), ["se kam"])
      ) || hasAny(before, ["above", "minimum", "least", "over"]);
    };
    if (amounts.length >= 2 && hasAny(t, ["se", "to", "between", "beech", "-", "and"])) {
      // Range: "15 se 20 hazaar", "15000 to 20000"
      const [a, b] = amounts;
      let lo = a.value;
      let hi = b.value;
      if (!a.certain && b.certain && b.value >= 1000 && a.value < 1000) lo = a.value * (b.value / Number(b.raw.split(" ")[0]));
      if (lo > hi) [lo, hi] = [hi, lo];
      if (b.certain || hi >= 1000) {
        patch.minPriceInr = Math.round(lo);
        patch.maxPriceInr = Math.round(hi);
        touched = true;
      } else {
        ambiguousAmount = hi * 1000;
      }
      void a;
      void b;
    } else {
      const a = amounts[amounts.length - 1];
      if (a.certain) {
        if (isMin(a)) patch.minPriceInr = a.value;
        else patch.maxPriceInr = a.value;
        touched = true;
      } else if (a.value >= 5 && a.value <= 200) {
        ambiguousAmount = a.value * 1000;
      } else if (a.value > 200 && a.value < 1000) {
        ambiguousAmount = a.value * 100;
      }
    }
  }

  const brands = mentionedBrands(n);
  for (const { brand, index } of brands) {
    const pol = brandPolarity(n, index);
    if (pol === "exclude") (patch.excludeBrands ??= []).push(brand);
    else if (pol === "only") (patch.includeBrands ??= []).push(brand);
    else (patch.unexcludeBrands ??= []).push(brand);
    touched = true;
  }

  const prios = priorityMentions(n);
  if (prios.length) {
    patch.priorities = prios;
    touched = true;
  }
  return { patch, ambiguousAmount, touched };
}

function isPure(n: NormalizedText, words: Set<string>, allowed: string[]): boolean {
  const filler = new Set(["please", "ji", "karo", "kar", "do", "de", "dijiye", "it", "the", "order", "isko", "ise", "yeh", "ye", "this", "go", "ahead", "bilkul", "sahi", "hai", "ko", "aap", "you", "can", "ab", "chalo", "thik", "theek", "mujhe", "nahi", "chahiye", ...allowed]);
  return n.tokens.length > 0 && n.tokens.length <= 8 && n.tokens.some((t) => words.has(t)) && n.tokens.every((t) => words.has(t) || filler.has(t));
}

/** How the user wants the answer shown, independent of what they asked for. */
export function detectPresentation(n: NormalizedText): PresentationPref {
  const t = n.text;
  const pres: PresentationPref = {};
  if (hasPhrase(t, ["aap hi bata do", "aap hi batao", "aap bata do", "aap batao kaunsa", "aap decide karo", "you decide", "just pick one", "pick one for me", "recommend one", "ek suggest karo", "ek recommend karo", "seedha bata do", "sirf best", "sabse best ek", "best wala", "best ek", "ek hi batao", "ek batao", "just the best", "only the best", "top pick", "best one", "single best", "seedha batao", "best phone batao"])) pres.layout = "spotlight";
  else if (hasPhrase(t, ["list mein", "list me", "list view", "as a list", "compact", "chhota karke", "line se"])) pres.layout = "list";
  else if (hasPhrase(t, ["list ki tarah", "list jaisa", "list jaise", "list form"])) pres.layout = "list";
  else if (hasPhrase(t, ["cards mein", "card view", "grid", "as cards", "cards ki tarah", "card ki tarah", "cards jaise", "card jaise", "cards style", "card style", "in cards", "normal view"]) || n.tokens.includes("cards")) pres.layout = "grid";
  if (
    hasPhrase(t, ["simple", "aasan", "asaan", "easy", "bade akshar", "bada text", "bade font", "large text", "bigger text", "kam details", "zyada details mat", "samajh nahi", "confusing", "papa ke liye", "mummy ke liye", "maa ke liye", "dadi ke liye", "dada ke liye", "nani ke liye", "for my parents", "for my mom", "for my dad", "for my father", "for my mother", "elderly", "parents ke liye"])
  )
    pres.density = "simple";
  else if (hasPhrase(t, ["full details", "poori details", "puri details", "sab details", "all specs", "saari specs", "detail mein", "detailed"])) pres.density = "comfortable";
  if (hasPhrase(t, ["bars", "bar mein", "graph", "chart", "visually", "visual"])) pres.comparisonLayout = "bars";
  else if (hasPhrase(t, ["table", "poori table", "full table", "spec sheet"])) pres.comparisonLayout = "table";
  return pres;
}

export function parseIntent(transcript: string, ctx: ParseContext): IntentEnvelope {
  const n = normalizeTranscript(transcript);
  const locale = detectLocale(n);
  const pres = detectPresentation(n);
  const hasPres = !!(pres.layout || pres.density || pres.comparisonLayout);
  const env = (intent: Intent): IntentEnvelope => (hasPres ? { intent, locale, presentation: pres } : { intent, locale });
  const { state, catalog } = ctx;

  if (n.tokens.length === 0) return env({ type: "clarify", reason: "empty" });

  const t = n.tokens;
  const text = n.text;
  const hasDraft = !!state.draft;

  const pureConfirmish = hasAny(t, ["confirm", "haan", "yes", "cancel", "nahi"]);

  // 0a) Help / greeting / "what can you do".
  if (
    hasPhrase(text, ["kya kar sakte ho", "kya kya kar sakte", "kya kar sakta", "what can you do", "what can i do", "what can i say", "kya bol sakta", "kya bol sakti", "help me", "madad karo", "kaise use", "how do i use", "how does this work", "options batao"]) ||
    (t.length <= 3 && hasAny(t, ["help", "madad", "namaste", "hello", "hi", "hey", "menu", "namaskar"]))
  ) {
    return env({ type: "help" });
  }

  // 0b) Order history ("mera order dikhao", "open my orders", "pichla order").
  if (
    !pureConfirmish &&
    (hasPhrase(text, ["mera order", "mere order", "mere orders", "my order", "my orders", "orders dikhao", "order history", "pichla order", "pichle order", "past order", "previous order", "order kahan", "order status", "orders kholo", "show orders", "open orders"]) ||
      (hasAny(t, ["orders"]) && hasAny(t, ["dikhao", "show", "open", "kholo", "dekhna", "batao"])))
  ) {
    return env({ type: "show_orders" });
  }

  // 0c) Navigation to an existing surface.
  const openWord = hasAny(t, ["kholo", "open", "dikhao", "show", "jao", "chalo", "le", "go", "take"]);
  if (!pureConfirmish && openWord && (hasPhrase(text, ["order page", "order summary", "checkout page"]) || hasAny(t, ["checkout", "cart"]))) {
    if (state.draft || state.lastOrder || hasAny(t, ["page", "cart", "summary"])) return env({ type: "navigate", to: "checkout" });
  }
  if (hasPhrase(text, ["wapas jao", "wapas chalo", "go back", "peeche jao", "back jao", "pichle page", "wapas results", "results pe wapas", "results par wapas", "back to results", "results dikhao", "list wapas"]) || (t.length <= 3 && hasAny(t, ["wapas", "back"]))) {
    return env({ type: "navigate", to: hasAny(t, ["results", "list"]) ? "results" : "results" });
  }
  if (hasPhrase(text, ["comparison wapas", "comparison kholo", "comparison pe wapas", "back to comparison", "comparison dobara"])) return env({ type: "navigate", to: "comparison" });
  if (hasPhrase(text, ["home page", "home pe", "go home", "shuruat pe"])) return env({ type: "navigate", to: "home" });

  // 0d) What the engine remembers.
  if (hasPhrase(text, ["maine kya bola", "maine kya kaha", "maine kya kya", "mera budget kya", "my budget", "my filters", "mere filters", "kya yaad hai", "what do you remember", "what did i ask", "what did i say", "meri requirements", "meri shartein", "kya filters", "what filters", "summary of my", "meri preferences", "my preferences"])) {
    return env({ type: "show_preferences" });
  }

  // 0d2) "Phone ki photo dikhao", "bada karke dikhao": see a phone big.
  const photoWord = hasAny(t, ["photo", "photos", "picture", "pictures", "pic", "pics", "image", "images", "tasveer", "tasvir"]) || hasPhrase(text, ["bada karke", "badi karke", "bada dikhao", "badi dikhao", "zoom karo", "bigger picture", "show it big", "show big"]);
  if (photoWord && hasAny(t, ["dikhao", "dikha", "show", "dekhna", "dekhni", "dekhao", "bada", "badi", "big", "bigger", "zoom", "karo"]) && !hasAny(t, ["camera", "achhi", "achha", "good", "khinchta", "kheenchta"]) && findAmounts(t).length === 0) {
    const ords = findOrdinals(n);
    const models = findModelMentions(n, catalog);
    if (models.length === 1) return env({ type: "show_product", ref: { kind: "id", productId: models[0] } });
    if (ords.length === 1) return env({ type: "show_product", ref: { kind: "ordinal", index: ords[0] } });
    const id = state.view === "detail" ? state.detailProductId : state.selectedProductId;
    if (id) return env({ type: "show_product", ref: { kind: "id", productId: id } });
    if (state.view === "comparison" && state.comparisonIds.length >= 2) {
      return env({ type: "clarify", reason: "ambiguous_reference", question: locale === "hi-IN" ? "किस फ़ोन की photo बड़ी दिखाऊँ? पहले वाले की या दूसरे वाले की?" : "Which phone should I show big: the first or the second?" });
    }
    if (state.visibleProductIds.length) return { intent: { type: "set_presentation", layout: "spotlight" }, locale };
  }

  // 0e0) Explore: browse more of the current matches ("aur options dikhao", "show me more").
  if (state.visibleProductIds.length && !extractFilters(n).touched && (hasPhrase(text, ["aur options", "more options", "aur phones", "aur phone", "aur dikhao", "sab dikhao", "saare dikhao", "sare dikhao", "saare phones", "sab dekhna", "show more", "show me more", "all options", "baaki bhi", "baki bhi", "aur bhi dikhao", "more phones", "see more", "browse"]))) {
    return env({ type: "explore" });
  }

  // 0e1) Decide: the user is choosing between options ("battery ke liye kaunsa better hai?").
  if (state.visibleProductIds.length >= 2 && pres.layout !== "spotlight" && hasPhrase(text, ["kaunsa better", "kaun sa better", "konsa better", "kaunsa achha", "kaunsa achhi", "which one is better", "which is better", "which one should i", "which should i", "help me choose", "help me decide", "choose karne", "decide karne", "kaunsa lu", "kaunsa loon", "kaunsa lena chahiye", "konsa lu", "inme se kaunsa", "inme se konsa", "best for me", "mere liye kaunsa", "mere liye best", "confuse ho", "confused", "samajh nahi aa raha kaunsa"])) {
    const pr = priorityMentions(n)[0];
    return env(pr ? { type: "decide", attribute: pr } : { type: "decide" });
  }

  // 0e) One item's detail page ("pehle wale ki details", "tell me more about the second").
  const detailWord = hasAny(t, ["details", "detail", "specs", "specification", "specifications", "jaankari", "info"]) || hasPhrase(text, ["aur batao", "more about", "tell me more", "poora batao", "zyada batao", "full info"]);
  if (detailWord && !hasAny(t, ["compare", "comparison", "vs"]) && !hasPhrase(text, ["full details", "poori details", "puri details", "sab details", "detail mein"])) {
    const ords = findOrdinals(n);
    const models = findModelMentions(n, catalog);
    if (models.length === 1) return env({ type: "show_product", ref: { kind: "id", productId: models[0] } });
    if (ords.length === 1) return env({ type: "show_product", ref: { kind: "ordinal", index: ords[0] } });
    if (hasAny(t, ["yeh", "ye", "is", "this", "iski", "iska", "isko", "issi"])) {
      const id = state.detailProductId ?? state.selectedProductId;
      if (id) return env({ type: "show_product", ref: { kind: "id", productId: id } });
    }
  }

  // 1) Explanations / contextual questions (never mutate filters).
  const explainish = hasPhrase(text, EXPLAIN_PHRASES) || (t.includes("kya") && t.length <= 6) || /\?\s*$/.test(n.original) && hasAny(t, ["kya", "what", "why", "kyun", "how", "kaise"]);
  if (explainish && !hasAny(t, ["select", "chuno", "compare", "comparison"])) {
    const topic = detectTopic(n);
    return env({ type: "explain", topic, question: transcript.slice(0, 300) });
  }
  if (hasAny(t, BEST_PHRASES) && priorityMentions(n).length > 0 && !hasAny(t, ["chahiye", "dikhao", "want", "show", "budget"]) && findAmounts(t).length === 0) {
    return env({ type: "explain", topic: `best_${priorityMentions(n)[0]}`, question: transcript.slice(0, 300) });
  }

  // 2) Comparison.
  if (hasAny(t, COMPARE_WORDS)) {
    const models = findModelMentions(n, catalog);
    const ords = findOrdinals(n);
    const refs: ProductRef[] = [
      ...ords.map((index) => ({ kind: "ordinal" as const, index })),
      ...models.map((productId) => ({ kind: "id" as const, productId })),
    ];
    if (refs.length >= 2) return env({ type: "compare", refs: refs.slice(0, 4) });
    if (refs.length === 0 && hasAny(t, ["sab", "all", "teeno", "dono", "both"])) {
      const count = hasAny(t, ["dono", "both"]) ? 2 : 3;
      return env({ type: "compare", refs: Array.from({ length: count }, (_, k) => ({ kind: "ordinal" as const, index: k + 1 })) });
    }
    return env({
      type: "clarify",
      reason: "ambiguous_reference",
      question: locale === "hi-IN" ? "कौन से फ़ोन compare करूँ? जैसे: \"पहले और तीसरे का comparison\"।" : "Which phones should I compare? For example: \"compare the first and third\".",
    });
  }

  // 3) Quantity (only meaningful with an active draft).
  const qty = findQuantity(n);
  if (qty !== null && (hasDraft || hasAny(t, ["quantity", "qty"]))) {
    if (!hasDraft) {
      return env({ type: "clarify", reason: "incomplete", question: locale === "hi-IN" ? "पहले कोई फ़ोन select कीजिए, फिर quantity बताइए।" : "Please select a phone first, then tell me the quantity." });
    }
    return env({ type: "update_quantity", quantity: qty });
  }

  // 4) Selection.
  const ords = findOrdinals(n);
  const models = findModelMentions(n, catalog);
  const selectVerb = hasAny(t, SELECT_WORDS) || hasAny(t, ["wala", "wale", "wali", "order"]);
  if (selectVerb && (ords.length > 0 || models.length > 0) && !hasAny(t, ["budget"]) && findAmounts(t).filter((a) => a.certain).length === 0) {
    if (ords.length + models.length > 1) {
      return env({ type: "clarify", reason: "ambiguous_reference", question: locale === "hi-IN" ? "कौन सा एक फ़ोन चुनूँ? जैसे \"पहला वाला select करो\"।" : "Which single phone should I select? For example, \"select the first one\"." });
    }
    const ref: ProductRef = models.length ? { kind: "id", productId: models[0] } : { kind: "ordinal", index: ords[0] };
    return env(qty && qty > 1 ? { type: "select", ref, quantity: qty } : { type: "select", ref });
  }
  if (selectVerb && hasAny(t, ["yeh", "ye", "this", "isko", "ise", "issi", "yahi", "yehi", "isi", "wahi", "same"]) && !hasAny(t, ["phones"])) {
    const q = qty && qty > 1 ? { quantity: qty } : {};
    if (state.view === "detail" && state.detailProductId) return env({ type: "select", ref: { kind: "id", productId: state.detailProductId }, ...q });
    if (state.comparisonIds.length === 0 && state.selectedProductId) return env({ type: "select", ref: { kind: "id", productId: state.selectedProductId }, ...q });
    return env({ type: "clarify", reason: "ambiguous_reference", question: locale === "hi-IN" ? "कौन सा फ़ोन? जैसे \"पहला वाला\" या मॉडल का नाम बोलिए।" : "Which phone? Say \"the first one\" or the model name." });
  }

  // 5) Checkout of an already selected product.
  if (hasAny(t, ["checkout", "buy"]) || hasPhrase(text, ["order karna", "order kar", "kharidna hai", "place order", "buy now"])) {
    if (!state.draft && !state.pendingConfirmation) return env({ type: "prepare_checkout" });
  }

  // 6) Pure confirmation / cancellation.
  if (isPure(n, CONFIRM_WORDS, ["karo", "kar", "do", "order"]) && !hasAny(t, ["nahi", "no", "cancel", "mat"])) return env({ type: "confirm" });
  if (isPure(n, CANCEL_WORDS, ["karo", "kar", "do", "de", "rehne", "order", "nahi", "chahiye", "mat"])) return env({ type: "cancel" });
  if (hasPhrase(text, ["rehne do", "rehne de", "cancel karo", "cancel kar do", "cancel the order", "mat karo", "order cancel"])) return env({ type: "cancel" });

  // 7) Filters / search.
  const f = extractFilters(n);
  if (hasPres && !f.touched && f.ambiguousAmount === null && (state.visibleProductIds.length > 0 || state.comparisonIds.length > 0 || !hasAny(t, ["chahiye", "want", "need"]))) {
    return { intent: { type: "set_presentation", ...pres }, locale };
  }
  const resetRequested = hasPhrase(text, RESET_WORDS);
  if (f.ambiguousAmount !== null && f.patch.maxPriceInr === undefined && f.patch.minPriceInr === undefined) {
    return env({
      type: "clarify",
      reason: "ambiguous_amount",
      candidateInr: f.ambiguousAmount,
      pendingPatch: { ...f.patch, maxPriceInr: f.ambiguousAmount },
    });
  }
  const phoneWords = hasAny(t, ["phone", "phones", "mobile", "smartphone", "smartphones", "handset", "options", "suggest", "recommend", "dikhao", "show"]);
  if (f.touched || (phoneWords && hasAny(t, ["chahiye", "want", "need", "dikhao", "show", "suggest", "recommend", "looking", "batao"]))) {
    const fresh = resetRequested || state.view === "welcome" || state.visibleProductIds.length === 0 && state.filters.maxPriceInr === null;
    return env({ type: fresh ? "search" : "update_filters", filters: f.patch });
  }

  return env({
    type: "clarify",
    reason: "unsupported",
    question:
      locale === "hi-IN"
        ? "माफ़ कीजिए, मैं समझ नहीं पाया। आप बजट, brand, battery/camera जैसी ज़रूरत, comparison या select बोल सकते हैं।"
        : "Sorry, I didn't catch that. You can tell me a budget, brands to include or avoid, priorities like battery or camera, or ask to compare or select a phone.",
  });
}

function findQuantity(n: NormalizedText): number | null {
  const t = n.tokens;
  for (let i = 0; i < t.length; i++) {
    if (["quantity", "qty"].includes(t[i])) {
      const q = quantityFromToken(t[i + 1]) ?? quantityFromToken(t[i - 1]);
      if (q) return q;
    }
    if (["make", "change"].includes(t[i]) && t[i + 1] === "it") {
      const q = quantityFromToken(t[i + 2]);
      if (q) return q;
    }
    const q = quantityFromToken(t[i]);
    if (q === null) continue;
    const next = t[i + 1];
    const next2 = t[i + 2];
    if (["chahiye", "piece", "pieces", "pcs", "units", "unit", "nos", "phones", "qty"].includes(next ?? "")) {
      // "do phones dikhao" is not a quantity; require chahiye/units semantics.
      if (next === "phones" && !["chahiye", "lunga", "order", "kar"].includes(next2 ?? "")) continue;
      return q;
    }
    if (next === "kar" && next2 === "do" && t.length <= 5 && t[i] !== "do") return q;
    if (t[i] !== "do" && next === "karo" && t.length <= 4) return q;
    if (["lunga", "chahiye"].includes(next2 ?? "") && ["phone", "piece", "units"].includes(next ?? "")) return q;
  }
  return null;
}

export const TOPIC_KEYWORDS: Record<string, string[]> = {
  processor: ["processor", "chipset", "cpu", "soc", "octa-core", "octa", "nm"],
  ram: ["ram"],
  storage: ["storage", "memory", "rom", "gb"],
  battery: ["battery", "mah", "backup"],
  camera: ["camera", "megapixel", "mp", "megapixels", "lens"],
  display: ["display", "screen", "amoled", "lcd", "oled", "poled"],
  refresh_rate: ["refresh", "hz", "120hz", "90hz"],
  five_g: ["5g"],
  performance_score: ["score", "performance"],
  demo: ["demo", "real", "asli", "fake", "sach", "prices", "price"],
};

export function detectTopic(n: NormalizedText): string {
  const order = ["refresh_rate", "processor", "ram", "storage", "battery", "camera", "display", "five_g", "performance_score", "demo"];
  for (const key of order) {
    if (n.tokens.some((t) => TOPIC_KEYWORDS[key].includes(t))) {
      if (key === "storage" && n.tokens.includes("ram")) continue;
      return key;
    }
  }
  return "general";
}
