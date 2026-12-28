"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ChevronRight, Minus, Plus, ShieldCheck, Truck } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { storeHref } from "@/lib/storefront";
import type { Product, ProductVariant, PublicCategory } from "@/types/zellpro";

export function ProductDetail({
  product,
  products,
  categories,
  hostOrSlug,
  brandColor,
  accentColor,
  showStockDetails,
  showDiscountBadge,
  showRelated,
  hasCod,
  policyLinks = [],
  onAdd,
}: {
  product: Product;
  products: Product[];
  categories: PublicCategory[];
  hostOrSlug: string;
  brandColor: string;
  accentColor: string;
  showStockDetails: boolean;
  showDiscountBadge: boolean;
  showRelated: boolean;
  hasCod: boolean;
  /** Shipping / returns pages to link from the product page. */
  policyLinks?: { label: string; href: string }[];
  onAdd: (p: Product, v: ProductVariant | null, qty: number) => void;
}) {
  const [imageIndex, setImageIndex] = useState(0);
  const [variantId, setVariantId] = useState<number | null>(product.variants[0]?.id ?? null);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    apiFetch(`/api/v1/storefront/products/${product.id}/view/`, { method: "POST" }).catch(() => {});
  }, [product.id]);

  const variant = product.variants.find((v) => v.id === variantId) || null;
  const price = Number(variant ? variant.price : product.base_price);
  const compare = product.compare_at_price ? Number(product.compare_at_price) : 0;
  const discountPct = compare > price ? Math.round(((compare - price) / compare) * 100) : 0;
  const stock = variant ? variant.stock_qty : product.stock_qty;
  const soldOut = stock <= 0;
  const category = categories.find((c) => c.id === product.category);
  const specs = Object.entries(product.specifications || {}).filter(([k, v]) => k && v);
  const features = (product.features || []).filter(Boolean);

  const related = useMemo(
    () =>
      products
        .filter((p) => p.id !== product.id)
        .sort((a, b) => Number(b.category === product.category) - Number(a.category === product.category))
        .slice(0, 4),
    [products, product]
  );

  function add() {
    if (soldOut) return;
    onAdd(product, variant, Math.min(qty, stock));
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1600);
  }

  return (
    <div className="space-y-16">
      <nav className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500" aria-label="Breadcrumb">
        <Link href={storeHref(hostOrSlug, "/")} className="hover:text-[#162338]">Home</Link>
        <ChevronRight className="h-3 w-3" />
        {category ? (
          <Link href={storeHref(hostOrSlug, `/categories/${category.slug}`)} className="hover:text-[#162338]">{category.name}</Link>
        ) : (
          <Link href={storeHref(hostOrSlug, "/products")} className="hover:text-[#162338]">Products</Link>
        )}
        <ChevronRight className="h-3 w-3" />
        <span className="truncate text-[#162338]">{product.title}</span>
      </nav>

      <div className="grid gap-10 lg:grid-cols-2">
        {/* Gallery */}
        <div className="space-y-3">
          <div className="relative aspect-square overflow-hidden rounded-3xl border border-stone-200 bg-[#F4F3EF]">
            {product.images[imageIndex]?.url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={product.images[imageIndex].url} alt={product.images[imageIndex].alt_text || product.title} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-slate-400">No image</div>
            )}
            {discountPct > 0 && showDiscountBadge && (
              <span className="absolute left-4 top-4 rounded-md px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-white" style={{ backgroundColor: brandColor }}>
                Save {discountPct}%
              </span>
            )}
          </div>
          {product.images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto">
              {product.images.map((img, i) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setImageIndex(i)}
                  className={`h-20 w-20 shrink-0 overflow-hidden rounded-xl border-2 ${i === imageIndex ? "" : "border-transparent opacity-70 hover:opacity-100"}`}
                  style={i === imageIndex ? { borderColor: brandColor } : undefined}
                  aria-label={`Show image ${i + 1}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={img.url} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Info */}
        <div className="flex flex-col lg:sticky lg:top-24 lg:self-start">
          {category && <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">{category.name}</p>}
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#162338] sm:text-4xl">{product.title}</h1>
          <div className="mt-4 flex items-baseline gap-3">
            <span className="font-mono text-3xl font-bold text-[#162338]">₹{price.toLocaleString("en-IN")}</span>
            {compare > price && <span className="font-mono text-base text-slate-400 line-through">₹{compare.toLocaleString("en-IN")}</span>}
            {discountPct > 0 && <span className="text-sm font-bold" style={{ color: accentColor }}>{discountPct}% off</span>}
          </div>
          {Number(product.gst_rate) > 0 && <p className="mt-1 text-xs text-slate-500">+ {Number(product.gst_rate)}% GST at checkout</p>}

          {product.variants.length > 0 && (
            <div className="mt-7">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Choose an option</p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {product.variants.map((v) => {
                  const active = v.id === variantId;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      disabled={v.stock_qty <= 0}
                      onClick={() => {
                        setVariantId(v.id);
                        setQty(1);
                      }}
                      className={`rounded-xl border px-4 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:line-through disabled:opacity-40 ${
                        active ? "text-white" : "border-stone-300 bg-white text-[#162338] hover:border-stone-500"
                      }`}
                      style={active ? { backgroundColor: brandColor, borderColor: brandColor } : undefined}
                    >
                      {v.title}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <p className={`mt-6 text-sm font-semibold ${soldOut ? "text-rose-600" : showStockDetails && stock <= 5 ? "text-amber-700" : "text-emerald-700"}`}>
            {soldOut ? "Sold out" : showStockDetails && stock <= 5 ? `Hurry, only ${stock} left` : "In stock"}
          </p>

          <div className="mt-4 flex items-center gap-3">
            <div className="flex items-center rounded-xl border border-stone-300 bg-white">
              <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} className="p-3 text-slate-600 disabled:opacity-40" disabled={qty <= 1} aria-label="Decrease quantity">
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-8 text-center font-mono text-sm font-bold">{qty}</span>
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(Math.max(1, stock), q + 1, 100))}
                className="p-3 text-slate-600 disabled:opacity-40"
                disabled={soldOut || qty >= stock}
                aria-label="Increase quantity"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
            <button
              type="button"
              disabled={soldOut}
              onClick={add}
              className="flex-1 py-3.5 text-sm font-bold uppercase tracking-wider text-white transition hover:opacity-95 disabled:opacity-40"
              style={{ backgroundColor: brandColor }}
            >
              {soldOut ? "Sold Out" : added ? "Added to bag ✓" : "Add to Bag"}
            </button>
          </div>

          <div className="mt-6 grid gap-2 rounded-2xl bg-white p-4 text-xs text-slate-600 sm:grid-cols-2">
            <span className="flex items-center gap-2"><Truck className="h-4 w-4 text-slate-400" /> Tracked delivery with WhatsApp updates</span>
            <span className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-slate-400" /> {hasCod ? "Cash on Delivery available" : "Secure online payment"}</span>
          </div>

          <div className="mt-8 divide-y divide-stone-200 border-y border-stone-200">
            {product.description && (
              <Accordion title="Description" open>
                <p className="whitespace-pre-line text-sm leading-relaxed text-slate-600">{product.description}</p>
              </Accordion>
            )}
            {features.length > 0 && (
              <Accordion title="Highlights">
                <ul className="space-y-1.5 text-sm text-slate-600">
                  {features.map((f) => (
                    <li key={f} className="flex gap-2"><span style={{ color: accentColor }}>•</span> {f}</li>
                  ))}
                </ul>
              </Accordion>
            )}
            {specs.length > 0 && (
              <Accordion title="Specifications">
                <dl className="divide-y divide-stone-100 text-sm">
                  {specs.map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-4 py-2">
                      <dt className="text-slate-500">{k}</dt>
                      <dd className="text-right font-medium text-[#162338]">{String(v)}</dd>
                    </div>
                  ))}
                </dl>
              </Accordion>
            )}
            <Accordion title="Shipping & returns">
              <p className="text-sm leading-relaxed text-slate-600">
                Orders are packed within 1–3 working days and delivered across India with tracking updates on WhatsApp.
                {hasCod ? " Cash on Delivery is available." : ""}
              </p>
              {policyLinks.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                  {policyLinks.map((l) => (
                    <Link key={l.href} href={storeHref(hostOrSlug, l.href)} className="font-medium text-[#162338] underline underline-offset-4">
                      {l.label}
                    </Link>
                  ))}
                </div>
              )}
            </Accordion>
          </div>
        </div>
      </div>

      {showRelated && related.length > 0 && (
        <section>
          <h2 className="text-xl font-extrabold tracking-tight text-[#162338]">You may also like</h2>
          <div className="mt-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {related.map((p) => (
              <Link key={p.id} href={storeHref(hostOrSlug, `/products/${p.slug}`)} className="group overflow-hidden rounded-2xl border border-stone-200 bg-white">
                <div className="aspect-square overflow-hidden bg-[#F4F3EF]">
                  {p.images[0]?.url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.images[0].url} alt={p.title} className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]" />
                  )}
                </div>
                <div className="p-3">
                  <p className="truncate text-sm font-bold text-[#162338]">{p.title}</p>
                  <p className="font-mono text-sm text-slate-600">₹{Number(p.base_price).toLocaleString("en-IN")}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}


function Accordion({ title, open, children }: { title: string; open?: boolean; children: React.ReactNode }) {
  return (
    <details className="group py-1" open={open}>
      <summary className="flex cursor-pointer list-none items-center justify-between py-3.5 text-sm font-semibold uppercase tracking-wider text-[#162338] [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronRight className="h-4 w-4 transition group-open:rotate-90" />
      </summary>
      <div className="pb-4">{children}</div>
    </details>
  );
}
