"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  Minus,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { Order, Product, ProductVariant, Store } from "@/types/zellpro";

interface CartLine {
  key: string;
  product: Product;
  variant: ProductVariant | null;
  unitPrice: number;
  quantity: number;
}

export function StorefrontView({
  store,
  products,
  hostOrSlug,
}: {
  store: Store;
  products: Product[];
  hostOrSlug: string;
}) {
  const theme = store.theme_config;
  const brandColor = theme?.brand_color || "#162338";
  const accentColor = theme?.accent_color || "#04CE78";
  const pageBg = theme?.background_color || "#FAFAF8";

  const [cart, setCart] = useState<CartLine[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [selectedVariantId, setSelectedVariantId] = useState<number | null>(null);
  const [quickQty, setQuickQty] = useState(1);

  // Filter / search / sort
  const [activeCategory, setActiveCategory] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"featured" | "price_asc" | "price_desc">("featured");

  // Checkout form state
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("");
  const [pincode, setPincode] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"COD" | "PREPAID">(store.cod_enabled ? "COD" : "PREPAID");
  const [placing, setPlacing] = useState(false);
  const [placedOrder, setPlacedOrder] = useState<Order | null>(null);
  const [error, setError] = useState("");

  const categories = useMemo(() => {
    const unique = Array.from(
      new Set(products.map((p) => p.category_name).filter((c): c is string => Boolean(c)))
    );
    return ["All", ...unique];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      const catOk = activeCategory === "All" || p.category_name === activeCategory;
      const qOk =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        (p.category_name || "").toLowerCase().includes(q);
      return catOk && qOk;
    });
    if (sortBy === "price_asc") {
      return [...list].sort((a, b) => Number(a.base_price) - Number(b.base_price));
    }
    if (sortBy === "price_desc") {
      return [...list].sort((a, b) => Number(b.base_price) - Number(a.base_price));
    }
    return list;
  }, [products, activeCategory, searchQuery, sortBy]);

  function openQuickView(product: Product) {
    setQuickViewProduct(product);
    setSelectedVariantId(product.variants[0]?.id ?? null);
    setQuickQty(1);
    apiFetch(`/api/v1/storefront/products/${product.id}/view/`, { method: "POST" }).catch(() => {});
  }

  function addToCart(product: Product, variant: ProductVariant | null = null, qty = 1) {
    const chosenVariant = variant || product.variants[0] || null;
    const unitPrice = chosenVariant ? Number(chosenVariant.price) : Number(product.base_price);
    const key = `${product.id}-${chosenVariant?.id ?? "base"}`;

    setCart((prev) => {
      const existing = prev.find((c) => c.key === key);
      if (existing) {
        return prev.map((c) => (c.key === key ? { ...c, quantity: c.quantity + qty } : c));
      }
      return [...prev, { key, product, variant: chosenVariant, unitPrice, quantity: qty }];
    });
    setQuickViewProduct(null);
    setCartOpen(true);
  }

  function updateCartQty(key: string, delta: number) {
    setCart((prev) =>
      prev
        .map((item) => (item.key === key ? { ...item, quantity: item.quantity + delta } : item))
        .filter((item) => item.quantity > 0)
    );
  }

  const subtotal = cart.reduce((sum, c) => sum + c.unitPrice * c.quantity, 0);
  const shippingFee = cart.length > 0 ? Number(store.flat_shipping_fee || 0) : 0;
  const codFee = cart.length > 0 && paymentMethod === "COD" ? Number(store.cod_fee || 0) : 0;
  const grandTotal = subtotal + shippingFee + codFee;
  const totalCount = cart.reduce((sum, c) => sum + c.quantity, 0);

  async function placeOrder(e: React.FormEvent) {
    e.preventDefault();
    if (cart.length === 0) return;
    setPlacing(true);
    setError("");
    try {
      const order = await apiFetch<Order>(
        `/api/v1/storefront/checkout/?slug=${encodeURIComponent(store.slug)}`,
        {
          method: "POST",
          body: JSON.stringify({
            store_slug: store.slug,
            customer_name: name,
            customer_phone: phone,
            shipping_address: address,
            shipping_city: city,
            shipping_state: stateName,
            shipping_pincode: pincode,
            payment_method: paymentMethod,
            items: cart.map((c) => ({
              product_id: c.product.id,
              variant_id: c.variant?.id ?? null,
              quantity: c.quantity,
            })),
          }),
        }
      );
      setPlacedOrder(order);
      setCart([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to place order");
    } finally {
      setPlacing(false);
    }
  }

  const spotlightProduct = products[0] || null;
  const enabledSections = (theme?.sections || []).filter((s) => s.enabled);

  return (
    <div className="min-h-screen text-[#162338]" style={{ backgroundColor: pageBg }}>
      {/* Announcement Bar */}
      {theme?.announcement_bar?.enabled && (
        <div
          className="px-4 py-2 text-center text-[11px] font-semibold uppercase tracking-[0.16em] text-white"
          style={{ backgroundColor: brandColor }}
        >
          {theme.announcement_bar.text}
        </div>
      )}

      {/* Editorial Sticky Navbar */}
      <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-6">
          <div className="flex items-center gap-3">
            {store.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={store.logo_url} alt={store.name} className="h-9 w-9 rounded-lg object-cover" />
            ) : (
              <span
                className="flex h-9 w-9 items-center justify-center rounded-lg text-sm font-extrabold uppercase text-white"
                style={{ backgroundColor: brandColor }}
              >
                {store.name.slice(0, 2)}
              </span>
            )}
            <div className="leading-none">
              <span className="block text-base font-extrabold uppercase tracking-[0.08em] text-[#162338]">
                {store.name}
              </span>
              {store.tagline && (
                <span className="mt-0.5 hidden text-[10px] font-medium text-slate-400 sm:block">
                  {store.tagline}
                </span>
              )}
            </div>
          </div>

          <nav className="hidden items-center gap-7 text-xs font-semibold uppercase tracking-wider text-slate-600 md:flex">
            <a href="#catalog" className="transition hover:text-[#162338]">
              Collection
            </a>
            <Link
              href={`/sites/${encodeURIComponent(hostOrSlug)}/track`}
              className="transition hover:text-[#162338]"
            >
              Track Order
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <div className="relative hidden sm:block">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search pieces..."
                className="w-40 rounded-lg border border-stone-200 bg-[#F7F7F4] py-1.5 pl-8 pr-2.5 text-xs text-[#162338] placeholder:text-slate-400 focus:border-stone-400 focus:bg-white focus:outline-none lg:w-52"
              />
            </div>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold text-white transition hover:opacity-95"
              style={{ backgroundColor: brandColor }}
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span>Bag ({totalCount})</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Dynamic Sections */}
      <main className="mx-auto max-w-6xl space-y-16 px-5 py-10 sm:px-6">
        {enabledSections.map((section) => {
          if (section.type === "hero_banner") {
            return (
              <section
                key={section.id}
                className="grid items-center gap-8 overflow-hidden rounded-3xl border border-stone-200/90 bg-white p-7 shadow-xs sm:p-10 lg:grid-cols-12"
              >
                <div className="lg:col-span-7">
                  <span
                    className="inline-flex items-center gap-2 rounded-full border border-stone-200 bg-[#FAFAF8] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-600"
                  >
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: accentColor }} />
                    {store.tagline || "New Collection"}
                  </span>

                  <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-[#162338] sm:text-5xl sm:leading-[1.08]">
                    {String(section.props.headline || store.name)}
                  </h1>
                  <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">
                    {String(section.props.subheadline || "")}
                  </p>

                  <div className="mt-7 flex flex-wrap items-center gap-3">
                    <a
                      href="#catalog"
                      className="inline-flex items-center gap-2 rounded-xl px-6 py-3 text-xs font-bold uppercase tracking-wider text-white transition hover:opacity-95"
                      style={{ backgroundColor: brandColor }}
                    >
                      {String(section.props.cta_text || "Shop Collection")}
                      <ArrowRight className="h-4 w-4" style={{ color: accentColor }} />
                    </a>
                    <Link
                      href={`/sites/${encodeURIComponent(hostOrSlug)}/track`}
                      className="rounded-xl border border-stone-300 bg-white px-5 py-3 text-xs font-bold uppercase tracking-wider text-[#162338] transition hover:border-stone-400"
                    >
                      Track Shipment
                    </Link>
                  </div>

                  <div className="mt-8 flex flex-wrap gap-6 border-t border-stone-100 pt-5 text-xs font-medium text-slate-500">
                    {store.cod_enabled && <span>✓ Cash on Delivery</span>}
                    <span>✓ Verified Pan-India Couriers</span>
                    <span>✓ Instant WhatsApp Updates</span>
                  </div>
                </div>

                {/* Editorial Spotlight Card */}
                <div className="lg:col-span-5">
                  {spotlightProduct ? (
                    <div className="group overflow-hidden rounded-2xl border border-stone-200 bg-[#F4F3EF]">
                      <button
                        type="button"
                        onClick={() => openQuickView(spotlightProduct)}
                        className="block w-full text-left"
                      >
                        <div className="relative aspect-[4/4] w-full overflow-hidden">
                          {spotlightProduct.images[0]?.url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={spotlightProduct.images[0].url}
                              alt={spotlightProduct.title}
                              className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]"
                            />
                          ) : (
                            <div className="flex h-full items-center justify-center text-xs text-slate-400">
                              Featured Piece
                            </div>
                          )}
                          <span className="absolute left-3 top-3 rounded-md bg-white/95 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#162338] shadow-2xs">
                            Featured Drop
                          </span>
                        </div>
                        <div className="flex items-center justify-between bg-white px-4 py-3.5">
                          <div>
                            <p className="text-xs font-bold text-[#162338]">{spotlightProduct.title}</p>
                            <p className="mt-0.5 font-mono text-xs font-semibold text-slate-500">
                              ₹{spotlightProduct.base_price}
                            </p>
                          </div>
                          <span
                            className="rounded-lg px-3 py-1.5 text-[11px] font-bold text-white"
                            style={{ backgroundColor: brandColor }}
                          >
                            Quick View
                          </span>
                        </div>
                      </button>
                    </div>
                  ) : (
                    <div className="flex aspect-square items-center justify-center rounded-2xl border border-dashed border-stone-300 bg-[#F7F7F4] text-xs text-slate-400">
                      Featured products appear here
                    </div>
                  )}
                </div>
              </section>
            );
          }

          if (section.type === "product_grid") {
            return (
              <section key={section.id} id="catalog" className="space-y-6">
                <div className="flex flex-wrap items-end justify-between gap-4 border-b border-stone-200 pb-4">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">
                      Curated Catalog
                    </p>
                    <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-[#162338]">
                      {String(section.props.title || "Shop All")}
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    {/* Category Filter Pills */}
                    <div className="flex flex-wrap gap-1.5">
                      {categories.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setActiveCategory(cat)}
                          className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                            activeCategory === cat
                              ? "text-white"
                              : "border border-stone-200 bg-white text-slate-600 hover:border-stone-300"
                          }`}
                          style={activeCategory === cat ? { backgroundColor: brandColor } : undefined}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>

                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as "featured" | "price_asc" | "price_desc")}
                      className="rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#162338]"
                    >
                      <option value="featured">Featured</option>
                      <option value="price_asc">Price: Low to High</option>
                      <option value="price_desc">Price: High to Low</option>
                    </select>
                  </div>
                </div>

                {/* Product Cards Grid */}
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredProducts.map((p) => {
                    const price = Number(p.base_price);
                    const compare = p.compare_at_price ? Number(p.compare_at_price) : 0;
                    const discountPct = compare > price ? Math.round(((compare - price) / compare) * 100) : 0;

                    return (
                      <article
                        key={p.id}
                        className="group flex flex-col overflow-hidden rounded-2xl border border-stone-200/90 bg-white transition hover:border-stone-300 hover:shadow-md"
                      >
                        <button
                          type="button"
                          onClick={() => openQuickView(p)}
                          className="relative aspect-[4/4] w-full overflow-hidden bg-[#F4F3EF] text-left"
                        >
                          {p.images[0]?.url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={p.images[0].url}
                              alt={p.title}
                              className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]"
                            />
                          ) : (
                            <div className="flex h-full items-center justify-center text-xs text-slate-400">
                              No Image
                            </div>
                          )}

                          {discountPct > 0 && theme?.show_discount_badge !== false && (
                            <span
                              className="absolute left-3 top-3 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white"
                              style={{ backgroundColor: brandColor }}
                            >
                              Save {discountPct}%
                            </span>
                          )}

                          {p.variants.length > 0 && (
                            <span className="absolute bottom-3 left-3 rounded-md bg-white/90 px-2 py-0.5 text-[10px] font-semibold text-[#162338] backdrop-blur">
                              {p.variants.length} options
                            </span>
                          )}
                        </button>

                        <div className="flex flex-1 flex-col p-5">
                          <div className="flex items-center justify-between text-[11px] font-medium text-slate-400">
                            <span>{p.category_name || "Collection"}</span>
                            <span>{p.stock_qty > 0 ? "In Stock" : "Sold Out"}</span>
                          </div>

                          <button
                            type="button"
                            onClick={() => openQuickView(p)}
                            className="mt-1.5 text-left text-base font-bold text-[#162338] hover:underline"
                          >
                            {p.title}
                          </button>

                          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-500">
                            {p.description}
                          </p>

                          <div className="mt-auto flex items-center justify-between pt-5">
                            <div className="flex items-baseline gap-2">
                              <span className="font-mono text-lg font-bold text-[#162338]">
                                ₹{p.base_price}
                              </span>
                              {compare > price && (
                                <span className="font-mono text-xs text-slate-400 line-through">
                                  ₹{p.compare_at_price}
                                </span>
                              )}
                            </div>

                            <button
                              type="button"
                              disabled={p.stock_qty <= 0}
                              onClick={() => (p.variants.length > 0 ? openQuickView(p) : addToCart(p))}
                              className="rounded-xl px-4 py-2 text-xs font-bold text-white transition hover:opacity-90 disabled:opacity-40"
                              style={{ backgroundColor: brandColor }}
                            >
                              {p.variants.length > 0 ? "Select Option" : "Add to Bag"}
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                  {filteredProducts.length === 0 && (
                    <div className="col-span-full rounded-2xl border border-dashed border-stone-300 bg-white py-14 text-center text-sm text-slate-500">
                      No products matched your filter.
                    </div>
                  )}
                </div>
              </section>
            );
          }

          if (section.type === "trust_badges") {
            const items = (section.props.items as Array<{ title: string; subtitle: string }>) || [];
            return (
              <section
                key={section.id}
                className="grid divide-y divide-stone-200 overflow-hidden rounded-2xl border border-stone-200 bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0"
              >
                {items.map((item, idx) => (
                  <div key={idx} className="flex items-start gap-3.5 p-6">
                    <span
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white"
                      style={{ backgroundColor: brandColor }}
                    >
                      {idx === 0 ? (
                        <Truck className="h-4 w-4" style={{ color: accentColor }} />
                      ) : (
                        <ShieldCheck className="h-4 w-4" style={{ color: accentColor }} />
                      )}
                    </span>
                    <div>
                      <p className="text-sm font-bold text-[#162338]">{item.title}</p>
                      <p className="mt-0.5 text-xs text-slate-500">{item.subtitle}</p>
                    </div>
                  </div>
                ))}
              </section>
            );
          }

          return null;
        })}
      </main>

      {/* Editorial Store Footer */}
      <footer className="mt-16 border-t border-stone-200 bg-white">
        <div className="mx-auto grid max-w-6xl gap-8 px-6 py-12 sm:grid-cols-3">
          <div>
            <p className="text-base font-extrabold uppercase tracking-wider text-[#162338]">{store.name}</p>
            <p className="mt-2 text-xs leading-relaxed text-slate-500">
              {store.tagline || "Quality essentials shipped across India with live order tracking."}
            </p>
          </div>

          <div className="text-xs">
            <p className="font-bold uppercase tracking-wider text-[#162338]">Customer Care</p>
            <ul className="mt-3 space-y-2 text-slate-500">
              {store.support_phone && <li>Phone / WhatsApp: {store.support_phone}</li>}
              {store.support_email && <li>Email: {store.support_email}</li>}
              {store.pickup_city && (
                <li>
                  Dispatched from {store.pickup_city}, {store.pickup_state}
                </li>
              )}
            </ul>
          </div>

          <div className="text-xs">
            <p className="font-bold uppercase tracking-wider text-[#162338]">Orders &amp; Delivery</p>
            <div className="mt-3 space-y-2 text-slate-500">
              <p>
                <Link
                  href={`/sites/${encodeURIComponent(hostOrSlug)}/track`}
                  className="font-semibold text-[#162338] underline"
                >
                  Track your shipment
                </Link>
              </p>
              <p>{store.cod_enabled ? "Cash on Delivery & Prepaid accepted" : "Prepaid checkout enabled"}</p>
              {theme?.social_links && (
                <div className="flex flex-wrap gap-3 pt-1">
                  {Object.entries(theme.social_links)
                    .filter(([, url]) => Boolean(url))
                    .map(([net, url]) => (
                      <a
                        key={net}
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        className="capitalize font-semibold text-[#162338] hover:underline"
                      >
                        {net}
                      </a>
                    ))}
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="border-t border-stone-100 py-4 text-center text-[11px] text-slate-400">
          Powered by <Link href="/" className="font-semibold text-[#162338] hover:underline">Zellpro by Boomspace</Link>
        </div>
      </footer>

      {theme?.whatsapp_float && (
        <a
          href={`https://wa.me/${theme.whatsapp_float.replace(/\D/g, "")}`}
          target="_blank"
          rel="noreferrer"
          className="fixed bottom-5 right-5 z-40 rounded-full bg-[#04CE78] px-4 py-2.5 text-xs font-bold text-[#0F241B] shadow-lg transition hover:scale-105"
        >
          Chat on WhatsApp
        </a>
      )}

      {/* Product Quick View Modal */}
      {quickViewProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="relative grid w-full max-w-2xl overflow-hidden rounded-3xl bg-white shadow-2xl sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setQuickViewProduct(null)}
              className="absolute right-4 top-4 z-10 rounded-full bg-white/90 p-1.5 text-slate-700 shadow-xs hover:bg-white"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="aspect-square bg-[#F4F3EF]">
              {quickViewProduct.images[0]?.url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={quickViewProduct.images[0].url}
                  alt={quickViewProduct.title}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-slate-400">No Image</div>
              )}
            </div>

            <div className="flex flex-col p-6">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {quickViewProduct.category_name || "Collection"}
              </span>
              <h3 className="mt-1 text-xl font-extrabold text-[#162338]">{quickViewProduct.title}</h3>
              <p className="mt-2 font-mono text-xl font-bold text-[#162338]">
                ₹
                {quickViewProduct.variants.find((v) => v.id === selectedVariantId)?.price ||
                  quickViewProduct.base_price}
              </p>
              <p className="mt-3 text-xs leading-relaxed text-slate-600">{quickViewProduct.description}</p>

              {quickViewProduct.variants.length > 0 && (
                <div className="mt-5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Select Option</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {quickViewProduct.variants.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setSelectedVariantId(v.id)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                          selectedVariantId === v.id
                            ? "border-[#162338] bg-[#162338] text-white"
                            : "border-stone-200 bg-white text-[#162338] hover:border-stone-400"
                        }`}
                      >
                        {v.title}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-auto flex items-center gap-3 pt-6">
                <div className="inline-flex items-center rounded-xl border border-stone-200">
                  <button
                    type="button"
                    onClick={() => setQuickQty((q) => Math.max(1, q - 1))}
                    className="p-2.5 text-slate-600 hover:text-[#162338]"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="px-3 font-mono text-xs font-bold">{quickQty}</span>
                  <button
                    type="button"
                    onClick={() => setQuickQty((q) => q + 1)}
                    className="p-2.5 text-slate-600 hover:text-[#162338]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const chosen =
                      quickViewProduct.variants.find((v) => v.id === selectedVariantId) || null;
                    addToCart(quickViewProduct, chosen, quickQty);
                  }}
                  className="flex-1 rounded-xl py-3 text-xs font-bold uppercase tracking-wider text-white transition hover:opacity-95"
                  style={{ backgroundColor: brandColor }}
                >
                  Add to Bag
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Slide-Over Bag & Checkout Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs">
          <div className="flex h-full w-full max-w-md flex-col overflow-y-auto bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-stone-200 pb-4">
              <div>
                <h3 className="text-lg font-extrabold text-[#162338]">Your Shopping Bag</h3>
                <p className="text-xs text-slate-500">{totalCount} item(s) selected</p>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {placedOrder ? (
              <div className="mt-6 space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 text-sm">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#04CE78] text-[#0F241B]">
                  <Check className="h-5 w-5" />
                </div>
                <p className="text-lg font-extrabold text-[#162338]">Order Confirmed!</p>
                <div className="space-y-1 text-xs text-slate-700">
                  <p>
                    Order Number: <strong className="font-mono">{placedOrder.order_number}</strong>
                  </p>
                  <p>
                    Total Paid / Due: <strong className="font-mono">₹{placedOrder.total_amount}</strong> (
                    {placedOrder.payment_method})
                  </p>
                  {placedOrder.awb_number && (
                    <p>
                      {placedOrder.courier_name || "Courier"} AWB:{" "}
                      <strong className="font-mono">{placedOrder.awb_number}</strong>
                    </p>
                  )}
                </div>
                <p className="text-xs text-emerald-800">
                  Confirmation &amp; live tracking updates will arrive on your WhatsApp.
                </p>
                <div className="flex gap-2 pt-2">
                  <Link
                    href={`/sites/${encodeURIComponent(hostOrSlug)}/track`}
                    className="rounded-lg bg-[#162338] px-4 py-2 text-xs font-bold text-white"
                  >
                    Track Order
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setPlacedOrder(null);
                      setCartOpen(false);
                    }}
                    className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-[#162338]"
                  >
                    Continue Shopping
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="mt-4 space-y-3">
                  {cart.map((c) => (
                    <div
                      key={c.key}
                      className="flex items-center justify-between gap-3 rounded-xl border border-stone-100 bg-[#FAFAF8] p-3 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-bold text-[#162338]">{c.product.title}</p>
                        {c.variant && <p className="text-[11px] text-slate-500">{c.variant.title}</p>}
                        <p className="mt-1 font-mono font-semibold text-slate-600">₹{c.unitPrice}</p>
                      </div>

                      <div className="flex items-center gap-2">
                        <div className="inline-flex items-center rounded-lg border border-stone-200 bg-white">
                          <button
                            type="button"
                            onClick={() => updateCartQty(c.key, -1)}
                            className="p-1.5 text-slate-600"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="px-2 font-mono text-xs font-bold">{c.quantity}</span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(c.key, 1)}
                            className="p-1.5 text-slate-600"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => updateCartQty(c.key, -c.quantity)}
                          className="p-1 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                  {cart.length === 0 && (
                    <div className="py-12 text-center text-sm text-slate-400">Your shopping bag is empty.</div>
                  )}
                </div>

                {cart.length > 0 && (
                  <form onSubmit={placeOrder} className="mt-6 space-y-3 border-t border-stone-200 pt-5">
                    <div className="space-y-1.5 rounded-xl bg-[#F7F7F4] p-3.5 text-xs">
                      <div className="flex justify-between text-slate-600">
                        <span>Subtotal</span>
                        <span className="font-mono">₹{subtotal.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-slate-600">
                        <span>Shipping</span>
                        <span className="font-mono">{shippingFee > 0 ? `₹${shippingFee.toFixed(2)}` : "Free"}</span>
                      </div>
                      {codFee > 0 && (
                        <div className="flex justify-between text-slate-600">
                          <span>COD Handling Fee</span>
                          <span className="font-mono">₹{codFee.toFixed(2)}</span>
                        </div>
                      )}
                      <div className="flex justify-between border-t border-stone-200 pt-2 text-sm font-extrabold text-[#162338]">
                        <span>Total</span>
                        <span className="font-mono">₹{grandTotal.toFixed(2)}</span>
                      </div>
                    </div>

                    {error && <p className="text-xs font-medium text-rose-600">{error}</p>}

                    <input
                      required
                      placeholder="Full Name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full rounded-lg border border-stone-300 px-3 py-2 text-xs focus:border-[#162338] focus:outline-none"
                    />
                    <input
                      required
                      placeholder="WhatsApp / Mobile Number"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full rounded-lg border border-stone-300 px-3 py-2 text-xs focus:border-[#162338] focus:outline-none"
                    />
                    <textarea
                      required
                      placeholder="House / Street / Landmark"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      rows={2}
                      className="w-full rounded-lg border border-stone-300 px-3 py-2 text-xs focus:border-[#162338] focus:outline-none"
                    />
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        required
                        placeholder="City"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        className="rounded-lg border border-stone-300 px-2.5 py-2 text-xs"
                      />
                      <input
                        required
                        placeholder="State"
                        value={stateName}
                        onChange={(e) => setStateName(e.target.value)}
                        className="rounded-lg border border-stone-300 px-2.5 py-2 text-xs"
                      />
                      <input
                        required
                        placeholder="Pincode"
                        value={pincode}
                        onChange={(e) => setPincode(e.target.value)}
                        className="rounded-lg border border-stone-300 px-2.5 py-2 text-xs"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
                      {store.cod_enabled && (
                        <button
                          type="button"
                          onClick={() => setPaymentMethod("COD")}
                          className={`rounded-lg border py-2 font-semibold ${
                            paymentMethod === "COD"
                              ? "border-[#162338] bg-[#162338] text-white"
                              : "border-stone-200 bg-white text-slate-600"
                          }`}
                        >
                          Cash on Delivery
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setPaymentMethod("PREPAID")}
                        className={`rounded-lg border py-2 font-semibold ${
                          paymentMethod === "PREPAID"
                            ? "border-[#162338] bg-[#162338] text-white"
                            : "border-stone-200 bg-white text-slate-600"
                        }`}
                      >
                        Prepaid Online
                      </button>
                    </div>

                    <button
                      type="submit"
                      disabled={placing}
                      className="w-full rounded-xl py-3 text-xs font-bold uppercase tracking-wider text-white transition hover:opacity-95"
                      style={{ backgroundColor: brandColor }}
                    >
                      {placing ? "Confirming Order..." : `Complete Order • ₹${grandTotal.toFixed(0)}`}
                    </button>
                  </form>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
