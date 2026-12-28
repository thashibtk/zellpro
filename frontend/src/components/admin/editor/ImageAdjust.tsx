"use client";

import { useEffect, useRef, useState } from "react";
import { Crop, Crosshair, Loader2, X } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { imageFocus, stripFocus, withFocus } from "@/lib/themeStyle";
import type { StoreMediaItem } from "@/types/zellpro";

type Box = { x: number; y: number; w: number; h: number };
type Drag = { mode: "new" | "move"; startX: number; startY: number; origin: Box } | null;

const RATIOS: { label: string; value: number | null }[] = [
  { label: "Free", value: null },
  { label: "Square", value: 1 },
  { label: "Portrait 4:5", value: 4 / 5 },
  { label: "Landscape 3:2", value: 3 / 2 },
  { label: "Wide 16:9", value: 16 / 9 },
  { label: "Banner 3:1", value: 3 },
];

const clamp = (n: number, min = 0, max = 1) => Math.min(max, Math.max(min, n));

/**
 * Focus point: click where the important part of the photo is, so it stays in view however the section crops it.
 * Crop: keep only part of the photo. The server makes a new image in the library; the original is untouched.
 */
export function ImageAdjust({ url, onChange, onClose }: { url: string; onChange: (url: string) => void; onClose: () => void }) {
  const [tab, setTab] = useState<"focus" | "crop">("focus");
  const src = stripFocus(url);
  const initial = imageFocus(url).position?.split(" ").map((v) => parseFloat(v)) || [50, 50];
  const [focus, setFocus] = useState<{ x: number; y: number }>({ x: initial[0] ?? 50, y: initial[1] ?? 50 });
  const [ratio, setRatio] = useState<number | null>(null);
  const [box, setBox] = useState<Box>({ x: 0.1, y: 0.1, w: 0.8, h: 0.8 });
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [drag, setDrag] = useState<Drag>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const frame = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Height (as a fraction of the image) that matches the chosen ratio for a given width fraction.
  const heightFor = (w: number, r: number) => (natural ? (w * natural.w) / natural.h / r : w);

  function applyRatio(r: number | null) {
    setRatio(r);
    if (!r || !natural) return;
    let w = 0.8;
    let h = heightFor(w, r);
    if (h > 0.9) {
      h = 0.9;
      w = (h * r * natural.h) / natural.w;
    }
    setBox({ x: (1 - w) / 2, y: (1 - h) / 2, w, h });
  }

  function point(e: React.PointerEvent) {
    const rect = frame.current!.getBoundingClientRect();
    return { x: clamp((e.clientX - rect.left) / rect.width), y: clamp((e.clientY - rect.top) / rect.height) };
  }

  function onPointerDown(e: React.PointerEvent) {
    if (!frame.current) return;
    const p = point(e);
    if (tab === "focus") {
      setFocus({ x: p.x * 100, y: p.y * 100 });
      return;
    }
    frame.current.setPointerCapture(e.pointerId);
    const inside = p.x >= box.x && p.x <= box.x + box.w && p.y >= box.y && p.y <= box.y + box.h;
    setDrag({ mode: inside ? "move" : "new", startX: p.x, startY: p.y, origin: box });
    if (!inside) setBox({ x: p.x, y: p.y, w: 0.001, h: 0.001 });
  }

  function onPointerMove(e: React.PointerEvent) {
    if (!drag || tab !== "crop") return;
    const p = point(e);
    if (drag.mode === "move") {
      const dx = p.x - drag.startX;
      const dy = p.y - drag.startY;
      setBox({ ...drag.origin, x: clamp(drag.origin.x + dx, 0, 1 - drag.origin.w), y: clamp(drag.origin.y + dy, 0, 1 - drag.origin.h) });
      return;
    }
    let x = Math.min(drag.startX, p.x);
    let y = Math.min(drag.startY, p.y);
    let w = Math.abs(p.x - drag.startX);
    let h = Math.abs(p.y - drag.startY);
    if (ratio) {
      h = heightFor(w, ratio);
      if (p.y < drag.startY) y = drag.startY - h;
      if (y < 0 || y + h > 1) {
        h = p.y < drag.startY ? drag.startY : 1 - drag.startY;
        w = (h * ratio * (natural?.h || 1)) / (natural?.w || 1);
        y = p.y < drag.startY ? drag.startY - h : drag.startY;
        if (p.x < drag.startX) x = drag.startX - w;
      }
    }
    setBox({ x: clamp(x), y: clamp(y), w: clamp(w, 0, 1 - clamp(x)), h: clamp(h, 0, 1 - clamp(y)) });
  }

  async function applyCrop() {
    if (box.w < 0.03 || box.h < 0.03) {
      setError("Drag over the photo to choose the area to keep.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await apiFetch<StoreMediaItem>("/api/v1/store/media/crop/", {
        method: "POST",
        auth: true,
        body: JSON.stringify({ source_url: src, x: box.x, y: box.y, width: box.w, height: box.h }),
      });
      onChange(res.url);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not crop this image");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/50 p-4" onMouseDown={onClose}>
      <div onMouseDown={(e) => e.stopPropagation()} className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-stone-100 px-5 py-4">
          <div className="flex gap-1 rounded-lg bg-stone-100 p-1">
            {(
              [
                { id: "focus", label: "Focus point", icon: Crosshair },
                { id: "crop", label: "Crop", icon: Crop },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setTab(id);
                  setError("");
                }}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${tab === id ? "bg-white text-[#162338] shadow-sm" : "text-slate-500"}`}
              >
                <Icon className="h-3.5 w-3.5" /> {label}
              </button>
            ))}
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-stone-100" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="px-5 pt-4 text-xs text-slate-500">
          {tab === "focus"
            ? "Click the most important part of the photo (a face, the product). It stays in view on every screen size."
            : "Drag over the photo to choose the area to keep, or drag the box to move it. A new copy is saved to your library."}
        </p>

        {tab === "crop" && (
          <div className="flex flex-wrap gap-1.5 px-5 pt-3">
            {RATIOS.map((r) => (
              <button
                key={r.label}
                type="button"
                onClick={() => applyRatio(r.value)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${ratio === r.value ? "border-[#162338] bg-[#162338] text-white" : "border-stone-200 text-slate-600 hover:border-slate-400"}`}
              >
                {r.label}
              </button>
            ))}
          </div>
        )}

        <div className="flex min-h-0 flex-1 items-center justify-center bg-[#F4F4F2] p-5">
          <div
            ref={frame}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={() => setDrag(null)}
            className={`relative inline-block touch-none select-none ${tab === "focus" ? "cursor-crosshair" : "cursor-crosshair"}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt=""
              draggable={false}
              onLoad={(e) => setNatural({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
              className="block max-h-[52vh] max-w-full rounded-md"
            />
            {tab === "focus" && (
              <span
                className="pointer-events-none absolute flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-[#4f46e5]/70 shadow-lg ring-4 ring-[#4f46e5]/25"
                style={{ left: `${focus.x}%`, top: `${focus.y}%` }}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-white" />
              </span>
            )}
            {tab === "crop" && (
              <>
                <span className="pointer-events-none absolute inset-0 rounded-md bg-black/45" style={{ clipPath: `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${box.x * 100}% ${box.y * 100}%, ${box.x * 100}% ${(box.y + box.h) * 100}%, ${(box.x + box.w) * 100}% ${(box.y + box.h) * 100}%, ${(box.x + box.w) * 100}% ${box.y * 100}%, ${box.x * 100}% ${box.y * 100}%)` }} />
                <span
                  className="pointer-events-none absolute border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.3)]"
                  style={{ left: `${box.x * 100}%`, top: `${box.y * 100}%`, width: `${box.w * 100}%`, height: `${box.h * 100}%` }}
                >
                  <span className="absolute inset-x-0 top-1/3 border-t border-white/50" />
                  <span className="absolute inset-x-0 top-2/3 border-t border-white/50" />
                  <span className="absolute inset-y-0 left-1/3 border-l border-white/50" />
                  <span className="absolute inset-y-0 left-2/3 border-l border-white/50" />
                </span>
              </>
            )}
          </div>
        </div>

        {error && <p className="mx-5 mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}

        <div className="flex items-center justify-between gap-3 border-t border-stone-100 px-5 py-4">
          <span className="text-xs text-slate-400">
            {tab === "crop" && natural
              ? `${Math.round(box.w * natural.w)} × ${Math.round(box.h * natural.h)} px`
              : tab === "focus"
                ? `Focus: ${Math.round(focus.x)}%, ${Math.round(focus.y)}%`
                : ""}
          </span>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-stone-100">
              Cancel
            </button>
            {tab === "focus" ? (
              <button
                type="button"
                onClick={() => {
                  onChange(withFocus(src, focus.x, focus.y));
                  onClose();
                }}
                className="rounded-lg bg-[#162338] px-4 py-2 text-xs font-bold text-white"
              >
                Save focus point
              </button>
            ) : (
              <button type="button" onClick={applyCrop} disabled={busy} className="inline-flex items-center gap-2 rounded-lg bg-[#162338] px-4 py-2 text-xs font-bold text-white disabled:opacity-60">
                {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Crop &amp; use
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
