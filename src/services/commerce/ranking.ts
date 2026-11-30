/**
 * Deterministic search and ranking. Hard filters (budget, brand exclusion/
 * inclusion, stock, RAM/storage minimums) are applied first; soft
 * preferences then produce an explicit weighted score. Ties break by id.
 */
import type { Filters, Priority, Product } from "@/src/contracts/domain";
import type { Locale, ProductView } from "@unform-ai/core";

export const MAX_VISIBLE = 6;

const clamp = (x: number) => Math.max(0, Math.min(1, x));

export function attributeScores(p: Product, filters: Filters): Record<Priority, number> {
  const isOled = /amoled|oled|poled/i.test(p.display);
  const budget = filters.maxPriceInr ?? 40000;
  return {
    battery: clamp((p.batteryMah - 4000) / 2000),
    camera: clamp(Math.log2(p.rearCameraMp / 12) / Math.log2(200 / 12)),
    performance: p.performanceScore / 100,
    display: clamp((isOled ? 0.6 : 0) + ((p.refreshRateHz - 60) / 84) * 0.4),
    storage: clamp(Math.log2(p.storageGb / 64) / 3),
    price: clamp(1 - p.priceInr / Math.max(budget, 1)),
  };
}

const PRIORITY_WEIGHTS = [1.0, 0.8, 0.6, 0.5, 0.4, 0.3];
const BASELINE_WEIGHT = 0.15;

export function scoreProduct(p: Product, filters: Filters, priorities: Priority[]): number {
  const s = attributeScores(p, filters);
  let total = 0;
  (Object.keys(s) as Priority[]).forEach((k) => {
    const idx = priorities.indexOf(k);
    const w = idx >= 0 ? PRIORITY_WEIGHTS[idx] ?? 0.3 : BASELINE_WEIGHT;
    total += w * s[k];
  });
  return Math.round(total * 10000) / 10000;
}

export function passesHardFilters(p: Product, f: Filters): boolean {
  if (p.stock <= 0) return false;
  if (f.maxPriceInr !== null && p.priceInr > f.maxPriceInr) return false;
  if (f.minPriceInr !== null && p.priceInr < f.minPriceInr) return false;
  const brand = p.brand.toLowerCase();
  if (f.excludedBrands.some((b) => b.toLowerCase() === brand)) return false;
  if (f.includedBrands.length > 0 && !f.includedBrands.some((b) => b.toLowerCase() === brand)) return false;
  if (f.minRamGb !== null && p.ramGb < f.minRamGb) return false;
  if (f.minStorageGb !== null && p.storageGb < f.minStorageGb) return false;
  return true;
}

export interface SearchResult {
  ranked: { product: Product; score: number }[];
  totalMatches: number;
}

export function searchCatalog(catalog: Product[], filters: Filters, priorities: Priority[], limit = MAX_VISIBLE): SearchResult {
  const matches = catalog.filter((p) => passesHardFilters(p, filters));
  const ranked = matches
    .map((product) => ({ product, score: scoreProduct(product, filters, priorities) }))
    .sort((a, b) => b.score - a.score || (a.product.id < b.product.id ? -1 : a.product.id > b.product.id ? 1 : 0));
  return { ranked: ranked.slice(0, limit), totalMatches: matches.length };
}

/** Grounded, deterministic reasons for a product given the active priorities. */
export function reasonsFor(p: Product, priorities: Priority[], peers: Product[], locale: Locale): string[] {
  const hi = locale === "hi-IN";
  const out: string[] = [];
  const maxBy = (k: (x: Product) => number) => Math.max(...peers.map(k));
  for (const pr of priorities.slice(0, 3)) {
    switch (pr) {
      case "battery":
        out.push(
          p.batteryMah >= maxBy((x) => x.batteryMah)
            ? hi ? `${p.batteryMah} mAh — इस list में सबसे बड़ी battery` : `${p.batteryMah} mAh — largest battery in this list`
            : hi ? `${p.batteryMah} mAh battery` : `${p.batteryMah} mAh battery`,
        );
        break;
      case "camera":
        out.push(
          p.rearCameraMp >= maxBy((x) => x.rearCameraMp)
            ? hi ? `${p.rearCameraMp} MP rear camera — list में सबसे ज़्यादा MP` : `${p.rearCameraMp} MP rear camera — highest MP here`
            : hi ? `${p.rearCameraMp} MP rear camera` : `${p.rearCameraMp} MP rear camera`,
        );
        break;
      case "performance":
        out.push(hi ? `Demo performance score ${p.performanceScore}/100` : `Demo performance score ${p.performanceScore}/100`);
        break;
      case "display":
        out.push(`${p.display}, ${p.refreshRateHz} Hz`);
        break;
      case "storage":
        out.push(hi ? `${p.ramGb} GB RAM, ${p.storageGb} GB storage` : `${p.ramGb} GB RAM, ${p.storageGb} GB storage`);
        break;
      case "price":
        out.push(
          p.priceInr <= Math.min(...peers.map((x) => x.priceInr))
            ? hi ? "इस list में सबसे सस्ता" : "Lowest price in this list"
            : hi ? "Budget के अंदर" : "Within budget",
        );
        break;
    }
  }
  if (out.length === 0) out.push(hi ? `${p.ramGb} GB RAM · ${p.batteryMah} mAh · ${p.rearCameraMp} MP` : `${p.ramGb} GB RAM · ${p.batteryMah} mAh · ${p.rearCameraMp} MP`);
  if (p.stock > 0 && p.stock <= 3) out.push(hi ? `सिर्फ ${p.stock} stock में (demo)` : `Only ${p.stock} left (demo stock)`);
  return out;
}

export function toView(p: Product, extra: { position?: number; reasons?: string[] } = {}): ProductView {
  return {
    id: p.id,
    brand: p.brand,
    model: p.model,
    priceInr: p.priceInr,
    batteryMah: p.batteryMah,
    rearCameraMp: p.rearCameraMp,
    ramGb: p.ramGb,
    storageGb: p.storageGb,
    chipset: p.chipset,
    display: p.display,
    stock: p.stock,
    performanceScore: p.performanceScore,
    accent: p.accent,
    isDemo: true,
    position: extra.position,
    reasons: extra.reasons ?? [],
  };
}
