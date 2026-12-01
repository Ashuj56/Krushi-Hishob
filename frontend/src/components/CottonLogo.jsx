import React from "react";

export default function CottonLogo({ size = 36, className = "" }) {
  return (
    <img
      src="/logo.jpg"
      alt="Krushi Hishob"
      width={size}
      height={size}
      className={className}
      style={{
        display: "block",
        width: size,
        height: size,
        borderRadius: "50%",
        objectFit: "cover",
      }}
    />
  );
}
