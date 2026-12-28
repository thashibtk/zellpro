"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ImagePlus, Loader2, Trash2, Upload, X } from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { StoreMediaItem } from "@/types/zellpro";

let cache: StoreMediaItem[] | null = null;

/** Choose an image for a section: upload a new one or reuse one from the store's library. */
export function MediaPicker({ onPick, onClose, productImages = [] }: { onPick: (url: string) => void; onClose: () => void; productImages?: { url: string; label: string }[] }) {
  const [items, setItems] = useState<StoreMediaItem[]>(cache || []);
  const [loading, setLoading] = useState(!cache);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    apiFetch<StoreMediaItem[]>("/api/v1/store/media/", { auth: true })
      .then((list) => {
        cache = list;
        setItems(list);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Could not load your images"))
      .finally(() => setLoading(false));
  }, []);

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setError("");
    setUploading(true);
    try {
      let last: StoreMediaItem | null = null;
      for (const file of Array.from(files).slice(0, 10)) {
        if (!file.type.startsWith("image/")) throw new Error(`${file.name} isn't an image.`);
        if (file.size > 8 * 1024 * 1024) throw new Error(`${file.name} is larger than 8 MB.`);
        const fd = new FormData();
        fd.append("image", file);
        last = await apiFetch<StoreMediaItem>("/api/v1/store/media/", { method: "POST", auth: true, body: fd });
        const added = last;
        setItems((prev) => {
          const next = [added, ...prev];
          cache = next;
          return next;
        });
      }
      if (last && files.length === 1) onPick(last.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function remove(id: number) {
    if (!window.confirm("Delete this image from your library? Sections using it will show a placeholder.")) return;
    try {
      await apiFetch(`/api/v1/store/media/${id}/`, { method: "DELETE", auth: true });
      setItems((prev) => {
        const next = prev.filter((m) => m.id !== id);
        cache = next;
        return next;
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete");
    }
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/50 p-4" onMouseDown={onClose}>
      <div onMouseDown={(e) => e.stopPropagation()} className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-stone-100 px-6 py-4">
          <div>
            <h3 className="text-base font-bold text-[#162338]">Choose an image</h3>
            <p className="text-xs text-slate-500">JPG, PNG or WebP up to 8 MB. Large photos are resized automatically.</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-stone-100" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-6">
          <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" multiple className="hidden" onChange={(e) => upload(e.target.files)} />
          <button
            type="button"
            disabled={uploading}
            onClick={() => input.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              upload(e.dataTransfer.files);
            }}
            className="flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed border-stone-300 bg-[#FAFAF8] px-6 py-8 text-sm text-slate-500 transition hover:border-[#162338]"
          >
            {uploading ? <Loader2 className="h-6 w-6 animate-spin" /> : <Upload className="h-6 w-6" />}
            <span className="font-semibold text-[#162338]">{uploading ? "Uploading…" : "Upload images"}</span>
            <span className="text-xs">or drag and drop them here</span>
          </button>
          {error && <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
          <p className="mb-3 mt-6 text-xs font-bold uppercase tracking-wider text-slate-400">Your library ({items.length})</p>
          {loading ? (
            <p className="text-sm text-slate-400">Loading…</p>
          ) : items.length === 0 ? (
            <p className="flex items-center gap-2 text-sm text-slate-400">
              <ImagePlus className="h-4 w-4" /> No images yet.
            </p>
          ) : (
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
              {items.map((m) => (
                <div key={m.id} className="group relative aspect-square overflow-hidden rounded-lg border border-stone-200 bg-stone-100">
                  <button type="button" onClick={() => onPick(m.url)} className="h-full w-full" aria-label="Use this image">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={m.url} alt="" className="h-full w-full object-cover transition group-hover:scale-105" />
                    <span className="absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition group-hover:bg-black/30 group-hover:opacity-100">
                      <Check className="h-6 w-6 text-white" />
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(m.id)}
                    className="absolute right-1.5 top-1.5 rounded-md bg-white/90 p-1 text-rose-600 opacity-0 shadow transition group-hover:opacity-100"
                    aria-label="Delete image"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
          {productImages.length > 0 && (
            <>
              <p className="mb-3 mt-6 text-xs font-bold uppercase tracking-wider text-slate-400">From your products ({productImages.length})</p>
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
                {productImages.map((m) => (
                  <button
                    key={m.url}
                    type="button"
                    onClick={() => onPick(m.url)}
                    title={m.label}
                    className="group relative aspect-square overflow-hidden rounded-lg border border-stone-200 bg-stone-100"
                    aria-label={`Use photo of ${m.label}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={m.url} alt="" className="h-full w-full object-cover transition group-hover:scale-105" />
                    <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/60 to-transparent px-2 pb-1.5 pt-4 text-left text-[10px] font-semibold text-white">
                      {m.label}
                    </span>
                    <span className="absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition group-hover:bg-black/30 group-hover:opacity-100">
                      <Check className="h-6 w-6 text-white" />
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
