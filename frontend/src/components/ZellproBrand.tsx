"use client";

import React from "react";

export function ZellproMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src="/zellpro-mark.png" alt="Zellpro" className={`${className} object-contain`} />
  );
}

export function ZellproLogoFull({ className = "h-12 w-auto" }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src="/zellpro-logo.png" alt="Zellpro by Boomspace" className={`${className} object-contain`} />
  );
}

export function ZellproLockup({
  dark = false,
  compact = false,
}: {
  dark?: boolean;
  compact?: boolean;
}) {
  return (
    <div className="inline-flex items-center gap-2.5">
      <ZellproMark className={compact ? "h-7 w-7" : "h-8 w-8"} />
      {!compact && (
        <div className="leading-none">
          <span
            className={`block text-[17px] font-extrabold tracking-tight ${
              dark ? "text-white" : "text-[#162338]"
            }`}
          >
            Zellpro
          </span>
          <span
            className={`mt-0.5 block text-[9px] font-semibold uppercase tracking-[0.22em] ${
              dark ? "text-emerald-300/80" : "text-slate-500"
            }`}
          >
            by Boomspace
          </span>
        </div>
      )}
    </div>
  );
}
