"use client";

import React from "react";

/** Lightweight deterministic SVG barcode (visual Code-39-style bars) for zero-storage thermal print. */
export function BarcodeSvg({ value }: { value: string }) {
  const clean = (value || "PENDING").toUpperCase();
  const bars: Array<{ x: number; w: number }> = [];
  let cursor = 4;

  for (let i = 0; i < clean.length; i++) {
    const code = clean.charCodeAt(i);
    for (let bit = 0; bit < 5; bit++) {
      const wide = ((code >> bit) & 1) === 1;
      const w = wide ? 3 : 1.5;
      if (bit % 2 === 0) {
        bars.push({ x: cursor, w });
      }
      cursor += w + 1.5;
    }
    cursor += 2;
  }

  return (
    <div className="inline-flex flex-col items-center">
      <svg width={Math.max(180, cursor + 4)} height={42} viewBox={`0 0 ${Math.max(180, cursor + 4)} 42`}>
        {bars.map((b, idx) => (
          <rect key={idx} x={b.x} y={2} width={b.w} height={36} fill="#000000" />
        ))}
      </svg>
      <span className="font-mono text-xs font-bold tracking-widest">{clean}</span>
    </div>
  );
}
