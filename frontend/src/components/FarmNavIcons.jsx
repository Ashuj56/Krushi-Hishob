import React from "react";

/**
 * Custom 24x24 Lucide-style icons tailored for Indian local cotton farming.
 */

export function CottonCropIcon({ size = 21, strokeWidth = 2, className = "" }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {/* Cotton boll puffs */}
      <path d="M9.5 9.5a3.2 3.2 0 1 1 5-2.6A3.2 3.2 0 1 1 17 12.2a3 3 0 0 1-1.5 3.3H8.5A3 3 0 0 1 7 12.2a3.2 3.2 0 0 1 2.5-2.7Z" />
      {/* Calyx leaves & stem */}
      <path d="M12 15.5V21" />
      <path d="M12 18c-2.8 0-4.8-1.3-5.5-3.2" />
      <path d="M12 18c2.8 0 4.8-1.3 5.5-3.2" />
    </svg>
  );
}

export function FarmWorkersIcon({ size = 21, strokeWidth = 2, className = "" }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {/* Primary farm worker with traditional Pagdi / Turban */}
      <path d="M6.5 8.5c0-2.8 2.2-4.8 5-4.8s5 2 5 4.8" />
      <path d="M5.8 8.5h11.4" />
      <path d="M8.5 5.2c1.2.8 3.2 1.2 5.2.8" />
      <path d="M8 9.2v1.3a3.5 3.5 0 0 0 7 0V9.2" />
      <path d="M4.5 20.5v-1.2a4.8 4.8 0 0 1 4.8-4.8h4.4a4.8 4.8 0 0 1 4.8 4.8v1.2" />
      {/* Secondary helper silhouette */}
      <path d="M18.5 7.5a2.3 2.3 0 0 1 0 4.4" />
      <path d="M20.5 20.5v-1a3.2 3.2 0 0 0-2-3" />
    </svg>
  );
}
