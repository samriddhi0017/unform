/**
 * One turn as the local rule-based engine actually handled it (captured from
 * POST /api/turn in local demo mode). Static illustration, not a live call.
 */
export function SampleTurn() {
  return (
    <figure className="rounded-3xl border border-line bg-paper p-5 sm:p-6">
      <ol className="space-y-5">
        <li>
          <p className="font-mono text-[11px] uppercase tracking-wider text-subtle">User dictates with Wispr Flow</p>
          <p className="mt-2 rounded-2xl rounded-br-sm bg-brand-soft px-4 py-3 text-[17px] leading-snug">
            Mujhe 20,000 rupaye tak ka phone chahiye, battery achhi ho aur camera bhi decent ho.
          </p>
        </li>
        <li>
          <p className="font-mono text-[11px] uppercase tracking-wider text-subtle">Server action</p>
          <pre className="mt-2 overflow-x-auto rounded-2xl bg-ink px-4 py-3 font-mono text-[13px] leading-relaxed text-white">
            <code>{`search_products({
  "mode": "search",
  "maxPriceInr": 20000,
  "priorities": ["battery", "camera"]
})  → ok · 21 matches, showing 6`}</code>
          </pre>
        </li>
        <li>
          <p className="font-mono text-[11px] uppercase tracking-wider text-subtle">Interface returned</p>
          <p className="mt-2 flex flex-wrap gap-2">
            <span className="rounded-full border border-line-strong px-3 py-1 font-mono text-xs">product_grid</span>
            <span className="rounded-full border border-dashed border-line-strong px-3 py-1 text-xs text-subtle">6 demo phones, ranked</span>
          </p>
        </li>
        <li>
          <p className="font-mono text-[11px] uppercase tracking-wider text-subtle">Spoken reply</p>
          <p className="mt-2 font-[family-name:var(--font-deva)] text-[17px] leading-relaxed text-ink-2" lang="hi">
            20,000 रुपये तक battery और camera के हिसाब से ये 6 फ़ोन मिले।
          </p>
        </li>
      </ol>
      <figcaption className="mt-5 border-t border-line pt-3 text-xs text-subtle">
        Recorded from the rule-based engine in local demo mode. Products are fictional demo data.
      </figcaption>
    </figure>
  );
}
