# Unform

**A voice-first interface engine. Spoken intent becomes validated application actions and a task-specific interface.**

Team SamSeung · Scaler × Wispr Flow, Round 2 · Theme: *Everyday access for all*

**Live demo:** https://unform-iota.vercel.app (Connected: Gemini + Supabase + Sarvam Bulbul) · `/experience` · `/store` · `/developer`

For decades people have had to learn how to use software. Unform makes software adapt to the person instead. It is reusable, domain-independent infrastructure: an app registers its own typed actions and data, and Unform turns what a user says into the right *kind* of screen for that request. That can be a ranked list, a single best pick, a large-type simple view, a comparison, a detail page, the user's order history, a summary of what it remembers, a menu of what they can do, an explanation or a confirmation step. Commerce, education, healthcare, travel and public services all work the same way: one engine and one contract, with many renderers.

Smartphone shopping is the **first demonstration**, not the product. Unform's first demo covers smartphone discovery, comparison and a **simulated** checkout for Indian users who speak Hindi, English or Hinglish. Users dictate with [Wispr Flow](https://wisprflow.ai/india) into a normal text input. Unform maps the words to a typed intent and runs only registered server actions. It then returns versioned JSON components (product grid, comparison table, order summary, receipt) that a React renderer draws, and speaks a short reply with Sarvam Bulbul.

It is not a general shopping chatbot or a browser agent. Developers are the eventual customers: they register their own actions and render Unform's components inside their apps.

> All products are **fictional demo data**. Prices are not live retailer prices. Checkout creates a simulated order only: no payment, address or delivery.

---

## Quick start (no keys needed)

```bash
git clone <this repo> unform && cd unform
docker compose up --build        # or: docker compose up
open http://localhost:3000       # /experience, /store, /developer
curl http://localhost:3000/api/health
```

If port 3000 is busy, use `UNFORM_PORT=3300 docker compose up`. Without any `.env`, this starts **Local demo** mode: a rule-based parser, a JSON file store in the `unform-data` volume, and text-only replies. Details: [docs/docker.md](docs/docker.md).

Without Docker (Node ≥ 22):

```bash
npm ci
npm run dev            # http://localhost:3000
```

## Modes

| | Local demo (keyless) | Connected |
|---|---|---|
| Intent | Deterministic rule parser (Hindi/English/Hinglish, Devanagari or Latin) | Gemini (`GEMINI_MODEL`), Zod-validated, one repair attempt, rules fallback that is clearly labelled |
| Storage | JSON file (Docker volume / `./.data`). In-memory and labelled *ephemeral* on Vercel without Supabase | Supabase Postgres |
| Voice reply | Text only. Optional **device** speechSynthesis (labelled, not Sarvam) | Sarvam Bulbul TTS via `/api/tts` |

The badge on every page shows the actual mode, intent source, store and voice. Each turn's "What Unform did" panel shows the real intent source (`gemini`, `rules`, or `rules` with a fallback reason), the actions that ran and the revision. Both modes use the same action registry, state reducer, repositories and renderer.

`UNFORM_MODE=auto` (default) uses whatever is configured. `local` forces keyless behaviour. `connected` refuses to run unless Gemini, Supabase and a signing secret are set.

## Wispr Flow: the only speech input

- The user installs and runs the official Wispr Flow app. In Unform they **focus the input, activate Wispr Flow, speak, then press Send** (or Enter).
- Unform never records audio. It doesn't use Web Speech Recognition, Whisper or Sarvam STT, and it doesn't call reverse-engineered Flow APIs. The page has no fake microphone button.
- Nothing is auto-submitted on a pause. Silence means nothing is sent. Users can edit the dictated text before sending, and stop or mute speech before the next utterance.
- Unform handles *text* ambiguity rather than audio: it asks a targeted question for unclear amounts ("budget 25 kar do" → "क्या आपका मतलब 25,000 रुपये है?") or references, normalizes Devanagari digits, lakh/hazaar/k, and keeps current filters through corrections.
- People without Flow can type. Typing is an accessibility fallback and is not presented as voice.

### Genuine Wispr Flow usage

*To be filled in by the team with real usage only: devices, languages dictated, what worked or failed. No invented evidence.*

## The demo journey

1. "Mujhe 20,000 rupaye tak ka phone chahiye, battery achhi ho aur camera bhi decent ho." → max ₹20,000, priorities battery then camera, ranked cards.
2. "Budget 25,000 kar do, lekin Samsung ke phones mat dikhana." → changes only the budget and excluded brand. Priorities are kept and the reply says what changed.
3. "Pehle aur teesre phone ka comparison dikhao." → ordinals resolve against the **last visible ordered IDs stored on the server**.
4. "Processor kya hota hai?" → explanation in the same language. Comparison and filters stay.
5. "Pehla wala select karo" → the first *comparison* column becomes a draft. "Do chahiye" → quantity 2, checked against stock.
6. "Haan, confirm karo." → a simulated order with reference `UNF-…`. A repeated confirm is idempotent. "Nahi" cancels the draft. Changing quantity issues a new confirmation id. The state survives a refresh.

Edge cases covered: no matches (asks before widening), ambiguous amount or reference, out-of-stock products, quantity above stock, prompt injection in the transcript (treated as data), empty input, stale revisions, retried requests (same `turnId` → replayed response, never a double order), missing keys or provider errors (visible fallback labels).

## Architecture

```
app/                      Next.js App Router (Node runtime route handlers)
  page.tsx                landing
  experience/             main voice-first surface
  store/                  conventional storefront + embedded UnformSurface (same session)
  developer/              live capability inspector + console (real responses only)
  api/session|turn|action|tts|health|capabilities|products
src/contracts/            domain schemas: Product, Intent union, SessionState, Order (Zod)
src/engine/               normalize → parser → planner/orchestrator → state → compose UI
src/services/commerce/    registered typed actions, deterministic ranking, glossary
src/providers/            gemini.ts (intent only), sarvam.ts (Bulbul TTS)
src/repositories/         contract + Supabase adapter + local JSON / memory store
src/server/               config, signed session tokens, rate limits, HTTP glue
src/components/           product renderers (plugged into the SDK registry), experience UI
packages/unform-core/     protocol v1, action registry, framework-independent client
packages/unform-react/    UnformProvider, useUnform, UnformSurface, default renderers
supabase/                 migration (RLS, unform_commit RPC) + seed generated from fixtures
fixtures/products.json    34 synthetic phones (same seed for local and Supabase)
tests/unit|integration|e2e
```

**Turn contract.**
Request: `POST /api/turn {sessionId, turnId, expectedRevision, transcript, locale}`.
Response: `{sessionId, turnId, revision, mode, locale, speechText, ui[], actionTrace[], stateSummary, pendingConfirmation, inference, replayed}`.
UI events go to `POST /api/action {…, action, input}` and pass through the same orchestrator.

**Safety properties.**
- **Intent comes from the model; actions run on the server.** The LLM only produces an intent; it never commits anything. Unknown actions are denied, inputs are schema-checked, and hard filters (budget, brands, stock) are deterministic. Ranking is an explicit weighted score with ties broken by ID.
- **Product data comes from the repository, never from the model.** Model-written explanations are labelled.
- **Sessions are bound to the caller.** Session IDs are random UUIDs bound to an HMAC-signed HttpOnly cookie or bearer token. Client-supplied IDs are never trusted on their own.
- **Requests are limited.** Same-origin checks apply to cookie writes, with in-process per-IP and per-session rate limits and an 8 KB body cap.
- **Writes are atomic and idempotent.** Each turn commits once: a revision check, `turnId` idempotency, and an order that is unique by confirmation ID. This runs as an RPC transaction on Supabase or as a serialized atomic file write locally.

**Component protocol v1** is *inspired by* A2UI. It is Unform's own Zod-validated JSON contract and **not** an implementation of A2UI or AG-UI. It covers `product_grid`, `product_card`, `comparison_table`, `explanation`, `clarification`, `order_summary`, `receipt` and `error`. Each component has a stable ID, validated props and typed action descriptors. Components that fail validation render as readable fallback text, never as raw HTML.

## Configuration

All variables are optional at build time, read at request time, and server-only. See [.env.example](.env.example).

| Variable | Purpose |
|---|---|
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Gemini intent parsing. Set a model ID you have verified at https://ai.google.dev/gemini-api/docs/models for your account. No default is hard-coded. |
| `SARVAM_API_KEY`, `SARVAM_TTS_MODEL`, `SARVAM_SPEAKER` | Sarvam Bulbul TTS (`bulbul:v3` or `bulbul:v4-flash`; the speaker must match the model, see the [docs](https://docs.sarvam.ai/api-reference-docs/text-to-speech/convert)) |
| `SUPABASE_URL`, `SUPABASE_SECRET_KEY` (alias `SUPABASE_SERVICE_ROLE_KEY`) | Durable sessions and orders |
| `SESSION_SIGNING_SECRET` | ≥ 32 chars, **required for deployment**. Locally and in Docker one is generated and kept in the data volume |
| `UNFORM_MODE` | `auto` \| `local` \| `connected` |
| `UNFORM_DATA_DIR` | Local store directory (Docker: `/app/data`) |

For local development, put values in `.env.local` (gitignored). `GET /api/health` reports what is configured, without values.

## Supabase

Create a project, apply `supabase/migrations/*_init.sql`, run `supabase/seed.sql` (regenerate it with `node scripts/gen-supabase-seed.mjs` after editing fixtures), then set `SUPABASE_URL` and `SUPABASE_SECRET_KEY` as server-side environment variables. RLS is on for every table with no anon policies, and only `service_role` can execute `unform_commit`. Retention and reset are covered in [docs/supabase.md](docs/supabase.md). Users can reset or delete their session from the UI (Reset) or with `DELETE /api/session`.

## Deployment (Vercel + Supabase)

Production is one full-stack Next.js deployment on Vercel (route handlers, not a static export) with Supabase for all durable state.

1. Push the repo to a public GitHub repository and import it in Vercel (Hobby is for personal, non-commercial use).
2. Add server-only env vars: `SESSION_SIGNING_SECRET`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `SARVAM_API_KEY`, `SARVAM_TTS_MODEL`, `SARVAM_SPEAKER`.
3. Deploy, then check `/api/health` and run the full journey from an incognito window.

Without Supabase on Vercel, the app runs but labels storage as *in-memory (ephemeral)*. It never writes to the serverless filesystem.

## SDK

`@unform-ai/core` provides protocol schemas, `createActionRegistry`, and `createUnformClient({baseUrl, sessionToken})` with `createSession`, `getSession`, `sendTurn` and `invokeAction`. `@unform-ai/react` provides `UnformProvider`, `useUnform`, and `UnformSurface` with custom component mapping.

```bash
npm run packages:pack                       # builds both and writes .packs/*.tgz
cd examples/sdk-consumer && npm install     # independent app installing the tarballs
UNFORM_BASE_URL=http://localhost:3000 node smoke.mjs && node render-check.mjs
```

```ts
import { createUnformClient } from "@unform-ai/core";
const client = createUnformClient({ baseUrl: "http://localhost:3000" });
await client.createSession();
const turn = await client.sendTurn("Mujhe 20,000 tak ka phone chahiye");
console.log(turn.ui.map((c) => c.type), turn.actionTrace);
```

The packages are **not published to npm**. The `@unform-ai` scope has not been verified as ours. Full guide: [docs/sdk.md](docs/sdk.md). The `/developer` page lists the live registered actions with their input JSON Schemas and has a console that shows real responses.

## Scripts

```bash
npm run lint        # eslint
npm run typecheck   # tsc --noEmit
npm test            # vitest: unit + integration + SDK package tests
npm run test:e2e    # playwright (desktop + mobile). Starts next dev on :3150, or set E2E_BASE_URL
npm run test:live   # optional: real Gemini calls using .env.local (costs a few requests)
npm run build       # production build
bash scripts/docker-smoke.sh   # clean keyless Docker verification
```

## Test evidence (30 Nov 2026, local machine)

Automated tests are **text** tests: they type into the same input Wispr Flow dictates into. They do not test speech recognition or acoustic robustness.

| Check | Result |
|---|---|
| `npx vitest run` | 87 passed, 5 skipped (the Supabase integration tests skip unless `SUPABASE_TEST_URL`/`SUPABASE_TEST_KEY` are set; they passed 6/6 against a throwaway local Supabase stack) |
| `npx playwright test` (desktop 1280 + Pixel 7) | 8 passed: Hinglish journey with refresh persistence and idempotent re-confirm, English phrasing with touch select/quantity/cancel, no-results and ambiguous-amount paths, empty input |
| `npm run build` (clean clone) | success |
| `tsc --noEmit`, `eslint .` | clean |
| Docker from a clean clone, no `.env` | `up --build` and `up` OK. Health, `/` and `/experience` return 200, a turn returns `product_grid`, the session survives restart, runs as uid 1000, no keys in the image |
| SDK tarballs in `examples/sdk-consumer` | offline validation, live session + turn against the dev server, and SSR render with custom mapping and escaped fallback all OK |

| Live Gemini (`gemini-3.5-flash-lite`, `npm run test:live`) | full journey + injection + paraphrases parsed by Gemini, ~1.3–3 s per turn. Bursts above the free-tier requests/minute limit fall back to the rule parser, labelled with the quota id |
| Real Supabase project (Mumbai, free plan) | migration + seed applied (34 products), RLS on with no policies, publishable key gets 401 on every table and cannot call the RPC, integration tests 5 passed against it, browser journey persisted and survived reload |

| Live Sarvam Bulbul (`bulbul:v4-flash`, speaker `simran_enhi_customer`) | `/api/tts` returns MP3 (22.05 kHz mono, ~4x smaller than WAV) for Hindi and English text in ~1.3–2.3 s; 401 without a session; browser fetched greeting and turn audio, replay served from the server cache. Audio heard by the team |

| Vercel production (`bom1`), fresh browser contexts, desktop 1280 + Pixel 7 | all pages and `/api/health` 200 with no auth wall; full 7-turn journey parsed by Gemini at 1.2–2.8 s per turn; receipt survives reload; every TTS request 200 (MP3) |
| Sarvam audio heard by the team | yes (local, 30 Nov) |

Not yet verified at the time of writing: real Wispr Flow dictation (manual, by the team).

## Implemented vs planned

**Implemented:** the web workflow above; Local demo and Connected adapters; Supabase schema and adapter; Docker; React and core SDK packages (local tarballs); developer inspector.
**Planned / roadmap:** native SDKs (Android, iOS, Flutter, React Native), Vue/Angular/Svelte/Web Components renderers, SSE streaming, MCP/REST integrations for other apps, more verticals, real payments, enterprise auth and billing, and formal A2UI/AG-UI compatibility.

## Limitations

- The rule parser covers the supported demo phrasings and common paraphrases. Anything else gets a clarifying question, not a guess.
- Rate limiting is per instance and best effort, so it adds friction but is not a security boundary on serverless.
- Megapixels are a spec, not proof of camera quality. The performance score is a qualitative demo tier assigned from chipset class, not a benchmark.
- The local JSON store is single-process by design (Docker and dev).
- Free tiers can pause (Supabase) or rate-limit (Gemini, Sarvam).

## Costs and dependencies (provider pages, 30 Nov 2026; may change)

- Wispr Flow: a free plan with caps; Pro US $15/mo, with regional pricing that varies. https://wisprflow.ai/india · https://docs.wisprflow.ai/articles/9559327591-flow-plans-and-whats-included
- Gemini API: quotas and pricing depend on the model, and free-tier availability is not guaranteed. https://ai.google.dev/gemini-api/docs/pricing
- Sarvam: Bulbul v4 Flash is listed at ₹2 per 1k characters PAYG, v3 at ₹3 per 1k. Check the account, model and licensing before launch. https://docs.sarvam.ai/api/getting-started/pricing
- Supabase: Free tier has 500 MB and projects can pause after inactivity; Pro starts at $25/mo. https://supabase.com/pricing
- Vercel: Hobby is non-commercial, with hosting quotas. https://vercel.com/pricing
- Cloud Run (alternative): usage-based. https://cloud.google.com/run/pricing
- A2UI (inspiration only): https://a2ui.org/

## Privacy

Unform asks for no personal information and stores no voice recordings. It keeps session state, a bounded list of recent turns (transcript truncated to 200 characters) and simulated orders. No secrets are sent to the browser, to traces or to model providers.
