/**
 * Turn orchestration: intent -> validated plan -> registered actions ->
 * state -> composed UI -> atomic commit. Shared by voice/text turns and UI
 * component events so both paths mutate the same session state.
 */
import type { InferenceInfo, Locale, LocalePreference, TraceEntry, TurnResponse } from "@unform-ai/core";
import type { Intent, IntentEnvelope, Product, ProductRef, SessionRecord, SessionState } from "@/src/contracts/domain";
import type { UnformRepository } from "@/src/repositories/contract";
import { createCommerceRegistry, type EngineCtx } from "@/src/services/commerce/actions";
import { composeUi } from "./compose";
import { parseIntent } from "./parser";
import { cloneState, summarize } from "./state";
import { isHi, sayInr } from "./speech";
import { normalizeTranscript } from "./normalize";

export const registry = createCommerceRegistry();

export type IntentInferrer = (transcript: string, state: SessionState, catalog: Product[]) => Promise<{ envelope: IntentEnvelope; model: string; repaired: boolean }>;

export interface EngineDeps {
  repo: UnformRepository;
  mode: "connected" | "local";
  /** Present when Gemini is configured. */
  inferWithModel?: IntentInferrer;
}

export class EngineError extends Error {
  constructor(
    public readonly code: "revision_conflict" | "not_found" | "unknown_action" | "action_denied" | "bad_request",
    message: string,
    public readonly currentRevision?: number,
  ) {
    super(message);
    this.name = "EngineError";
  }
}

interface PlannedCall {
  action: string;
  input: Record<string, unknown>;
}

type Plan = { calls: PlannedCall[]; notice?: { question: string; suggestions: string[] }; speech?: string };

function resolveRef(ref: ProductRef, state: SessionState, catalog: Product[]): { id: string } | { error: string } {
  const list = state.view === "comparison" && state.comparisonIds.length ? state.comparisonIds : state.visibleProductIds;
  if (ref.kind === "ordinal") {
    if (list.length === 0) return { error: "no_list" };
    const idx = ref.index === -1 ? list.length - 1 : ref.index - 1;
    if (idx < 0 || idx >= list.length) return { error: `out_of_range:${list.length}` };
    return { id: list[idx] };
  }
  if (ref.kind === "id") {
    return catalog.some((p) => p.id === ref.productId) ? { id: ref.productId } : { error: "unknown_id" };
  }
  const q = normalizeTranscript(ref.text).text;
  const hits = catalog.filter((p) => `${p.brand} ${p.model}`.toLowerCase().includes(q) || p.model.toLowerCase().includes(q));
  if (hits.length === 1) return { id: hits[0].id };
  return { error: hits.length ? "ambiguous_name" : "unknown_name" };
}

function refError(err: string, locale: Locale): string {
  const hi = isHi(locale);
  if (err === "no_list") return hi ? "अभी कोई list नहीं दिख रही। पहले बजट और ज़रूरत बताइए।" : "There is no list on screen yet. Tell me a budget and needs first.";
  if (err.startsWith("out_of_range")) {
    const n = err.split(":")[1];
    return hi ? `अभी सिर्फ़ ${n} फ़ोन दिख रहे हैं। कौन सा नंबर?` : `Only ${n} phones are showing. Which number?`;
  }
  if (err === "ambiguous_name") return hi ? "इस नाम से एक से ज़्यादा फ़ोन मिले। पूरा मॉडल नाम बताइए।" : "More than one phone matches that name. Please say the full model name.";
  return hi ? "यह फ़ोन demo catalog में नहीं मिला।" : "I couldn't find that phone in the demo catalog.";
}

export function planIntent(intent: Intent, state: SessionState, catalog: Product[], locale: Locale): Plan {
  const hi = isHi(locale);
  switch (intent.type) {
    case "search":
    case "update_filters": {
      const mode = intent.type === "search" && state.view !== "welcome" && hasMeaningfulFilters(intent) ? "search" : intent.type === "search" ? "search" : "update_filters";
      return { calls: [{ action: "search_products", input: { mode, ...stripUndefined(intent.filters) } }] };
    }
    case "compare": {
      const ids: string[] = [];
      for (const ref of intent.refs) {
        const r = resolveRef(ref, state, catalog);
        if ("error" in r) return { calls: [], notice: { question: refError(r.error, locale), suggestions: [] } };
        ids.push(r.id);
      }
      const uniq = [...new Set(ids)];
      if (uniq.length < 2) return { calls: [], notice: { question: hi ? "Compare के लिए दो अलग फ़ोन बताइए।" : "Please name two different phones to compare.", suggestions: [] } };
      return { calls: [{ action: "compare_products", input: { productIds: uniq } }] };
    }
    case "explain":
      return { calls: [{ action: "explain_topic", input: { topic: intent.topic, question: intent.question } }] };
    case "select": {
      const r = intent.ref.kind === "ordinal" && intent.ref.index === 0 && state.detailProductId ? { id: state.detailProductId } : resolveRef(intent.ref, state, catalog);
      if ("error" in r) return { calls: [], notice: { question: refError(r.error, locale), suggestions: [] } };
      const calls: PlannedCall[] = [{ action: "select_product", input: { productId: r.id } }];
      if (intent.quantity && intent.quantity > 1) calls.push({ action: "update_quantity", input: { quantity: intent.quantity } });
      return { calls };
    }
    case "decide": {
      // A decision aid: compare the strongest current candidates, led by the attribute asked about.
      const pool = state.visibleProductIds.map((id) => catalog.find((p) => p.id === id)).filter((p): p is Product => !!p);
      if (pool.length < 2) return { calls: [], notice: { question: hi ? "पहले बजट और ज़रूरत बताइए, फिर मैं चुनने में मदद करूँगा।" : "Tell me a budget and needs first, then I'll help you choose.", suggestions: [] } };
      const attr = intent.attribute;
      const key: Record<string, (p: Product) => number> = {
        battery: (p) => p.batteryMah, camera: (p) => p.rearCameraMp, performance: (p) => p.performanceScore,
        display: (p) => p.refreshRateHz, storage: (p) => p.storageGb, price: (p) => -p.priceInr,
      };
      const ranked = attr ? [...pool].sort((a, b) => key[attr](b) - key[attr](a) || state.visibleProductIds.indexOf(a.id) - state.visibleProductIds.indexOf(b.id)) : pool;
      const ids = ranked.slice(0, 3).map((p) => p.id);
      const calls: PlannedCall[] = [{ action: "compare_products", input: { productIds: ids } }];
      if (attr) calls.push({ action: "explain_topic", input: { topic: `best_${attr}`, question: "" } });
      return { calls };
    }
    case "explore":
      return { calls: [{ action: "set_presentation", input: { layout: "list", showMore: true } }] };
    case "update_quantity":
      return { calls: [{ action: "update_quantity", input: { quantity: intent.quantity } }] };
    case "set_presentation":
      return { calls: [{ action: "set_presentation", input: stripUndefined({ layout: intent.layout, density: intent.density, comparisonLayout: intent.comparisonLayout }) }] };
    case "show_product": {
      const r = intent.ref.kind === "ordinal" && state.view === "detail" && state.detailProductId && intent.ref.index === 0 ? { id: state.detailProductId } : resolveRef(intent.ref, state, catalog);
      if ("error" in r) return { calls: [], notice: { question: refError(r.error, locale), suggestions: [] } };
      return { calls: [{ action: "show_product", input: { productId: r.id } }] };
    }
    case "show_orders":
      return { calls: [{ action: "show_orders", input: {} }] };
    case "show_preferences":
      return { calls: [{ action: "show_preferences", input: {} }] };
    case "help":
      return { calls: [{ action: "show_help", input: {} }] };
    case "navigate":
      return { calls: [{ action: "navigate", input: { to: intent.to } }] };
    case "prepare_checkout":
      if (state.selectedProductId) return { calls: [{ action: "select_product", input: { productId: state.selectedProductId } }] };
      return { calls: [], notice: { question: hi ? "कौन सा फ़ोन लेना है? जैसे \"पहला वाला select करो\"।" : "Which phone would you like? For example, \"select the first one\".", suggestions: [] } };
    case "confirm": {
      const pq = state.pendingQuestion;
      if (pq?.kind === "confirm_amount") return { calls: [{ action: "search_products", input: { mode: pq.mode, ...stripUndefined(pq.patch) } }] };
      if (pq?.kind === "widen") return { calls: [{ action: "search_products", input: { mode: "update_filters", ...stripUndefined(pq.patch) } }] };
      return { calls: [{ action: "confirm_order", input: { confirmationId: state.pendingConfirmation?.confirmationId ?? "none" } }] };
    }
    case "cancel": {
      if (state.pendingQuestion) {
        return { calls: [], speech: hi ? "ठीक है, मैंने कुछ नहीं बदला। कोई और शर्त बताइए।" : "Okay, I left everything unchanged. Tell me another change.", notice: undefined };
      }
      return { calls: [{ action: "cancel_order", input: {} }] };
    }
    case "clarify": {
      if (intent.reason === "ambiguous_amount" && intent.candidateInr) {
        const q = hi ? `क्या आपका मतलब ${sayInr(intent.candidateInr, locale)} है?` : `Did you mean ${sayInr(intent.candidateInr, locale)}?`;
        return { calls: [], notice: { question: q, suggestions: hi ? ["हाँ", "नहीं"] : ["Yes", "No"] } };
      }
      const defaults: Record<string, string> = hi
        ? {
            empty: "मुझे कुछ सुनाई नहीं दिया। Input पर क्लिक करके Wispr Flow से बोलिए, फिर Send दबाइए।",
            incomplete: "बात अधूरी लगी। थोड़ा और बताइए — जैसे बजट या कौन सा फ़ोन।",
            ambiguous_reference: "कौन सा फ़ोन? नंबर (पहला, दूसरा) या मॉडल का नाम बोलिए।",
            off_topic: "मैं अभी सिर्फ़ demo phones ढूँढने, compare करने और simulated order में मदद कर सकता हूँ।",
          }
        : {
            empty: "I didn't get any text. Click the input, dictate with Wispr Flow, then press Send.",
            incomplete: "That seemed incomplete. Could you add a little more, like a budget or which phone?",
            ambiguous_reference: "Which phone? Say a number (first, second) or the model name.",
            off_topic: "Right now I can only help find, compare and (simulated) order demo phones.",
          };
      const question = intent.question ?? defaults[intent.reason] ?? defaults.incomplete ?? "?";
      return { calls: [], notice: { question, suggestions: [] } };
    }
  }
}

function hasMeaningfulFilters(intent: Extract<Intent, { type: "search" | "update_filters" }>) {
  return Object.values(intent.filters).some((v) => v !== undefined);
}

function stripUndefined(o: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
}

export interface ExecuteInput {
  session: SessionRecord;
  turnId: string;
  expectedRevision: number;
  localePref: LocalePreference;
  transcript?: string;
  uiAction?: { action: string; input: Record<string, unknown> };
}

export async function executeTurn(deps: EngineDeps, input: ExecuteInput): Promise<TurnResponse> {
  const { repo } = deps;
  const { session } = input;

  const stored = await repo.getTurn(session.id, input.turnId);
  if (stored) return { ...(stored.response as TurnResponse), replayed: true };
  if (session.revision !== input.expectedRevision) {
    throw new EngineError("revision_conflict", "Session changed since this view was loaded. Refresh and try again.", session.revision);
  }

  const catalog = await repo.listProducts();
  const byId = new Map(catalog.map((p) => [p.id, p]));
  const state = cloneState(session.state);
  const prevPendingQuestion = state.pendingQuestion;
  state.notice = null;
  state.lastChanges = [];

  let inference: InferenceInfo;
  let plan: Plan;
  let locale: Locale = input.localePref !== "auto" ? input.localePref : state.locale;
  let modelAnswer: string | undefined;
  let intentType: string;

  if (input.uiAction) {
    const def = registry.get(input.uiAction.action);
    if (!def) throw new EngineError("unknown_action", `Unknown action "${input.uiAction.action}"`);
    if (!def.exposedToUi) throw new EngineError("action_denied", `Action "${input.uiAction.action}" cannot be invoked from the UI`);
    plan = { calls: [{ action: input.uiAction.action, input: input.uiAction.input }] };
    inference = { source: "ui_action", intentType: input.uiAction.action };
    intentType = input.uiAction.action;
  } else {
    const transcript = (input.transcript ?? "").trim();
    let envelope: IntentEnvelope;
    if (!transcript) {
      envelope = { intent: { type: "clarify", reason: "empty" }, locale };
      inference = { source: "rules", intentType: "clarify" };
    } else if (deps.inferWithModel) {
      try {
        const r = await deps.inferWithModel(transcript, state, catalog);
        envelope = r.envelope;
        inference = { source: "gemini", model: r.model, repaired: r.repaired, intentType: envelope.intent.type };
      } catch (err) {
        envelope = parseIntent(transcript, { state, catalog });
        inference = { source: "rules", fallbackReason: err instanceof Error ? err.message.slice(0, 160) : "model error", intentType: envelope.intent.type };
      }
    } else {
      envelope = parseIntent(transcript, { state, catalog });
      inference = { source: "rules", intentType: envelope.intent.type };
    }
    if (input.localePref === "auto" && transcript) locale = envelope.locale;
    modelAnswer = envelope.answer;
    intentType = envelope.intent.type;
    plan = planIntent(envelope.intent, state, catalog, locale);
    // How the user asked can also change how the answer is shown ("sirf best wala", "simple karke").
    const pres = envelope.presentation;
    if (pres && (pres.layout || pres.density || pres.comparisonLayout)) {
      const setCall = plan.calls.find((c) => c.action === "set_presentation");
      if (setCall) {
        // Model may put the hint at top level instead of on the intent: intent fields win.
        setCall.input = { ...stripUndefined(pres), ...setCall.input };
      } else {
        plan.calls.unshift({ action: "set_presentation", input: { ...stripUndefined(pres), announce: false } });
      }
    }
    // Remember an ambiguous amount so a following "haan" applies it.
    if (envelope.intent.type === "clarify" && envelope.intent.reason === "ambiguous_amount" && envelope.intent.candidateInr) {
      const patch = envelope.intent.pendingPatch ?? { maxPriceInr: envelope.intent.candidateInr };
      state.pendingQuestion = { kind: "confirm_amount", patch, mode: state.visibleProductIds.length || state.view !== "welcome" ? "update_filters" : "search" };
    } else if (envelope.intent.type !== "confirm") {
      state.pendingQuestion = null;
    }
  }
  state.locale = locale;
  if (intentType !== "explain" && intentType !== "explain_topic" && intentType !== "decide") state.explanation = null;

  const ctx: EngineCtx = {
    sessionId: session.id,
    state,
    catalog,
    byId,
    locale,
    nextRevision: input.expectedRevision + 1,
    now: new Date().toISOString(),
    speech: [],
    modelAnswer,
  };

  if (plan.calls.some((c) => c.action === "show_orders" || c.action === "navigate")) {
    ctx.orders = await repo.listOrders(session.id);
  }

  const trace: TraceEntry[] = [];
  for (const call of plan.calls) {
    const t0 = performance.now();
    const r = await registry.dispatch(call.action, call.input, ctx, { origin: input.uiAction ? "ui" : "engine" });
    const durationMs = Math.round((performance.now() - t0) * 100) / 100;
    if (r.ok) {
      trace.push({ action: call.action, status: r.result.status, input: sanitizeInput(call.input), summary: r.result.summary, durationMs });
    } else {
      const status = r.code === "invalid_input" ? "error" : "denied";
      trace.push({ action: call.action, status, input: sanitizeInput(call.input), summary: `${r.code}: ${r.message}`, durationMs });
      if (input.uiAction && r.code !== "invalid_input") throw new EngineError("action_denied", r.message);
      if (input.uiAction) throw new EngineError("bad_request", r.message);
      ctx.speech.push(isHi(locale) ? "यह काम मैं नहीं कर सकता।" : "I can't do that.");
    }
  }
  if (plan.notice) {
    state.notice = plan.notice;
    ctx.speech.push(plan.notice.question);
  }
  if (plan.speech) ctx.speech.push(plan.speech);
  if (plan.calls.length === 0 && !plan.notice && !plan.speech && prevPendingQuestion) state.pendingQuestion = null;

  const speechText = ctx.speech.join(" ").slice(0, 600);
  state.lastSpeechText = speechText;
  state.recentTurns = [
    ...state.recentTurns,
    {
      turnId: input.turnId,
      transcript: input.uiAction ? `[${input.uiAction.action}]` : (input.transcript ?? "").slice(0, 200),
      speechText: speechText.slice(0, 300),
      at: ctx.now,
      source: inference.source,
    },
  ].slice(-12);

  const orders = state.view === "orders" ? [...(ctx.orders ?? (await repo.listOrders(session.id))), ...(ctx.order ? [ctx.order] : [])] : undefined;
  const ui = composeUi(state, byId, locale, { orders });
  const revision = input.expectedRevision + 1;
  const response: TurnResponse = {
    sessionId: session.id,
    turnId: input.turnId,
    revision,
    mode: deps.mode,
    locale,
    speechText,
    ui,
    actionTrace: trace,
    stateSummary: summarize(state),
    pendingConfirmation: state.pendingConfirmation,
    inference,
    replayed: false,
  };

  const result = await repo.commit({
    sessionId: session.id,
    expectedRevision: input.expectedRevision,
    nextState: state,
    turn: { turnId: input.turnId, response },
    order: ctx.order,
  });
  if (!result.ok) {
    if (result.reason === "duplicate_turn") return { ...(result.stored.response as TurnResponse), replayed: true };
    if (result.reason === "conflict") throw new EngineError("revision_conflict", "Session changed concurrently. Refresh and try again.", result.currentRevision);
    throw new EngineError("not_found", "Session not found");
  }
  return response;
}

function sanitizeInput(input: Record<string, unknown>): Record<string, unknown> {
  // Inputs are small validated values; drop anything that looks like a secret just in case.
  return Object.fromEntries(Object.entries(input).filter(([k]) => !/key|token|secret|password/i.test(k)));
}
