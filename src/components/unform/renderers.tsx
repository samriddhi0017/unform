"use client";
/**
 * Unform's product component renderers, plugged into the SDK's
 * <UnformSurface components={...}> registry. Every action button sends the
 * server-provided descriptor back to /api/action; nothing executes locally.
 * Layout, density and emphasis come only from validated component props.
 */
import type { UiComponentOf } from "@unform-ai/core";
import { useUnform, type UnformComponentMap, type UnformComponentProps, type UnformFallbackProps } from "@unform-ai/react";
import { motion, useReducedMotion } from "motion/react";
import { AlertTriangle, BookOpen, Lightbulb, MessageCircleQuestion, Sparkles } from "lucide-react";
import { ProductGrid, ProductTile } from "./product-results";
import { ComparisonTable } from "./comparison";
import { OrderSummary, Receipt } from "./checkout";
import { ActionMenu, OrderHistory, PreferenceSummary, ProductDetail } from "./surfaces";
import { spring } from "./metrics";
import { Card } from "./ui";

export { ProductTile };

function ProductCard({ component, onAction }: UnformComponentProps<"product_card">) {
  const { busy } = useUnform();
  return (
    <div className="max-w-md">
      {component.props.highlight && <p className="mb-2 text-sm font-medium text-brand">{component.props.highlight}</p>}
      <ProductTile p={component.props.product} actions={component.actions} onAction={onAction} busy={busy} />
    </div>
  );
}

const sourceText = {
  model: "Answer written by Gemini, grounded in catalog context",
  catalog: "Computed from demo catalog",
  glossary: "From Unform glossary",
} as const;

function Explanation({ component }: UnformComponentProps<"explanation">) {
  const reduce = useReducedMotion();
  const { props } = component;
  return (
    <motion.section
      layout
      initial={reduce ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={spring}
      className="surface-card relative overflow-hidden rounded-[28px] border border-brand/15 bg-paper p-5 sm:p-6"
      aria-labelledby={`${component.id}-title`}
    >
      <div className="pointer-events-none absolute -right-10 -top-16 h-44 w-44 rounded-full bg-brand-soft blur-2xl" aria-hidden />
      <div className="relative flex gap-4">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand text-white shadow-[0_8px_20px_-10px_rgba(91,76,240,0.8)]" aria-hidden>
          <Lightbulb size={21} />
        </span>
        <div className="min-w-0">
          <h2 id={`${component.id}-title`} className="font-display text-[22px] font-semibold leading-tight tracking-tight">
            {props.title}
          </h2>
          <p className="mt-2 max-w-prose text-[16px] leading-relaxed text-ink-2">{props.body}</p>
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-black/[0.04] px-2.5 py-1 font-mono text-[10.5px] uppercase tracking-wider text-subtle">
            {props.source === "model" ? <Sparkles size={12} aria-hidden /> : <BookOpen size={12} aria-hidden />}
            {sourceText[props.source]}
          </p>
        </div>
      </div>
    </motion.section>
  );
}

function Clarification({ component }: UnformComponentProps<"clarification">) {
  const { sendTurn, busy } = useUnform();
  const reduce = useReducedMotion();
  const { props } = component;
  return (
    <motion.section
      initial={reduce ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={spring}
      className="surface-card rounded-[28px] border border-line/80 bg-paper p-5 sm:p-6"
      aria-live="polite"
    >
      <div className="flex gap-3.5">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-warn-soft text-warn" aria-hidden>
          <MessageCircleQuestion size={20} />
        </span>
        <p className="pt-1.5 text-[18px] leading-snug text-ink">{props.question}</p>
      </div>
      {props.suggestions.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2 sm:pl-[54px]">
          {props.suggestions.map((s, i) => (
            <motion.button
              key={s}
              type="button"
              initial={reduce ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...spring, delay: reduce ? 0 : 0.08 + i * 0.05 }}
              disabled={busy}
              onClick={() => void sendTurn(s)}
              className="max-w-full rounded-full border border-line-strong/80 bg-paper px-4 py-2 text-left text-[14px] font-medium text-ink transition hover:border-brand/50 hover:bg-brand-soft/40 active:scale-[0.98] disabled:opacity-45"
            >
              {s}
            </motion.button>
          ))}
        </div>
      )}
    </motion.section>
  );
}

function ErrorCard({ component }: UnformComponentProps<"error">) {
  return (
    <Card className="flex gap-3 border-danger/25 bg-danger-soft/50 p-5" aria-label="Error">
      <AlertTriangle className="shrink-0 text-danger" size={20} aria-hidden />
      <p role="alert">{component.props.message}</p>
    </Card>
  );
}

export function SafeFallback({ type, error }: UnformFallbackProps) {
  return (
    <Card className="p-4 text-sm text-ink-2">
      <p className="font-medium">Unsupported component “{type}”</p>
      <p className="text-subtle">It was not rendered because it failed validation: {error}</p>
    </Card>
  );
}

export const unformComponents: UnformComponentMap = {
  product_detail: ProductDetail,
  order_history: OrderHistory,
  preference_summary: PreferenceSummary,
  action_menu: ActionMenu,
  product_grid: ProductGrid,
  product_card: ProductCard,
  comparison_table: ComparisonTable,
  explanation: Explanation,
  clarification: Clarification,
  order_summary: OrderSummary,
  receipt: Receipt,
  error: ErrorCard,
};

export type { UiComponentOf };
