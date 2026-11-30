"use client";
/**
 * Spec metrics for product renderers. Values come straight from validated
 * ProductView props; meter fill is relative to the best value in the list the
 * user is looking at (so it never invents an absolute "quality" score).
 */
import { formatInr, type Emphasis, type ProductView } from "@unform-ai/core";
import { useUnform } from "@unform-ai/react";
import clsx from "clsx";
import { motion, useReducedMotion } from "motion/react";
import { BatteryFull, Camera, Cpu, HardDrive, IndianRupee, Smartphone } from "lucide-react";
import type { ReactNode } from "react";

export const spring = { type: "spring", stiffness: 380, damping: 34, mass: 0.9 } as const;
export const softSpring = { type: "spring", stiffness: 220, damping: 30 } as const;

export function useIsHindi(): boolean {
  const { lastTurn, snapshot } = useUnform();
  return (lastTurn?.locale ?? snapshot?.locale ?? "en-IN") === "hi-IN";
}

interface MetricDef {
  key: Emphasis;
  icon: ReactNode;
  label: (hi: boolean, simple: boolean) => string;
  /** Raw comparable number, higher = better (null when not numeric). */
  value: (p: ProductView) => number | null;
  display: (p: ProductView) => string;
  /** Plain-language reading for the simple density. */
  plain: (p: ProductView, hi: boolean) => string;
}

const icon = (C: typeof BatteryFull) => <C size={16} strokeWidth={2} aria-hidden />;

export const METRICS: Record<Emphasis, MetricDef> = {
  battery: {
    key: "battery",
    icon: icon(BatteryFull),
    label: (hi, simple) => (simple ? (hi ? "बैटरी" : "Battery life") : "Battery"),
    value: (p) => p.batteryMah,
    display: (p) => `${p.batteryMah.toLocaleString("en-IN")} mAh`,
    plain: (p, hi) =>
      p.batteryMah >= 6000 ? (hi ? "बहुत बड़ी बैटरी" : "Very big battery") : p.batteryMah >= 5000 ? (hi ? "बड़ी बैटरी" : "Big battery") : hi ? "ठीक-ठाक बैटरी" : "Average battery",
  },
  camera: {
    key: "camera",
    icon: icon(Camera),
    label: (hi, simple) => (simple ? (hi ? "कैमरा" : "Camera") : "Rear camera"),
    value: (p) => p.rearCameraMp,
    display: (p) => `${p.rearCameraMp} MP`,
    plain: (p, hi) => (hi ? `${p.rearCameraMp} MP कैमरा` : `${p.rearCameraMp} MP camera`),
  },
  performance: {
    key: "performance",
    icon: icon(Cpu),
    label: (hi, simple) => (simple ? (hi ? "स्पीड" : "Speed") : "Demo perf."),
    value: (p) => p.performanceScore,
    display: (p) => `${p.performanceScore}/100`,
    plain: (p, hi) => (p.performanceScore >= 70 ? (hi ? "तेज़ चलता है" : "Fast") : p.performanceScore >= 55 ? (hi ? "रोज़ के काम आराम से" : "Smooth for daily use") : hi ? "बेसिक काम के लिए" : "For basic use"),
  },
  storage: {
    key: "storage",
    icon: icon(HardDrive),
    label: (hi, simple) => (simple ? (hi ? "जगह" : "Space") : "Memory"),
    value: (p) => p.storageGb,
    display: (p) => `${p.ramGb}/${p.storageGb} GB`,
    plain: (p, hi) => (hi ? `${p.storageGb} GB जगह` : `${p.storageGb} GB space`),
  },
  display: {
    key: "display",
    icon: icon(Smartphone),
    label: (hi, simple) => (simple ? (hi ? "स्क्रीन" : "Screen") : "Display"),
    value: () => null,
    display: (p) => p.display,
    plain: (p) => p.display,
  },
  price: {
    key: "price",
    icon: icon(IndianRupee),
    label: (hi, simple) => (simple ? (hi ? "कीमत" : "Price") : "Price"),
    // Cheaper is better: invert so the meter fills for the cheapest phone.
    value: (p) => 1 / Math.max(1, p.priceInr),
    display: (p) => formatInr(p.priceInr),
    plain: (p) => formatInr(p.priceInr),
  },
};

const DEFAULT_ORDER: Emphasis[] = ["battery", "camera", "performance", "storage", "display", "price"];

/** Emphasised metrics first (in engine order), then the defaults. Price is shown separately, so skipped. */
export function orderedMetrics(emphasis: readonly Emphasis[]): Emphasis[] {
  const seen = new Set<Emphasis>();
  const out: Emphasis[] = [];
  for (const k of [...emphasis, ...DEFAULT_ORDER]) {
    if (k === "price" || seen.has(k)) continue;
    seen.add(k);
    out.push(k);
  }
  return out;
}

/** Best value per metric in the visible list, for relative meters. */
export function metricMax(products: readonly ProductView[]): Partial<Record<Emphasis, number>> {
  const out: Partial<Record<Emphasis, number>> = {};
  for (const k of DEFAULT_ORDER) {
    const vals = products.map((p) => METRICS[k].value(p)).filter((v): v is number => v !== null);
    if (vals.length) out[k] = Math.max(...vals);
  }
  return out;
}

export function fraction(k: Emphasis, p: ProductView, max: Partial<Record<Emphasis, number>>): number | null {
  const v = METRICS[k].value(p);
  const m = max[k];
  if (v === null || !m) return null;
  return Math.max(0.06, Math.min(1, v / m));
}

export function MeterBar({ value, tone = "brand", className, delay = 0, align = "left" }: { value: number; tone?: "brand" | "ink" | "muted"; className?: string; delay?: number; align?: "left" | "right" }) {
  const reduce = useReducedMotion();
  return (
    <div className={clsx("relative h-1.5 w-full overflow-hidden rounded-full bg-black/[0.06]", className)} aria-hidden>
      <motion.div
        className={clsx(
          "absolute inset-y-0 rounded-full",
          align === "left" ? "left-0" : "right-0",
          tone === "brand" && "bg-gradient-to-r from-brand/80 to-brand",
          tone === "ink" && "bg-ink/70",
          tone === "muted" && "bg-ink/20",
        )}
        initial={reduce ? false : { width: 0 }}
        animate={{ width: `${Math.round(value * 100)}%` }}
        transition={reduce ? { duration: 0 } : { ...softSpring, delay }}
      />
    </div>
  );
}

/** A labelled spec meter. `size="lg"` is used for emphasised (priority) metrics. */
export function Metric({ k, p, max, size = "md", simple = false, hi, delay = 0, priority = false }: { k: Emphasis; p: ProductView; max: Partial<Record<Emphasis, number>>; size?: "sm" | "md" | "lg"; simple?: boolean; hi: boolean; delay?: number; priority?: boolean }) {
  const def = METRICS[k];
  const f = fraction(k, p, max);
  if (simple) {
    return (
      <div className="flex items-center gap-3 rounded-2xl bg-black/[0.035] px-3.5 py-3">
        <span className={clsx("flex h-9 w-9 shrink-0 items-center justify-center rounded-full", priority ? "bg-brand text-white" : "bg-white text-ink-2")}>{def.icon}</span>
        <div className="min-w-0">
          <p className="text-[13px] text-subtle">{def.label(hi, true)}</p>
          <p className="text-lg font-semibold leading-tight text-ink">{def.plain(p, hi)}</p>
        </div>
      </div>
    );
  }
  if (size === "lg") {
    return (
      <div className={clsx("min-w-0 rounded-2xl p-3", priority ? "bg-brand-soft/55" : "bg-black/[0.03]")}>
        <span className="flex items-center gap-1.5 whitespace-nowrap text-[12px] text-ink-2">
          <span className={priority ? "text-brand" : "text-subtle"}>{def.icon}</span>
          {def.label(hi, false)}
        </span>
        <p className="tabular mt-1 truncate font-display text-[19px] font-semibold leading-tight text-ink">{def.display(p)}</p>
        {f !== null && <MeterBar value={f} tone={priority ? "brand" : "muted"} className="mt-2 h-1.5" delay={delay} />}
      </div>
    );
  }
  if (size === "sm") {
    return (
      <div className="min-w-0">
        <span className="flex items-center gap-1.5 whitespace-nowrap text-[11.5px] text-subtle">
          <span className={priority ? "text-brand" : "text-subtle"}>{def.icon}</span>
          {def.label(hi, false)}
        </span>
        <p className="tabular mt-0.5 truncate text-[13.5px] font-semibold text-ink">{def.display(p)}</p>
        {f !== null && <MeterBar value={f} tone={priority ? "brand" : "muted"} className="mt-1 !h-1" delay={delay} />}
      </div>
    );
  }
  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between gap-2">
        <span className="flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[13px] text-ink-2">
          <span className={priority ? "text-brand" : "text-subtle"}>{def.icon}</span>
          {def.label(hi, false)}
        </span>
        <span className="tabular min-w-0 truncate whitespace-nowrap text-[15px] font-semibold text-ink">{def.display(p)}</span>
      </div>
      {f !== null && <MeterBar value={f} tone={priority ? "brand" : "muted"} className="mt-1.5" delay={delay} />}
    </div>
  );
}
