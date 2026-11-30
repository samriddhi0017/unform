import type { ButtonHTMLAttributes, ReactNode } from "react";
import clsx from "clsx";

export function Button({
  variant = "secondary",
  size = "md",
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "danger" | "ghost" | "brand"; size?: "sm" | "md" | "lg" }) {
  return (
    <button
      type="button"
      {...rest}
      className={clsx(
        "inline-flex select-none items-center justify-center gap-2 rounded-full font-medium transition-[background-color,border-color,color,box-shadow,transform] duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 disabled:active:scale-100",
        size === "sm" && "min-h-9 px-3.5 text-[13px]",
        size === "md" && "min-h-11 px-5 text-[15px]",
        size === "lg" && "min-h-13 px-6 text-base",
        variant === "primary" && "bg-ink text-white shadow-[0_1px_2px_rgba(0,0,0,0.12)] hover:bg-ink-2",
        variant === "brand" && "bg-brand text-white shadow-[0_6px_16px_-6px_rgba(91,76,240,0.55)] hover:bg-brand/90",
        variant === "secondary" && "border border-line-strong/80 bg-paper text-ink hover:border-ink/40 hover:bg-white",
        variant === "danger" && "border border-danger/25 bg-paper text-danger hover:bg-danger-soft",
        variant === "ghost" && "text-ink-2 hover:bg-black/[0.05]",
        className,
      )}
    />
  );
}

export function Card({ children, className, as: As = "section", ...rest }: { children: ReactNode; className?: string; as?: "section" | "article" | "div"; "aria-label"?: string; "aria-labelledby"?: string }) {
  return (
    <As {...rest} className={clsx("surface-card rounded-[26px] border border-line/80 bg-paper", className)}>
      {children}
    </As>
  );
}

export function Pill({ children, tone = "neutral", className, title }: { children: ReactNode; tone?: "neutral" | "accent" | "ok" | "warn" | "danger"; className?: string; title?: string }) {
  return (
    <span
      title={title}
      className={clsx(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium",
        tone === "neutral" && "bg-black/[0.045] text-ink-2",
        tone === "accent" && "bg-brand-soft text-brand",
        tone === "ok" && "bg-ok-soft text-ok",
        tone === "warn" && "bg-warn-soft text-warn",
        tone === "danger" && "bg-danger-soft text-danger",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function DemoTag({ className }: { className?: string }) {
  return (
    <span className={clsx("inline-flex items-center rounded-md border border-dashed border-line-strong px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-subtle", className)}>
      Demo data
    </span>
  );
}
