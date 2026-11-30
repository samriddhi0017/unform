"use client";
/** Small Motion helpers for the landing page. All respect prefers-reduced-motion. */
import { useRef, useSyncExternalStore, type ReactNode } from "react";
import { MotionConfig, motion, useScroll, useSpring, useTransform } from "motion/react";

const EASE = [0.2, 0.7, 0.2, 1] as const;

const RM_QUERY = "(prefers-reduced-motion: reduce)";
function subscribeRm(cb: () => void) {
  const mq = window.matchMedia(RM_QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
/** Hydration-safe: the server and the first client render both assume motion is allowed. */
function usePrefersReducedMotion() {
  return useSyncExternalStore(subscribeRm, () => window.matchMedia(RM_QUERY).matches, () => false);
}
export { usePrefersReducedMotion };

export function Reveal({ children, className, delay = 0, y = 24 }: { children: ReactNode; className?: string; delay?: number; y?: number }) {
  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        className={className}
        initial={{ opacity: 0, y }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.25 }}
        transition={{ duration: 0.7, ease: EASE, delay }}
      >
        {children}
      </motion.div>
    </MotionConfig>
  );
}

/** Hero headline: words rise in one after another. */
export function HeroHeadline({ lines, className }: { lines: string[]; className?: string }) {
  let i = 0;
  return (
    <MotionConfig reducedMotion="user">
      <h1 className={className}>
        {lines.map((line, li) => (
          <span key={li} className="block">
            {line.split(" ").map((w, wi) => {
              const d = 0.08 + i++ * 0.06;
              return (
                <motion.span
                  key={wi}
                  className="inline-block whitespace-pre"
                  initial={{ opacity: 0, y: "0.4em", filter: "blur(8px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  transition={{ duration: 0.8, ease: EASE, delay: d }}
                >
                  {w}
                  {wi < line.split(" ").length - 1 ? " " : ""}
                </motion.span>
              );
            })}
          </span>
        ))}
      </h1>
    </MotionConfig>
  );
}

/** Vertical timeline whose line fills as the section scrolls through the viewport. */
export function ScrollTimeline({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 75%", "end 55%"] });
  const scaleY = useSpring(useTransform(scrollYProgress, [0, 1], [0, 1]), { stiffness: 120, damping: 30 });
  return (
    <div ref={ref} className={`relative ${className ?? ""}`}>
      <div className="absolute bottom-6 left-[19px] top-6 w-px bg-line" aria-hidden />
      <motion.div style={{ scaleY }} className="absolute bottom-6 left-[19px] top-6 w-px origin-top bg-ink" aria-hidden />
      {children}
    </div>
  );
}

/** Showcase entrance: slight scale-up as it scrolls into place. */
export function RiseIn({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = usePrefersReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "start 35%"] });
  const scale = useTransform(scrollYProgress, [0, 1], [0.94, 1]);
  const opacity = useTransform(scrollYProgress, [0, 0.6], [0.5, 1]);
  return (
    <motion.div ref={ref} style={reduce ? { scale: 1, opacity: 1 } : { scale, opacity }} className={className}>
      {children}
    </motion.div>
  );
}
