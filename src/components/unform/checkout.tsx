"use client";
import { formatInr, type ActionDescriptor } from "@unform-ai/core";
import { useUnform, type UnformComponentProps } from "@unform-ai/react";
import clsx from "clsx";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, Minus, Plus, ShieldCheck, ShoppingBag } from "lucide-react";
import { ActionButtons, ArtStage } from "./parts";
import { spring, useIsHindi } from "./metrics";
import { Button, DemoTag, Pill } from "./ui";

function Rolling({ value, className }: { value: string | number; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <span className={clsx("relative inline-flex overflow-hidden", className)}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={String(value)}
          initial={reduce ? false : { y: "70%", opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={reduce ? { opacity: 0 } : { y: "-70%", opacity: 0 }}
          transition={spring}
          className="inline-block"
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

export function OrderSummary({ component, onAction }: UnformComponentProps<"order_summary">) {
  const { busy } = useUnform();
  const reduce = useReducedMotion();
  const hi = useIsHindi();
  const { props } = component;
  const p = props.product;
  const isQty = (a: ActionDescriptor) => a.action === "update_quantity" && typeof a.input.quantity === "number";
  const dec = component.actions.find((a) => isQty(a) && (a.input.quantity as number) < props.quantity);
  const inc = component.actions.find((a) => isQty(a) && (a.input.quantity as number) > props.quantity);
  const confirm = component.actions.filter((a) => a.style === "primary");
  const others = component.actions.filter((a) => a !== dec && a !== inc && a.style !== "primary");

  const stepBtn = (a: ActionDescriptor | undefined, icon: React.ReactNode, fallback: string) => (
    <button
      type="button"
      disabled={!a || busy}
      onClick={() => a && onAction(a)}
      aria-label={a?.label ?? fallback}
      data-action={a?.action}
      className="flex h-11 w-11 items-center justify-center rounded-full border border-line-strong/80 bg-paper text-ink transition hover:border-ink/40 active:scale-95 disabled:opacity-35"
    >
      {icon}
    </button>
  );

  return (
    <motion.section
      initial={reduce ? false : { opacity: 0, y: 14, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={spring}
      className="surface-card mx-auto w-full max-w-xl overflow-hidden rounded-[28px] border border-line/80 bg-paper"
      aria-labelledby={`${component.id}-title`}
    >
      <div className="flex items-center justify-between gap-3 px-5 pb-1 pt-5 sm:px-6">
        <h2 id={`${component.id}-title`} className="flex items-center gap-2 font-display text-[22px] font-semibold tracking-tight">
          <ShoppingBag size={20} aria-hidden /> Order summary
        </h2>
        <Pill tone="warn">Simulated · draft</Pill>
      </div>
      <div className="flex items-center gap-4 px-5 py-4 sm:px-6">
        <ArtStage p={p} size={76} badge={false} className="h-[96px] w-[78px]" />
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-subtle">{p.brand}</p>
          <p className="font-display text-xl font-semibold leading-tight">{p.model}</p>
          <p className="tabular mt-0.5 text-[13px] text-subtle">
            {p.ramGb}/{p.storageGb} GB · {p.batteryMah} mAh · {p.rearCameraMp} MP
          </p>
          <DemoTag className="mt-1.5" />
        </div>
      </div>
      <dl className="tabular mx-5 space-y-3 rounded-[20px] bg-black/[0.03] px-4 py-4 text-[15px] sm:mx-6">
        <div className="flex items-center justify-between">
          <dt className="text-subtle">{hi ? "एक फ़ोन की कीमत" : "Unit price"}</dt>
          <dd>{formatInr(props.unitPriceInr)}</dd>
        </div>
        <div className="flex items-center justify-between">
          <dt className="text-subtle">{hi ? "संख्या" : "Quantity"}</dt>
          <div className="flex items-center gap-3">
            {stepBtn(dec, <Minus size={17} aria-hidden />, "Decrease quantity")}
            <dd className="min-w-7 text-center font-display text-2xl font-semibold" aria-live="polite">
              {props.quantity}
            </dd>
            {stepBtn(inc, <Plus size={17} aria-hidden />, "Increase quantity")}
          </div>
        </div>
        <div className="flex items-end justify-between border-t border-line pt-3">
          <dt className="font-display text-lg font-semibold">Total</dt>
          <dd>
            <Rolling value={formatInr(props.totalInr)} className="font-display text-3xl font-semibold tracking-tight" />
          </dd>
        </div>
      </dl>
      <div className="space-y-3 px-5 pb-5 pt-4 sm:px-6">
        {confirm.map((a) => (
          <Button key={a.id} variant="brand" size="lg" className="w-full" disabled={busy} onClick={() => onAction(a)} data-action={a.action}>
            <Check size={18} aria-hidden /> {a.label}
          </Button>
        ))}
        <ActionButtons actions={others} onAction={onAction} busy={busy} size="md" stretch />
        <p className="flex items-start gap-2 text-[12.5px] leading-snug text-subtle">
          <ShieldCheck size={14} className="mt-0.5 shrink-0" aria-hidden />
          {props.note}
        </p>
      </div>
    </motion.section>
  );
}

export function Receipt({ component, onAction }: UnformComponentProps<"receipt">) {
  const { busy } = useUnform();
  const reduce = useReducedMotion();
  const { props } = component;
  return (
    <motion.section
      initial={reduce ? false : { opacity: 0, y: 16, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={spring}
      className="surface-card mx-auto w-full max-w-xl overflow-hidden rounded-[28px] border border-line/80 bg-paper"
      aria-labelledby={`${component.id}-title`}
    >
      <div className="relative overflow-hidden bg-ink px-6 pb-6 pt-7 text-white">
        <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-brand/40 blur-3xl" aria-hidden />
        <motion.div
          initial={reduce ? false : { scale: 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 420, damping: 18, delay: 0.1 }}
          className="relative mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-ok text-white shadow-[0_8px_24px_-8px_rgba(26,127,75,0.8)]"
          aria-hidden
        >
          <Check size={26} strokeWidth={3} />
        </motion.div>
        <p className="relative font-mono text-[11px] uppercase tracking-[0.14em] text-white/60">Simulated order confirmed</p>
        <h2 id={`${component.id}-title`} className="relative mt-1 font-display text-[32px] font-semibold tracking-tight">
          {props.reference}
        </h2>
      </div>
      <ul className="divide-y divide-line/80 px-6">
        {props.lines.map((l) => (
          <li key={l.productId} className="tabular flex justify-between gap-3 py-3.5 text-[15px]">
            <span>
              {l.brand} {l.model} <span className="text-subtle">× {l.quantity}</span>
            </span>
            <span className="font-medium">{formatInr(l.lineTotalInr)}</span>
          </li>
        ))}
      </ul>
      <div className="tabular flex items-end justify-between border-t border-dashed border-line-strong px-6 py-4">
        <span className="font-display text-lg font-semibold">Total</span>
        <span className="font-display text-3xl font-semibold tracking-tight">{formatInr(props.totalInr)}</span>
      </div>
      <div className="space-y-3 bg-black/[0.025] px-6 py-4">
        <p className="text-sm leading-snug text-ink-2">{props.note}</p>
        <p className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-subtle">
          <DemoTag /> Order {props.orderId.slice(0, 8)}… · {new Date(props.createdAt).toLocaleString("en-IN")}
        </p>
        <ActionButtons actions={component.actions} onAction={onAction} busy={busy} size="sm" />
      </div>
    </motion.section>
  );
}
