"use client";
import type { ActionDescriptor, ProductView } from "@unform-ai/core";
import clsx from "clsx";
import { motion } from "motion/react";
import { PhoneArt, variantFor } from "./phone-art";
import { Button } from "./ui";
import { spring } from "./metrics";

export function ActionButtons({
  actions,
  onAction,
  busy,
  size = "md",
  className,
  stretch = false,
}: {
  actions: ActionDescriptor[];
  onAction: (d: ActionDescriptor) => void;
  busy: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
  stretch?: boolean;
}) {
  if (!actions.length) return null;
  return (
    <div className={clsx("flex flex-wrap gap-2", className)}>
      {actions.map((a) => (
        <Button
          key={a.id}
          size={size}
          variant={a.style === "primary" ? "primary" : a.style === "danger" ? "danger" : "secondary"}
          disabled={busy}
          onClick={() => onAction(a)}
          data-action={a.action}
          className={clsx(stretch && "flex-1")}
        >
          {a.label}
        </Button>
      ))}
    </div>
  );
}

/** Tinted stage behind the phone illustration; shares a layoutId per product so it morphs between layouts. */
export function ArtStage({ p, size, className, badge = true, morph = true }: { p: ProductView; size: number; className?: string; badge?: boolean; morph?: boolean }) {
  return (
    <motion.div
      layoutId={morph ? `art-${p.id}` : undefined}
      transition={spring}
      className={clsx("relative flex shrink-0 items-center justify-center", className)}
      style={{ background: `radial-gradient(120% 90% at 50% 20%, ${p.accent}22, ${p.accent}0d 60%, transparent)`, borderRadius: 18 }}
    >
      <PhoneArt accent={p.accent} label={`${p.brand} ${p.model}`} size={size} variant={variantFor(p.id)} />
      {badge && p.position && (
        <span className="absolute left-1.5 top-1.5 flex h-6 min-w-6 items-center justify-center rounded-full bg-ink px-1.5 font-mono text-[11px] font-semibold text-white shadow-sm" aria-hidden>
          {p.position}
        </span>
      )}
    </motion.div>
  );
}
