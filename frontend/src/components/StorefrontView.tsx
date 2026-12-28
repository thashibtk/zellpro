"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ChevronDown,
  Menu,
  BadgeCheck,
  Banknote,
  Check,
  Lock,
  MessageCircle,
  RotateCcw,
  Sparkles,
  Minus,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import { ArrowDown as TbDown, ArrowUp as TbUp, Copy as TbCopy, EyeOff as TbHide, Trash2 as TbTrash } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { PaymentStep, type PublicOrderState } from "@/components/storefront/PaymentStep";
import { AnnouncementBar } from "@/components/storefront/AnnouncementBar";
import { ClickRipple } from "@/components/ui/ClickRipple";
import { ProductCard, type SectionCtx, ThemeSectionView, hasThemeSection } from "@/components/storefront/ThemeSections";
import { WIDTH_CLASS, schemeColors } from "@/lib/themeStyle";
import type { ThemeConfig } from "@/types/zellpro";
import { fontFallback, googleFontHref } from "@/lib/storeFonts";
import { PageContent } from "@/components/storefront/PageContent";
import { ProductDetail } from "@/components/storefront/ProductDetail";
import { type CartLine, defaultHeaderNav, isExternalHref, loadCart, saveCart, storeHref } from "@/lib/storefront";
import type {
  CheckoutPaymentPayload,
  Order,
  Product,
  ProductVariant,
  PublicCategory,
  Store,
  StorePage,
  StorefrontPaymentMethod,
} from "@/types/zellpro";

const inr = (n: number) => `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Which storefront page is being shown. */
export type StoreView =
  | { type: "home" }
  | { type: "catalog" }
  | { type: "category"; category: PublicCategory }
  | { type: "product"; product: Product }
  | { type: "page"; page: StorePage };

/** Black or white, whichever reads better on the given background colour. */
function readableTextOn(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return "#FFFFFF";
  const n = parseInt(m[1], 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.4 ? "#162338" : "#FFFFFF";
}

type BadgeIcon = typeof Truck;

/** Pick the icon from what the badge says, not from its position. */
function trustBadgeIcon(title: string, subtitle: string): BadgeIcon {
  const t = `${title} ${subtitle}`.toLowerCase();
  if (/\bcod\b|cash on delivery|pay at your door|pay on delivery/.test(t)) return Banknote;
  if (/ship|deliver|dispatch|courier/.test(t)) return Truck;
  if (/return|exchange|refund/.test(t)) return RotateCcw;
  if (/secure|safe|checkout|payment|upi|card/.test(t)) return Lock;
  if (/authentic|genuine|original|quality|certified/.test(t)) return BadgeCheck;
  if (/support|whatsapp|help|chat|call/.test(t)) return MessageCircle;
  if (/warranty|guarantee|protect/.test(t)) return ShieldCheck;
  return Sparkles;
}

interface Confirmation {
  order_number: string;
  total_amount: string;
  payment_method: string;
  payment_status: string;
  awb_number?: string | null;
  courier_name?: string | null;
}

interface PendingPayment {
  orderNumber: string;
  phone: string;
  payment: CheckoutPaymentPayload;
  totalAmount: string;
}


export function StorefrontView({
  store,
  products,
  hostOrSlug,
  categories: storeCategories = [],
  view = { type: "home" },
}: {
  store: Store;
  products: Product[];
  hostOrSlug: string;
  categories?: PublicCategory[];
  view?: StoreView;
}) {
  // In the visual editor the page runs inside an iframe and receives the draft design live.
  const [liveTheme, setLiveTheme] = useState<ThemeConfig | null>(null);
  const [previewMode, setPreviewMode] = useState(false);
  const [previewSelected, setPreviewSelected] = useState<string | null>(null);
  useEffect(() => {
    if (typeof window === "undefined" || window.parent === window) return;
    if (new URLSearchParams(window.location.search).get("zp_preview") !== "1") return;
    setPreviewMode(true);
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      const data = e.data as { type?: string; theme?: ThemeConfig; id?: string | null; label?: string };
      if (data?.type === "zp-theme" && data.theme) setLiveTheme(data.theme);
      if (data?.type === "zp-highlight") {
        setPreviewSelected(data.id || null);
        // Outline the section being edited (attributes only, so React never overwrites them).
        document.querySelectorAll("[data-zp-selected]").forEach((el) => {
          el.removeAttribute("data-zp-selected");
          el.removeAttribute("data-zp-label");
        });
        if (data.id) {
          const el = document.querySelector(`[data-section-id="${CSS.escape(data.id)}"]`);
          el?.setAttribute("data-zp-selected", "");
          el?.setAttribute("data-zp-label", String(data.label || "Section").slice(0, 60));
        }
      }
      if (data?.type === "zp-focus" && data.id) {
        document.querySelector(`[data-section-id="${CSS.escape(data.id)}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    };
    // Click a heading or text inside the selected section to edit it in place.
    const onEditClick = (e: MouseEvent) => {
      const el = (e.target as HTMLElement | null)?.closest<HTMLElement>("[data-zp-field]");
      if (!el || el.isContentEditable) return;
      const sec = el.closest<HTMLElement>("[data-section-id]");
      if (!sec || !sec.hasAttribute("data-zp-selected")) return;
      const id = sec.getAttribute("data-section-id") || "";
      const field = el.getAttribute("data-zp-field") || "";
      const original = el.textContent || "";
      e.preventDefault();
      el.setAttribute("contenteditable", "plaintext-only");
      if (el.contentEditable !== "plaintext-only") el.setAttribute("contenteditable", "true");
      el.focus();
      const range = document.createRange();
      range.selectNodeContents(el);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
      const finish = (save: boolean) => {
        el.removeEventListener("keydown", onKey);
        el.removeEventListener("blur", onBlur);
        el.removeAttribute("contenteditable");
        const value = (el.innerText || "").replace(/\s+/g, " ").trim();
        // Put the original text back; the editor sends the new value and React renders it.
        el.textContent = original;
        if (save && value && value !== original.trim()) {
          window.parent.postMessage({ type: "zp-text", id, field, value }, window.location.origin);
        }
      };
      const onKey = (ev: KeyboardEvent) => {
        if (ev.key === "Enter" && !ev.shiftKey) {
          ev.preventDefault();
          el.blur();
        } else if (ev.key === "Escape") {
          ev.preventDefault();
          finish(false);
        }
      };
      const onBlur = () => finish(true);
      el.addEventListener("keydown", onKey);
      el.addEventListener("blur", onBlur);
    };
    // Links outside homepage sections open in the editor's preview, so the draft design stays applied.
    const onLinkClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement | null)?.closest<HTMLAnchorElement>("a[href]");
      if (!a || a.closest("[data-section-id]") || a.target === "_blank") return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      e.preventDefault();
      e.stopPropagation();
      window.parent.postMessage({ type: "zp-navigate", path: url.pathname }, window.location.origin);
    };
    document.addEventListener("click", onEditClick, true);
    document.addEventListener("click", onLinkClick, true);
    window.addEventListener("message", onMessage);
    window.parent.postMessage({ type: "zp-ready" }, window.location.origin);
    return () => {
      window.removeEventListener("message", onMessage);
      document.removeEventListener("click", onEditClick, true);
      document.removeEventListener("click", onLinkClick, true);
    };
  }, []);
  const theme = liveTheme ?? store.theme_config;
  const brandColor = theme?.brand_color || "#162338";
  const accentColor = theme?.accent_color || "#04CE78";
  const pageBg = theme?.background_color || "#FAFAF8";
  const fontName = theme?.font_family || "Plus Jakarta Sans";
  const headingFont = theme?.heading_font || fontName;
  const container = WIDTH_CLASS[theme?.page_width || "normal"] || WIDTH_CLASS.normal;
  const footerColors = schemeColors(theme, theme?.footer?.scheme || "light");
  const headerCfg = theme?.header || {};
  const centredLogo = headerCfg.layout === "logo_center";
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [shopMenuOpen, setShopMenuOpen] = useState(false);
  const buttonRadius = theme?.corner_style === "pill" ? "999px" : theme?.corner_style === "square" ? "0px" : "12px";
  const logoHeight = theme?.logo_size === "small" ? 28 : theme?.logo_size === "large" ? 52 : 40;
  const showStockDetails = theme?.show_stock_details !== false;

  const [cart, setCart] = useState<CartLine[]>([]);
  // The bag is kept in the browser so it survives moving between pages.
  const cartLoaded = useRef(false);
  useEffect(() => {
    setCart(loadCart(store.slug, products));
    cartLoaded.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.slug]);
  useEffect(() => {
    if (cartLoaded.current) saveCart(store.slug, cart);
  }, [cart, store.slug]);
  const [cartOpen, setCartOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [selectedVariantId, setSelectedVariantId] = useState<number | null>(null);
  const [quickQty, setQuickQty] = useState(1);

  // Filter / search / sort
  const [activeCategory, setActiveCategory] = useState<string>(view.type === "category" ? view.category.name : "All");
  const [searchQuery, setSearchQuery] = useState("");
  const router = useRouter();
  const hasGrid = view.type === "home" || view.type === "catalog" || view.type === "category";
  // "All products" opened from a search on another page: apply ?q=
  useEffect(() => {
    if (view.type !== "catalog") return;
    const q = new URLSearchParams(window.location.search).get("q");
    if (q) setSearchQuery(q.slice(0, 80));
  }, [view.type]);
  const [sortBy, setSortBy] = useState<"featured" | "price_asc" | "price_desc">("featured");

  // Checkout form state
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("");
  const [pincode, setPincode] = useState("");
  // Older API responses have no payment_methods: fall back to COD only.
  const paymentMethods: StorefrontPaymentMethod[] =
    store.payment_methods ??
    (store.cod_enabled
      ? [{ code: "cod", label: "Cash on Delivery", description: "Pay when your order arrives", extra_charge: store.cod_fee || "0" }]
      : []);
  const [paymentOption, setPaymentOption] = useState<StorefrontPaymentMethod["code"] | "">(paymentMethods[0]?.code || "");
  const [placing, setPlacing] = useState(false);
  const [placedOrder, setPlacedOrder] = useState<Confirmation | null>(null);
  const [pendingPayment, setPendingPayment] = useState<PendingPayment | null>(null);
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
  // Prices are before GST; the order is charged with GST, so show it here too.
  const taxTotal = cart.reduce((sum, c) => sum + (c.unitPrice * c.quantity * Number(c.product.gst_rate || 0)) / 100, 0);
  const orderValue = subtotal + taxTotal + shippingFee;
  // Why each method can't be used for this cart (COD order limits), if any.
  const methodBlockReason = (m: StorefrontPaymentMethod): string => {
    if (m.code !== "cod") return "";
    if (m.min_order_value && orderValue < Number(m.min_order_value)) return `Available on orders of ₹${m.min_order_value}+`;
    if (m.max_order_value && orderValue > Number(m.max_order_value)) return `Available up to ₹${m.max_order_value}`;
    return "";
  };
  const selectedMethod = paymentMethods.find((m) => m.code === paymentOption) || null;
  const methodFee = cart.length > 0 && selectedMethod ? Number(selectedMethod.extra_charge || 0) : 0;
  const codFee = selectedMethod?.code === "cod" ? methodFee : 0;
  const paymentFee = selectedMethod && selectedMethod.code !== "cod" ? methodFee : 0;
  const grandTotal = orderValue + methodFee;

  // If the selected method becomes unusable (e.g. cart grew past the COD limit), pick another one.
  useEffect(() => {
    if (selectedMethod && !methodBlockReason(selectedMethod)) return;
    const next = paymentMethods.find((m) => !methodBlockReason(m));
    if (next && next.code !== paymentOption) setPaymentOption(next.code);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderValue]);

  // Returning from a Cashfree redirect (netbanking etc.): confirm the payment.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const cfOrderId = params.get("cf_order_id");
    if (!cfOrderId) return;
    const orderNumber = cfOrderId.replace(/-\d+$/, "");
    params.delete("cf_order_id");
    window.history.replaceState(null, "", `${window.location.pathname}${params.toString() ? `?${params}` : ""}`);
    apiFetch<{ order: PublicOrderState }>("/api/v1/payments/storefront/verify/", {
      method: "POST",
      body: JSON.stringify({ store_slug: store.slug, order_number: orderNumber }),
    })
      .then((res) => showFinished(res.order))
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Could not confirm your payment.");
        setCartOpen(true);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function showFinished(order: PublicOrderState) {
    setPendingPayment(null);
    setPlacedOrder({
      order_number: order.order_number,
      total_amount: order.total_amount,
      payment_method: order.payment_gateway === "upi_manual" ? "UPI" : "Online",
      payment_status: order.payment_status,
    });
    setCartOpen(true);
  }
  const totalCount = cart.reduce((sum, c) => sum + c.quantity, 0);

  async function placeOrder(e: React.FormEvent) {
    e.preventDefault();
    if (cart.length === 0) return;
    setPlacing(true);
    setError("");
    try {
      const order = await apiFetch<Order & { payment: CheckoutPaymentPayload | null }>(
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
            payment_option: paymentOption,
            return_url: typeof window !== "undefined" ? window.location.href : "",
            items: cart.map((c) => ({
              product_id: c.product.id,
              variant_id: c.variant?.id ?? null,
              quantity: c.quantity,
            })),
          }),
        }
      );
      setCart([]);
      if (order.payment) {
        // Online / UPI: collect the money before the order is confirmed.
        setPendingPayment({
          orderNumber: order.order_number,
          phone: order.customer_phone,
          payment: order.payment,
          totalAmount: order.total_amount,
        });
      } else {
        setPlacedOrder({
          order_number: order.order_number,
          total_amount: order.total_amount,
          payment_method: order.payment_method,
          payment_status: order.payment_status,
          awb_number: order.awb_number,
          courier_name: order.courier_name,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to place order");
    } finally {
      setPlacing(false);
    }
  }

  function renderProductGrid(gridKey: string, gridTitle: string, showPills = true) {
    return (
              <section key={gridKey} id="catalog" className="space-y-6">
                <div className="flex flex-wrap items-end justify-between gap-4 border-b border-stone-200 pb-4">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">
                      Curated Catalog
                    </p>
                    <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-[#162338]">
                      {gridTitle}
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    {/* Category Filter Pills */}
                    <div className={`flex-wrap gap-1.5 ${showPills ? "flex" : "hidden"}`}>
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

                    return <ProductCard key={p.id} p={p} ctx={sectionCtx} c={pageColors} />;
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

  const spotlightProduct = products[0] || null;
  const enabledSections = (theme?.sections || []).filter((s) => s.enabled);
  const pageColors = schemeColors(theme, "default");
  const sectionCtx: SectionCtx = {
    theme: theme as ThemeConfig,
    store,
    products,
    categories: storeCategories,
    hostOrSlug,
    container,
    showStock: showStockDetails,
    showDiscount: theme?.show_discount_badge !== false,
    onAdd: (p, v, qty) => {
      addToCart(p, v, qty);
      setCartOpen(true);
    },
    onQuickView: openQuickView,
    whatsapp: (theme?.social_links?.whatsapp || theme?.whatsapp_float || "").replace(/[^0-9]/g, ""),
  };

  /** Each home section gets an id hook for the editor; classic sections keep a centred column. */
  function previewToolbar(id: string) {
    if (!previewMode || previewSelected !== id) return null;
    const act = (action: string) => (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      window.parent.postMessage({ type: "zp-action", id, action }, window.location.origin);
    };
    const btn = "flex h-7 w-7 items-center justify-center rounded-md text-white/90 transition hover:bg-white/15 hover:text-white";
    return (
      <div className="absolute right-3 top-3 z-30 flex items-center gap-0.5 rounded-lg bg-[#4f46e5] p-0.5 shadow-lg" data-zp-toolbar>
        <button type="button" className={btn} onClick={act("up")} title="Move up" aria-label="Move section up"><TbUp className="h-3.5 w-3.5" /></button>
        <button type="button" className={btn} onClick={act("down")} title="Move down" aria-label="Move section down"><TbDown className="h-3.5 w-3.5" /></button>
        <button type="button" className={btn} onClick={act("duplicate")} title="Duplicate" aria-label="Duplicate section"><TbCopy className="h-3.5 w-3.5" /></button>
        <button type="button" className={btn} onClick={act("hide")} title="Hide" aria-label="Hide section"><TbHide className="h-3.5 w-3.5" /></button>
        <button type="button" className={btn} onClick={act("delete")} title="Remove" aria-label="Remove section"><TbTrash className="h-3.5 w-3.5" /></button>
      </div>
    );
  }

  function wrapSection(section: (typeof enabledSections)[number], legacy: React.ReactNode) {
    const editorProps = previewMode
      ? {
          className: "zp-preview-section",
          onClickCapture: (e: React.MouseEvent) => {
            if ((e.target as HTMLElement).closest("a, button, input, select, textarea, summary, iframe")) e.preventDefault();
            window.parent.postMessage({ type: "zp-select", id: section.id }, window.location.origin);
          },
        }
      : {};
    if (hasThemeSection(section.type)) {
      return (
        <div key={section.id} data-section-id={section.id} {...editorProps}>
          {previewToolbar(section.id)}
          <ThemeSectionView section={section} ctx={sectionCtx} />
        </div>
      );
    }
    if (!legacy) return null;
    return (
      <div key={section.id} data-section-id={section.id} {...editorProps}>
        {previewToolbar(section.id)}
        <div className={`mx-auto ${container} px-5 py-8 sm:px-6 sm:py-10`}>{legacy}</div>
      </div>
    );
  }
  const headerLinks = theme?.navigation?.header?.length ? theme.navigation.header : defaultHeaderNav(storeCategories);
  const enabledPages = (theme?.pages || []).filter((p) => p.enabled);
  const footerLinks = theme?.navigation?.footer?.length
    ? theme.navigation.footer
    : enabledPages.filter((p) => p.show_in_footer).map((p) => ({ id: p.slug, label: p.title, href: `/pages/${p.slug}` }));
  const hasCod = paymentMethods.some((m) => m.code === "cod");

  return (
    <div
      className={`sf-root zp-motion min-h-screen text-[#162338] ${previewMode ? "zp-previewing" : ""}`}
      style={{
        backgroundColor: pageBg,
        fontFamily: `'${fontName}', ${fontFallback(fontName)}`,
        ["--sf-heading" as string]: `'${headingFont}', ${fontFallback(headingFont)}`,
        ["--sf-radius" as string]: buttonRadius,
      }}
    >
      <ClickRipple />
      {[fontName, headingFont].some((f) => f !== "Plus Jakarta Sans") && (
        <link rel="stylesheet" href={googleFontHref(Array.from(new Set([fontName, headingFont])))} />
      )}
      {/* Brand-coloured buttons follow the seller's chosen corner style. */}
      <style>{`.sf-root button[style*="background-color"], .sf-root a[style*="background-color"].sf-btn { border-radius: var(--sf-radius) !important; }`}</style>

      {theme?.announcement_bar && <AnnouncementBar bar={theme.announcement_bar} fallbackBg={brandColor} />}

      {/* Header */}
      <header
        className={`${headerCfg.sticky === false ? "relative" : "sticky top-0"} z-30 border-b border-stone-200/80 bg-white/95 backdrop-blur-md`}
        onMouseLeave={() => setShopMenuOpen(false)}
      >
        <div className={`mx-auto grid h-16 ${container} grid-cols-[auto_1fr_auto] items-center gap-4 px-5 sm:h-[72px] sm:px-6 ${centredLogo ? "xl:h-auto xl:grid-cols-[1fr_auto_1fr] xl:gap-y-1 xl:pb-1 xl:pt-4" : ""}`}>
          <div className={`flex items-center gap-2 ${centredLogo ? "xl:col-start-2 xl:row-start-1 xl:justify-center" : ""}`}>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className={`-ml-2 rounded-lg p-2 text-[#162338] hover:bg-stone-100 ${centredLogo ? "xl:hidden" : "lg:hidden"}`}
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link href={storeHref(hostOrSlug, "/")} className="flex shrink-0 items-center gap-3" aria-label={`${store.name} home`}>
              {store.logo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={store.logo_url} alt={store.name} style={{ height: logoHeight }} className="w-auto max-w-[180px] object-contain" />
              ) : (
                <span className="sf-heading whitespace-nowrap text-lg font-bold tracking-wide text-[#162338]">{store.name}</span>
              )}
            </Link>
          </div>

          <nav
            className={`hidden min-w-0 items-center gap-6 whitespace-nowrap text-[13px] font-medium text-slate-600 ${
              headerCfg.uppercase_menu !== false ? "uppercase tracking-wider text-xs font-semibold" : ""
            } ${centredLogo ? "xl:col-span-3 xl:row-start-2 xl:flex xl:justify-center xl:gap-8" : "justify-center lg:flex"}`}
          >
            {headerLinks.map((l) =>
              isExternalHref(l.href) ? (
                <a key={l.id} href={l.href} target="_blank" rel="noreferrer" className="py-2 transition hover:text-[#162338]">
                  {l.label}
                </a>
              ) : l.href === "/products" && storeCategories.length > 0 ? (
                <div key={l.id} className="relative" onMouseEnter={() => setShopMenuOpen(true)}>
                  <Link href={storeHref(hostOrSlug, l.href)} className="inline-flex items-center gap-1 py-2 transition hover:text-[#162338]" aria-haspopup="true" aria-expanded={shopMenuOpen}>
                    {l.label} <ChevronDown className={`h-3.5 w-3.5 transition ${shopMenuOpen ? "rotate-180" : ""}`} />
                  </Link>
                </div>
              ) : (
                <Link key={l.id} href={storeHref(hostOrSlug, l.href)} className="py-2 transition hover:text-[#162338]">
                  {l.label}
                </Link>
              )
            )}
          </nav>

          <div className={`flex items-center justify-end gap-2.5 ${centredLogo ? "col-start-3 xl:row-start-1" : ""}`}>
            <div className="relative hidden md:block">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== "Enter" || !searchQuery.trim()) return;
                  if (hasGrid) {
                    document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" });
                  } else {
                    router.push(`${storeHref(hostOrSlug, "/products")}?q=${encodeURIComponent(searchQuery.trim())}`);
                  }
                }}
                placeholder="Search…"
                aria-label="Search products"
                className="w-36 rounded-full border border-stone-200 bg-[#F7F7F4] py-1.5 pl-8 pr-3 text-xs text-[#162338] placeholder:text-slate-400 focus:border-stone-400 focus:bg-white focus:outline-none xl:w-48"
              />
            </div>
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold transition hover:opacity-95"
              style={{ backgroundColor: brandColor, color: readableTextOn(brandColor) }}
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span className="whitespace-nowrap">Bag ({totalCount})</span>
            </button>
          </div>
        </div>

        {/* Shop dropdown: every category with its photo */}
        {shopMenuOpen && storeCategories.length > 0 && (
          <div className="absolute inset-x-0 top-full hidden border-b border-stone-200 bg-white shadow-xl lg:block" onMouseLeave={() => setShopMenuOpen(false)}>
            <div className={`mx-auto grid ${container} grid-cols-4 gap-6 px-6 py-8 xl:grid-cols-5`}>
              {storeCategories.slice(0, 10).map((cat) => (
                <Link key={cat.slug} href={storeHref(hostOrSlug, `/categories/${cat.slug}`)} onClick={() => setShopMenuOpen(false)} className="group block">
                  <div className="aspect-[4/3] overflow-hidden rounded-lg bg-stone-100">
                    {cat.image_url && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={cat.image_url} alt="" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                    )}
                  </div>
                  <p className="sf-heading mt-2 text-sm font-semibold text-[#162338]">{cat.name}</p>
                  {cat.products_count != null && <p className="text-xs text-slate-400">{cat.products_count} {cat.products_count === 1 ? "product" : "products"}</p>}
                </Link>
              ))}
              <Link href={storeHref(hostOrSlug, "/products")} onClick={() => setShopMenuOpen(false)} className="flex aspect-[4/3] items-center justify-center rounded-lg border border-dashed border-stone-300 text-sm font-semibold text-[#162338] hover:bg-stone-50">
                View all products →
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Mobile menu */}
      {mobileMenuOpen && (
        <div className={`fixed inset-0 z-50 bg-black/40 ${centredLogo ? "xl:hidden" : "lg:hidden"}`} onClick={() => setMobileMenuOpen(false)}>
          <div className="h-full w-[82%] max-w-sm overflow-y-auto bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <span className="sf-heading text-lg font-bold text-[#162338]">{store.name}</span>
              <button type="button" onClick={() => setMobileMenuOpen(false)} className="rounded-lg p-2 hover:bg-stone-100" aria-label="Close menu">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="relative mt-5">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input
                placeholder="Search products"
                aria-label="Search products"
                onKeyDown={(e) => {
                  const q = (e.target as HTMLInputElement).value.trim();
                  if (e.key === "Enter" && q) {
                    setMobileMenuOpen(false);
                    router.push(`${storeHref(hostOrSlug, "/products")}?q=${encodeURIComponent(q)}`);
                  }
                }}
                className="w-full rounded-xl border border-stone-200 bg-stone-50 py-2.5 pl-9 pr-3 text-sm focus:outline-none"
              />
            </div>
            <nav className="mt-6 space-y-1">
              {headerLinks.map((l) => (
                <Link
                  key={l.id}
                  href={isExternalHref(l.href) ? l.href : storeHref(hostOrSlug, l.href)}
                  onClick={() => setMobileMenuOpen(false)}
                  className="block rounded-lg px-3 py-3 text-base font-medium text-[#162338] hover:bg-stone-50"
                >
                  {l.label}
                </Link>
              ))}
            </nav>
            {storeCategories.length > 0 && (
              <>
                <p className="mt-6 px-3 text-xs font-bold uppercase tracking-wider text-slate-400">Categories</p>
                <div className="mt-2 space-y-1">
                  {storeCategories.map((cat) => (
                    <Link key={cat.slug} href={storeHref(hostOrSlug, `/categories/${cat.slug}`)} onClick={() => setMobileMenuOpen(false)} className="block rounded-lg px-3 py-2.5 text-sm text-slate-600 hover:bg-stone-50">
                      {cat.name}
                    </Link>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Main Dynamic Sections */}
      <main className={view.type === "home" ? "" : `mx-auto ${container} space-y-16 px-5 py-10 sm:px-6`}>
        {view.type === "catalog" && renderProductGrid("all-products", "All Products")}

        {view.type === "category" && (
          <>
            <div className="overflow-hidden rounded-3xl border border-stone-200 bg-white">
              {view.category.image_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={view.category.image_url} alt="" className="h-40 w-full object-cover sm:h-56" />
              )}
              <div className="p-6 sm:p-8">
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">Collection</p>
                <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-[#162338]">{view.category.name}</h1>
                {view.category.subtitle && <p className="mt-2 max-w-2xl text-sm text-slate-600">{view.category.subtitle}</p>}
              </div>
            </div>
            {renderProductGrid(`cat-${view.category.slug}`, view.category.products_count === 1 ? "1 product" : `${view.category.products_count ?? ""} products`.trim(), false)}
          </>
        )}

        {view.type === "product" && (
          <ProductDetail
            product={view.product}
            products={products}
            categories={storeCategories}
            hostOrSlug={hostOrSlug}
            brandColor={brandColor}
            accentColor={accentColor}
            showStockDetails={showStockDetails}
            showDiscountBadge={theme?.show_discount_badge !== false}
            showRelated={theme?.show_related_products !== false}
            hasCod={hasCod}
            policyLinks={enabledPages
              .filter((p) => p.kind === "shipping" || p.kind === "returns")
              .map((p) => ({ label: p.title, href: `/pages/${p.slug}` }))}
            onAdd={(p, v, qty) => {
              addToCart(p, v, qty);
              setCartOpen(true);
            }}
          />
        )}

        {view.type === "page" && (
          <article className="mx-auto max-w-3xl rounded-3xl border border-stone-200 bg-white p-6 sm:p-10">
            <h1 className="text-3xl font-extrabold tracking-tight text-[#162338]">{view.page.title}</h1>
            {view.page.updated_at && (
              <p className="mt-1 text-xs text-slate-400">
                Last updated {new Date(view.page.updated_at).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}
              </p>
            )}
            <div className="mt-6">
              <PageContent body={view.page.body} />
            </div>
          </article>
        )}

        {view.type === "home" && enabledSections.map((section) => wrapSection(section, ((): React.ReactNode => {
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
            return renderProductGrid(section.id, String(section.props.title || "Shop All"));
          }

          if (section.type === "trust_badges") {
            const hasCod = paymentMethods.some((m) => m.code === "cod");
            const items = ((section.props.items as Array<{ title: string; subtitle: string }>) || []).filter(
              // Never promise COD when the store has switched it off.
              (item) => hasCod || !/\bcod\b|cash on delivery/i.test(`${item.title} ${item.subtitle}`)
            );
            if (items.length === 0) return null;
            const iconColor = readableTextOn(brandColor);
            const cols = items.length >= 4 ? "sm:grid-cols-2 lg:grid-cols-4" : items.length === 3 ? "sm:grid-cols-3" : items.length === 2 ? "sm:grid-cols-2" : "";
            return (
              <section
                key={section.id}
                className={`grid divide-y divide-stone-200 overflow-hidden rounded-2xl border border-stone-200 bg-white sm:divide-y-0 ${cols} ${
                  items.length > 1 ? "sm:divide-x" : ""
                }`}
              >
                {items.map((item, idx) => {
                  const Icon = trustBadgeIcon(item.title, item.subtitle);
                  return (
                    <div key={idx} className="flex items-center gap-3.5 p-5 sm:p-6">
                      <span
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                        style={{ backgroundColor: brandColor, color: iconColor }}
                      >
                        <Icon className="h-5 w-5" strokeWidth={2} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#162338]">{item.title}</p>
                        {item.subtitle && <p className="mt-0.5 text-xs text-slate-500">{item.subtitle}</p>}
                      </div>
                    </div>
                  );
                })}
              </section>
            );
          }

          return null;
        })()))}
      </main>

      {/* Editorial Store Footer */}
      <footer
        className={`${view.type === "home" ? "" : "mt-16"} border-t`}
        style={{ backgroundColor: footerColors.bg, color: footerColors.text, borderColor: footerColors.border, ["--sf-footer-muted" as string]: footerColors.muted } as React.CSSProperties}
      >
        <div className={`mx-auto grid ${container} gap-8 px-6 py-12 sm:grid-cols-2 ${footerLinks.length ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
          <div>
            <p className="text-base font-extrabold uppercase tracking-wider">{store.name}</p>
            <p className="mt-2 text-xs leading-relaxed sf-footer-muted">
              {store.tagline || "Quality essentials shipped across India with live order tracking."}
            </p>
          </div>

          <div className="text-xs">
            <p className="font-bold uppercase tracking-wider">Customer Care</p>
            <ul className="mt-3 space-y-2 sf-footer-muted">
              {store.support_phone && theme?.show_footer_address !== false && <li>Phone / WhatsApp: {store.support_phone}</li>}
              {store.support_email && theme?.show_footer_address !== false && <li>Email: {store.support_email}</li>}
              {store.pickup_city && theme?.show_footer_address !== false && (
                <li>
                  Dispatched from {store.pickup_city}, {store.pickup_state}
                </li>
              )}
            </ul>
          </div>

          {footerLinks.length > 0 && (
            <div className="text-xs">
              <p className="font-bold uppercase tracking-wider">Information</p>
              <ul className="mt-3 space-y-2 sf-footer-muted">
                {footerLinks.map((l) => (
                  <li key={l.id}>
                    {isExternalHref(l.href) ? (
                      <a href={l.href} target="_blank" rel="noreferrer" className="hover:opacity-80">{l.label}</a>
                    ) : (
                      <Link href={storeHref(hostOrSlug, l.href)} className="hover:opacity-80">{l.label}</Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="text-xs">
            <p className="font-bold uppercase tracking-wider">Orders &amp; Delivery</p>
            <div className="mt-3 space-y-2 sf-footer-muted">
              <p>
                <Link
                  href={`/sites/${encodeURIComponent(hostOrSlug)}/track`}
                  className="font-semibold  underline"
                >
                  Track your shipment
                </Link>
              </p>
              <p>{paymentMethods.some((m) => m.code === "cod") && paymentMethods.some((m) => m.code !== "cod")
                  ? "Cash on Delivery & online payment accepted"
                  : paymentMethods.some((m) => m.code === "cod")
                    ? "Cash on Delivery available"
                    : "Secure online payment"}</p>
              {theme?.social_links && (
                <div className="flex flex-wrap gap-3 pt-1">
                  {Object.entries(theme.social_links)
                    .filter(([, url]) => Boolean(url))
                    .map(([net, url]) => {
                      const label: Record<string, string> = {
                        facebook: "Facebook",
                        instagram: "Instagram",
                        whatsapp: "WhatsApp",
                        twitter: "X",
                        linkedin: "LinkedIn",
                        youtube: "YouTube",
                      };
                      const href = net === "whatsapp" ? `https://wa.me/${String(url).replace(/\D/g, "")}` : String(url);
                      if (!/^https:\/\//i.test(href) && !/^http:\/\//i.test(href)) return null;
                      return (
                        <a key={net} href={href} target="_blank" rel="noreferrer" className="font-semibold  hover:underline">
                          {label[net] || net}
                        </a>
                      );
                    })}
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="sf-footer-muted border-t py-4 text-center text-[11px]" style={{ borderColor: footerColors.border }}>
          Powered by <Link href="/" className="font-semibold  hover:underline">Zellpro by Boomspace</Link>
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

            {pendingPayment && !placedOrder ? (
              <PaymentStep
                storeSlug={store.slug}
                orderNumber={pendingPayment.orderNumber}
                customerPhone={pendingPayment.phone}
                initialPayment={pendingPayment.payment}
                brandColor={brandColor}
                onFinished={showFinished}
              />
            ) : placedOrder ? (
              <div className="mt-6 space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 text-sm">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#04CE78] text-[#0F241B]">
                  <Check className="h-5 w-5" />
                </div>
                <p className="text-lg font-extrabold text-[#162338]">
                  {placedOrder.payment_status === "verification_pending" ? "Order received!" : "Order Confirmed!"}
                </p>
                <div className="space-y-1 text-xs text-slate-700">
                  <p>
                    Order Number: <strong className="font-mono">{placedOrder.order_number}</strong>
                  </p>
                  <p>
                    {placedOrder.payment_status === "paid" ? "Total Paid" : "Total Due"}:{" "}
                    <strong className="font-mono">{inr(Number(placedOrder.total_amount))}</strong> (
                    {placedOrder.payment_method === "COD" ? "Cash on Delivery" : placedOrder.payment_method})
                  </p>
                  {placedOrder.awb_number && (
                    <p>
                      {placedOrder.courier_name || "Courier"} AWB:{" "}
                      <strong className="font-mono">{placedOrder.awb_number}</strong>
                    </p>
                  )}
                </div>
                <p className="text-xs text-emerald-800">
                  {placedOrder.payment_status === "verification_pending"
                    ? "The store will check your UPI payment and confirm your order. Updates will arrive on your WhatsApp."
                    : "Confirmation & live tracking updates will arrive on your WhatsApp."}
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
                        <p className="mt-1 font-mono font-semibold text-slate-600">{inr(Number(c.unitPrice))}</p>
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
                        <span className="font-mono">{inr(subtotal)}</span>
                      </div>
                      {taxTotal > 0 && (
                        <div className="flex justify-between text-slate-600">
                          <span>GST</span>
                          <span className="font-mono">{inr(taxTotal)}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-slate-600">
                        <span>Shipping</span>
                        <span className="font-mono">{shippingFee > 0 ? inr(shippingFee) : "Free"}</span>
                      </div>
                      {codFee > 0 && (
                        <div className="flex justify-between text-slate-600">
                          <span>COD Handling Fee</span>
                          <span className="font-mono">{inr(codFee)}</span>
                        </div>
                      )}
                      {paymentFee > 0 && (
                        <div className="flex justify-between text-slate-600">
                          <span>Payment Charge</span>
                          <span className="font-mono">{inr(paymentFee)}</span>
                        </div>
                      )}
                      <div className="flex justify-between border-t border-stone-200 pt-2 text-sm font-extrabold text-[#162338]">
                        <span>Total</span>
                        <span className="font-mono">{inr(grandTotal)}</span>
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

                    <div className="space-y-2 pt-1 text-xs">
                      <p className="font-semibold text-[#162338]">Payment</p>
                      {paymentMethods.length === 0 && (
                        <p className="text-rose-600">This store is not accepting orders right now.</p>
                      )}
                      {paymentMethods.map((m) => {
                        const blocked = methodBlockReason(m);
                        const fee = Number(m.extra_charge || 0);
                        const active = paymentOption === m.code;
                        return (
                          <button
                            key={m.code}
                            type="button"
                            disabled={Boolean(blocked)}
                            onClick={() => setPaymentOption(m.code)}
                            className={`flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-left disabled:opacity-50 ${
                              active ? "border-[#162338] bg-[#162338]/5" : "border-stone-200 bg-white"
                            }`}
                          >
                            <span className="flex items-start gap-2.5">
                              <span
                                className={`mt-0.5 h-3.5 w-3.5 shrink-0 rounded-full border-2 ${
                                  active ? "border-[#162338] bg-[#162338]" : "border-stone-300"
                                }`}
                              />
                              <span>
                                <span className="block font-semibold text-[#162338]">{m.label}</span>
                                <span className="block text-[11px] text-slate-500">{blocked || m.description}</span>
                              </span>
                            </span>
                            {fee > 0 && <span className="shrink-0 font-mono text-[11px] text-slate-500">+₹{fee}</span>}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="submit"
                      disabled={placing || !paymentOption}
                      className="w-full rounded-xl py-3 text-xs font-bold uppercase tracking-wider text-white transition hover:opacity-95"
                      style={{ backgroundColor: brandColor }}
                    >
                      {placing
                        ? "Placing order..."
                        : selectedMethod && selectedMethod.code !== "cod"
                          ? `Continue to Pay • ${inr(grandTotal)}`
                          : `Place Order • ${inr(grandTotal)}`}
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
