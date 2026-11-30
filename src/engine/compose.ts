/**
 * Builds the validated UI component list from authoritative session state.
 * Every prop is grounded in catalog data or state; nothing comes from the LLM
 * except optional explanation text (labelled source: "model").
 */
import { formatInr, UiComponentSchema, type ActionDescriptor, type Locale, type UiComponent } from "@unform-ai/core";
import type { Product, SessionState } from "@/src/contracts/domain";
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

export function composeUi(state: SessionState, byId: Map<string, Product>, locale: Locale = state.locale): UiComponent[] {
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
            question: hi ? "नमस्ते! कैसा फ़ोन चाहिए? बजट और ज़रूरत बताइए।" : "Hi! What kind of phone do you need? Tell me a budget and what matters.",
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
        productActions[p.id] = [act(`select-${p.id}`, "select_product", hi ? "चुनें" : "Select", { productId: p.id }, "primary")];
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
