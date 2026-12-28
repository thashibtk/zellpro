"use client";

import { useEffect, useState } from "react";
import type { ThemeConfig } from "@/types/zellpro";

/** Top-of-page bar that rotates through the seller's messages. */
export function AnnouncementBar({ bar, fallbackBg }: { bar: ThemeConfig["announcement_bar"]; fallbackBg: string }) {
  const messages = (bar.messages?.length ? bar.messages : bar.text ? [{ id: "legacy", text: bar.text }] : []).filter((m) =>
    m.text?.trim()
  );
  const [index, setIndex] = useState(0);
  const seconds = Math.min(30, Math.max(2, bar.rotate_seconds || 4));

  useEffect(() => {
    if (messages.length < 2) return;
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) return;
    const t = window.setInterval(() => setIndex((i) => (i + 1) % messages.length), seconds * 1000);
    return () => window.clearInterval(t);
  }, [messages.length, seconds]);

  if (!bar.enabled || messages.length === 0) return null;
  const msg = messages[index % messages.length] as { text: string; link?: string };
  const style = { backgroundColor: bar.bg_color || fallbackBg, color: bar.text_color || "#FFFFFF" };
  const inner = (
    <span key={index} className="inline-block animate-[fadein_400ms_ease-out]">
      {msg.text}
    </span>
  );

  return (
    <div className="px-4 py-2 text-center text-[11px] font-semibold uppercase tracking-[0.14em]" style={style} aria-live="polite">
      <style>{`@keyframes fadein{from{opacity:0;transform:translateY(3px)}to{opacity:1;transform:none}}`}</style>
      {msg.link ? (
        <a href={msg.link} className="underline-offset-2 hover:underline" style={{ color: "inherit" }}>
          {inner}
        </a>
      ) : (
        inner
      )}
    </div>
  );
}
