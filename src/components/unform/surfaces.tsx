"use client";
/**
 * Non-list surfaces: a single-item detail page, the user's simulated order
 * history, the visible session memory, and a domain-agnostic "what you can
 * say" menu. All content comes from validated component props; buttons send
 * server descriptors via onAction, menu tiles send their utterance as a turn.
 */
import { formatInr } from "@unform-ai/core";
import { useUnform, type UnformComponentProps } from "@unform-ai/react";
import clsx from "clsx";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowUpRight, Brain, Compass, LayoutGrid, Mic, Package, Scale, ShieldCheck, Sparkles, UserRound, X } from "lucide-react";
import type { ReactNode } from "react";
import { ActionButtons, ArtStage } from "./parts";
import { spring, useIsHindi } from "./metrics";
import { DemoTag, Pill } from "./ui";

function Enter({ children, className, labelledBy, delay = 0 }: { children: ReactNode; className?: string; labelledBy: string; delay?: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.section
      initial={reduce ? false : { opacity: 0, y: 14, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={reduce ? { duration: 0 } : { ...spring, delay }}
      className={className}
      aria-labelledby={labelledBy}
    >
      {children}
    </motion.section>
  );
}

function SectionIcon({ children, tone = "brand" }: { children: ReactNode; tone?: "brand" | "ink" | "soft" }) {
  return (
    <span
      className={clsx(
        "flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl",
        tone === "brand" && "bg-brand text-white shadow-[0_8px_20px_-10px_rgba(91,76,240,0.8)]",
        tone === "ink" && "bg-ink text-white",
        tone === "soft" && "bg-brand-soft text-brand",
      )}
      aria-hidden
    >
      {children}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* product_detail                                                       */
/* ------------------------------------------------------------------ */

export function ProductDetail({ component, onAction }: UnformComponentProps<"product_detail">) {
  const { busy } = useUnform();
  const reduce = useReducedMotion();
  const hi = useIsHindi();
  const { product: p, specs, summary, note } = component.props;
  const lead = specs.filter((s) => s.emphasised).slice(0, 3);
  const titleId = `${component.id}-title`;
  const primary = component.actions.filter((a) => a.style === "primary");
  const others = component.actions.filter((a) => a.style !== "primary");

  return (
    <Enter labelledBy={titleId} className="surface-card relative overflow-hidden rounded-[32px] border border-line/80 bg-paper">
      <div className="grid gap-6 p-5 sm:p-7 @3xl:grid-cols-[minmax(240px,340px)_1fr] @3xl:gap-9">
        <div className="relative">
          <ArtStage p={p} size={220} badge={false} className="h-[280px] w-full @3xl:h-full @3xl:min-h-[380px]" />
          {p.position ? (
            <span className="absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1.5 font-mono text-[11.5px] font-semibold text-ink shadow-sm backdrop-blur">
              #{p.position} {hi ? "सूची में" : "in your list"}
            </span>
          ) : null}
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <header>
            <p className="text-xs font-medium uppercase tracking-[0.1em] text-subtle">{p.brand}</p>
            <h2 id={titleId} className="font-display text-3xl font-semibold leading-[1.05] tracking-tight text-ink sm:text-[40px]">
              {p.model}
            </h2>
            <div className="mt-3 flex flex-wrap items-end gap-3">
              <p className="tabular font-display text-[40px] font-semibold leading-none tracking-tight sm:text-5xl">{formatInr(p.priceInr)}</p>
              <div className="flex flex-wrap items-center gap-1.5 pb-1">
                <DemoTag />
                {p.stock === 0 ? (
                  <Pill tone="danger">{hi ? "स्टॉक में नहीं" : "Out of stock"}</Pill>
                ) : p.stock <= 3 ? (
                  <Pill tone="warn">{hi ? `सिर्फ़ ${p.stock} बचे` : `${p.stock} left`}</Pill>
                ) : (
                  <Pill tone="ok">{hi ? "स्टॉक में" : "In stock"}</Pill>
                )}
              </div>
            </div>
          </header>

          {lead.length > 0 && (
            <ul className={clsx("grid gap-2.5", lead.length >= 3 ? "@lg:grid-cols-3" : lead.length === 2 && "@lg:grid-cols-2")} aria-label={hi ? "मुख्य बातें" : "Key specs"}>
              {lead.map((s, i) => (
                <motion.li
                  key={s.key}
                  initial={reduce ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={reduce ? { duration: 0 } : { ...spring, delay: 0.08 + i * 0.06 }}
                  className="min-w-0 rounded-2xl bg-brand-soft/55 px-4 py-3.5"
                >
                  <p className="text-[12px] font-medium text-brand">{s.label}</p>
                  <p className="tabular mt-1 font-display text-[22px] font-semibold leading-tight text-ink">{s.value}</p>
                </motion.li>
              ))}
            </ul>
          )}

          <p className="max-w-prose text-[16px] leading-relaxed text-ink-2 sm:text-[17px]">{summary}</p>

          {(primary.length > 0 || others.length > 0) && (
            <div className="flex flex-col gap-2 @lg:flex-row @lg:flex-wrap">
              <ActionButtons actions={primary} onAction={onAction} busy={busy} size="lg" />
              <ActionButtons actions={others} onAction={onAction} busy={busy} size="lg" />
            </div>
          )}
        </div>
      </div>

      {specs.length > 0 && (
        <div className="border-t border-line/80 bg-black/[0.02] px-5 py-5 sm:px-7">
          <h3 className="text-[12px] font-semibold uppercase tracking-[0.08em] text-subtle">{hi ? "पूरी जानकारी" : "Full specifications"}</h3>
          <dl className="mt-3 grid gap-x-10 @2xl:grid-cols-2">
            {specs.map((s) => (
              <div key={s.key} className="flex items-baseline justify-between gap-4 border-b border-line/70 py-2.5 text-[15px] last:border-b-0">
                <dt className="shrink-0 text-subtle">{s.label}</dt>
                <dd className={clsx("tabular min-w-0 text-right", s.emphasised ? "font-semibold text-ink" : "text-ink-2")}>{s.value}</dd>
              </div>
            ))}
          </dl>
          {note && (
            <p className="mt-4 flex items-start gap-2 text-[12.5px] leading-snug text-subtle">
              <ShieldCheck size={14} className="mt-0.5 shrink-0" aria-hidden />
              {note}
            </p>
          )}
        </div>
      )}
    </Enter>
  );
}

/* ------------------------------------------------------------------ */
/* order_history                                                        */
/* ------------------------------------------------------------------ */

function formatWhen(iso: string) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

export function OrderHistory({ component, onAction }: UnformComponentProps<"order_history">) {
  const { busy } = useUnform();
  const reduce = useReducedMotion();
  const hi = useIsHindi();
  const { title, orders, emptyText, note } = component.props;
  const titleId = `${component.id}-title`;

  return (
    <Enter labelledBy={titleId} className="mx-auto w-full max-w-3xl space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-center gap-3.5">
          <SectionIcon tone="ink">
            <Package size={20} />
          </SectionIcon>
          <div>
            <h2 id={titleId} className="font-display text-[26px] font-semibold leading-tight tracking-tight">
              {title}
            </h2>
            <p className="text-sm text-subtle">
              {orders.length === 0 ? (hi ? "अभी कोई ऑर्डर नहीं" : "No orders yet") : hi ? `${orders.length} ऑर्डर` : `${orders.length} order${orders.length === 1 ? "" : "s"}`}
            </p>
          </div>
        </div>
        <Pill tone="warn">{hi ? "सिम्युलेटेड · कोई भुगतान नहीं" : "Simulated · no payment"}</Pill>
      </header>

      {orders.length === 0 ? (
        <div className="surface-card flex flex-col items-center gap-3 rounded-[28px] border border-dashed border-line-strong bg-paper px-6 py-12 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-black/[0.04] text-subtle" aria-hidden>
            <Package size={26} />
          </span>
          <p className="max-w-sm text-[16px] leading-snug text-ink-2">{emptyText}</p>
        </div>
      ) : (
        <ol className="space-y-3" aria-label={title}>
          {orders.map((o, i) => (
            <motion.li
              key={o.orderId}
              initial={reduce ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={reduce ? { duration: 0 } : { ...spring, delay: 0.05 + Math.min(i, 6) * 0.05 }}
            >
              <article className="surface-card overflow-hidden rounded-[24px] border border-line/80 bg-paper" aria-label={`Order ${o.reference}`}>
                <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-4 sm:px-6">
                  <div className="min-w-0">
                    <h3 className="font-display text-xl font-semibold tracking-tight">{o.reference}</h3>
                    <p className="text-[13px] text-subtle">
                      <time dateTime={o.createdAt}>{formatWhen(o.createdAt)}</time>
                    </p>
                  </div>
                  <Pill tone="warn">Simulated</Pill>
                </div>
                <ul className="divide-y divide-line/70 px-5 py-1 sm:px-6">
                  {o.lines.map((l) => (
                    <li key={l.productId} className="tabular flex items-baseline justify-between gap-3 py-2.5 text-[15px]">
                      <span className="min-w-0">
                        {l.brand} {l.model} <span className="text-subtle">× {l.quantity}</span>
                      </span>
                      <span className="shrink-0 text-ink-2">{formatInr(l.lineTotalInr)}</span>
                    </li>
                  ))}
                </ul>
                <div className="tabular flex items-end justify-between border-t border-dashed border-line-strong bg-black/[0.02] px-5 py-3 sm:px-6">
                  <span className="text-sm font-medium text-ink-2">Total</span>
                  <span className="font-display text-2xl font-semibold tracking-tight">{formatInr(o.totalInr)}</span>
                </div>
              </article>
            </motion.li>
          ))}
        </ol>
      )}

      <div className="space-y-3 px-1">
        <p className="flex items-start gap-2 text-[12.5px] leading-snug text-subtle">
          <ShieldCheck size={14} className="mt-0.5 shrink-0" aria-hidden />
          {note}
        </p>
        <ActionButtons actions={component.actions} onAction={onAction} busy={busy} size="md" />
      </div>
    </Enter>
  );
}

/* ------------------------------------------------------------------ */
/* preference_summary                                                   */
/* ------------------------------------------------------------------ */

export function PreferenceSummary({ component, onAction }: UnformComponentProps<"preference_summary">) {
  const { busy } = useUnform();
  const reduce = useReducedMotion();
  const hi = useIsHindi();
  const { title, items, emptyText } = component.props;
  const titleId = `${component.id}-title`;

  return (
    <Enter labelledBy={titleId} className="surface-card relative mx-auto w-full max-w-3xl overflow-hidden rounded-[28px] border border-brand/15 bg-paper p-5 sm:p-6">
      <div className="pointer-events-none absolute -right-12 -top-16 h-48 w-48 rounded-full bg-brand-soft blur-2xl" aria-hidden />
      <header className="relative flex items-center gap-3.5">
        <SectionIcon>
          <Brain size={20} />
        </SectionIcon>
        <div className="min-w-0">
          <h2 id={titleId} className="font-display text-[22px] font-semibold leading-tight tracking-tight sm:text-[24px]">
            {title}
          </h2>
          <p className="text-[13px] text-subtle">{hi ? "सिर्फ़ इस session में, आप कभी भी बदल सकते हैं" : "Only for this session. Change or remove anything."}</p>
        </div>
      </header>

      {items.length === 0 ? (
        <p className="relative mt-5 rounded-2xl border border-dashed border-line-strong px-4 py-6 text-center text-[15px] text-ink-2">{emptyText}</p>
      ) : (
        <ul className="relative mt-5 grid gap-2 @2xl:grid-cols-2" aria-label={title}>
          <AnimatePresence initial={false} mode="popLayout">
            {items.map((it, i) => (
              <motion.li
                key={it.key}
                layout
                initial={reduce ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.95, transition: { duration: 0.15 } }}
                transition={reduce ? { duration: 0 } : { ...spring, delay: 0.05 + Math.min(i, 8) * 0.04 }}
                className="flex items-center gap-3 rounded-2xl bg-black/[0.035] py-2.5 pl-4 pr-2"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[12px] text-subtle">{it.label}</p>
                  <p className="truncate text-[16px] font-semibold leading-snug text-ink" title={it.value}>
                    {it.value}
                  </p>
                </div>
                {it.removeAction && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onAction(it.removeAction!)}
                    data-action={it.removeAction.action}
                    aria-label={`${it.removeAction.label}: ${it.label}`}
                    title={it.removeAction.label}
                    className="flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-line-strong/80 bg-paper px-3 text-[13px] font-medium text-ink-2 transition hover:border-danger/40 hover:bg-danger-soft hover:text-danger active:scale-95 disabled:opacity-45"
                  >
                    <X size={15} aria-hidden />
                    <span className="hidden sm:inline">{it.removeAction.label}</span>
                  </button>
                )}
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}

      <ActionButtons actions={component.actions} onAction={onAction} busy={busy} size="sm" className="relative mt-4" />
    </Enter>
  );
}

/* ------------------------------------------------------------------ */
/* action_menu                                                          */
/* ------------------------------------------------------------------ */

function groupIcon(title: string, i: number) {
  const t = title.toLowerCase();
  if (/find|search|dhund|खोज/.test(t)) return <Compass size={17} />;
  if (/view|dikh|layout|interface|दिख/.test(t)) return <LayoutGrid size={17} />;
  if (/decide|compare|choose|फ़ैसला|तुलना/.test(t)) return <Scale size={17} />;
  if (/account|order|you|आप|खाता/.test(t)) return <UserRound size={17} />;
  return [<Compass key="a" size={17} />, <LayoutGrid key="b" size={17} />, <Scale key="c" size={17} />, <UserRound key="d" size={17} />][i % 4];
}

export function ActionMenu({ component, onAction }: UnformComponentProps<"action_menu">) {
  const { sendTurn, busy } = useUnform();
  const reduce = useReducedMotion();
  const hi = useIsHindi();
  const { title, subtitle, groups } = component.props;
  const titleId = `${component.id}-title`;
  const offsets = groups.map((_, gi) => groups.slice(0, gi).reduce((sum, g) => sum + g.items.length, 0));

  return (
    <Enter labelledBy={titleId} className="space-y-5">
      <header className="relative overflow-hidden rounded-[32px] bg-ink px-6 pb-7 pt-7 text-white sm:px-8">
        <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-brand/45 blur-3xl" aria-hidden />
        <div className="pointer-events-none absolute -bottom-24 left-10 h-48 w-48 rounded-full bg-brand/20 blur-3xl" aria-hidden />
        <p className="relative flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-white/60">
          <Sparkles size={13} aria-hidden /> {hi ? "बोलिए या टैप कीजिए" : "Say it or tap it"}
        </p>
        <h2 id={titleId} className="relative mt-2 max-w-2xl font-display text-[30px] font-semibold leading-[1.1] tracking-tight sm:text-[38px]">
          {title}
        </h2>
        {subtitle && <p className="relative mt-2 max-w-xl text-[15px] leading-relaxed text-white/75 sm:text-base">{subtitle}</p>}
      </header>

      <div className="grid gap-4 @2xl:grid-cols-2">
        {groups.map((g, gi) => (
          <div key={g.title} className="surface-card rounded-[26px] border border-line/80 bg-paper p-4 sm:p-5">
            <h3 className="flex items-center gap-2 px-1 text-[13px] font-semibold uppercase tracking-[0.08em] text-ink-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-soft text-brand" aria-hidden>
                {groupIcon(g.title, gi)}
              </span>
              {g.title}
            </h3>
            <ul className="mt-3 space-y-2">
              {g.items.map((it, ii) => {
                const delay = 0.06 + Math.min(offsets[gi]! + ii, 14) * 0.03;
                return (
                  <motion.li key={it.utterance} initial={reduce ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={reduce ? { duration: 0 } : { ...spring, delay }}>
                    <button
                      type="button"
                      disabled={busy}
                      data-utterance={it.utterance}
                      onClick={() => void sendTurn(it.utterance)}
                      className="group flex w-full items-start gap-3 rounded-2xl border border-transparent bg-black/[0.03] px-4 py-3 text-left transition hover:border-brand/30 hover:bg-brand-soft/45 active:scale-[0.99] disabled:opacity-45"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block text-[15.5px] font-semibold leading-snug text-ink">{it.label}</span>
                        {it.description && <span className="mt-0.5 block text-[13px] leading-snug text-subtle">{it.description}</span>}
                        <span className="mt-1.5 flex items-center gap-1.5 text-[13px] text-brand">
                          <Mic size={13} className="shrink-0" aria-hidden />
                          <span className="min-w-0">“{it.utterance}”</span>
                        </span>
                      </span>
                      <ArrowUpRight size={17} className="mt-0.5 shrink-0 text-subtle transition group-hover:text-brand" aria-hidden />
                    </button>
                  </motion.li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      <ActionButtons actions={component.actions} onAction={onAction} busy={busy} size="sm" />
    </Enter>
  );
}
