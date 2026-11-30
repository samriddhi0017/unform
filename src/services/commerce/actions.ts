/**
 * Server-registered commerce actions. These are the ONLY operations the
 * engine (or a UI component event) can execute. Each validates its input
 * with Zod and checks it against authoritative session state + catalog.
 */
import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import { createActionRegistry, formatInr, type Locale } from "@unform-ai/core";
import { PrioritySchema, type OrderRecord, type Product, type SessionState, type FilterPatch } from "@/src/contracts/domain";
import { applyFilterPatch } from "@/src/engine/state";
import { isHi, joinList, priorityPhrase, sayInr } from "@/src/engine/speech";
import { attributeScores, searchCatalog } from "./ranking";
import { GLOSSARY } from "./glossary";

export interface EngineCtx {
  sessionId: string;
  state: SessionState;
  catalog: Product[];
  byId: Map<string, Product>;
  locale: Locale;
  nextRevision: number;
  now: string;
  speech: string[];
  /** Set by confirm_order; committed atomically with the state. */
  order?: OrderRecord;
  /** Optional model-written explanation for explain_topic. */
  modelAnswer?: string;
  /** This session's simulated orders, loaded when a turn needs them. */
  orders?: OrderRecord[];
}

export interface ActionOutcome {
  status: "ok" | "error" | "skipped";
  summary: string;
}

export const MAX_QTY = 5;

const SearchInput = z.object({
  mode: z.enum(["search", "update_filters"]).default("update_filters"),
  maxPriceInr: z.number().int().positive().max(1_000_000).nullable().optional(),
  minPriceInr: z.number().int().nonnegative().max(1_000_000).nullable().optional(),
  excludeBrands: z.array(z.string().max(30)).max(10).optional(),
  includeBrands: z.array(z.string().max(30)).max(10).optional(),
  unexcludeBrands: z.array(z.string().max(30)).max(10).optional(),
  minRamGb: z.number().int().positive().max(64).nullable().optional(),
  minStorageGb: z.number().int().positive().max(2048).nullable().optional(),
  priorities: z.array(PrioritySchema).max(6).optional(),
  clearPriorities: z.boolean().optional(),
});

const ok = (summary: string): ActionOutcome => ({ status: "ok", summary });
const fail = (summary: string): ActionOutcome => ({ status: "error", summary });

function newConfirmationId(): string {
  return `cf_${randomUUID().replace(/-/g, "").slice(0, 20)}`;
}

export function orderReference(confirmationId: string): string {
  return `UNF-${createHash("sha256").update(confirmationId).digest("hex").slice(0, 8).toUpperCase()}`;
}

function setNotice(ctx: EngineCtx, question: string, suggestions: string[] = []) {
  ctx.state.notice = { question, suggestions };
}

function knownBrands(catalog: Product[]): Map<string, string> {
  return new Map(catalog.map((p) => [p.brand.toLowerCase(), p.brand]));
}

/** Widening suggestion when nothing matches — only applied after the user agrees. */
function widenSuggestion(ctx: EngineCtx): { patch: FilterPatch; description: string } | null {
  const { filters, priorities } = ctx.state;
  const hi = isHi(ctx.locale);
  const tries: { patch: FilterPatch; description: string }[] = [];
  if (filters.maxPriceInr !== null) {
    // Suggest the smallest budget that actually yields matches (rounded up to ₹1,000).
    const relaxed = { ...filters, maxPriceInr: null };
    const cheapest = searchCatalog(ctx.catalog, relaxed, ["price"]).ranked.map((r) => r.product.priceInr).sort((a, b) => a - b)[0];
    const raised = cheapest ? Math.max(Math.ceil(cheapest / 1000) * 1000, filters.maxPriceInr + 1000) : Math.ceil((filters.maxPriceInr * 1.25) / 1000) * 1000;
    tries.push({ patch: { maxPriceInr: raised }, description: hi ? `budget ${sayInr(raised, ctx.locale)} तक बढ़ा दूँ` : `raise the budget to ${sayInr(raised, ctx.locale)}` });
  }
  if (filters.includedBrands.length) tries.push({ patch: { includeBrands: [] }, description: hi ? "दूसरे brands भी दिखा दूँ" : "include other brands" });
  if (filters.minRamGb !== null || filters.minStorageGb !== null)
    tries.push({ patch: { minRamGb: null, minStorageGb: null }, description: hi ? "RAM/storage की शर्त हटा दूँ" : "drop the RAM/storage minimum" });
  if (filters.minPriceInr !== null) tries.push({ patch: { minPriceInr: null }, description: hi ? "minimum price हटा दूँ" : "remove the minimum price" });
  for (const t of tries) {
    const next = applyFilterPatch({ filters, priorities }, t.patch, "update_filters");
    if (t.patch.includeBrands && t.patch.includeBrands.length === 0) next.filters.includedBrands = [];
    if (searchCatalog(ctx.catalog, next.filters, next.priorities).totalMatches > 0) return t;
  }
  return null;
}

export function createCommerceRegistry() {
  const registry = createActionRegistry<EngineCtx, ActionOutcome>();

  registry.register({
    name: "search_products",
    description:
      "Search the demo phone catalog. mode=search starts fresh; mode=update_filters changes only the stated constraints and keeps the rest (budget, excluded brands, priorities).",
    input: SearchInput,
    permission: "session_write",
    requiresConfirmation: false,
    exposedToUi: true,
    handler(ctx, input) {
      const s = ctx.state;
      const hi = isHi(ctx.locale);
      const brands = knownBrands(ctx.catalog);
      const norm = (xs?: string[]) => xs?.map((b) => brands.get(b.toLowerCase())).filter((b): b is string => !!b);
      const patch: FilterPatch = {
        maxPriceInr: input.maxPriceInr,
        minPriceInr: input.minPriceInr,
        excludeBrands: norm(input.excludeBrands),
        includeBrands: norm(input.includeBrands),
        unexcludeBrands: norm(input.unexcludeBrands),
        minRamGb: input.minRamGb,
        minStorageGb: input.minStorageGb,
        priorities: input.priorities,
      };
      const unknown = [...(input.excludeBrands ?? []), ...(input.includeBrands ?? [])].filter((b) => !brands.has(b.toLowerCase()));
      const prev = { filters: s.filters, priorities: s.priorities };
      const next = applyFilterPatch(prev, patch, input.mode);
      if (input.includeBrands && input.includeBrands.length === 0) next.filters.includedBrands = [];
      if (input.clearPriorities) next.priorities = input.priorities ?? [];
      s.filters = next.filters;
      s.priorities = next.priorities;
      s.comparisonIds = [];
      s.pendingQuestion = null;
      // Changing what is shown invalidates any draft confirmation.
      if (s.draft) {
        s.draft = null;
        s.pendingConfirmation = null;
        s.selectedProductId = null;
      }

      if (input.mode === "search") s.presentation.limit = 6;
      const res = searchCatalog(ctx.catalog, s.filters, s.priorities, s.presentation.limit);
      s.lastChanges = input.mode === "update_filters" ? describeChanges(prev, { filters: s.filters, priorities: s.priorities }, ctx.locale) : [];
      if (unknown.length) {
        ctx.speech.push(hi ? `${unknown.join(", ")} demo catalog में नहीं है।` : `${unknown.join(", ")} is not in the demo catalog.`);
      }

      if (res.totalMatches === 0) {
        s.visibleProductIds = [];
        s.view = "empty";
        const w = widenSuggestion(ctx);
        if (w) {
          s.pendingQuestion = { kind: "widen", patch: w.patch, description: w.description };
          const q = hi ? `इन शर्तों पर कोई फ़ोन नहीं मिला। क्या मैं ${w.description}?` : `No phones match these filters. Should I ${w.description}?`;
          ctx.speech.push(q);
          setNotice(ctx, q, hi ? ["हाँ", "नहीं"] : ["Yes", "No"]);
        } else {
          const q = hi ? "इन शर्तों पर कोई फ़ोन नहीं मिला। कोई शर्त बदलकर बताइए।" : "No phones match these filters. Please change a filter.";
          ctx.speech.push(q);
          setNotice(ctx, q);
        }
        return ok(`0 matches for ${JSON.stringify(s.filters)}`);
      }

      const before = new Set(s.visibleProductIds);
      s.visibleProductIds = res.ranked.map((r) => r.product.id);
      if (input.mode === "update_filters" && before.size) {
        const added = s.visibleProductIds.filter((id) => !before.has(id)).length;
        const removed = [...before].filter((id) => !s.visibleProductIds.includes(id)).length;
        if (added) s.lastChanges.push({ kind: "added", label: isHi(ctx.locale) ? `${added} नए फ़ोन` : `${added} new phone${added > 1 ? "s" : ""}` });
        if (removed) s.lastChanges.push({ kind: "removed", label: isHi(ctx.locale) ? `${removed} हटे` : `${removed} dropped` });
      }
      // A single strong match is shown as a spotlight automatically.
      if (s.visibleProductIds.length === 1) s.presentation.layout = "spotlight";
      s.view = "results";
      const top = res.ranked[0].product;
      const n = res.ranked.length;

      if (input.mode === "update_filters" && next.changed.length) {
        const parts: string[] = [];
        if (next.changed.includes("maxPrice") && s.filters.maxPriceInr !== null) parts.push(hi ? `budget ${sayInr(s.filters.maxPriceInr, ctx.locale)} कर दिया` : `budget is now ${sayInr(s.filters.maxPriceInr, ctx.locale)}`);
        if (next.changed.includes("excludeBrands")) parts.push(hi ? `${joinList(s.filters.excludedBrands, ctx.locale)} हटा दिए` : `${joinList(s.filters.excludedBrands, ctx.locale)} removed`);
        if (next.changed.includes("unexcludeBrands")) parts.push(hi ? `${joinList(patch.unexcludeBrands ?? [], ctx.locale)} वापस जोड़ दिया` : `${joinList(patch.unexcludeBrands ?? [], ctx.locale)} added back`);
        if (next.changed.includes("includeBrands")) parts.push(hi ? `सिर्फ़ ${joinList(s.filters.includedBrands, ctx.locale)}` : `only ${joinList(s.filters.includedBrands, ctx.locale)}`);
        if (next.changed.includes("minRam")) parts.push(`${s.filters.minRamGb ?? "any"} GB RAM`);
        if (next.changed.includes("priorities")) parts.push(hi ? `${priorityPhrase(s.priorities, ctx.locale)} को प्राथमिकता` : `prioritising ${priorityPhrase(s.priorities, ctx.locale)}`);
        const kept = s.priorities.length && !next.changed.includes("priorities") ? (hi ? ` ${priorityPhrase(s.priorities, ctx.locale)} की प्राथमिकता वही रखी है।` : ` I kept your ${priorityPhrase(s.priorities, ctx.locale)} priority.`) : "";
        ctx.speech.push(
          hi
            ? `ठीक है, ${parts.join(", ")}।${kept} अब ${n} फ़ोन हैं, सबसे ऊपर ${top.brand} ${top.model}।`
            : `Done: ${parts.join(", ")}.${kept} Now showing ${n} phones; top pick is the ${top.brand} ${top.model}.`,
        );
      } else {
        const budget = s.filters.maxPriceInr !== null ? (hi ? `${sayInr(s.filters.maxPriceInr, ctx.locale)} तक ` : `under ${sayInr(s.filters.maxPriceInr, ctx.locale)} `) : "";
        const pr = s.priorities.length ? (hi ? `${priorityPhrase(s.priorities, ctx.locale)} के हिसाब से ` : `ranked for ${priorityPhrase(s.priorities, ctx.locale)}`) : "";
        ctx.speech.push(
          hi
            ? `${budget}${pr}ये ${n} फ़ोन मिले। सबसे ऊपर ${top.brand} ${top.model} है, ${top.batteryMah} mAh battery और ${top.rearCameraMp} MP camera के साथ।`
            : `Here are ${n} phones ${budget}${pr}. Top pick: the ${top.brand} ${top.model} with a ${top.batteryMah} mAh battery and ${top.rearCameraMp} MP camera.`,
        );
      }
      return ok(`${res.totalMatches} matches; showing ${n}: ${s.visibleProductIds.join(", ")}`);
    },
  });

  registry.register({
    name: "set_presentation",
    description:
      "Change only how results/comparisons are presented: layout spotlight|grid|list, density comfortable|simple (bigger text, fewer specs), comparison bars|table. Does not change filters, results or draft.",
    input: z.object({
      layout: z.enum(["spotlight", "grid", "list"]).optional(),
      density: z.enum(["comfortable", "simple"]).optional(),
      comparisonLayout: z.enum(["bars", "table"]).optional(),
      /** Show more of the matching results (browsing), up to 12. */
      showMore: z.boolean().optional(),
      announce: z.boolean().default(true),
    }),
    permission: "session_write",
    requiresConfirmation: false,
    exposedToUi: true,
    handler(ctx, input) {
      const p = ctx.state.presentation;
      const hi = isHi(ctx.locale);
      const parts: string[] = [];
      if (input.layout && input.layout !== p.layout) {
        p.layout = input.layout;
        parts.push(
          { spotlight: hi ? "सबसे अच्छा एक फ़ोन सामने" : "spotlighting the best pick", grid: hi ? "cards में" : "as cards", list: hi ? "list में" : "as a compact list" }[input.layout],
        );
      }
      if (input.density && input.density !== p.density) {
        p.density = input.density;
        parts.push(input.density === "simple" ? (hi ? "आसान view, बड़े अक्षर" : "simple view with larger text") : hi ? "पूरी details के साथ" : "with full details");
      }
      if (input.showMore) {
        const st = ctx.state;
        const before = st.visibleProductIds.length;
        st.presentation.limit = 12;
        const res = searchCatalog(ctx.catalog, st.filters, st.priorities, 12);
        st.visibleProductIds = res.ranked.map((r) => r.product.id);
        st.comparisonIds = [];
        const added = st.visibleProductIds.length - before;
        st.lastChanges = added > 0 ? [{ kind: "added", label: hi ? `${added} और विकल्प` : `${added} more option${added > 1 ? "s" : ""}` }] : [];
        parts.push(
          added > 0
            ? hi ? `सभी ${st.visibleProductIds.length} मिलते-जुलते फ़ोन, आसानी से देखने के लिए list में` : `all ${st.visibleProductIds.length} matching phones in an easy-to-scan list`
            : hi ? "इन शर्तों पर बस यही फ़ोन हैं" : "these are all the phones that match",
        );
      }
      // Layouts describe the result list: asking for cards/spotlight/list while another
      // surface (comparison, detail, menus) is open means "show me the results that way".
      const s = ctx.state;
      if (input.layout && ["comparison", "detail", "help", "preferences", "orders", "answer"].includes(s.view) && s.visibleProductIds.length) {
        if (!["detail", "help", "preferences", "orders", "answer"].includes(s.view)) s.previousView = s.view;
        s.view = "results";
        if (!parts.length) parts.push(hi ? "results फिर से" : "the results again");
      }
      if (input.comparisonLayout && input.comparisonLayout !== p.comparisonLayout) {
        p.comparisonLayout = input.comparisonLayout;
        parts.push(input.comparisonLayout === "bars" ? (hi ? "comparison bars में" : "comparison as bars") : hi ? "comparison पूरी table में" : "comparison as a full table");
      }
      if (input.announce) {
        ctx.speech.push(parts.length ? (hi ? `ठीक है, अब ${parts.join(", ")} दिखा रहा हूँ।` : `Okay, now showing ${parts.join(", ")}.`) : hi ? "View पहले से ऐसा ही है।" : "The view is already like that.");
      }
      return ok(`presentation ${JSON.stringify(p)}`);
    },
  });

  registry.register({
    name: "compare_products",
    description: "Show a side-by-side comparison of 2–4 catalog products (usually resolved from the visible list).",
    input: z.object({ productIds: z.array(z.string().max(40)).min(2).max(4) }),
    permission: "session_write",
    requiresConfirmation: false,
    exposedToUi: true,
    handler(ctx, input) {
      const s = ctx.state;
      const hi = isHi(ctx.locale);
      const ids = [...new Set(input.productIds)];
      const notVisible = ids.filter((id) => !ctx.byId.has(id));
      if (ids.length < 2 || notVisible.length) {
        setNotice(ctx, hi ? "Compare के लिए demo catalog के दो अलग फ़ोन चाहिए।" : "I need two different phones from the demo catalog to compare.");
        ctx.speech.push(ctx.state.notice!.question);
        return fail(`not visible: ${notVisible.join(", ") || "need 2 distinct ids"}`);
      }
      const products = ids.map((id) => ctx.byId.get(id)!).filter(Boolean);
      s.comparisonIds = products.map((p) => p.id);
      s.view = "comparison";
      const [a, b] = products;
      const bits: string[] = [];
      const bat = [...products].sort((x, y) => y.batteryMah - x.batteryMah)[0];
      const cam = [...products].sort((x, y) => y.rearCameraMp - x.rearCameraMp)[0];
      const cheap = [...products].sort((x, y) => x.priceInr - y.priceInr)[0];
      if (bat.batteryMah !== Math.min(...products.map((p) => p.batteryMah))) bits.push(hi ? `battery में ${bat.model} आगे है` : `${bat.model} has the bigger battery`);
      if (cam.rearCameraMp !== Math.min(...products.map((p) => p.rearCameraMp))) bits.push(hi ? `camera MP में ${cam.model}` : `${cam.model} has more camera megapixels`);
      bits.push(hi ? `${cheap.model} सबसे सस्ता है` : `${cheap.model} is the cheapest`);
      ctx.speech.push(
        hi
          ? `${products.map((p) => p.model).join(" और ")} का comparison: ${bits.join(", ")}।`
          : `Comparing ${products.map((p) => p.model).join(" and ")}: ${bits.join(", ")}.`,
      );
      void a;
      void b;
      return ok(`comparing ${s.comparisonIds.join(", ")}`);
    },
  });

  registry.register({
    name: "explain_topic",
    description: "Answer a contextual question (spec glossary or which visible phone is best for an attribute) without changing filters, comparison or draft.",
    input: z.object({ topic: z.string().max(60), question: z.string().max(300).default("") }),
    permission: "read",
    requiresConfirmation: false,
    exposedToUi: false,
    handler(ctx, input) {
      const hi = isHi(ctx.locale);
      const s = ctx.state;
      if (input.topic.startsWith("best_")) {
        const attr = input.topic.slice(5) as keyof ReturnType<typeof attributeScores>;
        const pool = (s.comparisonIds.length ? s.comparisonIds : s.visibleProductIds).map((id) => ctx.byId.get(id)!).filter(Boolean);
        if (pool.length === 0 || !["battery", "camera", "performance", "display", "storage", "price"].includes(attr)) {
          s.explanation = { topic: input.topic, title: hi ? "पहले कुछ फ़ोन देखिए" : "Search first", body: hi ? "अभी कोई फ़ोन list में नहीं है। पहले बजट और ज़रूरत बताइए।" : "There are no phones on screen yet. Tell me a budget and what matters to you.", source: "catalog" };
          ctx.speech.push(s.explanation.body);
          return ok("no pool");
        }
        const best = [...pool].sort((x, y) => attributeScores(y, s.filters)[attr] - attributeScores(x, s.filters)[attr] || (x.id < y.id ? -1 : 1))[0];
        const pos = (s.comparisonIds.length ? s.comparisonIds : s.visibleProductIds).indexOf(best.id) + 1;
        const detail: Record<string, string> = {
          battery: `${best.batteryMah} mAh`,
          camera: `${best.rearCameraMp} MP`,
          performance: `demo score ${best.performanceScore}/100`,
          display: `${best.display}, ${best.refreshRateHz} Hz`,
          storage: `${best.storageGb} GB`,
          price: formatInr(best.priceInr),
        };
        const body = hi
          ? `दिख रहे फ़ोनों में ${attr} के लिए #${pos} ${best.brand} ${best.model} सबसे आगे है (${detail[attr]})।${attr === "camera" ? " ध्यान दें: MP सिर्फ़ spec है, photo quality का सबूत नहीं।" : ""}`
          : `Among the phones on screen, #${pos} ${best.brand} ${best.model} leads on ${attr} (${detail[attr]}).${attr === "camera" ? " Note: MP is a spec, not proof of photo quality." : ""}`;
        s.explanation = { topic: input.topic, title: hi ? `${attr} में सबसे आगे` : `Best for ${attr}`, body, source: "catalog" };
        ctx.speech.push(body);
        return ok(`best ${attr}: ${best.id}`);
      }
      const entry = GLOSSARY[input.topic] ?? GLOSSARY.general;
      const useModel = !!ctx.modelAnswer && ctx.modelAnswer.trim().length > 0;
      const body = useModel ? ctx.modelAnswer!.trim().slice(0, 900) : entry.body[ctx.locale];
      s.explanation = {
        topic: input.topic,
        title: entry.title[ctx.locale],
        body,
        source: useModel ? "model" : "glossary",
      };
      // Speak only the first two sentences to keep audio short.
      ctx.speech.push(body.split(/(?<=[.।?!])\s+/).slice(0, 2).join(" "));
      return ok(`explained ${input.topic} (${s.explanation.source})`);
    },
  });

  registry.register({
    name: "select_product",
    description: "Select a visible, in-stock product and create a simulated order draft (quantity 1). Does not place an order.",
    input: z.object({ productId: z.string().max(40) }),
    permission: "session_write",
    requiresConfirmation: false,
    exposedToUi: true,
    handler(ctx, input) {
      const s = ctx.state;
      const hi = isHi(ctx.locale);
      const p = ctx.byId.get(input.productId);
      if (!p) {
        setNotice(ctx, hi ? "यह फ़ोन catalog में नहीं है।" : "That phone is not in the catalog.");
        ctx.speech.push(s.notice!.question);
        return fail(`unknown product ${input.productId}`);
      }
      if (p.stock <= 0) {
        setNotice(ctx, hi ? `${p.brand} ${p.model} अभी stock में नहीं है (demo)। कोई दूसरा फ़ोन चुनिए।` : `${p.brand} ${p.model} is out of stock (demo). Please choose another phone.`);
        ctx.speech.push(s.notice!.question);
        return fail(`out of stock ${p.id}`);
      }
      s.selectedProductId = p.id;
      s.draft = { productId: p.id, quantity: 1, unitPriceInr: p.priceInr };
      s.pendingConfirmation = { confirmationId: newConfirmationId(), draftRevision: ctx.nextRevision, productId: p.id, quantity: 1, totalInr: p.priceInr };
      s.view = "checkout";
      ctx.speech.push(
        hi
          ? `${p.brand} ${p.model} चुना, 1 फ़ोन, कुल ${sayInr(p.priceInr, ctx.locale)}। यह सिर्फ़ demo order है। Confirm करने के लिए "हाँ, confirm करो" बोलिए।`
          : `Selected the ${p.brand} ${p.model}, quantity 1, total ${sayInr(p.priceInr, ctx.locale)}. This is a simulated order. Say "yes, confirm" to place it.`,
      );
      return ok(`draft ${p.id} x1 = ${p.priceInr}`);
    },
  });

  registry.register({
    name: "update_quantity",
    description: "Change the quantity of the active order draft (1–5). Invalidates the previous confirmation.",
    input: z.object({ quantity: z.number().int().min(1).max(20) }),
    permission: "session_write",
    requiresConfirmation: false,
    exposedToUi: true,
    handler(ctx, input) {
      const s = ctx.state;
      const hi = isHi(ctx.locale);
      if (!s.draft) {
        setNotice(ctx, hi ? "अभी कोई order draft नहीं है। पहले फ़ोन select कीजिए।" : "There is no order draft yet. Select a phone first.");
        ctx.speech.push(s.notice!.question);
        return fail("no draft");
      }
      const p = ctx.byId.get(s.draft.productId)!;
      const limit = Math.min(p.stock, MAX_QTY);
      if (input.quantity > limit) {
        const q = hi
          ? `${input.quantity} नहीं हो सकते — ${p.stock < MAX_QTY ? `stock में सिर्फ़ ${p.stock} हैं` : `एक order में ज़्यादा से ज़्यादा ${MAX_QTY}`}। Quantity ${limit} या कम बताइए।`
          : `I can't do ${input.quantity}: ${p.stock < MAX_QTY ? `only ${p.stock} in demo stock` : `the limit is ${MAX_QTY} per order`}. Please choose ${limit} or fewer.`;
        setNotice(ctx, q, [String(Math.min(2, limit)), String(limit)].filter((v, i, a) => a.indexOf(v) === i));
        ctx.speech.push(q);
        return fail(`quantity ${input.quantity} > limit ${limit}`);
      }
      s.draft.quantity = input.quantity;
      const total = s.draft.unitPriceInr * input.quantity;
      s.pendingConfirmation = { confirmationId: newConfirmationId(), draftRevision: ctx.nextRevision, productId: p.id, quantity: input.quantity, totalInr: total };
      s.view = "checkout";
      ctx.speech.push(
        hi
          ? `Quantity ${input.quantity} कर दी। ${p.model}, कुल ${sayInr(total, ctx.locale)}। Confirm करें?`
          : `Quantity updated to ${input.quantity}. ${p.model}, total ${sayInr(total, ctx.locale)}. Shall I confirm?`,
      );
      return ok(`draft ${p.id} x${input.quantity} = ${total}`);
    },
  });

  registry.register({
    name: "confirm_order",
    description: "Place a SIMULATED order for the active draft. Requires the exact pending confirmationId; idempotent by confirmationId. No payment.",
    input: z.object({ confirmationId: z.string().max(40) }),
    permission: "order_commit",
    requiresConfirmation: true,
    exposedToUi: true,
    handler(ctx, input) {
      const s = ctx.state;
      const hi = isHi(ctx.locale);
      const pending = s.pendingConfirmation;
      if (!pending || !s.draft) {
        const q = s.lastOrder
          ? hi ? `यह order पहले ही confirm हो चुका है, reference ${s.lastOrder.reference}।` : `That order is already confirmed, reference ${s.lastOrder.reference}.`
          : hi ? "Confirm करने के लिए कोई active order नहीं है।" : "There is no active order to confirm.";
        setNotice(ctx, q);
        ctx.speech.push(q);
        return { status: "skipped", summary: s.lastOrder ? `already confirmed ${s.lastOrder.reference}` : "no pending confirmation" };
      }
      if (pending.confirmationId !== input.confirmationId) {
        const q = hi ? "Order बदल गया है। नया summary देखकर फिर से confirm कीजिए।" : "The order changed. Please review the updated summary and confirm again.";
        setNotice(ctx, q);
        ctx.speech.push(q);
        return fail("stale confirmationId");
      }
      const p = ctx.byId.get(s.draft.productId);
      if (!p || p.stock < s.draft.quantity || p.priceInr !== s.draft.unitPriceInr) {
        s.pendingConfirmation = null;
        const q = hi ? "Stock या price बदल गया है, इसलिए confirm नहीं किया। फिर से select कीजिए।" : "Stock or price changed, so I did not confirm. Please select again.";
        setNotice(ctx, q);
        ctx.speech.push(q);
        return fail("draft invalid against catalog");
      }
      const total = p.priceInr * s.draft.quantity;
      const order: OrderRecord = {
        id: randomUUID(),
        sessionId: ctx.sessionId,
        confirmationId: pending.confirmationId,
        reference: orderReference(pending.confirmationId),
        lines: [{ productId: p.id, brand: p.brand, model: p.model, unitPriceInr: p.priceInr, quantity: s.draft.quantity, lineTotalInr: total }],
        totalInr: total,
        status: "simulated",
        createdAt: ctx.now,
      };
      ctx.order = order;
      s.lastOrder = { lines: order.lines, orderId: order.id, reference: order.reference, confirmationId: order.confirmationId, totalInr: total, createdAt: order.createdAt };
      s.draft = null;
      s.pendingConfirmation = null;
      s.view = "receipt";
      ctx.speech.push(
        hi
          ? `Demo order confirm हो गया। Reference ${order.reference}, कुल ${sayInr(total, ctx.locale)}। कोई असली payment या delivery नहीं हुई।`
          : `Simulated order confirmed. Reference ${order.reference}, total ${sayInr(total, ctx.locale)}. No real payment or delivery happened.`,
      );
      return ok(`simulated order ${order.reference} total ${total}`);
    },
  });

  registry.register({
    name: "cancel_order",
    description: "Discard the active order draft. Filters and results are kept.",
    input: z.object({}),
    permission: "session_write",
    requiresConfirmation: false,
    exposedToUi: true,
    handler(ctx) {
      const s = ctx.state;
      const hi = isHi(ctx.locale);
      if (!s.draft) {
        ctx.speech.push(hi ? "Cancel करने के लिए कोई draft नहीं है।" : "There is no draft to cancel.");
        return { status: "skipped", summary: "no draft" };
      }
      s.draft = null;
      s.pendingConfirmation = null;
      s.selectedProductId = null;
      s.view = s.comparisonIds.length >= 2 ? "comparison" : s.visibleProductIds.length ? "results" : "welcome";
      ctx.speech.push(hi ? "ठीक है, order draft cancel कर दिया। आपके filters वैसे ही हैं।" : "Okay, I cancelled the draft. Your filters are unchanged.");
      return ok("draft cancelled");
    },
  });

  registry.register({
    name: "show_results",
    description: "Return to the current result list (keeps filters).",
    input: z.object({}),
    permission: "session_write",
    requiresConfirmation: false,
    exposedToUi: true,
    handler(ctx) {
      const s = ctx.state;
      const hi = isHi(ctx.locale);
      if (s.draft) {
        s.draft = null;
        s.pendingConfirmation = null;
        s.selectedProductId = null;
      }
      s.comparisonIds = [];
      if (s.visibleProductIds.length === 0) {
        s.view = "welcome";
        ctx.speech.push(hi ? "बताइए, कैसा फ़ोन चाहिए?" : "Tell me what kind of phone you need.");
        return ok("welcome");
      }
      s.view = "results";
      ctx.speech.push(hi ? `ये रही आपकी list, ${s.visibleProductIds.length} फ़ोन।` : `Back to your ${s.visibleProductIds.length} results.`);
      return ok("results");
    },
  });

  /* ---------------- Navigation & non-product surfaces ---------------- */

  const leave = (s: SessionState, to: SessionState["view"]) => {
    if (!["detail", "orders", "preferences", "help", "answer"].includes(s.view)) s.previousView = s.view;
    s.view = to;
  };

  registry.register({
    name: "show_product",
    description: "Open the full detail page of one catalog product. Read-only; filters, comparison and draft are kept.",
    input: z.object({ productId: z.string().max(40) }),
    permission: "read",
    requiresConfirmation: false,
    exposedToUi: true,
    handler(ctx, input) {
      const p = ctx.byId.get(input.productId);
      const hi = isHi(ctx.locale);
      if (!p) {
        setNotice(ctx, hi ? "यह फ़ोन demo catalog में नहीं है।" : "That phone is not in the demo catalog.");
        ctx.speech.push(ctx.state.notice!.question);
        return fail(`unknown product ${input.productId}`);
      }
      leave(ctx.state, "detail");
      ctx.state.detailProductId = p.id;
      ctx.speech.push(
        hi
          ? `${p.brand} ${p.model}: ${sayInr(p.priceInr, ctx.locale)}, ${p.batteryMah} mAh battery, ${p.rearCameraMp} MP camera, ${p.ramGb} GB RAM। लेना हो तो "यह वाला select करो" बोलिए।`
          : `${p.brand} ${p.model}: ${sayInr(p.priceInr, ctx.locale)}, ${p.batteryMah} mAh battery, ${p.rearCameraMp} MP camera, ${p.ramGb} GB RAM. Say "select this one" to choose it.`,
      );
      return ok(`detail ${p.id}`);
    },
  });

  registry.register({
    name: "show_orders",
    description: "Show this session's simulated orders (order history). Read-only.",
    input: z.object({}),
    permission: "read",
    requiresConfirmation: false,
    exposedToUi: true,
    handler(ctx) {
      const hi = isHi(ctx.locale);
      const n = ctx.orders?.length ?? 0;
      leave(ctx.state, "orders");
      if (ctx.state.draft && ctx.state.pendingConfirmation) {
        ctx.speech.push(
          hi
            ? `आपके ${n} confirm हुए demo orders हैं, और एक order draft बाकी है। उसे खोलने के लिए "checkout खोलो" बोलिए।`
            : `You have ${n} confirmed demo order${n === 1 ? "" : "s"} and one draft waiting. Say "open checkout" to continue it.`,
        );
      } else {
        ctx.speech.push(
          n
            ? hi ? `ये रहे आपके ${n} demo orders।` : `Here ${n === 1 ? "is your demo order" : `are your ${n} demo orders`}.`
            : hi ? "अभी तक कोई order नहीं है। कोई फ़ोन ढूँढें?" : "No orders yet. Shall we find a phone?",
        );
      }
      return ok(`${n} orders`);
    },
  });

  registry.register({
    name: "show_preferences",
    description: "Show what Unform currently remembers about the request (budget, brands, priorities, selection). Read-only.",
    input: z.object({}),
    permission: "read",
    requiresConfirmation: false,
    exposedToUi: true,
    handler(ctx) {
      const s = ctx.state;
      const hi = isHi(ctx.locale);
      leave(s, "preferences");
      const bits: string[] = [];
      if (s.filters.maxPriceInr !== null) bits.push(hi ? `budget ${sayInr(s.filters.maxPriceInr, ctx.locale)} तक` : `budget up to ${sayInr(s.filters.maxPriceInr, ctx.locale)}`);
      if (s.filters.excludedBrands.length) bits.push(hi ? `${joinList(s.filters.excludedBrands, ctx.locale)} नहीं` : `no ${joinList(s.filters.excludedBrands, ctx.locale)}`);
      if (s.filters.includedBrands.length) bits.push(hi ? `सिर्फ़ ${joinList(s.filters.includedBrands, ctx.locale)}` : `only ${joinList(s.filters.includedBrands, ctx.locale)}`);
      if (s.priorities.length) bits.push(hi ? `${priorityPhrase(s.priorities, ctx.locale)} ज़रूरी` : `${priorityPhrase(s.priorities, ctx.locale)} matter most`);
      ctx.speech.push(
        bits.length
          ? hi ? `मुझे याद है: ${bits.join(", ")}। कुछ भी बदलना हो तो बोलिए।` : `I remember: ${bits.join(", ")}. Tell me anything to change.`
          : hi ? "अभी मुझे आपकी कोई शर्त याद नहीं है। बजट और ज़रूरत बताइए।" : "I don't have any preferences yet. Tell me a budget and what matters.",
      );
      return ok(`preferences ${bits.length}`);
    },
  });

  registry.register({
    name: "show_help",
    description: "Show what the user can say or do next. Read-only.",
    input: z.object({}),
    permission: "read",
    requiresConfirmation: false,
    exposedToUi: true,
    handler(ctx) {
      const hi = isHi(ctx.locale);
      leave(ctx.state, "help");
      ctx.speech.push(
        hi
          ? "नमस्ते! आज आप क्या करना चाहेंगे? आप फ़ोन ढूँढ सकते हैं, compare कर सकते हैं, view बदल सकते हैं या अपने orders देख सकते हैं।"
          : "Hello! What would you like to do today? You can find phones, compare them, change how they're shown, or see your orders.",
      );
      return ok("help menu");
    },
  });

  registry.register({
    name: "navigate",
    description: "Go to an existing surface: results, comparison, checkout (active draft) or home. Never changes data.",
    input: z.object({ to: z.enum(["results", "comparison", "checkout", "home", "back"]) }),
    permission: "read",
    requiresConfirmation: false,
    exposedToUi: true,
    handler(ctx, input) {
      const s = ctx.state;
      const hi = isHi(ctx.locale);
      let to = input.to;
      if (to === "back") {
        const prev = s.previousView;
        to = prev === "comparison" ? "comparison" : prev === "checkout" ? "checkout" : prev === "welcome" ? "home" : "results";
      }
      if (to === "checkout") {
        if (s.draft && s.pendingConfirmation) {
          s.view = "checkout";
          ctx.speech.push(hi ? "ये रहा आपका order summary।" : "Here is your order summary.");
          return ok("checkout");
        }
        if (s.lastOrder) {
          leave(s, "orders");
          ctx.speech.push(hi ? "अभी कोई draft नहीं है, ये आपके पिछले demo orders हैं।" : "No draft right now; here are your previous demo orders.");
          return ok("orders (no draft)");
        }
        setNotice(ctx, hi ? "अभी कोई order नहीं है। पहले कोई फ़ोन select कीजिए।" : "There is no order yet. Select a phone first.");
        ctx.speech.push(s.notice!.question);
        return { status: "skipped", summary: "no draft" };
      }
      if (to === "comparison") {
        if (s.comparisonIds.length >= 2) {
          s.view = "comparison";
          ctx.speech.push(hi ? "ये रहा comparison।" : "Here is the comparison.");
          return ok("comparison");
        }
        setNotice(ctx, hi ? "अभी कोई comparison नहीं है। जैसे \"पहले और दूसरे का comparison\" बोलिए।" : 'No comparison yet. Say "compare the first and second".');
        ctx.speech.push(s.notice!.question);
        return { status: "skipped", summary: "no comparison" };
      }
      if (to === "home" || s.visibleProductIds.length === 0) {
        s.view = "welcome";
        ctx.speech.push(hi ? "बताइए, आज क्या करना है?" : "What would you like to do?");
        return ok("home");
      }
      s.view = "results";
      ctx.speech.push(hi ? `ये रही आपकी list, ${s.visibleProductIds.length} फ़ोन।` : `Back to your ${s.visibleProductIds.length} results.`);
      return ok("results");
    },
  });

  return registry;
}

export type CommerceRegistry = ReturnType<typeof createCommerceRegistry>;

function describeChanges(
  prev: { filters: SessionState["filters"]; priorities: string[] },
  next: { filters: SessionState["filters"]; priorities: string[] },
  locale: Locale,
): { kind: "added" | "removed" | "changed"; label: string }[] {
  const hi = isHi(locale);
  const out: { kind: "added" | "removed" | "changed"; label: string }[] = [];
  const money = (v: number | null) => (v === null ? (hi ? "कोई नहीं" : "none") : formatInr(v));
  if (prev.filters.maxPriceInr !== next.filters.maxPriceInr) out.push({ kind: "changed", label: `Budget ${money(prev.filters.maxPriceInr)} → ${money(next.filters.maxPriceInr)}` });
  if (prev.filters.minPriceInr !== next.filters.minPriceInr) out.push({ kind: "changed", label: `Min ${money(prev.filters.minPriceInr)} → ${money(next.filters.minPriceInr)}` });
  for (const b of next.filters.excludedBrands) if (!prev.filters.excludedBrands.includes(b)) out.push({ kind: "removed", label: hi ? `${b} हटाया` : `${b} excluded` });
  for (const b of prev.filters.excludedBrands) if (!next.filters.excludedBrands.includes(b)) out.push({ kind: "added", label: hi ? `${b} वापस` : `${b} back` });
  if (next.filters.includedBrands.join() !== prev.filters.includedBrands.join() && next.filters.includedBrands.length)
    out.push({ kind: "changed", label: hi ? `सिर्फ़ ${next.filters.includedBrands.join(", ")}` : `Only ${next.filters.includedBrands.join(", ")}` });
  if (prev.filters.minRamGb !== next.filters.minRamGb && next.filters.minRamGb) out.push({ kind: "added", label: `${next.filters.minRamGb}+ GB RAM` });
  for (const pr of next.priorities) if (!prev.priorities.includes(pr)) out.push({ kind: "added", label: hi ? `प्राथमिकता: ${pr}` : `Priority: ${pr}` });
  if (prev.priorities.length && next.priorities.length && prev.priorities.every((p) => next.priorities.includes(p)) && prev.priorities.length === next.priorities.length && out.length)
    out.push({ kind: "changed", label: hi ? "प्राथमिकताएँ वही रखीं" : "Priorities kept" });
  return out.slice(0, 8);
}
