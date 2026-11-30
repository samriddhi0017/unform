"use client";
/**
 * The conventional half of the store: a regular product list with filter and
 * sort controls, fed by GET /api/products. Tiles can hand a product (or a set
 * to compare) to the embedded Unform panel through real server actions.
 */
import { useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { formatInr } from "@unform-ai/core";
import { BatteryFull, Camera, Cpu, MemoryStick, Search, Sparkles } from "lucide-react";
import { PhoneArt, variantFor } from "@/src/components/unform/phone-art";
import { Button, DemoTag } from "@/src/components/unform/ui";

export interface StoreProduct {
  id: string;
  brand: string;
  model: string;
  priceInr: number;
  batteryMah: number;
  rearCameraMp: number;
  frontCameraMp?: number;
  ramGb: number;
  storageGb: number;
  chipset: string;
  display: string;
  refreshRateHz?: number;
  fiveG?: boolean;
  stock: number;
  performanceScore: number;
  accent: string;
  isDemo: true;
}

type SortKey = "featured" | "price-asc" | "price-desc" | "battery" | "camera" | "performance";

const PRICE_CAPS = [15000, 20000, 25000, 30000, 40000];
const RAM_MINS = [6, 8, 12];
const MAX_COMPARE = 4;

const selectCls =
  "min-h-11 w-full cursor-pointer rounded-xl border border-line bg-porcelain px-3 text-[15px] text-ink transition-colors hover:border-line-strong focus-visible:border-brand";

export function Catalog({
  busy,
  unformListIds,
  onAskSelect,
  onAskCompare,
}: {
  busy: boolean;
  /** Product IDs currently shown in the Unform panel, in order. */
  unformListIds: string[];
  onAskSelect: (p: StoreProduct) => void;
  onAskCompare: (ids: string[]) => void;
}) {
  const [products, setProducts] = useState<StoreProduct[] | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [brand, setBrand] = useState("all");
  const [maxPrice, setMaxPrice] = useState(0);
  const [minRam, setMinRam] = useState(0);
  const [sort, setSort] = useState<SortKey>("featured");
  const [compare, setCompare] = useState<string[]>([]);

  useEffect(() => {
    let alive = true;
    fetch("/api/products", { cache: "no-store" })
      .then(async (res) => {
        const body = (await res.json()) as { notice?: string; products?: StoreProduct[]; error?: { message: string } };
        if (!res.ok || !body.products) throw new Error(body.error?.message ?? `HTTP ${res.status}`);
        if (alive) {
          setProducts(body.products);
          setNotice(body.notice ?? null);
        }
      })
      .catch((err: unknown) => alive && setLoadError(err instanceof Error ? err.message : String(err)));
    return () => {
      alive = false;
    };
  }, []);

  const brands = useMemo(() => [...new Set((products ?? []).map((p) => p.brand))].sort((a, b) => a.localeCompare(b)), [products]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = (products ?? []).filter(
      (p) =>
        (brand === "all" || p.brand === brand) &&
        (!maxPrice || p.priceInr <= maxPrice) &&
        (!minRam || p.ramGb >= minRam) &&
        (!q || `${p.brand} ${p.model} ${p.chipset}`.toLowerCase().includes(q)),
    );
    const by: Record<Exclude<SortKey, "featured">, (a: StoreProduct, b: StoreProduct) => number> = {
      "price-asc": (a, b) => a.priceInr - b.priceInr,
      "price-desc": (a, b) => b.priceInr - a.priceInr,
      battery: (a, b) => b.batteryMah - a.batteryMah,
      camera: (a, b) => b.rearCameraMp - a.rearCameraMp,
      performance: (a, b) => b.performanceScore - a.performanceScore,
    };
    return sort === "featured" ? list : [...list].sort((a, b) => by[sort](a, b) || a.id.localeCompare(b.id));
  }, [products, query, brand, maxPrice, minRam, sort]);

  const toggleCompare = (id: string) =>
    setCompare((c) => (c.includes(id) ? c.filter((x) => x !== id) : c.length >= MAX_COMPARE ? c : [...c, id]));

  const filtered = query || brand !== "all" || maxPrice || minRam;

  return (
    <section aria-labelledby="catalog-title" className="min-w-0">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 id="catalog-title" className="font-display text-3xl font-semibold tracking-tight">
            Smartphones
          </h1>
          <p className="mt-0.5 text-sm text-subtle" aria-live="polite">
            {products ? `Showing ${visible.length} of ${products.length} demo phones` : loadError ? "Could not load the catalog" : "Loading catalog…"}
          </p>
        </div>
        {filtered ? (
          <button
            type="button"
            className="min-h-10 text-sm font-medium text-brand underline-offset-2 hover:underline"
            onClick={() => {
              setQuery("");
              setBrand("all");
              setMaxPrice(0);
              setMinRam(0);
            }}
          >
            Clear filters
          </button>
        ) : null}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2.5 rounded-2xl border border-line bg-paper p-2.5 sm:grid-cols-2 xl:grid-cols-4 2xl:grid-cols-5" role="group" aria-label="Filter and sort">
        <label className="relative col-span-2 xl:col-span-4 2xl:col-span-1">
          <span className="sr-only">Search phones</span>
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-subtle" aria-hidden />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search model or chipset" className={clsx(selectCls, "cursor-text pl-9")} />
        </label>
        <label>
          <span className="sr-only">Brand</span>
          <select value={brand} onChange={(e) => setBrand(e.target.value)} className={selectCls}>
            <option value="all">All brands</option>
            {brands.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="sr-only">Maximum price</span>
          <select value={maxPrice} onChange={(e) => setMaxPrice(Number(e.target.value))} className={selectCls}>
            <option value={0}>Any price</option>
            {PRICE_CAPS.map((v) => (
              <option key={v} value={v}>
                Up to {formatInr(v)}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="sr-only">Minimum RAM</span>
          <select value={minRam} onChange={(e) => setMinRam(Number(e.target.value))} className={selectCls}>
            <option value={0}>Any RAM</option>
            {RAM_MINS.map((v) => (
              <option key={v} value={v}>
                {v} GB RAM or more
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="sr-only">Sort by</span>
          <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className={selectCls}>
            <option value="featured">Sort: Default</option>
            <option value="price-asc">Price: low to high</option>
            <option value="price-desc">Price: high to low</option>
            <option value="battery">Battery: largest first</option>
            <option value="camera">Rear camera MP: highest first</option>
            <option value="performance">Demo performance score</option>
          </select>
        </label>
      </div>

      {notice && <p className="mt-3 text-xs text-subtle">{notice}</p>}
      {loadError && (
        <p role="alert" className="mt-4 rounded-lg bg-danger-soft px-4 py-3 text-sm text-danger">
          Catalog unavailable: {loadError}
        </p>
      )}

      {products && visible.length === 0 && <p className="mt-8 text-center text-ink-2">No demo phones match these filters.</p>}

      <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 2xl:grid-cols-3">
        {visible.map((p) => {
          const unformPos = unformListIds.indexOf(p.id);
          const checked = compare.includes(p.id);
          return (
            <li key={p.id}>
              <article className="flex h-full flex-col rounded-2xl border border-line bg-paper transition-shadow hover:shadow-[0_18px_40px_-28px_rgba(21,20,26,0.45)]" aria-label={`${p.brand} ${p.model}`}>
                <div className="flex gap-4 p-4">
                  <div className="flex h-28 w-20 shrink-0 items-center justify-center rounded-xl bg-porcelain">
                    {/* Distinct label: PhoneArt derives its SVG gradient id from it, and the same
                        product can also be drawn in the Unform panel (ids must not collide). */}
                    <PhoneArt accent={p.accent} label={`${p.brand} ${p.model} catalog listing`} size={88} variant={variantFor(p.id)} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-subtle">{p.brand}</p>
                    <h2 className="text-base font-semibold leading-snug">
                      {p.model} ({p.ramGb}GB/{p.storageGb}GB)
                    </h2>
                    <p className="tabular mt-1 text-xl font-semibold">{formatInr(p.priceInr)}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                      <DemoTag />
                      {p.stock === 0 ? (
                        <span className="font-medium text-danger">Out of stock</span>
                      ) : p.stock <= 3 ? (
                        <span className="font-medium text-warn">Only {p.stock} left</span>
                      ) : (
                        <span className="text-ok">In stock</span>
                      )}
                    </div>
                    {unformPos >= 0 && (
                      <p className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-brand-soft px-1.5 py-0.5 text-[11px] font-medium text-brand">
                        <Sparkles size={11} aria-hidden /> #{unformPos + 1} in Unform&apos;s list
                      </p>
                    )}
                  </div>
                </div>
                <ul className="grid grid-cols-2 gap-x-3 gap-y-1 border-t border-line px-4 py-3 text-[13px] text-ink-2">
                  <li className="flex items-center gap-1.5">
                    <BatteryFull size={14} className="text-subtle" aria-hidden /> {p.batteryMah} mAh
                  </li>
                  <li className="flex items-center gap-1.5">
                    <Camera size={14} className="text-subtle" aria-hidden /> {p.rearCameraMp} MP rear
                  </li>
                  <li className="flex items-center gap-1.5">
                    <MemoryStick size={14} className="text-subtle" aria-hidden /> {p.ramGb} GB RAM
                  </li>
                  <li className="flex items-center gap-1.5">
                    <Cpu size={14} className="text-subtle" aria-hidden /> Score {p.performanceScore}
                  </li>
                  <li className="col-span-2 truncate text-subtle" title={`${p.chipset} · ${p.display}`}>
                    {p.chipset} · {p.display}
                  </li>
                </ul>
                <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3">
                  <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-accent"
                      checked={checked}
                      disabled={!checked && compare.length >= MAX_COMPARE}
                      onChange={() => toggleCompare(p.id)}
                    />
                    Compare
                  </label>
                  <Button size="sm" variant="secondary" disabled={busy || p.stock === 0} onClick={() => onAskSelect(p)} className="border-brand/40 text-brand hover:border-brand">
                    <Sparkles size={14} aria-hidden /> Ask Unform to select
                  </Button>
                </div>
              </article>
            </li>
          );
        })}
      </ul>

      {compare.length > 0 && (
        <div className="sticky bottom-3 z-10 mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ink bg-ink px-4 py-3 text-white shadow-lg" role="region" aria-label="Compare tray">
          <p className="text-sm">
            {compare.length} selected{compare.length < 2 ? " · pick at least 2" : ""}
            {compare.length >= MAX_COMPARE ? ` · maximum ${MAX_COMPARE}` : ""}
          </p>
          <div className="flex gap-2">
            <button type="button" className="min-h-9 rounded-full px-3 text-sm text-white/80 hover:bg-white/10" onClick={() => setCompare([])}>
              Clear
            </button>
            <button
              type="button"
              disabled={busy || compare.length < 2}
              onClick={() => onAskCompare(compare)}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-white px-4 text-sm font-medium text-ink disabled:opacity-50"
            >
              <Sparkles size={14} aria-hidden /> Ask Unform to compare
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
