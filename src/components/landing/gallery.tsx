"use client";
/**
 * Side-by-side replays: the same six phones (budget ₹25,000, no Samsung),
 * rendered from four recorded turns whose only difference is what the user
 * asked for. Plus the single "for my father" turn for the access section.
 */
import clsx from "clsx";
import { MotionConfig, motion } from "motion/react";
import { journey, presentationOf, type RecordedTurn } from "./recorded";
import { RecordedSurface, ReplayProvider, WindowFrame } from "./recorded-surface";

const hinglish = journey("hinglish-journey").turns;
const EXAMPLES: { turn: RecordedTurn; name: string; note: string }[] = [
  { turn: hinglish[5], name: "Grid", note: "Full cards with every spec and the reasons each phone matched." },
  { turn: hinglish[2], name: "Spotlight", note: "One hero pick, the rest shrink to runners-up." },
  { turn: hinglish[3], name: "Simple", note: "Large type, fewer specs, plain words." },
  { turn: hinglish[4], name: "List", note: "Dense rows for quick scanning." },
];

function Chips({ turn }: { turn: RecordedTurn }) {
  const c = turn.response.ui[0];
  return (
    <div className="flex flex-wrap gap-1">
      <span className="rounded-md bg-ink px-1.5 py-0.5 font-mono text-[11px] text-white">{c.type}</span>
      {presentationOf(c)
        .filter((p) => !p.startsWith("emphasis"))
        .map((p) => (
          <span key={p} className="rounded-md bg-brand-soft px-1.5 py-0.5 font-mono text-[11px] text-brand">
            {p}
          </span>
        ))}
    </div>
  );
}

export function AdaptiveGallery() {
  return (
    <MotionConfig reducedMotion="user">
      <ReplayProvider>
        <ul className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:gap-6">
          {EXAMPLES.map((ex, i) => (
            <motion.li
              key={ex.name}
              initial={{ opacity: 0, y: 32 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.7, delay: (i % 2) * 0.12, ease: [0.2, 0.7, 0.2, 1] }}
              className="flex flex-col gap-3"
            >
              <div className="flex flex-col gap-2 px-1">
                <div>
                  <p className="font-display text-2xl font-semibold">{ex.name}</p>
                  <p className="text-sm text-subtle">{ex.note}</p>
                </div>
                <Chips turn={ex.turn} />
              </div>
              <WindowFrame
                className="h-[400px] lg:h-[440px]"
                caption={
                  <span className="text-ink-2">
                    You said: <span className="font-sans font-medium text-ink">&ldquo;{ex.turn.transcript}&rdquo;</span>
                  </span>
                }
              >
                <RecordedSurface ui={ex.turn.response.ui} label={`${ex.name} layout generated for: ${ex.turn.transcript}`} className="p-5 [zoom:0.55] lg:[zoom:0.58]" />
              </WindowFrame>
            </motion.li>
          ))}
        </ul>
      </ReplayProvider>
    </MotionConfig>
  );
}

/** One recorded turn in a frame, e.g. the "for my father" request. */
export function RecordedTurnFrame({ journeyName, turnIndex = 0, className }: { journeyName: string; turnIndex?: number; className?: string }) {
  const turn = journey(journeyName).turns[turnIndex];
  return (
    <ReplayProvider>
      <div className={clsx("flex flex-col gap-3", className)}>
        <div className="ml-auto max-w-[92%] rounded-3xl rounded-br-md bg-ink px-5 py-3.5 text-[17px] leading-snug text-white shadow-lg">&ldquo;{turn.transcript}&rdquo;</div>
        <div className="flex items-center gap-2 px-1">
          <Chips turn={turn} />
        </div>
        <WindowFrame className="h-[460px] lg:h-[520px]" caption={<span>{"<UnformSurface/>"} · simple density chosen from the request</span>}>
          <RecordedSurface ui={turn.response.ui} label={`Interface generated for: ${turn.transcript}`} className="p-5 [zoom:0.6] lg:[zoom:0.62]" />
        </WindowFrame>
      </div>
    </ReplayProvider>
  );
}
