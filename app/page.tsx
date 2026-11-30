import Link from "next/link";
import { ArrowRight, Ban, Code2, Database, Ear, Hand, Languages, ListChecks, ShieldCheck, Store, Type, Volume2 } from "lucide-react";
import { SiteNav } from "@/src/components/landing/site-nav";
import { Showcase } from "@/src/components/landing/showcase";
import { AdaptiveGallery, RecordedTurnFrame } from "@/src/components/landing/gallery";
import { HeroHeadline, Reveal, RiseIn, ScrollTimeline } from "@/src/components/landing/motion";
import { RECORDED_LABEL, compactJson, journey } from "@/src/components/landing/recorded";

const example = journey("hinglish-journey").turns[1];
const exampleTrace = example.response.actionTrace[0];
const exampleUi = example.response.ui[0];

const steps = [
  {
    title: "Dictate",
    body: "Focus the input and speak with Wispr Flow. Flow inserts the words; nothing is sent until you press Send. Unform never records audio.",
    code: <>&ldquo;{example.transcript}&rdquo;</>,
  },
  {
    title: "Understand",
    body: "Gemini (Connected mode) or a deterministic rule parser (Local demo) maps the text to an intent. Zod validates it. If something is missing, Unform asks one short question.",
    code: compactJson({ type: example.response.inference.intentType, source: example.response.inference.source }),
  },
  {
    title: "Act",
    body: "An intent can only call typed actions registered on the server. Every input is schema-checked and unknown actions are refused.",
    code: `${exampleTrace.action}(${compactJson(exampleTrace.input)}) → ${exampleTrace.status}`,
  },
  {
    title: "Generate",
    body: "The result becomes versioned JSON components. Layout, density and emphasis are chosen from the request, and corrections carry a ‘what changed’ diff.",
    code: `${exampleUi.type} · ${compactJson(exampleUi.props.presentation)} · changes: ${(exampleUi.props.changes ?? []).map((c) => c.label).join(", ")}`,
  },
  {
    title: "Render and speak",
    body: "A renderer (React today) validates the JSON again and draws real components. Sarvam Bulbul can read the reply aloud; voice is off by default.",
    code: <span className="font-[family-name:var(--font-deva)]">{example.response.speechText}</span>,
  },
];

const safety = [
  {
    icon: ListChecks,
    title: "Only registered actions",
    body: "The model never runs code. It names an intent; the server maps it to one of a fixed set of typed actions and validates every input.",
  },
  {
    icon: Database,
    title: "Facts come from the catalog",
    body: "Prices, specs and stock are read from the catalog by server code. The model never writes product data into the interface.",
  },
  {
    icon: ShieldCheck,
    title: "Checkout needs a yes",
    body: "Orders stay drafts until the user confirms. Confirmation is idempotent, so a retry never creates a second order. Checkout is simulated.",
  },
  {
    icon: Ban,
    title: "Unknown UI is refused",
    body: "The browser re-validates every component. Anything unknown or malformed is shown as safe, readable text instead of being drawn.",
  },
];

const access = [
  { icon: Languages, title: "Hindi, English, Hinglish", body: "Speak the way you talk: ‘15 hazaar’, ‘pehla wala’, ‘25k’. Replies come back in the same language." },
  { icon: Type, title: "Simple when you ask", body: "‘Simple karke dikhao’ or ‘mere papa ke liye’ switches to large type, fewer specs and plain words." },
  { icon: Hand, title: "Large, keyboard-friendly targets", body: "Controls are at least 44 px, reachable by keyboard, and motion follows your system setting." },
  { icon: Volume2, title: "Voice is optional", body: "Sarvam Bulbul can read replies aloud. It is off by default and can be stopped before you speak again." },
];

const roadmap = ["Vue", "Angular", "Svelte", "Web Components", "React Native", "Flutter", "Kotlin · Compose", "SwiftUI", ".NET"];

const limits = [
  "The phone catalog is fictional demo data, not live retailer prices.",
  "Checkout is simulated: no payment, no delivery, no real order.",
  "Wispr Flow is a separate app. Unform cannot start its microphone; it only receives the inserted text.",
  "The component protocol is inspired by A2UI. It is Unform's own JSON contract, not A2UI-conformant.",
  "The SDK packages are built and packed locally. They are not published to npm.",
];

function Eyebrow({ children, dark }: { children: React.ReactNode; dark?: boolean }) {
  return <p className={`font-mono text-[11px] uppercase tracking-[0.22em] ${dark ? "text-white/55" : "text-subtle"}`}>{children}</p>;
}

export default function Home() {
  return (
    <div className="flex min-h-dvh flex-col bg-porcelain">
      <SiteNav />
      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(var(--line-strong)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_70%_60%_at_50%_0%,black,transparent)] opacity-70"
            aria-hidden
          />
          <div className="relative mx-auto max-w-6xl px-4 pb-12 pt-14 text-center sm:px-6 sm:pt-20 lg:pb-14 lg:pt-20">
            <Reveal y={10}>
              <p className="inline-flex items-center gap-2 rounded-full border border-line bg-paper/80 px-3.5 py-1.5 text-[13px] text-ink-2 backdrop-blur">
                <span className="h-1.5 w-1.5 rounded-full bg-brand" aria-hidden />
                <span className="font-display font-semibold text-ink">unform</span>
                <span className="text-line-strong" aria-hidden>
                  |
                </span>
                Voice-first interface engine
              </p>
            </Reveal>
            <HeroHeadline
              lines={["Say what you need.", "The interface shapes itself."]}
              className="mx-auto mt-6 max-w-5xl font-display text-[38px] font-semibold leading-[1.02] tracking-[-0.035em] text-ink sm:text-6xl lg:text-[76px]"
            />
            <Reveal delay={0.45} y={12}>
              <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-ink-2 sm:text-xl">
                Dictate in Hindi, English or Hinglish. Unform turns your words into a validated intent, runs only registered server actions, and generates the screen
                that request needs.
              </p>
              <div className="mt-9 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
                <Link
                  href="/experience"
                  className="group inline-flex min-h-13 items-center justify-center gap-2 rounded-full bg-ink px-7 text-base font-medium text-white shadow-[0_12px_30px_-12px_rgba(21,20,26,0.6)] transition-all hover:bg-ink-2 hover:shadow-[0_16px_36px_-12px_rgba(21,20,26,0.7)]"
                >
                  Try the experience <ArrowRight size={18} aria-hidden className="transition-transform group-hover:translate-x-0.5" />
                </Link>
                <Link
                  href="/store"
                  className="inline-flex min-h-13 items-center justify-center gap-2 rounded-full border border-line-strong bg-paper px-7 text-base font-medium transition-colors hover:border-ink"
                >
                  <Store size={18} aria-hidden /> See it in a store
                </Link>
                <Link
                  href="/developer"
                  className="inline-flex min-h-13 items-center justify-center gap-2 rounded-full px-5 text-base font-medium text-ink-2 transition-colors hover:bg-black/5 hover:text-ink"
                >
                  <Code2 size={18} aria-hidden /> Developers
                </Link>
              </div>
              <p className="mt-6 text-sm text-subtle">First demo: smartphone discovery, comparison and a simulated checkout, on a fictional catalog.</p>
            </Reveal>
          </div>
        </section>

        {/* Replay showcase */}
        <section aria-labelledby="replay-title" className="mx-auto max-w-[1240px] px-3 pb-20 sm:px-6 lg:pb-24">
          <Reveal className="mx-auto mb-8 max-w-2xl text-center">
            <h2 id="replay-title" className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
              Watch the interface reshape itself.
            </h2>
            <p className="mt-3 text-base leading-relaxed text-ink-2 sm:text-lg">
              One session, eleven requests. Same engine, same catalog. Only the words change, and with them the grid, the spotlight, the large-type view, the
              comparison and the checkout.
            </p>
          </Reveal>
          <RiseIn>
            <Showcase />
          </RiseIn>
          <p className="mt-4 text-center text-xs text-subtle">
            {RECORDED_LABEL} in Local demo mode, drawn by the app&apos;s real React renderers. Products are fictional demo data.
          </p>
        </section>

        {/* How it works */}
        <section aria-labelledby="how-title" className="border-t border-line bg-paper">
          <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] lg:gap-16 lg:py-28">
            <div className="lg:sticky lg:top-28 lg:self-start">
              <Reveal>
                <Eyebrow>How it works</Eyebrow>
                <h2 id="how-title" className="mt-3 font-display text-4xl font-semibold tracking-tight sm:text-5xl">
                  From words to a working screen in five steps.
                </h2>
                <p className="mt-4 text-lg leading-relaxed text-ink-2">
                  Every example on the right is one real recorded turn: the user changed the budget and removed a brand, mid-conversation.
                </p>
              </Reveal>
            </div>
            <ScrollTimeline>
              <ol className="space-y-10">
                {steps.map((s, i) => (
                  <li key={s.title} className="relative pl-14">
                    <Reveal>
                      <span className="absolute left-0 top-0 flex h-10 w-10 items-center justify-center rounded-full border border-line-strong bg-paper font-mono text-sm font-semibold">
                        {i + 1}
                      </span>
                      <h3 className="pt-1.5 font-display text-2xl font-semibold">{s.title}</h3>
                      <p className="mt-2 max-w-xl leading-relaxed text-ink-2">{s.body}</p>
                      <div className="mt-4 overflow-x-auto rounded-2xl border border-line bg-porcelain px-4 py-3 font-mono text-[13px] leading-relaxed text-ink-2">{s.code}</div>
                    </Reveal>
                  </li>
                ))}
              </ol>
            </ScrollTimeline>
          </div>
        </section>

        {/* Adaptive examples */}
        <section aria-labelledby="adaptive-title" className="border-t border-line">
          <div className="mx-auto max-w-[1240px] px-4 py-20 sm:px-6 lg:py-28">
            <Reveal className="mx-auto mb-12 max-w-3xl text-center">
              <Eyebrow>Adaptive interface</Eyebrow>
              <h2 id="adaptive-title" className="mt-3 font-display text-4xl font-semibold tracking-tight sm:text-6xl">
                Same data. Four interfaces.
              </h2>
              <p className="mt-4 text-lg leading-relaxed text-ink-2">
                All four screens hold the same six phones under ₹25,000, without Samsung. The user only changed how they asked. The engine picked the layout, the
                density and what to emphasise.
              </p>
            </Reveal>
            <AdaptiveGallery />
            <p className="mt-6 text-center text-xs text-subtle">{RECORDED_LABEL}. Interactions are disabled in these replays.</p>
          </div>
        </section>

        {/* Safety */}
        <section aria-labelledby="safety-title" className="bg-ink text-white">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-28">
            <Reveal className="max-w-3xl">
              <Eyebrow dark>Safety</Eyebrow>
              <h2 id="safety-title" className="mt-3 font-display text-4xl font-semibold tracking-tight sm:text-6xl">
                The model proposes.
                <br />
                <span className="text-white/50">The server decides.</span>
              </h2>
            </Reveal>
            <Reveal delay={0.1}>
              <ol className="mt-12 flex flex-wrap items-center gap-2 font-mono text-[12px] sm:text-[13px]" aria-label="Validation chain">
                {["Your words", "Intent · Zod", "Action registry", "Typed handler + catalog", "UI schema check", "Renderer"].map((s, i, a) => (
                  <li key={s} className="flex items-center gap-2">
                    <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-white/85">{s}</span>
                    {i < a.length - 1 && (
                      <ArrowRight size={14} className="text-white/35" aria-hidden />
                    )}
                  </li>
                ))}
              </ol>
            </Reveal>
            <ul className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {safety.map((s, i) => (
                <li key={s.title}>
                  <Reveal delay={i * 0.08} className="h-full rounded-3xl border border-white/10 bg-white/[0.04] p-6">
                    <s.icon size={22} className="text-[#a99dff]" aria-hidden />
                    <h3 className="mt-5 font-display text-xl font-semibold">{s.title}</h3>
                    <p className="mt-2 text-[15px] leading-relaxed text-white/65">{s.body}</p>
                  </Reveal>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Everyday access */}
        <section aria-labelledby="access-title" className="bg-paper">
          <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:py-28">
            <div>
              <Reveal>
                <Eyebrow>Everyday access for all</Eyebrow>
                <h2 id="access-title" className="mt-3 font-display text-4xl font-semibold tracking-tight sm:text-5xl">
                  Built for people who would rather say it than search for it.
                </h2>
                <p className="mt-4 text-lg leading-relaxed text-ink-2">
                  First-time smartphone buyers, parents, people more at home in Hindi than in filter menus. They ask in their own words and get a screen they can read.
                </p>
              </Reveal>
              <ul className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2">
                {access.map((a, i) => (
                  <li key={a.title}>
                    <Reveal delay={i * 0.06}>
                      <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand-soft text-brand">
                        <a.icon size={20} aria-hidden />
                      </span>
                      <h3 className="mt-3 font-semibold">{a.title}</h3>
                      <p className="mt-1 text-[15px] leading-relaxed text-ink-2">{a.body}</p>
                    </Reveal>
                  </li>
                ))}
              </ul>
            </div>
            <Reveal delay={0.1}>
              <RecordedTurnFrame journeyName="for-parents" />
              <p className="mt-3 text-center text-xs text-subtle">{RECORDED_LABEL}.</p>
            </Reveal>
          </div>
        </section>

        {/* One engine, many renderers */}
        <section aria-labelledby="engine-title" className="border-t border-line">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-28">
            <Reveal className="mx-auto max-w-3xl text-center">
              <Eyebrow>Platform</Eyebrow>
              <h2 id="engine-title" className="mt-3 font-display text-4xl font-semibold tracking-tight sm:text-6xl">
                One engine. Many renderers.
              </h2>
              <p className="mt-4 text-lg leading-relaxed text-ink-2">
                The engine returns a versioned JSON contract, not HTML. Any client that can validate it can draw it. React is the renderer that exists today.
              </p>
            </Reveal>
            <div className="mt-14 grid grid-cols-1 items-stretch gap-4 lg:grid-cols-[1fr_1.2fr_1fr]">
              <Reveal className="flex flex-col justify-center gap-3 rounded-3xl border border-line bg-paper p-6">
                <Eyebrow>In</Eyebrow>
                <p className="flex items-center gap-2 font-medium">
                  <Ear size={18} className="text-brand" aria-hidden /> Dictated text
                </p>
                <p className="text-sm leading-relaxed text-ink-2">Hindi, English or Hinglish, inserted by Wispr Flow into any focused input.</p>
                <p className="mt-2 flex items-center gap-2 font-medium">
                  <Hand size={18} className="text-brand" aria-hidden /> Tapped actions
                </p>
                <p className="text-sm leading-relaxed text-ink-2">Buttons send the server-provided action descriptor back. Same validation path.</p>
              </Reveal>
              <Reveal delay={0.08} className="rounded-3xl bg-ink p-6 text-white shadow-[0_30px_80px_-40px_rgba(21,20,26,0.8)]">
                <div className="flex items-center justify-between">
                  <p className="font-display text-xl font-semibold">
                    Unform engine<span className="text-[#a99dff]">.</span>
                  </p>
                  <span className="rounded-full bg-white/10 px-2.5 py-1 font-mono text-[11px] text-white/70">protocol v1</span>
                </div>
                <pre className="mt-5 overflow-x-auto rounded-2xl bg-white/[0.06] p-4 font-mono text-[12px] leading-relaxed text-white/80">
                  <code>{`{
  "type": "product_grid",
  "props": {
    "presentation": {
      "layout": "spotlight",
      "density": "simple",
      "emphasis": ["battery", "camera"]
    },
    "products": [ …from catalog… ]
  },
  "actions": [ { "action": "compare_products", … } ]
}`}</code>
                </pre>
              </Reveal>
              <Reveal delay={0.16} className="flex flex-col gap-3 rounded-3xl border border-line bg-paper p-6">
                <Eyebrow>Out</Eyebrow>
                <div className="flex items-center justify-between rounded-2xl border border-ink bg-porcelain px-4 py-3">
                  <span>
                    <span className="block font-medium">React</span>
                    <span className="font-mono text-[11px] text-subtle">@unform-ai/react</span>
                  </span>
                  <span className="rounded-full bg-ok-soft px-2.5 py-1 text-xs font-medium text-ok">Live today</span>
                </div>
                <p className="mt-2 text-xs font-medium uppercase tracking-wider text-subtle">Roadmap · not built yet</p>
                <ul className="flex flex-wrap gap-1.5">
                  {roadmap.map((r) => (
                    <li key={r} className="rounded-full border border-dashed border-line-strong px-2.5 py-1 text-[13px] text-subtle">
                      {r}
                    </li>
                  ))}
                </ul>
              </Reveal>
            </div>
          </div>
        </section>

        {/* Limits + CTA */}
        <section aria-labelledby="cta-title" className="border-t border-line bg-paper">
          <div className="mx-auto max-w-4xl px-4 py-20 text-center sm:px-6 lg:py-28">
            <Reveal>
              <h2 id="cta-title" className="font-display text-4xl font-semibold tracking-tight sm:text-6xl">
                Try it with your own words.
              </h2>
              <p className="mx-auto mt-4 max-w-xl text-lg text-ink-2">Open the experience, focus the input, activate Wispr Flow and ask for a phone the way you would ask a friend.</p>
              <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
                <Link href="/experience" className="inline-flex min-h-13 items-center justify-center gap-2 rounded-full bg-ink px-7 text-base font-medium text-white transition-colors hover:bg-ink-2">
                  Try the experience <ArrowRight size={18} aria-hidden />
                </Link>
                <Link href="/store" className="inline-flex min-h-13 items-center justify-center gap-2 rounded-full border border-line-strong bg-porcelain px-7 text-base font-medium transition-colors hover:border-ink">
                  <Store size={18} aria-hidden /> See it in a store
                </Link>
                <Link href="/developer" className="inline-flex min-h-13 items-center justify-center gap-2 rounded-full px-5 text-base font-medium text-ink-2 transition-colors hover:bg-black/5 hover:text-ink">
                  <Code2 size={18} aria-hidden /> Developers
                </Link>
              </div>
            </Reveal>
            <Reveal delay={0.1} className="mx-auto mt-16 max-w-3xl rounded-3xl border border-line bg-porcelain p-6 text-left sm:p-8">
              <h3 className="font-display text-lg font-semibold">What this demo is not</h3>
              <ul className="mt-3 space-y-2 text-[15px] leading-relaxed text-ink-2">
                {limits.map((l) => (
                  <li key={l} className="flex gap-2.5">
                    <span className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-line-strong" aria-hidden />
                    {l}
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>
        </section>
      </main>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-6 text-sm text-subtle sm:flex-row sm:px-6">
          <p>
            <span className="font-display font-semibold text-ink">
              unform<span className="text-brand">.</span>
            </span>{" "}
            · voice-first interface engine
          </p>
          <p>Fictional demo catalog · simulated checkout</p>
        </div>
      </footer>
    </div>
  );
}
