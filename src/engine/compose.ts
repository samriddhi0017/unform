/**
 * Builds the validated UI component list from authoritative session state.
 * Every prop is grounded in catalog data or state; nothing comes from the LLM
 * except optional explanation text (labelled source: "model").
 */
import { formatInr, UiComponentSchema, type ActionDescriptor, type Locale, type UiComponent } from "@unform-ai/core";
import type { OrderRecord, Product, SessionState } from "@/src/contracts/domain";
import { MAX_QTY } from "@/src/services/commerce/actions";
import { reasonsFor, toView } from "@/src/services/commerce/ranking";
import { filterChips, isHi } from "./speech";

const act = (id: string, action: string, label: string, input: ActionDescriptor["input"] = {}, style: ActionDescriptor["style"] = "secondary", requiresConfirmation = false): ActionDescriptor => ({
  id,
  action,
  label,
  input,
  style,
  requiresConfirmation,
});

export function composeUi(
  state: SessionState,
  byId: Map<string, Product>,
  locale: Locale = state.locale,
  extra: { orders?: OrderRecord[] } = {},
): UiComponent[] {
  const hi = isHi(locale);
  const out: UiComponent[] = [];
  const get = (ids: string[]) => ids.map((id) => byId.get(id)).filter((p): p is Product => !!p);

  if (state.notice) {
    out.push({ id: "notice", type: "clarification", actions: [], props: { question: state.notice.question, suggestions: state.notice.suggestions } });
  }
  if (state.explanation) {
    out.push({ id: `explanation-${state.explanation.topic}`, type: "explanation", actions: [], props: { ...state.explanation } });
  }

  switch (state.view) {
    case "welcome":
      if (!state.notice) {
        out.push({
          id: "welcome",
          type: "clarification",
          actions: [],
          props: {
            question: hi ? "नमस्ते! आज आप क्या करना चाहेंगे? जैसे बजट और ज़रूरत बताकर फ़ोन ढूँढिए।" : "Hello! What would you like to do today? For example, tell me a budget and what matters in a phone.",
            suggestions: hi
              ? ["मुझे 20,000 रुपये तक का phone चाहिए, battery अच्छी हो और camera भी decent हो", "15 हज़ार में gaming phone दिखाओ"]
              : ["I need a phone under 20,000 rupees with a good battery and a decent camera", "Show gaming phones under 25k"],
          },
        });
      }
      break;
    case "results":
    case "empty": {
      const products = get(state.visibleProductIds);
      const productActions: Record<string, ActionDescriptor[]> = {};
      products.forEach((p) => {
        productActions[p.id] = [
          act(`select-${p.id}`, "select_product", hi ? "चुनें" : "Select", { productId: p.id }, "primary"),
          act(`detail-${p.id}`, "show_product", hi ? "Details" : "Details", { productId: p.id }),
        ];
      });
      const gridActions: ActionDescriptor[] = [];
      if (products.length >= 2) {
        gridActions.push(act("compare-top2", "compare_products", hi ? "पहले दो compare करें" : "Compare top 2", { productIds: products.slice(0, 2).map((p) => p.id) }));
      }
      if (state.filters.excludedBrands.length) {
        gridActions.push(
          act("unexclude-all", "search_products", hi ? `${state.filters.excludedBrands.join(", ")} वापस दिखाएँ` : `Show ${state.filters.excludedBrands.join(", ")} again`, {
            mode: "update_filters",
            unexcludeBrands: state.filters.excludedBrands,
          }),
        );
      }
      out.push({
        id: "results",
        type: "product_grid",
        actions: gridActions,
        props: {
          title: products.length
            ? hi ? `${products.length} फ़ोन आपकी शर्तों पर` : `${products.length} phones match`
            : hi ? "कोई फ़ोन नहीं मिला" : "No matches",
          subtitle: hi
            ? "Demo catalog · काल्पनिक मॉडल · MP सिर्फ़ spec है, camera quality का सबूत नहीं"
            : "Demo catalog · fictional models · MP is a spec, not proof of camera quality",
          filters: filterChips(state.filters, state.priorities, locale),
          products: products.map((p, i) => toView(p, { position: i + 1, reasons: reasonsFor(p, state.priorities, products, locale) })),
          productActions,
          presentation: { layout: state.presentation.layout, density: state.presentation.density, emphasis: state.priorities },
          changes: state.lastChanges,
        },
      });
      break;
    }
    case "comparison": {
      const products = get(state.comparisonIds);
      if (products.length < 2) break;
      const best = (vals: number[], higher = true) => {
        const target = higher ? Math.max(...vals) : Math.min(...vals);
        const idx = vals.indexOf(target);
        return vals.filter((v) => v === target).length === vals.length ? null : idx;
      };
      const row = (key: string, label: string, fmt: (p: Product) => string, num?: (p: Product) => number, higher = true) => ({
        key,
        label,
        values: products.map(fmt),
        bestIndex: num ? best(products.map(num), higher) : null,
      });
      const productActions: Record<string, ActionDescriptor[]> = {};
      products.forEach((p) => {
        productActions[p.id] = [act(`select-${p.id}`, "select_product", hi ? "यह चुनें" : "Select this", { productId: p.id }, "primary")];
      });
      out.push({
        id: `comparison-${state.comparisonIds.join("-")}`,
        type: "comparison_table",
        actions: [act("back-to-results", "show_results", hi ? "सभी results" : "All results")],
        props: {
          title: hi ? "Comparison" : "Comparison",
          products: products.map((p, i) => toView(p, { position: i + 1 })),
          rows: [
            row("price", hi ? "कीमत" : "Price", (p) => formatInr(p.priceInr), (p) => p.priceInr, false),
            row("battery", "Battery", (p) => `${p.batteryMah} mAh`, (p) => p.batteryMah),
            row("camera", hi ? "Rear camera" : "Rear camera", (p) => `${p.rearCameraMp} MP`, (p) => p.rearCameraMp),
            row("front", hi ? "Front camera" : "Front camera", (p) => `${p.frontCameraMp} MP`, (p) => p.frontCameraMp),
            row("ram", "RAM", (p) => `${p.ramGb} GB`, (p) => p.ramGb),
            row("storage", "Storage", (p) => `${p.storageGb} GB`, (p) => p.storageGb),
            row("chipset", hi ? "Processor" : "Processor", (p) => p.chipset),
            row("performance", hi ? "Demo performance score" : "Demo performance score", (p) => `${p.performanceScore}/100`, (p) => p.performanceScore),
            row("display", "Display", (p) => `${p.display}, ${p.refreshRateHz} Hz`, (p) => p.refreshRateHz),
            row("5g", "5G", (p) => (p.fiveG ? (hi ? "हाँ" : "Yes") : hi ? "नहीं" : "No")),
            row("stock", hi ? "Demo stock" : "Demo stock", (p) => String(p.stock), (p) => p.stock),
          ],
          note: hi
            ? "Highlighted = इस row में सबसे अच्छा। Performance score demo tier है, benchmark नहीं। MP camera quality का सबूत नहीं।"
            : "Highlighted = best in row. Performance score is a demo tier, not a benchmark. MP does not prove camera quality.",
          productActions,
          presentation: {
            layout: state.presentation.comparisonLayout ?? "bars",
            density: state.presentation.density,
            emphasis: state.priorities,
          },
          scores: comparisonScores(products),
        },
      });
      break;
    }
    case "checkout": {
      const d = state.draft;
      const pc = state.pendingConfirmation;
      const p = d ? byId.get(d.productId) : undefined;
      if (!d || !pc || !p) break;
      const limit = Math.min(p.stock, MAX_QTY);
      const actions: ActionDescriptor[] = [
        act(`confirm-${pc.confirmationId}`, "confirm_order", hi ? "Demo order confirm करें" : "Confirm simulated order", { confirmationId: pc.confirmationId }, "primary", true),
      ];
      if (d.quantity > 1) actions.push(act("qty-dec", "update_quantity", "−1", { quantity: d.quantity - 1 }));
      if (d.quantity < limit) actions.push(act("qty-inc", "update_quantity", "+1", { quantity: d.quantity + 1 }));
      actions.push(act("cancel", "cancel_order", hi ? "Cancel" : "Cancel", {}, "danger"));
      out.push({
        id: `order-${pc.confirmationId}`,
        type: "order_summary",
        actions,
        props: {
          confirmationId: pc.confirmationId,
          product: toView(p),
          quantity: d.quantity,
          unitPriceInr: d.unitPriceInr,
          totalInr: d.unitPriceInr * d.quantity,
          status: "draft",
          note: hi
            ? "Simulated checkout · कोई payment, address या delivery नहीं · Demo data"
            : "Simulated checkout · no payment, address or delivery · demo data",
        },
      });
      break;
    }
    case "detail": {
      const p = state.detailProductId ? byId.get(state.detailProductId) : undefined;
      if (!p) break;
      const pri = state.priorities;
      const rows: { key: string; label: string; value: string; pr?: string }[] = [
        { key: "price", label: hi ? "कीमत" : "Price", value: formatInr(p.priceInr), pr: "price" },
        { key: "battery", label: hi ? "बैटरी" : "Battery", value: `${p.batteryMah} mAh`, pr: "battery" },
        { key: "camera", label: hi ? "पीछे का कैमरा" : "Rear camera", value: `${p.rearCameraMp} MP`, pr: "camera" },
        { key: "front", label: hi ? "सेल्फ़ी कैमरा" : "Front camera", value: `${p.frontCameraMp} MP` },
        { key: "performance", label: hi ? "Demo performance score" : "Demo performance score", value: `${p.performanceScore}/100`, pr: "performance" },
        { key: "chipset", label: "Processor", value: p.chipset },
        { key: "ram", label: "RAM", value: `${p.ramGb} GB` },
        { key: "storage", label: "Storage", value: `${p.storageGb} GB`, pr: "storage" },
        { key: "display", label: "Display", value: `${p.display}, ${p.refreshRateHz} Hz`, pr: "display" },
        { key: "5g", label: "5G", value: p.fiveG ? (hi ? "हाँ" : "Yes") : hi ? "नहीं" : "No" },
        { key: "stock", label: hi ? "Demo stock" : "Demo stock", value: String(p.stock) },
      ];
      const rank = (r: (typeof rows)[number]) => (r.pr && pri.includes(r.pr as never) ? pri.indexOf(r.pr as never) : 99);
      const ordered = [...rows].sort((a, b) => rank(a) - rank(b));
      const peers = get(state.visibleProductIds.length ? state.visibleProductIds : [p.id]);
      const reasons = reasonsFor(p, pri, peers.length ? peers : [p], locale);
      const actions: ActionDescriptor[] = [];
      if (p.stock > 0) actions.push(act(`select-${p.id}`, "select_product", hi ? "यह फ़ोन चुनें" : "Select this phone", { productId: p.id }, "primary"));
      if (state.visibleProductIds.length) actions.push(act("back-results", "navigate", hi ? "Results पर वापस" : "Back to results", { to: "results" }));
      if (state.comparisonIds.length >= 2) actions.push(act("back-compare", "navigate", hi ? "Comparison पर वापस" : "Back to comparison", { to: "comparison" }));
      out.push({
        id: `detail-${p.id}`,
        type: "product_detail",
        actions,
        props: {
          product: toView(p, { reasons }),
          specs: ordered.map((r) => ({ key: r.key, label: r.label, value: r.value, emphasised: rank(r) < 99 })),
          summary: reasons.join(" · ").slice(0, 400),
          note: hi ? "Demo data · काल्पनिक मॉडल · MP सिर्फ़ spec है, camera quality का सबूत नहीं" : "Demo data · fictional model · MP is a spec, not proof of camera quality",
        },
      });
      break;
    }
    case "orders": {
      const orders = (extra.orders ?? []).slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      const actions: ActionDescriptor[] = [];
      if (state.draft && state.pendingConfirmation) actions.push(act("open-checkout", "navigate", hi ? "Draft order खोलें" : "Open draft order", { to: "checkout" }, "primary"));
      if (state.visibleProductIds.length) actions.push(act("back-results", "navigate", hi ? "Results पर वापस" : "Back to results", { to: "results" }));
      out.push({
        id: "order-history",
        type: "order_history",
        actions,
        props: {
          title: hi ? "आपके orders" : "Your orders",
          orders: orders.map((o) => ({ orderId: o.id, reference: o.reference, lines: o.lines, totalInr: o.totalInr, status: "simulated" as const, createdAt: o.createdAt })),
          emptyText: hi ? "अभी तक कोई order नहीं है। बोलिए \"मुझे 20,000 तक का फ़ोन चाहिए\"।" : 'No orders yet. Try saying "I need a phone under 20,000".',
          note: hi ? "सभी orders simulated हैं: कोई payment या delivery नहीं।" : "All orders are simulated: no payment or delivery.",
        },
      });
      break;
    }
    case "preferences": {
      const f = state.filters;
      const items: { key: string; label: string; value: string; removeAction?: ActionDescriptor }[] = [];
      const rm = (key: string, input: ActionDescriptor["input"]) => act(`remove-${key}`, "search_products", hi ? "हटाएँ" : "Remove", { mode: "update_filters", ...input });
      if (f.maxPriceInr !== null) items.push({ key: "maxPrice", label: hi ? "अधिकतम बजट" : "Max budget", value: formatInr(f.maxPriceInr), removeAction: rm("maxPrice", { maxPriceInr: null }) });
      if (f.minPriceInr !== null) items.push({ key: "minPrice", label: hi ? "कम से कम" : "Min price", value: formatInr(f.minPriceInr), removeAction: rm("minPrice", { minPriceInr: null }) });
      for (const b of f.excludedBrands) items.push({ key: `ex-${b}`, label: hi ? "नहीं दिखाना" : "Excluded brand", value: b, removeAction: rm(`ex-${b}`, { unexcludeBrands: [b] }) });
      if (f.includedBrands.length) items.push({ key: "only", label: hi ? "सिर्फ़ ये brands" : "Only brands", value: f.includedBrands.join(", "), removeAction: rm("only", { includeBrands: [] }) });
      if (f.minRamGb !== null) items.push({ key: "ram", label: "RAM", value: `${f.minRamGb}+ GB`, removeAction: rm("ram", { minRamGb: null }) });
      if (f.minStorageGb !== null) items.push({ key: "storage", label: "Storage", value: `${f.minStorageGb}+ GB`, removeAction: rm("storage", { minStorageGb: null }) });
      state.priorities.forEach((pr, i) =>
        items.push({
          key: `pri-${pr}`,
          label: hi ? `प्राथमिकता ${i + 1}` : `Priority ${i + 1}`,
          value: pr,
          removeAction: rm(`pri-${pr}`, { priorities: state.priorities.filter((x) => x !== pr), clearPriorities: true }),
        }),
      );
      const sel = state.selectedProductId ? byId.get(state.selectedProductId) : undefined;
      if (sel) items.push({ key: "selected", label: hi ? "चुना हुआ फ़ोन" : "Selected phone", value: `${sel.brand} ${sel.model}` });
      if (state.draft) items.push({ key: "qty", label: hi ? "Quantity" : "Quantity", value: String(state.draft.quantity) });
      const pres = state.presentation;
      items.push({ key: "view", label: hi ? "View" : "View", value: `${pres.layout}${pres.density === "simple" ? " · simple" : ""}` });
      out.push({
        id: "preferences",
        type: "preference_summary",
        actions: state.visibleProductIds.length ? [act("back-results", "navigate", hi ? "Results पर वापस" : "Back to results", { to: "results" }, "primary")] : [],
        props: {
          title: hi ? "Unform को क्या याद है" : "What Unform remembers",
          items,
          emptyText: hi ? "अभी कुछ याद नहीं है। बजट और ज़रूरत बताइए।" : "Nothing yet. Tell me a budget and what matters.",
        },
      });
      break;
    }
    case "help":
      out.push({
        id: "help-menu",
        type: "action_menu",
        actions: state.visibleProductIds.length ? [act("back-results", "navigate", hi ? "Results पर वापस" : "Back to results", { to: "results" })] : [],
        props: {
          title: hi ? "आज आप क्या करना चाहेंगे?" : "What would you like to do today?",
          subtitle: hi ? "इनमें से कुछ भी बोलिए या tap कीजिए। Unform हर बार नया interface बनाता है।" : "Say or tap any of these. Unform builds a new interface for each request.",
          groups: hi
            ? [
                { title: "ढूँढिए", items: [
                  { label: "बजट में फ़ोन", utterance: "Mujhe 20,000 rupaye tak ka phone chahiye, battery achhi ho aur camera bhi decent ho", description: "फ़िल्टर अपने आप बनते हैं" },
                  { label: "माता-पिता के लिए", utterance: "Mere papa ke liye 15 hazaar tak ka simple phone chahiye", description: "बड़े अक्षर, कम details" },
                ] },
                { title: "View बदलिए", items: [
                  { label: "सिर्फ़ सबसे अच्छा", utterance: "sirf best wala dikhao" },
                  { label: "आसान view", utterance: "simple karke dikhao" },
                  { label: "List में", utterance: "list mein dikhao" },
                ] },
                { title: "फ़ैसला कीजिए", items: [
                  { label: "Compare", utterance: "pehle aur dusre ka comparison dikhao" },
                  { label: "Details", utterance: "pehle wale ki details dikhao" },
                  { label: "समझाइए", utterance: "processor kya hota hai?" },
                ] },
                { title: "आपका account", items: [
                  { label: "मेरे orders", utterance: "mera order dikhao" },
                  { label: "मुझे क्या याद है", utterance: "maine kya kya bola tha?" },
                ] },
              ]
            : [
                { title: "Find", items: [
                  { label: "Phone in a budget", utterance: "I need a phone under 20,000 with a good battery and a decent camera", description: "Filters are built for you" },
                  { label: "For my parents", utterance: "A simple phone for my father under 15000", description: "Large text, fewer details" },
                ] },
                { title: "Change the view", items: [
                  { label: "Just the best one", utterance: "just show the best one" },
                  { label: "Simple view", utterance: "make it simple" },
                  { label: "As a list", utterance: "show as a list" },
                ] },
                { title: "Decide", items: [
                  { label: "Compare", utterance: "compare the first and second" },
                  { label: "Details", utterance: "show details of the first one" },
                  { label: "Explain", utterance: "what is a processor?" },
                ] },
                { title: "Your account", items: [
                  { label: "My orders", utterance: "show my orders" },
                  { label: "What you remember", utterance: "what did I ask for?" },
                ] },
              ],
        },
      });
      break;
    case "receipt": {
      const o = state.lastOrder;
      if (!o) break;
      out.push({
        id: `receipt-${o.reference}`,
        type: "receipt",
        actions: [act("new-search", "show_results", hi ? "Results पर वापस" : "Back to results")],
        props: {
          orderId: o.orderId,
          reference: o.reference,
          lines: o.lines,
          totalInr: o.totalInr,
          status: "simulated",
          createdAt: o.createdAt,
          note: hi
            ? "यह simulated demo order है। कोई payment नहीं लिया गया, कोई delivery नहीं होगी।"
            : "This is a simulated demo order. No payment was taken and nothing will be delivered.",
        },
      });
      break;
    }
  }

  // Defensive: every component must validate against schema v1.
  return out.map((c) => UiComponentSchema.parse(c));
}

/** Normalised 0..1 scores per numeric row (higher = better; price inverted). */
function comparisonScores(products: Product[]): Record<string, number[]> {
  const norm = (vals: number[], higherBetter = true) => {
    const max = Math.max(...vals);
    const min = Math.min(...vals);
    return vals.map((v) => {
      const r = higherBetter ? v / (max || 1) : (min || 1) / (v || 1);
      return Math.round(Math.max(0, Math.min(1, r)) * 1000) / 1000;
    });
  };
  return {
    price: norm(products.map((p) => p.priceInr), false),
    battery: norm(products.map((p) => p.batteryMah)),
    camera: norm(products.map((p) => p.rearCameraMp)),
    front: norm(products.map((p) => p.frontCameraMp)),
    ram: norm(products.map((p) => p.ramGb)),
    storage: norm(products.map((p) => p.storageGb)),
    performance: norm(products.map((p) => p.performanceScore)),
    display: norm(products.map((p) => p.refreshRateHz)),
  };
}
