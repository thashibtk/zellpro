"use client";

import { useLayoutEffect } from "react";

/**
 * Animates elements marked with data-reveal / data-reveal-group / data-reveal-words the first
 * time they scroll into view. Renders nothing; the look is defined in globals.css.
 */
export function ScrollAnimator() {
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || typeof IntersectionObserver === "undefined") return;
    root.classList.add("zp-anim");
    const els = document.querySelectorAll<HTMLElement>("[data-reveal], [data-reveal-group], [data-reveal-words]");
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add("is-visible");
            io.unobserve(e.target);
          }
        }
      },
      { threshold: 0.15, rootMargin: "0px 0px -8% 0px" }
    );
    els.forEach((el) => io.observe(el));
    return () => {
      io.disconnect();
      root.classList.remove("zp-anim");
    };
  }, []);
  return null;
}
