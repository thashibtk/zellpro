"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Box, ChevronRight, ImagePlus, Plus, Search, X } from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { Category } from "@/types/zellpro";

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");

  // Create category modal
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function loadCategories() {
    const data = await apiFetch<Category[]>("/api/v1/categories/", { auth: true });
    setCategories(data);
  }

  useEffect(() => {
    loadCategories();
  }, []);

  function onPickImage(file: File | null) {
    setImageFile(file);
    if (file) {
      setPreviewUrl(URL.createObjectURL(file));
    } else {
      setPreviewUrl(null);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("name", title.trim());
      fd.append("subtitle", subtitle.trim());
      if (imageFile) {
        fd.append("image", imageFile);
      }
      await apiFetch("/api/v1/categories/", {
        method: "POST",
        auth: true,
        body: fd,
      });
      setTitle("");
      setSubtitle("");
      setImageFile(null);
      setPreviewUrl(null);
      setCreateOpen(false);
      await loadCategories();
    } finally {
      setSaving(false);
    }
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter(
      (c) => c.name.toLowerCase().includes(q) || (c.subtitle || "").toLowerCase().includes(q)
    );
  }, [categories, search]);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#162338]">Categories</h1>
          <p className="mt-0.5 text-sm text-slate-500">Organize products into categories for your storefront.</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            className="rounded-xl border border-stone-200 bg-white p-2.5 text-[#162338] hover:border-[#162338]"
            title="Search categories"
          >
            <Search className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#162338] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#1f314d]"
          >
            <Plus className="h-4 w-4 text-[#04CE78]" />
            Create
          </button>
        </div>
      </div>

      {searchOpen && (
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
          <input
            autoFocus
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search categories..."
            className="w-full rounded-xl border border-stone-200 bg-white py-2.5 pl-10 pr-4 text-sm text-[#162338] focus:border-[#162338] focus:outline-none"
          />
        </div>
      )}

      {/* All Categories Count */}
      <p className="text-sm font-bold text-[#162338]">
        All Categories <span className="font-normal text-slate-400">({filtered.length})</span>
      </p>

      {/* Row Cards */}
      <div className="space-y-3">
        {filtered.map((cat) => (
          <Link
            key={cat.id}
            href={`/admin/categories/${cat.id}`}
            className="group flex items-center justify-between gap-4 rounded-2xl border border-stone-200/90 bg-white px-4 py-3.5 transition hover:border-stone-300 hover:shadow-xs"
          >
            <div className="flex items-center gap-4">
              {cat.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={cat.image_url}
                  alt={cat.name}
                  className="h-14 w-14 shrink-0 rounded-xl border border-stone-200 bg-[#F4F3EF] object-cover"
                />
              ) : (
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-stone-200 bg-[#F4F3EF] text-slate-400">
                  <Box className="h-5 w-5" />
                </div>
              )}

              <div>
                <p className="text-sm font-bold uppercase tracking-wide text-[#162338] group-hover:text-[#059669]">
                  {cat.name}
                </p>
                <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                  <Box className="h-3 w-3" />
                  {cat.products_count ?? 0} product{(cat.products_count ?? 0) === 1 ? "" : "s"}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#162338]">
                <Box className="h-3.5 w-3.5 text-slate-500" />
                Products
              </span>
              <ChevronRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-[#162338]" />
            </div>
          </Link>
        ))}

        {filtered.length === 0 && (
          <div className="rounded-2xl border border-dashed border-stone-300 bg-white py-12 text-center text-sm text-slate-400">
            No categories yet. Click &ldquo;+ Create&rdquo; to add your first category.
          </div>
        )}
      </div>

      {/* Create Category Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-[#162338]">Create category</h2>
              <button type="button" onClick={() => setCreateOpen(false)}>
                <X className="h-5 w-5 text-slate-400 hover:text-[#162338]" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="mt-4 space-y-4">
              {previewUrl && (
                <div className="relative h-40 w-full overflow-hidden rounded-xl border border-stone-200 bg-[#F4F3EF]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={previewUrl} alt="Category preview" className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => onPickImage(null)}
                    className="absolute right-2 top-2 rounded-full bg-white p-1 shadow"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-stone-200 py-2.5 text-xs font-semibold text-[#162338] hover:bg-stone-50">
                <ImagePlus className="h-4 w-4 text-slate-500" />
                {previewUrl ? "Replace image" : "Upload category image"}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => onPickImage(e.target.files?.[0] || null)}
                />
              </label>

              <div>
                <label className="block text-xs font-bold text-[#162338]">
                  Title <span className="text-rose-500">*</span>
                </label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. TANK JERSEY"
                  className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-[#162338] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#162338]">Subtitle</label>
                <textarea
                  rows={3}
                  maxLength={300}
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="Enter category subtitle"
                  className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-[#162338] focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-slate-400">{subtitle.length} / 300</p>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-xl border border-stone-300 px-4 py-2 text-xs font-semibold text-[#162338]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-[#04CE78] px-4 py-2 text-xs font-bold text-[#0F241B] hover:bg-[#03b86b] disabled:opacity-50"
                >
                  {saving ? "Creating..." : "Create category"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
