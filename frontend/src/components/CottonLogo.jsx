import React from "react";

export default function CottonLogo({ size = 36, className = "" }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      style={{ display: "block" }}
    >
      <defs>
        <linearGradient id="cottonBoll" x1="12" y1="12" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ffffff" />
          <stop offset="1" stopColor="#edf5ef" />
        </linearGradient>
        <linearGradient id="cottonLeaf" x1="16" y1="28" x2="32" y2="44" gradientUnits="userSpaceOnUse">
          <stop stopColor="#2e854b" />
          <stop offset="1" stopColor="#144d27" />
        </linearGradient>
        <filter id="bollShadow" x="6" y="6" width="36" height="34" filterUnits="userSpaceOnUse">
          <feDropShadow dx="0" dy="2" stdDeviation="2" floodColor="#0c3018" floodOpacity="0.25" />
        </filter>
      </defs>

      {/* Background Calyx / Sepals (Green Leaves holding the cotton) */}
      <path
        d="M24 43C24 43 23 37 19 33C15 29 11 30 11 30C11 30 14 26 20 27C22 27.3 23.5 28.5 24 30C24.5 28.5 26 27.3 28 27C34 26 37 30 37 30C37 30 33 29 29 33C25 37 24 43 24 43Z"
        fill="url(#cottonLeaf)"
      />

      {/* Stem */}
      <path
        d="M24 41V46"
        stroke="#144d27"
        strokeWidth="3"
        strokeLinecap="round"
      />

      {/* Cotton Boll Puffs with shadow */}
      <g filter="url(#bollShadow)">
        {/* Top Puff */}
        <circle cx="24" cy="17" r="7.5" fill="url(#cottonBoll)" />
        {/* Left Puff */}
        <circle cx="17.5" cy="23" r="7" fill="url(#cottonBoll)" />
        {/* Right Puff */}
        <circle cx="30.5" cy="23" r="7" fill="url(#cottonBoll)" />
        {/* Center-Bottom Puff */}
        <circle cx="24" cy="24.5" r="7.5" fill="url(#cottonBoll)" />
      </g>

      {/* Subtle Inner Texture / Golden Rupee Accent Dot */}
      <circle cx="24" cy="22" r="2" fill="#d97706" opacity="0.85" />
    </svg>
  );
}
