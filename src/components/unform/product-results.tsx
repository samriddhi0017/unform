"use client";
/**
 * product_grid renderer. The engine picks props.presentation from the user's
 * intent; this file only turns those validated props into one of three
 * layouts. Every product keeps a stable layoutId, so the same phones morph
 * between spotlight, grid and list instead of being replaced.
 */
import { formatInr, type ActionDescriptor, type Change, type Emphasis, type ProductView } from "@unform-ai/core";
import { useUnform, type UnformComponentProps } from "@unform-ai/react";
import clsx from "clsx";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "motion/react";
import { ArrowRight, Check, Minus, Plus, Sparkles } from "lucide-react";
import { ActionButtons, ArtStage } from "./parts";
import { METRICS, Metric, metricMax, orderedMetrics, spring, useIsHindi } from "./metrics";
import { DemoTag, Pill } from "./ui";

type Max = Partial<Record<Emphasis, number>>;
/** Reference maxima when a tile is rendered alone (e.g. /store compact grid). */
const ABS_MAX: Max = { battery: 7000, camera: 200, performance: 100, storage: 512 };

interface TileProps {
  p: ProductView;
  actions: ActionDescriptor[];
  onAction: (d: ActionDescriptor) => void;
  busy: boolean;
  compact?: boolean;
  emphasis?: Emphasis[];
  simple?: boolean;
  max?: Max;
}

function articleLabel(p: ProductView) {
  return `${p.position ? `Option ${p.position}: ` : ""}${p.brand} ${p.model}`;
}

function StockTag({ p, hi }: { p: ProductView; hi: boolean }) {
  if (p.stock === 0) return <Pill tone="danger">{hi ? "स्टॉक में नहीं" : "Out of stock"}</Pill>;
  if (p.stock <= 3) return <Pill tone="warn">{hi ? `सिर्फ़ ${p.stock} बचे` : `${p.stock} left`}</Pill>;
  return null;
}

/** Card used by the grid layout (and exported for /store). */
export function ProductTile({ p, actions, onAction, busy, compact = false, emphasis = [], simple = false, max = ABS_MAX }: TileProps) {
  const hi = useIsHindi();
  const order = orderedMetrics(emphasis);
  const primary = emphasis.filter((e) => e !== "price").slice(0, 2);
  const lead = primary.length ? primary : order.slice(0, simple ? 2 : 0);
  const rest = order.filter((k) => !lead.includes(k) && k !== "display").slice(0, simple ? 0 : 4 - lead.length);
  return (
    <motion.article
      layout="position"
      aria-label={articleLabel(p)}
      className={clsx("surface-card flex h-full flex-col rounded-[26px] border border-line/80 bg-paper", simple ? "gap-5 p-5 sm:p-6" : "gap-4 p-4 sm:p-5")}
    >
      <div className="flex items-start gap-4">
        <ArtStage p={p} size={simple ? 96 : compact ? 64 : 84} className={simple ? "h-[124px] w-[96px]" : compact ? "h-[84px] w-[66px]" : "h-[106px] w-[82px]"} />
        <div className="min-w-0 flex-1 pt-0.5">
          <p className={clsx("font-medium uppercase tracking-[0.08em] text-subtle", simple ? "text-[13px]" : "text-[11px]")}>{p.brand}</p>
          <h3 className={clsx("font-display font-semibold leading-tight text-ink", simple ? "text-2xl" : "text-[19px]")}>{p.model}</h3>
          <p className={clsx("tabular mt-1 font-display font-semibold tracking-tight", simple ? "text-[32px] leading-none" : "text-2xl")}>{formatInr(p.priceInr)}</p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <DemoTag />
            <StockTag p={p} hi={hi} />
          </div>
        </div>
      </div>
      {lead.length > 0 && (
        <div className={clsx("grid gap-2", !simple && lead.length > 1 && "grid-cols-2")}>
          {lead.map((k, i) => (
            <Metric key={k} k={k} p={p} max={max} size="lg" simple={simple} hi={hi} priority={emphasis.includes(k)} delay={0.05 * i} />
          ))}
        </div>
      )}
      {rest.length > 0 && (
        <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
          {rest.map((k, i) => (
            <Metric key={k} k={k} p={p} max={max} size="sm" hi={hi} delay={0.1 + 0.04 * i} />
          ))}
        </div>
      )}
      {!compact && !simple && <p className="text-[12.5px] leading-snug text-subtle">{p.chipset} · {p.display}</p>}
      {p.reasons.length > 0 && (
        <ul className="space-y-1.5 border-t border-line/80 pt-3">
          {p.reasons.slice(0, simple ? 1 : 3).map((r) => (
            <li key={r} className={clsx("flex gap-2 leading-snug text-ink-2", simple ? "text-base" : "text-[13px]")}>
              <Check size={simple ? 17 : 14} className="mt-0.5 shrink-0 text-brand" aria-hidden />
              {r}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-auto">
        <ActionButtons actions={actions} onAction={onAction} busy={busy} size={simple ? "lg" : "sm"} stretch={simple} />
      </div>
    </motion.article>
  );
}

function SpotlightHero({ p, actions, onAction, busy, emphasis, simple, max }: Required<Omit<TileProps, "compact">>) {
  const hi = useIsHindi();
  const order = orderedMetrics(emphasis);
  const lead = (emphasis.filter((e) => e !== "price").length ? emphasis.filter((e) => e !== "price") : order).slice(0, simple ? 2 : 3);
  const rest = simple ? [] : order.filter((k) => !lead.includes(k));
  return (
    <motion.article
      layout="position"
      aria-label={articleLabel(p)}
      className="surface-card relative grid gap-6 overflow-hidden rounded-[32px] border border-line/80 bg-paper p-5 sm:p-7 @2xl:grid-cols-[minmax(220px,300px)_1fr] @2xl:gap-8"
    >
      <div className="relative">
        <ArtStage p={p} size={simple ? 190 : 210} badge={false} className="h-[260px] w-full @2xl:h-full @2xl:min-h-[320px]" />
        <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1.5 text-[12px] font-semibold text-brand shadow-sm backdrop-blur">
          <Sparkles size={14} aria-hidden /> {hi ? "सबसे अच्छा विकल्प" : "Best match"} · #{p.position ?? 1}
        </span>
      </div>
      <div className="flex min-w-0 flex-col gap-5">
        <div>
          <p className={clsx("font-medium uppercase tracking-[0.1em] text-subtle", simple ? "text-sm" : "text-xs")}>{p.brand}</p>
          <h3 className={clsx("font-display font-semibold leading-[1.05] text-ink", simple ? "text-4xl" : "text-3xl sm:text-[40px]")}>{p.model}</h3>
          <div className="mt-3 flex flex-wrap items-end gap-3">
            <p className="tabular font-display text-[40px] font-semibold leading-none tracking-tight sm:text-5xl">{formatInr(p.priceInr)}</p>
            <div className="flex items-center gap-1.5 pb-1">
              <DemoTag />
              <StockTag p={p} hi={hi} />
            </div>
          </div>
        </div>
        <div className={clsx("grid gap-2.5", lead.length >= 3 ? "@lg:grid-cols-3" : lead.length === 2 && "@lg:grid-cols-2")}>
          {lead.map((k, i) => (
            <Metric key={k} k={k} p={p} max={max} size="lg" simple={simple} hi={hi} priority={emphasis.includes(k)} delay={0.08 * i} />
          ))}
        </div>
        {rest.length > 0 && (
          <ul className="flex flex-wrap gap-2 text-[13px] text-ink-2">
            {rest.map((k) => (
              <li key={k} className="inline-flex items-center gap-1.5 rounded-full bg-black/[0.04] px-3 py-1.5">
                <span className="text-subtle">{METRICS[k].icon}</span>
                <span className="tabular">{METRICS[k].display(p)}</span>
              </li>
            ))}
            <li className="inline-flex items-center rounded-full bg-black/[0.04] px-3 py-1.5">{p.chipset}</li>
          </ul>
        )}
        {p.reasons.length > 0 && (
          <ul className="space-y-2">
            {p.reasons.slice(0, simple ? 2 : 3).map((r) => (
              <li key={r} className={clsx("flex gap-2.5 leading-snug text-ink-2", simple ? "text-lg" : "text-[15px]")}>
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
                  <Check size={13} strokeWidth={3} aria-hidden />
                </span>
                {r}
              </li>
            ))}
          </ul>
        )}
        <ActionButtons actions={actions} onAction={onAction} busy={busy} size="lg" className="mt-auto" />
      </div>
    </motion.article>
  );
}

function RunnerUp({ p, actions, onAction, busy, emphasis, simple, max }: Required<Omit<TileProps, "compact">>) {
  const hi = useIsHindi();
  const k = orderedMetrics(emphasis)[0]!;
  return (
    <motion.article layout="position" aria-label={articleLabel(p)} className={clsx("surface-card flex h-full items-center gap-3 rounded-[22px] border border-line/80 bg-paper", simple ? "p-4" : "p-3")}>
      <ArtStage p={p} size={simple ? 54 : 46} className={simple ? "h-[70px] w-[54px]" : "h-[60px] w-[48px]"} />
      <div className="min-w-0 flex-1">
        <h3 className={clsx("truncate font-semibold leading-tight text-ink", simple ? "text-lg" : "text-[14px]")}>{p.model}</h3>
        <p className={clsx("tabular font-display font-semibold", simple ? "text-xl" : "text-[15px]")}>{formatInr(p.priceInr)}</p>
        <p className={clsx("tabular truncate text-subtle", simple ? "text-sm" : "text-[12px]")}>
          {p.brand} · {simple ? METRICS[k].plain(p, hi) : METRICS[k].display(p)}
        </p>
        <span className="sr-only">{fractionLabel(p, k, max)}</span>
      </div>
      <ActionButtons actions={actions} onAction={onAction} busy={busy} size={simple ? "md" : "sm"} />
    </motion.article>
  );
}

function fractionLabel(p: ProductView, k: Emphasis, max: Max) {
  const v = METRICS[k].value(p);
  const m = max[k];
  return v !== null && m ? `${Math.round((v / m) * 100)}% of the best ${k} in this list` : "";
}

function ListRow({ p, actions, onAction, busy, emphasis, simple, max }: Required<Omit<TileProps, "compact">>) {
  const hi = useIsHindi();
  const cols = orderedMetrics(emphasis).filter((k) => k !== "display").slice(0, simple ? 2 : 3);
  return (
    <motion.article layout="position" aria-label={articleLabel(p)} className={clsx("flex items-center gap-3 sm:gap-4", simple ? "px-4 py-4 sm:px-5" : "px-3.5 py-3 sm:px-5")}>
      <span className={clsx("tabular hidden w-5 shrink-0 text-center font-mono text-subtle sm:block", simple ? "text-base" : "text-[13px]")} aria-hidden>
        {p.position}
      </span>
      <ArtStage p={p} size={simple ? 48 : 38} badge={false} className={simple ? "h-[62px] w-[48px]" : "h-[50px] w-[40px]"} />
      <div className="min-w-0 flex-1">
        <p className={clsx("uppercase tracking-[0.08em] text-subtle", simple ? "text-xs" : "text-[10.5px]")}>
          <span className="sm:hidden">#{p.position} · </span>
          {p.brand}
        </p>
        <h3 className={clsx("truncate font-semibold leading-tight text-ink", simple ? "text-lg" : "text-[15px]")}>{p.model}</h3>
        <p className={clsx("tabular truncate text-ink-2 @3xl:hidden", simple ? "text-[15px]" : "text-[12.5px]")}>
          {cols.map((k) => (simple ? METRICS[k].plain(p, hi) : METRICS[k].display(p))).join(" · ")}
        </p>
        <p className={clsx("tabular mt-0.5 font-display font-semibold @lg:hidden", simple ? "text-xl" : "text-base")}>{formatInr(p.priceInr)}</p>
      </div>
      <div className="hidden shrink-0 gap-5 @3xl:flex">
        {cols.map((k, i) => (
          <div key={k} className={simple ? "w-40" : "w-32"}>
            <Metric k={k} p={p} max={max} size="sm" hi={hi} priority={emphasis.includes(k)} delay={0.04 * i} />
          </div>
        ))}
      </div>
      <p className={clsx("tabular hidden w-[100px] shrink-0 text-right font-display font-semibold @lg:block", simple ? "text-xl" : "text-lg")}>{formatInr(p.priceInr)}</p>
      <ActionButtons actions={actions} onAction={onAction} busy={busy} size={simple ? "md" : "sm"} className="shrink-0" />
    </motion.article>
  );
}

const changeIcon = { added: Plus, removed: Minus, changed: ArrowRight } as const;

export function ChangesStrip({ changes }: { changes: Change[] }) {
  const reduce = useReducedMotion();
  const hi = useIsHindi();
  if (!changes.length) return null;
  return (
    <motion.div
      key={changes.map((c) => c.label).join("|")}
      initial={reduce ? false : { opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={spring}
      role="status"
      aria-label="What changed"
      className="flex flex-wrap items-center gap-2 rounded-[20px] border border-brand/15 bg-gradient-to-r from-brand-soft/90 to-brand-soft/40 px-3 py-2.5"
    >
      <span className="flex items-center gap-1.5 px-1 text-[12px] font-semibold uppercase tracking-[0.08em] text-brand">
        <Sparkles size={14} aria-hidden /> {hi ? "क्या बदला" : "What changed"}
      </span>
      {changes.map((c, i) => {
        const Icon = changeIcon[c.kind];
        return (
          <motion.span
            key={c.label}
            initial={reduce ? false : { opacity: 0, scale: 0.9, y: 4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ ...spring, delay: reduce ? 0 : 0.12 + i * 0.07 }}
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[13px] font-medium text-ink shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
          >
            <span
              className={clsx(
                "flex h-4 w-4 items-center justify-center rounded-full",
                c.kind === "added" && "bg-ok-soft text-ok",
                c.kind === "removed" && "bg-danger-soft text-danger",
                c.kind === "changed" && "bg-brand-soft text-brand",
              )}
              aria-hidden
            >
              <Icon size={11} strokeWidth={3} />
            </span>
            <span className="sr-only">{c.kind}: </span>
            {c.label}
          </motion.span>
        );
      })}
    </motion.div>
  );
}

export function ProductGrid({ component, onAction }: UnformComponentProps<"product_grid">) {
  const { busy } = useUnform();
  const reduce = useReducedMotion();
  const { props } = component;
  const { layout, density, emphasis } = props.presentation;
  const simple = density === "simple";
  const max = metricMax(props.products);
  const hi = useIsHindi();
  const runnersLabel = hi ? "ये भी अच्छे विकल्प हैं" : "Also a good fit";
  const common = { onAction, busy, emphasis, simple, max };
  const itemTransition = reduce ? { duration: 0 } : spring;

  return (
    <section aria-labelledby={`${component.id}-title`} className="space-y-4" data-layout={layout} data-density={density}>
      <header className="flex flex-col gap-3 @2xl:flex-row @2xl:items-end @2xl:justify-between">
        <div className="min-w-0">
          <h2 id={`${component.id}-title`} className={clsx("font-display font-semibold tracking-tight", simple ? "text-3xl" : "text-[26px] leading-tight")}>
            {props.title}
          </h2>
          {props.subtitle && <p className={clsx("mt-1 text-subtle", simple ? "text-base" : "text-sm")}>{props.subtitle}</p>}
        </div>
        <ActionButtons actions={component.actions} onAction={onAction} busy={busy} size="sm" className="shrink-0" />
      </header>
      {props.filters.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Active filters">
          {props.filters.map((f) => (
            <li key={f.key}>
              <Pill tone={f.key.startsWith("exclude") ? "danger" : f.key.startsWith("priority") ? "accent" : "neutral"} className={simple ? "px-3 py-1.5 text-sm" : ""}>
                {f.label}
              </Pill>
            </li>
          ))}
        </ul>
      )}
      <ChangesStrip changes={props.changes} />
      {props.products.length > 0 ? (
        <LayoutGroup id={`grid-${component.id}`}>
          <motion.ol
            layout
            transition={itemTransition}
            aria-label="Results in order"
            className={clsx(
              layout === "grid" && clsx("grid gap-4", simple ? "@2xl:grid-cols-2" : "@xl:grid-cols-2 @4xl:grid-cols-3"),
              layout === "spotlight" && "grid gap-3 @xl:grid-cols-2 @4xl:grid-cols-3",
              layout === "list" && "surface-card flex flex-col divide-y divide-line/80 overflow-hidden rounded-[26px] border border-line/80 bg-paper",
            )}
            style={{ borderRadius: layout === "list" ? 26 : 0 }}
          >
            <AnimatePresence mode="popLayout" initial={false}>
              {props.products.map((p, i) => {
                const actions = props.productActions[p.id] ?? [];
                const hero = layout === "spotlight" && i === 0;
                const items = [];
                if (layout === "spotlight" && i === 1)
                  items.push(
                    <motion.li key="runners-label" layout aria-hidden initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="col-span-full px-1 pt-1 text-[12px] font-semibold uppercase tracking-[0.08em] text-subtle">
                      {runnersLabel}
                    </motion.li>,
                  );
                items.push(
                  <motion.li
                    key={p.id}
                    layout
                    initial={reduce ? false : { opacity: 0, scale: 0.94, y: 12 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.9, transition: { duration: 0.18 } }}
                    transition={{ ...itemTransition, delay: reduce ? 0 : Math.min(i, 6) * 0.025 }}
                    className={clsx("flex min-w-0 flex-col", hero && "col-span-full")}
                  >
                    {layout === "list" ? (
                      <ListRow p={p} actions={actions} {...common} />
                    ) : hero ? (
                      <SpotlightHero p={p} actions={actions} {...common} />
                    ) : layout === "spotlight" ? (
                      <RunnerUp p={p} actions={actions} {...common} />
                    ) : (
                      <ProductTile p={p} actions={actions} {...common} />
                    )}
                  </motion.li>,
                );
                return items;
              })}
            </AnimatePresence>
          </motion.ol>
        </LayoutGroup>
      ) : null}
    </section>
  );
}
