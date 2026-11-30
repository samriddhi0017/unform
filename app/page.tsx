import Link from "next/link";
import { ArrowRight, Code2, Store } from "lucide-react";
import { SiteNav } from "@/src/components/landing/site-nav";
import { SampleTurn } from "@/src/components/landing/sample-turn";

const steps = [
  {
    title: "Dictate",
    body: "The user focuses a text input and speaks with Wispr Flow, which inserts the words. Nothing is sent until they press Send.",
  },
  {
    title: "Understand",
    body: "Gemini maps the text to a structured intent. Without a key, a deterministic rule parser does it. The intent is validated with Zod; if it is incomplete, Unform asks one targeted question.",
  },
  {
    title: "Act",
    body: "Intents map to typed server actions in a registry, such as search_products, compare_products and select_product. Unknown actions are denied, inputs are schema-checked, and orders need explicit confirmation.",
  },
  {
    title: "Render",
    body: "The server returns versioned JSON components (product_grid, comparison_table, order_summary…), validated again in the browser and drawn by a React renderer. Unknown types fall back to readable text.",
  },
  {
    title: "Speak",
    body: "Sarvam Bulbul reads the reply aloud in Hindi or English when it is configured. The user can stop or mute it before speaking again.",
  },
];

const limits = [
  "The phone catalog is fictional demo data. Prices are not live retailer prices.",
  "Checkout is simulated: no payment, no delivery, no real order.",
  "Wispr Flow is a separate app the user installs and runs. Unform cannot start its microphone or hear audio; it only receives the inserted text.",
  "The component protocol is inspired by A2UI. It is Unform's own JSON contract, not an A2UI or AG-UI implementation.",
  "The SDK packages are built and packed locally. They are not published to npm.",
];

export default function Home() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteNav />
      <main className="flex-1">
        <section className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-4 pb-16 pt-12 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:pt-20">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted">Voice-first interface engine</p>
            <h1 className="mt-4 font-display text-6xl font-bold leading-[0.95] sm:text-7xl lg:text-8xl">
              Unform<span className="text-accent">.</span>
            </h1>
            <p className="mt-6 max-w-xl text-xl leading-relaxed text-ink-2 sm:text-2xl">
              Say what you want in Hindi, English or Hinglish. Unform turns it into validated actions and builds the interface for that task.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Link
                href="/experience"
                className="inline-flex min-h-13 items-center justify-center gap-2 rounded-full bg-ink px-6 text-base font-medium text-white transition-colors hover:bg-ink-2"
              >
                Try the experience <ArrowRight size={18} aria-hidden />
              </Link>
              <Link
                href="/store"
                className="inline-flex min-h-13 items-center justify-center gap-2 rounded-full border border-line-strong bg-paper px-6 text-base font-medium transition-colors hover:border-ink"
              >
                <Store size={18} aria-hidden /> See it inside a store
              </Link>
              <Link
                href="/developer"
                className="inline-flex min-h-13 items-center justify-center gap-2 rounded-full px-6 text-base font-medium text-ink-2 transition-colors hover:bg-black/5 hover:text-ink"
              >
                <Code2 size={18} aria-hidden /> Developer inspector
              </Link>
            </div>
            <p className="mt-6 text-sm text-muted">First demo: smartphone discovery, comparison and a simulated checkout.</p>
          </div>
          <SampleTurn />
        </section>

        <section aria-labelledby="how" className="border-t border-line bg-paper">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            <h2 id="how" className="font-display text-3xl font-semibold sm:text-4xl">
              How it works
            </h2>
            <ol className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-5">
              {steps.map((s, i) => (
                <li key={s.title} className="border-t-2 border-ink pt-4">
                  <p className="font-mono text-xs text-accent">0{i + 1}</p>
                  <h3 className="mt-1 font-display text-xl font-semibold">{s.title}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-ink-2">{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section aria-labelledby="who" className="border-t border-line">
          <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-4 py-14 sm:px-6 md:grid-cols-2">
            <div>
              <h2 id="who" className="font-display text-3xl font-semibold sm:text-4xl">
                Who it is for
              </h2>
              <p className="mt-4 text-lg leading-relaxed text-ink-2">
                Indian phone and desktop users at every level of digital literacy. People speak the way they normally do, in Hindi, English or a mix, and get
                cards, comparisons and a checkout they can tap or answer by voice. There are no menus or filter panels to learn first.
              </p>
            </div>
            <div className="md:pt-14">
              <h3 className="font-display text-xl font-semibold">Developers integrate it</h3>
              <p className="mt-2 text-lg leading-relaxed text-ink-2">
                Consumers use Unform inside other apps. Developers register their own server actions, call the engine over a JSON API, and render its
                components with <code className="rounded bg-black/[0.05] px-1.5 py-0.5 font-mono text-[0.85em]">@unform-ai/react</code> or their own
                design system.
              </p>
              <Link href="/developer" className="mt-4 inline-flex min-h-11 items-center gap-2 font-medium text-accent underline-offset-4 hover:underline">
                Inspect the live actions and schema <ArrowRight size={16} aria-hidden />
              </Link>
            </div>
          </div>
        </section>

        <section aria-labelledby="limits" className="border-t border-line bg-paper">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            <h2 id="limits" className="font-display text-2xl font-semibold">
              What this demo does not do
            </h2>
            <ul className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2">
              {limits.map((l) => (
                <li key={l} className="flex gap-3 text-[15px] leading-relaxed text-ink-2">
                  <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-ink-2" aria-hidden />
                  {l}
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-6 text-sm text-muted sm:px-6">
          <span>Unform · Team SamSeung · Scaler × Wispr Flow</span>
          <span>
            Get Wispr Flow at{" "}
            <a href="https://wisprflow.ai/india" target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-ink">
              wisprflow.ai
            </a>
          </span>
        </div>
      </footer>
    </div>
  );
}
