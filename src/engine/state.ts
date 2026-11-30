import type { Filters, FilterPatch, Priority, SessionState } from "@/src/contracts/domain";
import type { Locale, PendingConfirmation, StateSummary } from "@unform-ai/core";

export const EMPTY_FILTERS: Filters = {
  maxPriceInr: null,
  minPriceInr: null,
  excludedBrands: [],
  includedBrands: [],
  minRamGb: null,
  minStorageGb: null,
};

export function initialState(locale: Locale = "hi-IN"): SessionState {
  return {
    schemaVersion: 1,
    view: "welcome",
    filters: { ...EMPTY_FILTERS },
    priorities: [],
    visibleProductIds: [],
    comparisonIds: [],
    selectedProductId: null,
    detailProductId: null,
    previousView: null,
    draft: null,
    pendingConfirmation: null,
    pendingQuestion: null,
    lastOrder: null,
    explanation: null,
    notice: null,
    locale,
    recentTurns: [],
    lastSpeechText: "",
    presentation: { layout: "grid", density: "comfortable", comparisonLayout: null, limit: 6 },
    lastChanges: [],
  };
}

export function cloneState(s: SessionState): SessionState {
  return structuredClone(s);
}

const uniq = (xs: string[]) => [...new Set(xs)];
const ci = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/**
 * Apply a filter patch. mode "search" starts from empty constraints (but
 * keeps nothing stale); "update_filters" preserves everything unstated.
 */
export function applyFilterPatch(
  current: { filters: Filters; priorities: Priority[] },
  patch: FilterPatch,
  mode: "search" | "update_filters",
): { filters: Filters; priorities: Priority[]; changed: string[] } {
  const base = mode === "search" ? { ...EMPTY_FILTERS } : { ...current.filters };
  const filters: Filters = { ...base, excludedBrands: [...base.excludedBrands], includedBrands: [...base.includedBrands] };
  const changed: string[] = [];

  if (patch.maxPriceInr !== undefined) {
    filters.maxPriceInr = patch.maxPriceInr;
    changed.push("maxPrice");
  }
  if (patch.minPriceInr !== undefined) {
    filters.minPriceInr = patch.minPriceInr;
    changed.push("minPrice");
  }
  if (filters.maxPriceInr !== null && filters.minPriceInr !== null && filters.minPriceInr > filters.maxPriceInr) {
    filters.minPriceInr = null;
  }
  if (patch.excludeBrands?.length) {
    filters.excludedBrands = uniq([...filters.excludedBrands, ...patch.excludeBrands]);
    filters.includedBrands = filters.includedBrands.filter((b) => !patch.excludeBrands!.some((x) => ci(x, b)));
    changed.push("excludeBrands");
  }
  if (patch.includeBrands?.length) {
    filters.includedBrands = uniq(patch.includeBrands);
    filters.excludedBrands = filters.excludedBrands.filter((b) => !patch.includeBrands!.some((x) => ci(x, b)));
    changed.push("includeBrands");
  }
  if (patch.unexcludeBrands?.length) {
    const before = filters.excludedBrands.length;
    filters.excludedBrands = filters.excludedBrands.filter((b) => !patch.unexcludeBrands!.some((x) => ci(x, b)));
    if (filters.excludedBrands.length !== before) changed.push("unexcludeBrands");
  }
  if (patch.minRamGb !== undefined) {
    filters.minRamGb = patch.minRamGb;
    changed.push("minRam");
  }
  if (patch.minStorageGb !== undefined) {
    filters.minStorageGb = patch.minStorageGb;
    changed.push("minStorage");
  }
  let priorities = mode === "search" ? [] : [...current.priorities];
  if (patch.priorities?.length) {
    // Newly stated priorities lead; previously stated ones are preserved after them.
    priorities = uniq([...patch.priorities, ...priorities]) as Priority[];
    changed.push("priorities");
  }
  return { filters, priorities, changed };
}

export function summarize(state: SessionState, lastOrderReference: string | null = state.lastOrder?.reference ?? null): StateSummary {
  return {
    view: state.view,
    filters: state.filters,
    priorities: state.priorities,
    visibleProductIds: state.visibleProductIds,
    comparisonIds: state.comparisonIds,
    selectedProductId: state.selectedProductId,
    draft: state.draft
      ? { ...state.draft, totalInr: state.draft.unitPriceInr * state.draft.quantity }
      : null,
    lastOrderReference,
    locale: state.locale,
  };
}

export function pendingOf(state: SessionState): PendingConfirmation | null {
  return state.pendingConfirmation;
}
