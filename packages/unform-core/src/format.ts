/** Format an integer rupee amount using Indian digit grouping, e.g. ₹1,25,000. */
export function formatInr(amount: number): string {
  const n = Math.round(amount);
  const neg = n < 0;
  const s = Math.abs(n).toString();
  const last3 = s.slice(-3);
  const rest = s.slice(0, -3);
  const grouped = rest ? `${rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",")},${last3}` : last3;
  return `${neg ? "-" : ""}₹${grouped}`;
}
