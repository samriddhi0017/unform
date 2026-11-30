/**
 * Reusable illustrative phone silhouette (local SVG). Used for every
 * fictional demo product instead of product photography.
 */
import { useId } from "react";

export function PhoneArt({ accent, label, size = 72, variant = 0 }: { accent: string; label: string; size?: number; variant?: number }) {
  const h = size;
  const w = Math.round(size * 0.52);
  const cam = variant % 3;
  const gid = `phone-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <svg width={w} height={h} viewBox="0 0 52 100" role="img" aria-label={`Illustration of ${label} (fictional demo phone)`} className="shrink-0">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={accent} stopOpacity="0.95" />
          <stop offset="1" stopColor={accent} stopOpacity="0.7" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="50" height="98" rx="9" fill={`url(#${gid})`} />
      <rect x="1" y="1" width="50" height="98" rx="9" fill="none" stroke="#15141a" strokeOpacity="0.18" />
      {cam === 0 && (
        <>
          <rect x="7" y="7" width="17" height="27" rx="5" fill="#15141a" fillOpacity="0.28" />
          <circle cx="15.5" cy="14" r="4.2" fill="#0d0c12" stroke="#fff" strokeOpacity="0.35" />
          <circle cx="15.5" cy="26" r="4.2" fill="#0d0c12" stroke="#fff" strokeOpacity="0.35" />
        </>
      )}
      {cam === 1 && (
        <>
          <rect x="6" y="6" width="22" height="22" rx="6" fill="#15141a" fillOpacity="0.28" />
          <circle cx="12.5" cy="12.5" r="3.6" fill="#0d0c12" />
          <circle cx="21.5" cy="12.5" r="3.6" fill="#0d0c12" />
          <circle cx="12.5" cy="21.5" r="3.6" fill="#0d0c12" />
          <circle cx="21.5" cy="21.5" r="1.6" fill="#fff" fillOpacity="0.6" />
        </>
      )}
      {cam === 2 && (
        <>
          <circle cx="26" cy="18" r="11" fill="#15141a" fillOpacity="0.28" />
          <circle cx="21" cy="15" r="3.4" fill="#0d0c12" />
          <circle cx="31" cy="15" r="3.4" fill="#0d0c12" />
          <circle cx="26" cy="23" r="3.4" fill="#0d0c12" />
        </>
      )}
      <rect x="18" y="86" width="16" height="2.4" rx="1.2" fill="#fff" fillOpacity="0.45" />
    </svg>
  );
}

export function variantFor(id: string): number {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h % 3;
}
