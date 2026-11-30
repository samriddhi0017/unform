import { formatInr, type Locale } from "@unform-ai/core";
import type { Filters, Priority } from "@/src/contracts/domain";

export const isHi = (l: Locale) => l === "hi-IN";

/** Amount phrased for speech: "20,000 रुपये" / "20,000 rupees". */
export function sayInr(amount: number, locale: Locale): string {
  const digits = formatInr(amount).replace("₹", "");
  return isHi(locale) ? `${digits} रुपये` : `${digits} rupees`;
}

const PRIORITY_LABEL: Record<Priority, Record<Locale, string>> = {
  battery: { "en-IN": "battery", "hi-IN": "battery" },
  camera: { "en-IN": "camera", "hi-IN": "camera" },
  performance: { "en-IN": "performance", "hi-IN": "performance" },
  display: { "en-IN": "display", "hi-IN": "display" },
  storage: { "en-IN": "storage", "hi-IN": "storage" },
  price: { "en-IN": "low price", "hi-IN": "कम दाम" },
};

export function joinList(items: string[], locale: Locale): string {
  if (items.length <= 1) return items.join("");
  const and = isHi(locale) ? "और" : "and";
  return `${items.slice(0, -1).join(", ")} ${and} ${items[items.length - 1]}`;
}

export function priorityPhrase(ps: Priority[], locale: Locale): string {
  return joinList(ps.map((p) => PRIORITY_LABEL[p][locale]), locale);
}

export function filterChips(f: Filters, priorities: Priority[], locale: Locale): { key: string; label: string }[] {
  const hi = isHi(locale);
  const chips: { key: string; label: string }[] = [];
  if (f.maxPriceInr !== null) chips.push({ key: "maxPrice", label: hi ? `${formatInr(f.maxPriceInr)} तक` : `Up to ${formatInr(f.maxPriceInr)}` });
  if (f.minPriceInr !== null) chips.push({ key: "minPrice", label: hi ? `${formatInr(f.minPriceInr)} से ऊपर` : `From ${formatInr(f.minPriceInr)}` });
  for (const b of f.excludedBrands) chips.push({ key: `exclude:${b}`, label: hi ? `${b} नहीं` : `No ${b}` });
  if (f.includedBrands.length) chips.push({ key: "include", label: hi ? `सिर्फ़ ${f.includedBrands.join(", ")}` : `Only ${f.includedBrands.join(", ")}` });
  if (f.minRamGb !== null) chips.push({ key: "minRam", label: `${f.minRamGb}+ GB RAM` });
  if (f.minStorageGb !== null) chips.push({ key: "minStorage", label: `${f.minStorageGb}+ GB storage` });
  priorities.forEach((p, i) => chips.push({ key: `priority:${p}`, label: `${i + 1}. ${PRIORITY_LABEL[p][locale]}` }));
  return chips;
}
