"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Box,
  ImagePlus,
  MoreVertical,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { Category, Product } from "@/types/zellpro";

export default function AdminCategoryDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const categoryId = params.id;

  const [category, setCategory] = useState<Category | null>(null);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);

  // Add/Remove products modal
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignSearch, setAssignSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [savingAssign, setSavingAssign] = useState(false);

  // Edit category modal
  const [editOpen, setEditOpen] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editSubtitle, setEditSubtitle] = useState("");
  const [editImageFile, setEditImageFile] = useState<File | null>(null);
  const [editPreviewUrl, setEditPreviewUrl] = useState<string | null>(null);
  const [clearImage, setClearImage] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  async function loadData() {
    const [cat, prods] = await Promise.all([
      apiFetch<Category>(`/api/v1/categories/${categoryId}/`, { auth: true }),
      apiFetch<Product[]>("/api/v1/products/", { auth: true }),
    ]);
    setCategory(cat);
    setAllProducts(prods);
  }

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categoryId]);

  const categoryProducts = useMemo(() => {
    const list = category?.products || [];
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter((p) => p.title.toLowerCase().includes(q) || (p.sku || "").toLowerCase().includes(q));
  }, [category, search]);

  const assignableProducts = useMemo(() => {
    const q = assignSearch.trim().toLowerCase();
    if (!q) return allProducts;
    return allProducts.filter((p) => p.title.toLowerCase().includes(q));
  }, [allProducts, assignSearch]);

  if (!category) {
    return <div className="py-12 text-sm text-slate-500">Loading category...</div>;
  }

  function openAssignModal() {
    if (!category) return;
    setSelectedIds((category.products || []).map((p) => p.id));
    setAssignSearch("");
    setAssignOpen(true);
  }

  function toggleProductSelection(id: number) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function saveAssignedProducts() {
    if (!category) return;
    setSavingAssign(true);
    try {
      const updated = await apiFetch<Category>(`/api/v1/categories/${category.id}/`, {
        method: "PATCH",
        auth: true,
        body: JSON.stringify({ product_ids: selectedIds }),
      });
      setCategory(updated);
      setAssignOpen(false);
    } finally {
      setSavingAssign(false);
    }
  }

  async function removeProductFromCategory(productId: number) {
    if (!category) return;
    const remaining = (category.products || []).map((p) => p.id).filter((id) => id !== productId);
    const updated = await apiFetch<Category>(`/api/v1/categories/${category.id}/`, {
      method: "PATCH",
      auth: true,
      body: JSON.stringify({ product_ids: remaining }),
    });
    setCategory(updated);
  }

  function openEditModal() {
    if (!category) return;
    setEditTitle(category.name);
    setEditSubtitle(category.subtitle || "");
    setEditImageFile(null);
    setEditPreviewUrl(category.image_url || null);
    setClearImage(false);
    setEditOpen(true);
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!category) return;
    setSavingEdit(true);
    try {
      const fd = new FormData();
      fd.append("name", editTitle.trim());
      fd.append("subtitle", editSubtitle.trim());
      if (clearImage && !editImageFile) {
        fd.append("clear_image", "true");
      }
      if (editImageFile) {
        fd.append("image", editImageFile);
      }
      const updated = await apiFetch<Category>(`/api/v1/categories/${category.id}/`, {
        method: "PATCH",
        auth: true,
        body: fd,
      });
      setCategory(updated);
      setEditOpen(false);
    } finally {
      setSavingEdit(false);
    }
  }

  async function deleteCategory() {
    if (!category) return;
    await apiFetch(`/api/v1/categories/${category.id}/`, { method: "DELETE", auth: true });
    router.push("/admin/categories");
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
        <Link href="/admin/categories" className="inline-flex items-center gap-1.5 hover:text-[#162338]">
          <ArrowLeft className="h-3.5 w-3.5" />
          Categories
        </Link>
        <span>›</span>
        <span className="font-bold uppercase tracking-wide text-[#162338]">{category.name}</span>
      </div>

      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold uppercase tracking-tight text-[#162338]">{category.name}</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            {category.subtitle || "Manage products in this category."}
          </p>
        </div>

        <div className="relative flex items-center gap-2">
          <button
            type="button"
            onClick={openAssignModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#162338] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#1f314d]"
          >
            <Plus className="h-3.5 w-3.5 text-[#04CE78]" />
            Add/Remove products
          </button>
          <button
            type="button"
            onClick={openEditModal}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#162338] hover:border-[#162338]"
          >
            <Pencil className="h-3.5 w-3.5" />
            Edit
          </button>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="rounded-xl border border-stone-200 bg-white p-2 text-slate-600 hover:border-[#162338]"
          >
            <MoreVertical className="h-4 w-4" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-11 z-20 w-44 rounded-xl border border-stone-200 bg-white p-1.5 shadow-lg">
              <button
                type="button"
                onClick={deleteCategory}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete category
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Main Split: Left Cover Image, Right Assigned Products */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <div className="aspect-square overflow-hidden rounded-2xl border border-stone-200 bg-[#F4F3EF]">
            {category.image_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={category.image_url} alt={category.name} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full flex-col items-center justify-center text-xs text-slate-400">
                <Box className="mb-2 h-6 w-6" />
                No cover image
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4 lg:col-span-8">
          <div className="rounded-2xl border border-stone-200 bg-white p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search products in this category..."
                className="w-full rounded-xl border border-stone-200 py-2 pl-9 pr-3 text-xs text-[#162338] focus:border-[#162338] focus:outline-none"
              />
            </div>
          </div>

          <p className="text-xs font-medium text-slate-500">
            {categoryProducts.length} product{categoryProducts.length === 1 ? "" : "s"} in category
          </p>

          <div className="divide-y divide-stone-100 overflow-hidden rounded-2xl border border-stone-200 bg-white">
            {categoryProducts.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-4 px-4 py-3.5 hover:bg-[#FAFAF8]">
                <Link href={`/admin/products/${p.id}`} className="flex items-center gap-3.5 group">
                  {p.images[0]?.url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={p.images[0].url}
                      alt={p.title}
                      className="h-11 w-11 shrink-0 rounded-lg border border-stone-200 bg-[#F4F3EF] object-cover"
                    />
                  ) : (
                    <div className="h-11 w-11 shrink-0 rounded-lg border border-stone-200 bg-[#F4F3EF]" />
                  )}
                  <div>
                    <p className="text-xs font-bold uppercase text-[#162338] group-hover:underline">{p.title}</p>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                      ₹{Number(p.base_price).toFixed(0)} • {p.stock_qty} in stock
                    </p>
                  </div>
                </Link>

                <button
                  type="button"
                  onClick={() => removeProductFromCategory(p.id)}
                  className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  title="Remove from category"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
            {categoryProducts.length === 0 && (
              <div className="px-4 py-10 text-center text-xs text-slate-400">
                No products in this category yet. Click &ldquo;+ Add/Remove products&rdquo; to assign items.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Add/Remove Products Modal */}
      {assignOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
          <div className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-[#162338]">Add / Remove products</h2>
              <button type="button" onClick={() => setAssignOpen(false)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>

            <div className="relative mt-4">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                value={assignSearch}
                onChange={(e) => setAssignSearch(e.target.value)}
                placeholder="Search all products..."
                className="w-full rounded-xl border border-stone-200 py-2 pl-9 pr-3 text-xs focus:border-[#162338] focus:outline-none"
              />
            </div>

            <div className="mt-4 flex-1 divide-y divide-stone-100 overflow-y-auto rounded-xl border border-stone-200">
              {assignableProducts.map((p) => {
                const checked = selectedIds.includes(p.id);
                return (
                  <label
                    key={p.id}
                    className="flex cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 text-xs hover:bg-[#FAFAF8]"
                  >
                    <span className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleProductSelection(p.id)}
                      />
                      <span className="font-bold uppercase text-[#162338]">{p.title}</span>
                    </span>
                    <span className="font-mono text-slate-500">₹{Number(p.base_price).toFixed(0)}</span>
                  </label>
                );
              })}
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAssignOpen(false)}
                className="rounded-xl border border-stone-300 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingAssign}
                onClick={saveAssignedProducts}
                className="rounded-xl bg-[#04CE78] px-4 py-2 text-xs font-bold text-[#0F241B]"
              >
                {savingAssign ? "Saving..." : `Save (${selectedIds.length})`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Category Modal (matching Screenshot 3) */}
      {editOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-[#162338]">Edit category</h2>
              <button type="button" onClick={() => setEditOpen(false)}>
                <X className="h-5 w-5 text-slate-400 hover:text-[#162338]" />
              </button>
            </div>

            <form onSubmit={saveEdit} className="mt-4 space-y-4">
              {editPreviewUrl && (
                <div className="relative h-44 w-full overflow-hidden rounded-xl border border-stone-200 bg-[#F4F3EF]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={editPreviewUrl} alt={editTitle} className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => {
                      setEditPreviewUrl(null);
                      setEditImageFile(null);
                      setClearImage(true);
                    }}
                    className="absolute right-2.5 top-2.5 rounded-full bg-white p-1.5 shadow"
                    title="Remove image"
                  >
                    <X className="h-3.5 w-3.5 text-[#162338]" />
                  </button>
                </div>
              )}

              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-stone-200 py-2.5 text-xs font-semibold text-[#162338] hover:bg-stone-50">
                <ImagePlus className="h-4 w-4 text-slate-500" />
                Replace image
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0] || null;
                    setEditImageFile(file);
                    if (file) {
                      setEditPreviewUrl(URL.createObjectURL(file));
                      setClearImage(false);
                    }
                  }}
                />
              </label>

              <div>
                <label className="block text-xs font-bold text-[#162338]">
                  Title <span className="text-rose-500">*</span>
                </label>
                <input
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-[#162338] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#162338]">Subtitle</label>
                <textarea
                  rows={3}
                  maxLength={300}
                  value={editSubtitle}
                  onChange={(e) => setEditSubtitle(e.target.value)}
                  placeholder="Enter category subtitle"
                  className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-[#162338] focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-slate-400">{editSubtitle.length} / 300</p>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditOpen(false)}
                  className="rounded-xl border border-stone-300 px-4 py-2 text-xs font-semibold text-[#162338]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="rounded-xl bg-[#04CE78] px-4 py-2 text-xs font-bold text-[#0F241B] hover:bg-[#03b86b] disabled:opacity-50"
                >
                  {savingEdit ? "Saving..." : "Save changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
