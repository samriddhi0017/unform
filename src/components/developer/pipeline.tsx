"use client";
/** The turn lifecycle drawn with one real recorded turn's values. */
import { motion, useReducedMotion } from "motion/react";

export interface PipelineStage {
  step: string;
  title: string;
  value: string;
  caption: string;
}

export function Pipeline({ stages }: { stages: PipelineStage[] }) {
  const reduce = useReducedMotion();
  return (
    <ol className="mt-8 overflow-hidden rounded-2xl border border-line bg-paper" aria-label="How one turn becomes an interface">
      {stages.map((s, i) => (
        <motion.li
          key={s.step}
          initial={reduce ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: reduce ? 0 : 0.1 + i * 0.09, ease: [0.22, 1, 0.36, 1] }}
          className="relative grid grid-cols-1 gap-2 border-t border-line px-4 py-4 first:border-t-0 sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-6 sm:px-5"
        >
          <div className="flex items-start gap-3">
            <span className="relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink font-mono text-[11px] font-semibold text-white">{i + 1}</span>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-subtle">{s.step}</p>
              <p className="font-display text-[15px] font-semibold leading-snug text-ink">{s.title}</p>
            </div>
          </div>
          <div className="min-w-0 pl-9 sm:pl-0">
            <code className="block break-words rounded-md border border-line bg-porcelain px-2.5 py-1.5 font-mono text-[12px] leading-relaxed text-ink">{s.value}</code>
            <p className="mt-1.5 text-[13px] leading-relaxed text-ink-2">{s.caption}</p>
          </div>
        </motion.li>
      ))}
    </ol>
  );
}
