/** Shared wire fixtures for core and react package tests. */

export const product = {
  id: "demo-phone-01",
  brand: "Novex",
  model: "Pulse 5G",
  priceInr: 18999,
  batteryMah: 6000,
  rearCameraMp: 50,
  ramGb: 8,
  storageGb: 128,
  chipset: "Demo octa-core 6nm",
  display: '6.6" 120 Hz LCD',
  stock: 12,
  performanceScore: 72,
  accent: "#5b4bff",
  isDemo: true as const,
  position: 1,
  reasons: ["6000 mAh battery", "Within ₹20,000"],
};

export const product2 = { ...product, id: "demo-phone-02", brand: "Orbit", model: "Lite", priceInr: 16499, position: 2 };

export const productGrid = {
  id: "grid-1",
  type: "product_grid",
  actions: [],
  props: {
    title: "Phones under ₹20,000",
    filters: [{ key: "max_price", label: "Up to ₹20,000" }],
    products: [product, product2],
    productActions: {
      [product.id]: [{ id: "a-select-1", action: "select_product", label: "Select", input: { productId: product.id } }],
    },
  },
};

export const clarification = {
  id: "clarify-1",
  type: "clarification",
  actions: [],
  props: { question: "Did you mean ₹20,000 or ₹2,000?", suggestions: ["₹20,000", "₹2,000"] },
};

export const stateSummary = {
  view: "results",
  filters: {
    maxPriceInr: 20000,
    minPriceInr: null,
    excludedBrands: [],
    includedBrands: [],
    minRamGb: null,
    minStorageGb: null,
  },
  priorities: ["battery", "camera"],
  visibleProductIds: [product.id, product2.id],
  comparisonIds: [],
  selectedProductId: null,
  draft: null,
  lastOrderReference: null,
  locale: "en-IN",
};

export const capabilities = {
  mode: "local",
  inference: "rules",
  inferenceModel: null,
  storage: "memory",
  storageDurable: false,
  tts: "none",
  ttsModel: null,
};

export function snapshot(overrides: Record<string, unknown> = {}) {
  return {
    sessionId: "sess_0123456789",
    sessionToken: "tok.signed.value",
    revision: 0,
    mode: "local",
    capabilities,
    speechText: "Namaste! What phone are you looking for?",
    locale: "en-IN",
    ui: [],
    stateSummary: { ...stateSummary, view: "welcome", visibleProductIds: [] },
    pendingConfirmation: null,
    recentTurns: [],
    resumed: false,
    ...overrides,
  };
}

export function turn(overrides: Record<string, unknown> = {}) {
  return {
    sessionId: "sess_0123456789",
    turnId: "turn_0123456789",
    revision: 1,
    mode: "local",
    locale: "en-IN",
    speechText: "Here are 2 phones under ₹20,000.",
    ui: [productGrid],
    actionTrace: [{ action: "search_products", status: "ok", input: { maxPriceInr: 20000 }, summary: "2 results", durationMs: 3 }],
    stateSummary,
    pendingConfirmation: null,
    inference: { source: "rules" },
    replayed: false,
    ...overrides,
  };
}
