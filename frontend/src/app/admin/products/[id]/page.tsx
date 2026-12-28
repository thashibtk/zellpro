"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Box,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  ListChecks,
  Pencil,
  Plus,
  ShoppingBag,
  Sliders,
  Upload,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { Product, Store } from "@/types/zellpro";

export default function AdminProductDetailPage() {
  const params = useParams<{ id: string }>();
  const productId = params.id;

  const [product, setProduct] = useState<Product | null>(null);
  const [store, setStore] = useState<Store | null>(null);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [detailTab, setDetailTab] = useState<"features" | "specifications">("features");
  const [notice, setNotice] = useState("");

  // Add Stock modal
  const [stockModalOpen, setStockModalOpen] = useState(false);
  const [baseStockInput, setBaseStockInput] = useState("0");
  const [variantStockInputs, setVariantStockInputs] = useState<Record<number, string>>({});
  const [savingStock, setSavingStock] = useState(false);

  // Edit Drawer
  const [editOpen, setEditOpen] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [editCompare, setEditCompare] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editFeatures, setEditFeatures] = useState("");
  const [editImage, setEditImage] = useState<File | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  async function loadData() {
    const [p, s] = await Promise.all([
      apiFetch<Product>(`/api/v1/products/${productId}/`, { auth: true }),
      apiFetch<Store>("/api/v1/store/", { auth: true }),
    ]);
    setProduct(p);
    setStore(s);
    setActiveImageIdx(0);
  }

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId]);

  if (!product) {
    return <div className="py-12 text-sm text-slate-500">Loading product details...</div>;
  }

  const images = product.images || [];
  const currentImg = images[activeImageIdx]?.url || "";
  const price = Number(product.base_price);
  const compare = product.compare_at_price ? Number(product.compare_at_price) : 0;
  const discountPct = compare > price ? Math.round(((compare - price) / compare) * 100) : 0;

  const totalStock =
    product.variants.length > 0
      ? product.variants.reduce((sum, v) => sum + v.stock_qty, 0)
      : product.stock_qty;

  function openStockModal() {
    if (!product) return;
    setBaseStockInput(String(product.stock_qty));
    const map: Record<number, string> = {};
    product.variants.forEach((v) => {
      map[v.id] = String(v.stock_qty);
    });
    setVariantStockInputs(map);
    setStockModalOpen(true);
  }

  async function saveStock(e: React.FormEvent) {
    e.preventDefault();
    if (!product) return;
    setSavingStock(true);
    try {
      const payload: Record<string, unknown> = {
        stock_qty: Number(baseStockInput || 0),
      };
      if (product.variants.length > 0) {
        payload.variants = product.variants.map((v) => ({
          title: v.title,
          sku: v.sku,
          price: v.price,
          stock_qty: Number(variantStockInputs[v.id] ?? v.stock_qty),
        }));
        payload.stock_qty = (payload.variants as Array<{ stock_qty: number }>).reduce(
          (sum, v) => sum + v.stock_qty,
          0
        );
      }
      await apiFetch(`/api/v1/products/${product.id}/`, {
        method: "PATCH",
        auth: true,
        body: JSON.stringify(payload),
      });
      setStockModalOpen(false);
      setNotice("Stock inventory updated.");
      await loadData();
    } finally {
      setSavingStock(false);
    }
  }

  function openEdit() {
    if (!product) return;
    setEditTitle(product.title);
    setEditPrice(product.base_price);
    setEditCompare(product.compare_at_price || "");
    setEditDesc(product.description || "");
    setEditFeatures((product.features || []).join("\n"));
    setEditImage(null);
    setEditOpen(true);
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!product) return;
    setSavingEdit(true);
    try {
      await apiFetch(`/api/v1/products/${product.id}/`, {
        method: "PATCH",
        auth: true,
        body: JSON.stringify({
          title: editTitle,
          base_price: editPrice,
          compare_at_price: editCompare || null,
          description: editDesc,
          features: editFeatures
            .split("\n")
            .map((line) => line.trim())
            .filter(Boolean),
        }),
      });
      if (editImage) {
        const fd = new FormData();
        fd.append("image", editImage);
        await apiFetch(`/api/v1/products/${product.id}/images/`, {
          method: "POST",
          auth: true,
          body: fd,
        });
      }
      setEditOpen(false);
      setNotice("Product details updated.");
      await loadData();
    } finally {
      setSavingEdit(false);
    }
  }

  async function quickUploadImage(file: File | null) {
    if (!file || !product) return;
    const fd = new FormData();
    fd.append("image", file);
    await apiFetch(`/api/v1/products/${product.id}/images/`, {
      method: "POST",
      auth: true,
      body: fd,
    });
    setNotice("Gallery image uploaded and converted to WebP.");
    await loadData();
  }

  const specsEntries: Array<[string, string]> = Object.entries(
    product.specifications && Object.keys(product.specifications).length > 0
      ? product.specifications
      : {
          SKU: product.sku || product.slug.toUpperCase(),
          Weight: `${product.weight_grams}g`,
          "HSN Code": product.hsn_code || "-",
          "GST Rate": `${product.gst_rate}%`,
        }
  );

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      {/* Top Breadcrumb + Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
          <Link href="/admin/products" className="inline-flex items-center gap-1.5 hover:text-[#162338]">
            <ArrowLeft className="h-3.5 w-3.5" />
            Products
          </Link>
          <span>›</span>
          <span className="font-bold uppercase tracking-wide text-[#162338]">{product.title}</span>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={openEdit}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#162338] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#1f314d]"
          >
            <Pencil className="h-3.5 w-3.5 text-[#04CE78]" />
            Edit
          </button>
          {store && (
            <Link
              href={`/admin/builder/editor?page=${encodeURIComponent(`/products/${product.slug}`)}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-[#162338] transition hover:border-[#162338]"
            >
              Preview in editor
            </Link>
          )}
          {store && (
            <Link
              href={`/sites/${store.slug}/products/${product.slug}`}
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-full border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-[#162338] transition hover:border-[#162338]"
            >
              View in store
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      </div>

      {notice && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice("")}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Upper 2-Column Showcase */}
      <div className="grid gap-8 lg:grid-cols-12">
        {/* Left: Thumbnail Rail + Main Gallery */}
        <div className="flex gap-3 lg:col-span-6">
          {/* Vertical Thumbnails */}
          <div className="flex w-16 shrink-0 flex-col gap-2.5">
            {images.map((img, idx) => (
              <button
                key={img.id}
                type="button"
                onClick={() => setActiveImageIdx(idx)}
                className={`aspect-square overflow-hidden rounded-xl border-2 bg-[#F4F3EF] transition ${
                  idx === activeImageIdx ? "border-[#162338]" : "border-stone-200 opacity-70 hover:opacity-100"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img.url} alt={img.alt_text || product.title} className="h-full w-full object-cover" />
              </button>
            ))}

            <label
              className="flex aspect-square cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-stone-300 bg-white text-[10px] font-semibold text-slate-500 hover:border-[#162338] hover:text-[#162338]"
              title="Upload another gallery photo"
            >
              <Upload className="h-3.5 w-3.5" />
              <span className="mt-0.5">Add</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => quickUploadImage(e.target.files?.[0] || null)}
              />
            </label>
          </div>

          {/* Main Image Stage */}
          <div className="flex-1">
            <div className="relative aspect-square overflow-hidden rounded-2xl border border-stone-200 bg-[#F4F3EF]">
              {currentImg ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={currentImg} alt={product.title} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-slate-400">No Image Uploaded</div>
              )}

              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => setActiveImageIdx((i) => (i - 1 + images.length) % images.length)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-1.5 text-[#162338] shadow-xs hover:bg-white"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveImageIdx((i) => (i + 1) % images.length)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-1.5 text-[#162338] shadow-xs hover:bg-white"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </>
              )}
            </div>

            {images.length > 1 && (
              <div className="mt-3 flex justify-center gap-1.5">
                {images.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveImageIdx(idx)}
                    className={`h-1.5 rounded-full transition ${
                      idx === activeImageIdx ? "w-4 bg-[#162338]" : "w-1.5 bg-stone-300"
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Info, Stats, Variants, Add Stock */}
        <div className="space-y-5 lg:col-span-6">
          <div>
            <span
              className={`inline-block rounded-md px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                totalStock > 0 ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
              }`}
            >
              {totalStock > 0 ? "IN STOCK" : "OUT OF STOCK"}
            </span>
            <h1 className="mt-2 text-2xl font-extrabold uppercase tracking-tight text-[#162338]">
              {product.title}
            </h1>
            <p className="mt-0.5 text-xs font-medium text-slate-500">
              {product.category_name || "Uncategorized"} {product.sku ? `• ${product.sku}` : ""}
            </p>
          </div>

          <div className="flex flex-wrap items-baseline gap-3">
            <span className="font-mono text-2xl font-extrabold text-[#162338]">
              ₹{Number(product.base_price).toFixed(0)}
            </span>
            {compare > price && (
              <>
                <span className="font-mono text-sm text-slate-400 line-through">₹{compare.toFixed(0)}</span>
                <span className="rounded-md bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                  {discountPct}% OFF
                </span>
              </>
            )}
          </div>

          {/* 3-Cell Connected Stats Strip */}
          <div className="grid grid-cols-3 divide-x divide-stone-200 overflow-hidden rounded-xl border border-stone-200 bg-white text-center">
            <div className="p-3.5">
              <Eye className="mx-auto h-4 w-4 text-slate-400" />
              <p className="mt-1.5 font-mono text-base font-bold text-[#162338]">{product.views_count ?? 0}</p>
              <p className="text-[11px] text-slate-500">Views</p>
            </div>
            <div className="p-3.5">
              <ShoppingBag className="mx-auto h-4 w-4 text-slate-400" />
              <p className="mt-1.5 font-mono text-base font-bold text-[#162338]">{product.orders_count ?? 0}</p>
              <p className="text-[11px] text-slate-500">Orders</p>
            </div>
            <div className="p-3.5">
              <Box className="mx-auto h-4 w-4 text-slate-400" />
              <p className="mt-1.5 font-mono text-base font-bold text-[#162338]">{product.weight_grams}g</p>
              <p className="text-[11px] text-slate-500">Weight ({product.gst_rate}% GST)</p>
            </div>
          </div>

          {/* Total Available Strip */}
          <div className="flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-xs font-semibold text-[#162338]">
            <Box className="h-4 w-4 text-[#04CE78]" />
            <span>{totalStock} available in total</span>
          </div>

          {/* Options / Variants Grid */}
          {product.variants.length > 0 && (
            <div>
              <p className="text-xs font-bold text-[#162338]">
                {product.variants.length} option(s) available:
              </p>
              <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {product.variants.map((v) => (
                  <div
                    key={v.id}
                    className="rounded-xl border border-stone-200 bg-white px-3.5 py-2.5"
                  >
                    <p className="text-xs font-bold text-[#162338]">{v.title}</p>
                    <div className="mt-1 flex items-center justify-between text-[11px]">
                      <span className="font-mono font-semibold text-slate-600">
                        ₹{Number(v.price).toFixed(0)}
                      </span>
                      <span
                        className={`font-semibold ${
                          v.stock_qty > 0 ? "text-emerald-700" : "text-rose-600"
                        }`}
                      >
                        {v.stock_qty > 0 ? `${v.stock_qty} available` : "OUT OF STOCK"}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* + Add Stock Button */}
          <button
            type="button"
            onClick={openStockModal}
            className="flex w-full items-center justify-center gap-1.5 rounded-full border border-stone-300 bg-white py-2.5 text-xs font-bold text-[#059669] transition hover:border-[#04CE78] hover:bg-emerald-50/40"
          >
            <Plus className="h-4 w-4" />
            Add Stock
          </button>
        </div>
      </div>

      {/* Product Description */}
      <section className="border-t border-stone-200 pt-6">
        <h2 className="text-base font-bold text-[#162338]">Product Description</h2>
        <p className="mt-2.5 max-w-4xl text-sm leading-relaxed text-slate-600">
          {product.description || "No description provided yet."}
        </p>
      </section>

      {/* Features & Specifications Tabs */}
      <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
        <div className="flex gap-6 border-b border-stone-200 px-6 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setDetailTab("features")}
            className={`inline-flex items-center gap-2 border-b-2 py-3.5 transition ${
              detailTab === "features"
                ? "border-[#162338] text-[#162338]"
                : "border-transparent text-slate-500 hover:text-[#162338]"
            }`}
          >
            <ListChecks className="h-4 w-4" />
            Features
          </button>
          <button
            type="button"
            onClick={() => setDetailTab("specifications")}
            className={`inline-flex items-center gap-2 border-b-2 py-3.5 transition ${
              detailTab === "specifications"
                ? "border-[#162338] text-[#162338]"
                : "border-transparent text-slate-500 hover:text-[#162338]"
            }`}
          >
            <Sliders className="h-4 w-4" />
            Specifications
          </button>
        </div>

        <div className="p-6">
          {detailTab === "features" ? (
            product.features && product.features.length > 0 ? (
              <ul className="space-y-2 text-sm text-slate-700">
                {product.features.map((feat, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#04CE78]" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-6 text-center text-xs text-slate-400">
                No features added yet. Click &ldquo;Edit&rdquo; to add highlights.
              </p>
            )
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {specsEntries.map(([k, v]) => (
                <div
                  key={k}
                  className="flex items-center justify-between rounded-xl border border-stone-100 bg-[#FAFAF8] px-4 py-2.5 text-xs"
                >
                  <span className="font-medium text-slate-500">{k}</span>
                  <span className="font-mono font-bold text-[#162338]">{v}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Add Stock Modal */}
      {stockModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
          <form
            onSubmit={saveStock}
            className="w-full max-w-md space-y-4 rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#162338]">Update Inventory Stock</h3>
              <button type="button" onClick={() => setStockModalOpen(false)}>
                <X className="h-4 w-4 text-slate-500" />
              </button>
            </div>

            {product.variants.length > 0 ? (
              <div className="space-y-3">
                {product.variants.map((v) => (
                  <div key={v.id} className="flex items-center justify-between gap-3 text-xs">
                    <span className="font-semibold text-[#162338]">{v.title}</span>
                    <input
                      type="number"
                      min={0}
                      value={variantStockInputs[v.id] ?? "0"}
                      onChange={(e) =>
                        setVariantStockInputs((prev) => ({ ...prev, [v.id]: e.target.value }))
                      }
                      className="w-28 rounded-lg border border-stone-300 px-3 py-1.5 font-mono text-xs"
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-[#162338]">Available Units</label>
                <input
                  type="number"
                  min={0}
                  value={baseStockInput}
                  onChange={(e) => setBaseStockInput(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-mono text-sm"
                />
              </div>
            )}

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setStockModalOpen(false)}
                className="flex-1 rounded-xl border border-stone-300 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingStock}
                className="flex-1 rounded-xl bg-[#04CE78] py-2 text-xs font-bold text-[#0F241B]"
              >
                {savingStock ? "Saving..." : "Save Stock"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Product Drawer */}
      {editOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs">
          <div className="flex h-full w-full max-w-lg flex-col overflow-y-auto bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-stone-200 pb-4">
              <h2 className="text-lg font-extrabold text-[#162338]">Edit Product</h2>
              <button type="button" onClick={() => setEditOpen(false)}>
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>

            <form onSubmit={saveEdit} className="mt-5 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-[#162338]">Title</label>
                <input
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#162338]">Price (₹)</label>
                  <input
                    required
                    type="number"
                    step="0.01"
                    value={editPrice}
                    onChange={(e) => setEditPrice(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#162338]">Compare MRP (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={editCompare}
                    onChange={(e) => setEditCompare(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-[#162338]">Description</label>
                <textarea
                  rows={3}
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#162338]">Features (one per line)</label>
                <textarea
                  rows={4}
                  value={editFeatures}
                  onChange={(e) => setEditFeatures(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#162338]">Add Gallery Photo</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setEditImage(e.target.files?.[0] || null)}
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditOpen(false)}
                  className="flex-1 rounded-xl border border-stone-300 py-2.5 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="flex-1 rounded-xl bg-[#04CE78] py-2.5 text-xs font-bold text-[#0F241B]"
                >
                  {savingEdit ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
