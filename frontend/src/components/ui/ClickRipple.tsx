"use client";

import { useEffect } from "react";

/**
 * A soft green burst wherever a button or link inside a ".zp-motion" area is clicked.
 * Drawn in a fixed layer at the pointer, so it never changes or clips the element itself.
 */
export function ClickRipple() {
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    function onDown(e: PointerEvent) {
      if (e.button !== 0) return;
      const target = (e.target as HTMLElement | null)?.closest<HTMLElement>(
        "button, a, [role='switch'], summary, [data-ripple]"
      );
      if (!target || !target.closest(".zp-motion")) return;
      if (target.matches(":disabled, [aria-disabled='true']")) return;
      const dot = document.createElement("span");
      dot.className = "zp-ripple";
      dot.style.left = `${e.clientX}px`;
      dot.style.top = `${e.clientY}px`;
      document.body.appendChild(dot);
      dot.addEventListener("animationend", () => dot.remove(), { once: true });
      window.setTimeout(() => dot.remove(), 900);
    }
    document.addEventListener("pointerdown", onDown, { passive: true });
    return () => document.removeEventListener("pointerdown", onDown);
  }, []);
  return null;
}
