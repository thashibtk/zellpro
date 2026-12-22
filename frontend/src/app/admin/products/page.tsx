"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Eye,
  EyeOff,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { Category, Product } from "@/types/zellpro";

function ProductsInner() {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") === "categories" ? "categories" : "all";

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [tab, setTab] = useState<"all" | "unpublished" | "categories">(initialTab);
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState<string>("all");
  const [filterStock, setFilterStock] = useState<"all" | "in_stock" | "out_of_stock">("all");
  const [filterOpen, setFilterOpen] = useState(false);

  // Add / Edit product slide-over drawer
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [title, setTitle] = useState("");
  const [categoryId, setCategoryId] = useState<string>("");
  const [price, setPrice] = useState("");
  const [comparePrice, setComparePrice] = useState("");
  const [sku, setSku] = useState("");
  const [stock, setStock] = useState("20");
  const [weight, setWeight] = useState("500");
  const [gstRate, setGstRate] = useState("5");
  const [hsnCode, setHsnCode] = useState("");
  const [description, setDescription] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  // Category creation
  const [newCategoryName, setNewCategoryName] = useState("");

  useEffect(() => {
    const t = searchParams.get("tab");
    if (t === "categories") setTab("categories");
  }, [searchParams]);

  async function loadCatalog() {
    const [prods, cats] = await Promise.all([
      apiFetch<Product[]>("/api/v1/products/", { auth: true }),
      apiFetch<Category[]>("/api/v1/categories/", { auth: true }),
    ]);
    setProducts(prods);
    setCategories(cats);
  }

  useEffect(() => {
    loadCatalog();
  }, []);

  function openNewDrawer() {
    setEditingId(null);
    setTitle("");
    setCategoryId(categories[0]?.id ? String(categories[0].id) : "");
    setPrice("");
    setComparePrice("");
    setSku("");
    setStock("20");
    setWeight("500");
    setGstRate("5");
    setHsnCode("");
    setDescription("");
    setIsActive(true);
    setImageFile(null);
    setDrawerOpen(true);
  }

  function openEditDrawer(p: Product) {
    setEditingId(p.id);
    setTitle(p.title);
    setCategoryId(p.category ? String(p.category) : "");
    setPrice(p.base_price);
    setComparePrice(p.compare_at_price || "");
    setSku(p.sku || "");
    setStock(String(p.stock_qty));
    setWeight(String(p.weight_grams));
    setGstRate(p.gst_rate || "0");
    setHsnCode(p.hsn_code || "");
    setDescription(p.description || "");
    setIsActive(p.is_active);
    setImageFile(null);
    setDrawerOpen(true);
  }

  async function handleSaveProduct(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice("");
    try {
      const payload = {
        title,
        category: categoryId ? Number(categoryId) : null,
        base_price: price,
        compare_at_price: comparePrice || null,
        sku,
        stock_qty: Number(stock),
        weight_grams: Number(weight),
        gst_rate: gstRate,
        hsn_code: hsnCode,
        description,
        is_active: isActive,
      };

      let saved: Product;
      if (editingId) {
        saved = await apiFetch<Product>(`/api/v1/products/${editingId}/`, {
          method: "PATCH",
          auth: true,
          body: JSON.stringify(payload),
        });
      } else {
        saved = await apiFetch<Product>("/api/v1/products/", {
          method: "POST",
          auth: true,
          body: JSON.stringify(payload),
        });
      }

      if (imageFile) {
        const fd = new FormData();
        fd.append("image", imageFile);
        await apiFetch(`/api/v1/products/${saved.id}/images/`, {
          method: "POST",
          auth: true,
          body: fd,
        });
      }

      setDrawerOpen(false);
      setNotice(editingId ? `Updated "${saved.title}".` : `Added "${saved.title}" (image optimized to WebP).`);
      await loadCatalog();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Failed to save product");
    } finally {
      setSaving(false);
    }
  }

  async function togglePublish(p: Product) {
    await apiFetch(`/api/v1/products/${p.id}/`, {
      method: "PATCH",
      auth: true,
      body: JSON.stringify({ is_active: !p.is_active }),
    });
    await loadCatalog();
  }

  async function handleDelete(id: number) {
    await apiFetch(`/api/v1/products/${id}/`, { method: "DELETE", auth: true });
    await loadCatalog();
  }

  async function handleCreateCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    await apiFetch("/api/v1/categories/", {
      method: "POST",
      auth: true,
      body: JSON.stringify({ name: newCategoryName.trim() }),
    });
    setNewCategoryName("");
    await loadCatalog();
  }

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (tab === "unpublished" && p.is_active) return false;
      if (tab === "all" && !p.is_active) {
        // Keep unpublished visible in All only if user searches, or show published in All
        return true;
      }
      const matchQuery =
        !q ||
        p.title.toLowerCase().includes(q) ||
        (p.sku || "").toLowerCase().includes(q) ||
        (p.category_name || "").toLowerCase().includes(q);
      const matchCat = filterCategory === "all" || String(p.category) === filterCategory;
      const matchStock =
        filterStock === "all" ||
        (filterStock === "in_stock" && p.stock_qty > 0) ||
        (filterStock === "out_of_stock" && p.stock_qty <= 0);
      return matchQuery && matchCat && matchStock;
    });
  }, [products, tab, search, filterCategory, filterStock]);

  const unpublishedCount = products.filter((p) => !p.is_active).length;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#162338]">Products</h1>
          <p className="mt-0.5 text-sm text-slate-500">Manage your product catalog.</p>
        </div>
        <button
          type="button"
          onClick={openNewDrawer}
          className="inline-flex items-center gap-2 rounded-xl bg-[#162338] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#1f314d]"
        >
          <Plus className="h-4 w-4 text-[#04CE78]" />
          Add Product
        </button>
      </div>

      {notice && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice("")}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Full-Width Search Bar */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search products by name, SKU, or category..."
          className="w-full rounded-xl border border-stone-200 bg-white py-2.5 pl-10 pr-4 text-sm text-[#162338] placeholder:text-slate-400 focus:border-[#162338] focus:outline-none"
        />
      </div>

      {/* Underline Tabs */}
      <div className="flex items-center gap-6 border-b border-stone-200 text-xs font-semibold">
        <button
          type="button"
          onClick={() => setTab("all")}
          className={`border-b-2 pb-3 transition ${
            tab === "all"
              ? "border-[#162338] text-[#162338]"
              : "border-transparent text-slate-500 hover:text-[#162338]"
          }`}
        >
          All Products ({products.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("unpublished")}
          className={`border-b-2 pb-3 transition ${
            tab === "unpublished"
              ? "border-[#162338] text-[#162338]"
              : "border-transparent text-slate-500 hover:text-[#162338]"
          }`}
        >
          Unpublished ({unpublishedCount})
        </button>
        <button
          type="button"
          onClick={() => setTab("categories")}
          className={`border-b-2 pb-3 transition ${
            tab === "categories"
              ? "border-[#162338] text-[#162338]"
              : "border-transparent text-slate-500 hover:text-[#162338]"
          }`}
        >
          Categories ({categories.length})
        </button>
      </div>

      {tab === "categories" ? (
        <div className="grid gap-6 md:grid-cols-12">
          <form
            onSubmit={handleCreateCategory}
            className="rounded-xl border border-stone-200 bg-white p-5 md:col-span-5"
          >
            <h2 className="text-sm font-bold text-[#162338]">Add Category</h2>
            <p className="mt-0.5 text-xs text-slate-500">Group products into storefront collections.</p>
            <input
              required
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder="e.g. Streetwear"
              className="mt-4 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-[#162338] focus:outline-none"
            />
            <button
              type="submit"
              className="mt-3 rounded-lg bg-[#04CE78] px-4 py-2 text-xs font-bold text-[#0F241B] hover:bg-[#03b86b]"
            >
              Create Category
            </button>
          </form>

          <div className="overflow-hidden rounded-xl border border-stone-200 bg-white md:col-span-7">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-stone-200 bg-[#FAFAF8] uppercase text-slate-400">
                <tr>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Slug</th>
                  <th className="px-4 py-3 text-right">Products</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {categories.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-3 font-semibold text-[#162338]">{c.name}</td>
                    <td className="px-4 py-3 font-mono text-slate-500">{c.slug}</td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-[#162338]">
                      {products.filter((p) => p.category === c.id).length}
                    </td>
                  </tr>
                ))}
                {categories.length === 0 && (
                  <tr>
                    <td colSpan={3} className="px-4 py-8 text-center text-slate-400">
                      No categories yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <>
          {/* Count + View Toggle + Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold text-[#162338]">
              {tab === "unpublished" ? "Unpublished" : "All Products"} ({filteredProducts.length})
            </h2>

            <div className="relative flex items-center gap-2">
              <div className="inline-flex rounded-lg border border-stone-200 bg-white p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  className={`rounded-md p-1.5 transition ${
                    viewMode === "grid" ? "bg-[#F7F7F4] text-[#162338]" : "text-slate-400 hover:text-slate-700"
                  }`}
                  title="Grid view"
                >
                  <LayoutGrid className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  className={`rounded-md p-1.5 transition ${
                    viewMode === "list" ? "bg-[#F7F7F4] text-[#162338]" : "text-slate-400 hover:text-slate-700"
                  }`}
                  title="List view"
                >
                  <List className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setFilterOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#162338] hover:bg-stone-50"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Filter
              </button>

              {filterOpen && (
                <div className="absolute right-0 top-10 z-20 w-60 space-y-3 rounded-xl border border-stone-200 bg-white p-4 shadow-lg">
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-slate-400">Category</label>
                    <select
                      value={filterCategory}
                      onChange={(e) => setFilterCategory(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs"
                    >
                      <option value="all">All Categories</option>
                      {categories.map((c) => (
                        <option key={c.id} value={String(c.id)}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-slate-400">Stock</label>
                    <select
                      value={filterStock}
                      onChange={(e) => setFilterStock(e.target.value as "all" | "in_stock" | "out_of_stock")}
                      className="mt-1 w-full rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs"
                    >
                      <option value="all">All</option>
                      <option value="in_stock">In Stock</option>
                      <option value="out_of_stock">Out of Stock</option>
                    </select>
                  </div>
                </div>
              )}
            </div>
          </div>

          {viewMode === "list" ? (
            <div className="overflow-hidden rounded-xl border border-stone-200 bg-white">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-stone-200 bg-[#FAFAF8] text-xs font-semibold text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Product</th>
                    <th className="px-4 py-3.5">Price</th>
                    <th className="px-4 py-3.5">Stock</th>
                    <th className="px-4 py-3.5">Category</th>
                    <th className="px-4 py-3.5">Orders</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {filteredProducts.map((p) => (
                    <tr key={p.id} className="transition hover:bg-[#FAFAF8]">
                      <td className="px-5 py-3.5">
                        <Link href={`/admin/products/${p.id}`} className="flex items-center gap-3.5 group">
                          {p.images[0]?.url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={p.images[0].url}
                              alt={p.title}
                              className="h-12 w-12 shrink-0 rounded-lg border border-stone-200 bg-[#F4F3EF] object-cover"
                            />
                          ) : (
                            <div className="h-12 w-12 shrink-0 rounded-lg border border-stone-200 bg-[#F4F3EF]" />
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold uppercase tracking-wide text-[#162338] group-hover:text-[#059669] group-hover:underline">
                              {p.title}
                            </p>
                            <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                              {p.sku || `/${p.slug}`}
                              {!p.is_active && " • Draft"}
                            </p>
                          </div>
                        </Link>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs font-bold text-[#162338]">
                        ₹{Number(p.base_price).toFixed(0)}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-block rounded-md px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                            p.stock_qty > 0
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          {p.stock_qty > 0 ? `IN STOCK (${p.stock_qty})` : "OUT OF STOCK"}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        {p.category_name || "Uncategorized"}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs font-semibold text-[#162338]">
                        {p.orders_count ?? 0}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditDrawer(p)}
                            className="rounded-lg border border-stone-200 p-1.5 text-slate-600 hover:border-[#162338] hover:text-[#162338]"
                            title="Edit product"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => togglePublish(p)}
                            className="rounded-lg border border-stone-200 p-1.5 text-slate-600 hover:border-[#162338] hover:text-[#162338]"
                            title={p.is_active ? "Unpublish" : "Publish"}
                          >
                            {p.is_active ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(p.id)}
                            className="rounded-lg border border-stone-200 p-1.5 text-rose-500 hover:border-rose-300 hover:bg-rose-50"
                            title="Delete product"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredProducts.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-12 text-center text-sm text-slate-400">
                        No products found. Click &ldquo;+ Add Product&rdquo; to create one.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredProducts.map((p) => (
                <div
                  key={p.id}
                  className="overflow-hidden rounded-xl border border-stone-200 bg-white transition hover:shadow-sm"
                >
                  <Link href={`/admin/products/${p.id}`} className="block aspect-[4/3] bg-[#F4F3EF]">
                    {p.images[0]?.url && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.images[0].url} alt={p.title} className="h-full w-full object-cover" />
                    )}
                  </Link>
                  <div className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <Link href={`/admin/products/${p.id}`} className="text-xs font-bold uppercase text-[#162338] hover:underline">
                        {p.title}
                      </Link>
                      <span className="font-mono text-xs font-bold text-[#162338]">
                        ₹{Number(p.base_price).toFixed(0)}
                      </span>
                    </div>
                    <div className="mt-3 flex items-center justify-between">
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                          p.stock_qty > 0 ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {p.stock_qty > 0 ? `In Stock (${p.stock_qty})` : "Out of Stock"}
                      </span>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => openEditDrawer(p)}
                          className="rounded border border-stone-200 p-1 text-slate-600 hover:text-[#162338]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(p.id)}
                          className="rounded border border-stone-200 p-1 text-rose-500 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Slide-Over Add / Edit Product Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs">
          <div className="flex h-full w-full max-w-lg flex-col overflow-y-auto bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-stone-200 pb-4">
              <div>
                <h2 className="text-lg font-extrabold text-[#162338]">
                  {editingId ? "Edit Product" : "Add Product"}
                </h2>
                <p className="text-xs text-slate-500">Images are automatically optimized to WebP on your VPS.</p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="mt-5 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-[#162338]">Product Title</label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Retro Washed Denim Jacket"
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-[#162338] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#162338]">Category</label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                  >
                    <option value="">Uncategorized</option>
                    {categories.map((c) => (
                      <option key={c.id} value={String(c.id)}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#162338]">SKU</label>
                  <input
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    placeholder="RET-001"
                    className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-mono text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-[#162338]">Price (₹)</label>
                  <input
                    required
                    type="number"
                    step="0.01"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#162338]">Compare MRP (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={comparePrice}
                    onChange={(e) => setComparePrice(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#162338]">Stock Qty</label>
                  <input
                    type="number"
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-[#162338]">Weight (g)</label>
                  <input
                    type="number"
                    value={weight}
                    onChange={(e) => setWeight(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#162338]">GST %</label>
                  <input
                    type="number"
                    step="0.01"
                    value={gstRate}
                    onChange={(e) => setGstRate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#162338]">HSN Code</label>
                  <input
                    value={hsnCode}
                    onChange={(e) => setHsnCode(e.target.value)}
                    placeholder="6201"
                    className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#162338]">Description</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#162338]">Product Image (WebP auto-converted)</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs"
                />
              </div>

              <label className="flex items-center gap-2 font-medium text-[#162338]">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
                Published on live storefront
              </label>

              <div className="flex gap-2 border-t border-stone-200 pt-4">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="flex-1 rounded-xl border border-stone-300 py-2.5 text-xs font-semibold text-[#162338]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 rounded-xl bg-[#04CE78] py-2.5 text-xs font-bold text-[#0F241B] hover:bg-[#03b86b] disabled:opacity-50"
                >
                  {saving ? "Saving..." : editingId ? "Save Changes" : "Create Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminProductsPage() {
  return (
    <Suspense fallback={<div className="text-sm text-slate-500">Loading products...</div>}>
      <ProductsInner />
    </Suspense>
  );
}
