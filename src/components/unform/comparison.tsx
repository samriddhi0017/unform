"use client";
/**
 * comparison_table renderer. presentation.layout "bars" draws head-to-head
 * meters from props.scores (emphasised rows first) with the full spec table
 * one tap away; "table" shows the full table directly.
 */
import { formatInr, type Emphasis, type UiComponentOf } from "@unform-ai/core";
import { useUnform, type UnformComponentProps } from "@unform-ai/react";
import clsx from "clsx";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ChevronDown, Crown, Table2 } from "lucide-react";
import { useState } from "react";
import { ActionButtons, ArtStage } from "./parts";
import { softSpring, spring, useIsHindi } from "./metrics";
import { DemoTag, Pill } from "./ui";

type Props = UiComponentOf<"comparison_table">["props"];

/** Remembers "full table" expansion per comparison id across re-renders/remounts within the page. */
const expanded = new Map<string, boolean>();

const ROW_FOR: Record<Emphasis, string> = { battery: "battery", camera: "camera", performance: "performance", display: "display", storage: "storage", price: "price" };

function orderedScoreRows(props: Props) {
  const emph = props.presentation.emphasis.map((e) => ROW_FOR[e]);
  const rows = props.rows.filter((r) => Array.isArray(props.scores[r.key]) && props.scores[r.key]!.length === props.products.length);
  const pri = emph.map((k) => rows.find((r) => r.key === k)).filter((r): r is (typeof rows)[number] => !!r);
  const rest = rows.filter((r) => !pri.includes(r));
  return { pri, rest };
}

function SpecTable({ props }: { props: Props }) {
  const simple = props.presentation.density === "simple";
  return (
    <div className="relative overflow-x-auto">
      <table className={clsx("w-full border-collapse text-left", simple ? "min-w-[420px] text-base" : "min-w-[480px] text-sm")}>
        <caption className="sr-only">Side-by-side comparison of {props.products.map((p) => p.model).join(", ")}</caption>
        <thead>
          <tr>
            <th scope="col" className="w-40 px-5 py-3 align-bottom text-[11px] font-medium uppercase tracking-[0.08em] text-subtle">
              Spec
            </th>
            {props.products.map((p) => (
              <th key={p.id} scope="col" className="px-4 py-3 align-bottom">
                <span className="block text-[11px] font-medium uppercase tracking-[0.08em] text-subtle">
                  #{p.position} · {p.brand}
                </span>
                <span className="block font-display text-[15px] font-semibold leading-tight text-ink">{p.model}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {props.rows.map((r) => (
            <tr key={r.key} className="border-t border-line/80 even:bg-black/[0.015]">
              <th scope="row" className="px-5 py-3 font-medium text-ink-2">
                {r.label}
              </th>
              {r.values.map((v, i) => (
                <td key={i} className={clsx("tabular px-4 py-3", r.bestIndex === i ? "font-semibold text-brand" : "text-ink")}>
                  {v}
                  {r.bestIndex === i && <span className="sr-only"> (best in row)</span>}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Bar({ value, best, align, delay }: { value: number; best: boolean; align: "left" | "right"; delay: number }) {
  const reduce = useReducedMotion();
  return (
    <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-black/[0.06]" aria-hidden>
      <motion.div
        className={clsx("absolute inset-y-0 rounded-full", align === "left" ? "left-0" : "right-0", best ? "bg-brand" : "bg-ink/25")}
        initial={reduce ? false : { width: 0 }}
        animate={{ width: `${Math.max(4, Math.round(value * 100))}%` }}
        transition={reduce ? { duration: 0 } : { ...softSpring, delay }}
      />
    </div>
  );
}

function BarsView({ props }: { props: Props }) {
  const { pri, rest } = orderedScoreRows(props);
  const simple = props.presentation.density === "simple";
  const rows = simple ? (pri.length ? pri : rest.slice(0, 3)) : [...pri, ...rest];
  const two = props.products.length === 2;
  const hi = useIsHindi();
  return (
    <ul className="space-y-1 px-4 pb-2 sm:px-6" aria-label={hi ? "Head-to-head (relative scores)" : "Head-to-head (relative scores)"}>
      {rows.map((r, ri) => {
        const scores = props.scores[r.key]!;
        const priority = pri.includes(r);
        return (
          <li key={r.key} className={clsx("rounded-2xl px-3 py-3", priority && "bg-brand-soft/45")}>
            <div className="mb-2 flex items-center justify-center gap-2">
              <span className={clsx("font-medium text-ink-2", simple || priority ? "text-[15px]" : "text-[13px]")}>{r.label}</span>
              {priority && <Pill tone="accent" className="!px-2 !py-0.5 text-[10.5px]">{hi ? "आपकी प्राथमिकता" : "Your priority"}</Pill>}
            </div>
            {two ? (
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                {[0, 1].map((i) => (
                  <div key={i} className={clsx("flex min-w-0 flex-col gap-1.5", i === 0 ? "order-1 items-end" : "order-3 items-start")}>
                    <span className={clsx("tabular flex items-center gap-1 truncate font-semibold", simple || priority ? "text-lg" : "text-[15px]", r.bestIndex === i ? "text-brand" : "text-ink")}>
                      {r.bestIndex === i && <Crown size={14} aria-label="best in row" />}
                      {r.values[i]}
                    </span>
                    <Bar value={scores[i]!} best={r.bestIndex === i} align={i === 0 ? "right" : "left"} delay={0.06 * ri} />
                  </div>
                ))}
                <span className="order-2 h-8 w-px bg-line" aria-hidden />
              </div>
            ) : (
              <div className="space-y-2">
                {props.products.map((p, i) => (
                  <div key={p.id} className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3">
                    <span className="truncate text-[13px] text-ink-2">{p.model}</span>
                    <Bar value={scores[i]!} best={r.bestIndex === i} align="left" delay={0.06 * ri} />
                    <span className={clsx("tabular text-[13px] font-semibold", r.bestIndex === i ? "text-brand" : "text-ink")}>{r.values[i]}</span>
                  </div>
                ))}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function ComparisonTable({ component, onAction }: UnformComponentProps<"comparison_table">) {
  const { busy } = useUnform();
  const reduce = useReducedMotion();
  const hi = useIsHindi();
  const { props } = component;
  const bars = props.presentation.layout === "bars";
  const simple = props.presentation.density === "simple";
  const [open, setOpenState] = useState(() => expanded.get(component.id) ?? false);
  const setOpen = (v: boolean) => {
    expanded.set(component.id, v);
    setOpenState(v);
  };
  const two = props.products.length === 2;

  return (
    <motion.section
      transition={spring}
      initial={reduce ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="surface-card min-w-0 overflow-hidden rounded-[28px] border border-line/80 bg-paper"
      aria-labelledby={`${component.id}-title`}
      data-layout={props.presentation.layout}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-2 pt-5 sm:px-6">
        <div className="flex items-center gap-2.5">
          <h2 id={`${component.id}-title`} className={clsx("font-display font-semibold tracking-tight", simple ? "text-3xl" : "text-[26px]")}>
            {props.title}
          </h2>
          <DemoTag />
        </div>
        <ActionButtons actions={component.actions} onAction={onAction} busy={busy} size="sm" />
      </div>

      <div className={clsx("grid gap-3 px-4 py-4 sm:px-6", two ? "grid-cols-[1fr_auto_1fr]" : props.products.length === 3 ? "grid-cols-3" : "grid-cols-2 @2xl:grid-cols-4")}>
        {props.products.map((p, i) => (
          <div key={p.id} className={clsx("flex min-w-0 flex-col items-center gap-2 rounded-[22px] bg-black/[0.025] p-3 text-center sm:p-4 @2xl:flex-row @2xl:gap-4 @2xl:text-left", two && (i === 0 ? "order-1" : "order-3"))}>
            <ArtStage p={p} size={simple ? 80 : 64} className={simple ? "h-[96px] w-[76px]" : "h-[80px] w-[64px]"} />
            <div className="min-w-0 @2xl:flex-1">
              <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-subtle">{p.brand}</p>
              <p className={clsx("font-display font-semibold leading-tight text-ink", simple ? "text-xl" : "text-[16px] sm:text-lg")}>{p.model}</p>
              <p className="tabular mt-0.5 font-display text-lg font-semibold">{formatInr(p.priceInr)}</p>
            </div>
            <ActionButtons actions={props.productActions[p.id] ?? []} onAction={onAction} busy={busy} size={simple ? "md" : "sm"} className="justify-center" />
          </div>
        ))}
        {two && (
          <span className="order-2 flex items-center justify-center self-center font-display text-sm font-semibold text-subtle" aria-hidden>
            vs
          </span>
        )}
      </div>

      {bars ? (
        <>
          <BarsView props={props} />
          <div className="border-t border-line/80">
            <button
              type="button"
              onClick={() => setOpen(!open)}
              aria-expanded={open}
              aria-controls={`${component.id}-table`}
              className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left text-[14px] font-medium text-ink-2 hover:bg-black/[0.02] sm:px-6"
            >
              <span className="flex items-center gap-2">
                <Table2 size={16} aria-hidden /> {hi ? "पूरी spec table" : "Full spec table"}
              </span>
              <ChevronDown size={18} className={clsx("transition-transform", open && "rotate-180")} aria-hidden />
            </button>
            <AnimatePresence initial={false}>
              {open && (
                <motion.div
                  id={`${component.id}-table`}
                  initial={reduce ? false : { height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
                  transition={softSpring}
                  className="overflow-hidden"
                >
                  <SpecTable props={props} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </>
      ) : (
        <div className="border-t border-line/80">
          <SpecTable props={props} />
        </div>
      )}
      {props.note && <p className="border-t border-line/80 bg-black/[0.015] px-5 py-3 text-[12.5px] leading-snug text-subtle sm:px-6">{props.note}</p>}
    </motion.section>
  );
}
