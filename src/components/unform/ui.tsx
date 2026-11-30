import type { ButtonHTMLAttributes, ReactNode } from "react";
import clsx from "clsx";

export function Button({
  variant = "secondary",
  size = "md",
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "danger" | "ghost"; size?: "sm" | "md" | "lg" }) {
  return (
    <button
      type="button"
      {...rest}
      className={clsx(
        "inline-flex items-center justify-center gap-2 rounded-full font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        size === "sm" && "min-h-9 px-3.5 text-sm",
        size === "md" && "min-h-11 px-5 text-[15px]",
        size === "lg" && "min-h-13 px-6 text-base",
        variant === "primary" && "bg-ink text-white hover:bg-ink-2",
        variant === "secondary" && "border border-line-strong bg-paper text-ink hover:border-ink",
        variant === "danger" && "border border-danger/30 bg-paper text-danger hover:bg-danger-soft",
        variant === "ghost" && "text-ink-2 hover:bg-black/5",
        className,
      )}
    />
  );
}

export function Card({ children, className, as: As = "section", ...rest }: { children: ReactNode; className?: string; as?: "section" | "article" | "div"; "aria-label"?: string; "aria-labelledby"?: string }) {
  return (
    <As {...rest} className={clsx("rounded-3xl border border-line bg-paper shadow-[0_1px_0_rgba(21,20,26,0.04)]", className)}>
      {children}
    </As>
  );
}

export function Pill({ children, tone = "neutral", className, title }: { children: ReactNode; tone?: "neutral" | "accent" | "ok" | "warn" | "danger"; className?: string; title?: string }) {
  return (
    <span
      title={title}
      className={clsx(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium",
        tone === "neutral" && "bg-black/[0.05] text-ink-2",
        tone === "accent" && "bg-accent-soft text-accent",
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
    <span className={clsx("rounded-md border border-dashed border-line-strong px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-muted", className)}>
      Demo data
    </span>
  );
}
