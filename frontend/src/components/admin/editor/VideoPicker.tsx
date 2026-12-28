"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Film, Link2, Loader2, Trash2, Upload, X } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { videoFileUrl, youtubeEmbed } from "@/lib/themeStyle";
import type { StoreVideoItem } from "@/types/zellpro";

const MAX_MB = 50;
let cache: StoreVideoItem[] | null = null;

function size(bytes: number) {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** Choose a video for a section: upload one, reuse one from the store's library, or paste a link. */
export function VideoPicker({ onPick, onClose, allowYoutube = false }: { onPick: (url: string) => void; onClose: () => void; allowYoutube?: boolean }) {
  const [items, setItems] = useState<StoreVideoItem[]>(cache || []);
  const [loading, setLoading] = useState(!cache);
  const [uploading, setUploading] = useState("");
  const [error, setError] = useState("");
  const [link, setLink] = useState("");
  const input = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    apiFetch<StoreVideoItem[]>("/api/v1/store/videos/", { auth: true })
      .then((list) => {
        cache = list;
        setItems(list);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Could not load your videos"))
      .finally(() => setLoading(false));
  }, []);

  async function upload(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    setError("");
    if (!/\.(mp4|webm|mov)$/i.test(file.name)) return setError(`${file.name} isn't an MP4, WebM or MOV video.`);
    if (file.size > MAX_MB * 1024 * 1024) return setError(`${file.name} is larger than ${MAX_MB} MB. Trim it to a shorter clip first.`);
    setUploading(file.name);
    try {
      const fd = new FormData();
      fd.append("video", file);
      const added = await apiFetch<StoreVideoItem>("/api/v1/store/videos/", { method: "POST", auth: true, body: fd });
      setItems((prev) => {
        const next = [added, ...prev];
        cache = next;
        return next;
      });
      onPick(added.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading("");
      if (input.current) input.current.value = "";
    }
  }

  async function remove(id: number) {
    if (!window.confirm("Delete this video from your library? Sections using it will show their cover image instead.")) return;
    try {
      await apiFetch(`/api/v1/store/videos/${id}/`, { method: "DELETE", auth: true });
      setItems((prev) => {
        const next = prev.filter((v) => v.id !== id);
        cache = next;
        return next;
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete");
    }
  }

  function applyLink() {
    const url = link.trim();
    if (videoFileUrl(url) || (allowYoutube && youtubeEmbed(url))) return onPick(url);
    setError(allowYoutube ? "Paste a YouTube link, or a link ending in .mp4, .webm or .mov." : "Paste a link that ends in .mp4, .webm or .mov.");
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/50 p-4" onMouseDown={onClose}>
      <div onMouseDown={(e) => e.stopPropagation()} className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-stone-100 px-6 py-4">
          <div>
            <h3 className="text-base font-bold text-[#162338]">Choose a video</h3>
            <p className="text-xs text-slate-500">MP4, WebM or MOV up to {MAX_MB} MB. Short clips (10–30 seconds) load fastest on phones.</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-stone-100" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-6">
          <input ref={input} type="file" accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov" className="hidden" onChange={(e) => upload(e.target.files)} />
          <button
            type="button"
            disabled={Boolean(uploading)}
            onClick={() => input.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              upload(e.dataTransfer.files);
            }}
            className="flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed border-stone-300 bg-[#FAFAF8] px-6 py-8 text-sm text-slate-500 transition hover:border-[#162338] disabled:cursor-wait"
          >
            {uploading ? <Loader2 className="h-6 w-6 animate-spin" /> : <Upload className="h-6 w-6" />}
            <span className="font-semibold text-[#162338]">{uploading ? `Uploading ${uploading}…` : "Upload a video"}</span>
            <span className="text-xs">{uploading ? "Large videos can take a minute. Keep this window open." : "or drag and drop it here"}</span>
          </button>

          <div className="mt-4 flex gap-2">
            <div className="relative flex-1">
              <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={link}
                onChange={(e) => setLink(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && applyLink()}
                placeholder={allowYoutube ? "Or paste a YouTube or .mp4 link" : "Or paste a link to an .mp4 file"}
                className="w-full rounded-lg border border-stone-200 bg-white py-2 pl-9 pr-3 text-sm text-[#162338] placeholder:text-slate-400 focus:border-[#162338] focus:outline-none"
              />
            </div>
            <button type="button" onClick={applyLink} disabled={!link.trim()} className="rounded-lg bg-[#162338] px-4 text-xs font-bold text-white disabled:opacity-40">
              Use link
            </button>
          </div>

          {error && <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}

          <p className="mb-3 mt-6 text-xs font-bold uppercase tracking-wider text-slate-400">Your videos ({items.length})</p>
          {loading ? (
            <p className="text-sm text-slate-400">Loading…</p>
          ) : items.length === 0 ? (
            <p className="flex items-center gap-2 text-sm text-slate-400">
              <Film className="h-4 w-4" /> No videos yet.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {items.map((v) => (
                <div key={v.id} className="group relative overflow-hidden rounded-lg border border-stone-200 bg-stone-900">
                  <button type="button" onClick={() => onPick(v.url)} className="block w-full text-left" aria-label={`Use ${v.name}`}>
                    <video
                      src={`${v.url}#t=0.5`}
                      muted
                      playsInline
                      loop
                      preload="metadata"
                      onMouseEnter={(e) => e.currentTarget.play().catch(() => undefined)}
                      onMouseLeave={(e) => e.currentTarget.pause()}
                      className="aspect-video w-full object-cover"
                    />
                    <span className="flex items-center justify-between gap-2 bg-white px-2.5 py-1.5">
                      <span className="truncate text-xs font-semibold text-[#162338]">{v.name}</span>
                      <span className="shrink-0 text-[10px] text-slate-400">{size(v.size_bytes)}</span>
                    </span>
                    <span className="pointer-events-none absolute inset-x-0 top-0 flex aspect-video items-center justify-center bg-black/0 opacity-0 transition group-hover:bg-black/25 group-hover:opacity-100">
                      <Check className="h-6 w-6 text-white" />
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(v.id)}
                    className="absolute right-1.5 top-1.5 rounded-md bg-white/90 p-1 text-rose-600 opacity-0 shadow transition group-hover:opacity-100"
                    aria-label="Delete video"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
