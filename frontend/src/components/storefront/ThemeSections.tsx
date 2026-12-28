"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Award,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Gift,
  Heart,
  IndianRupee,
  Leaf,
  MapPin,
  MessageCircle,
  Package,
  Pause,
  Play,
  Quote,
  RefreshCw,
  ShieldCheck,
  Smile,
  Sparkles,
  Star,
  Truck,
} from "lucide-react";
import { storeHref } from "@/lib/storefront";
import { PADDING_CLASS, type SchemeColors, imageFocus, safeImageUrl, schemeColors, videoFileUrl, youtubeEmbed } from "@/lib/themeStyle";
import type { Product, ProductVariant, PublicCategory, Store, ThemeConfig, ThemeSection } from "@/types/zellpro";

export interface SectionCtx {
  theme: ThemeConfig;
  store: Store;
  products: Product[];
  categories: PublicCategory[];
  hostOrSlug: string;
  container: string; // e.g. "max-w-6xl"
  showStock: boolean;
  showDiscount: boolean;
  onAdd: (p: Product, v: ProductVariant | null, qty: number) => void;
  onQuickView: (p: Product) => void;
  whatsapp: string;
}

type P = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));
const num = (v: unknown, d: number) => (Number.isFinite(Number(v)) ? Number(v) : d);
const list = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

const ICONS: Record<string, typeof Star> = {
  star: Star,
  sparkles: Sparkles,
  leaf: Leaf,
  heart: Heart,
  gift: Gift,
  truck: Truck,
  shield: ShieldCheck,
  award: Award,
  package: Package,
  "map-pin": MapPin,
  clock: Clock,
  smile: Smile,
  rupee: IndianRupee,
  refresh: RefreshCw,
};

/* ------------------------------------------------------------------ */
/* Shared bits                                                         */
/* ------------------------------------------------------------------ */

function Shell({
  section,
  ctx,
  children,
  full,
  className = "",
}: {
  section: ThemeSection;
  ctx: SectionCtx;
  children: (c: SchemeColors) => React.ReactNode;
  full?: boolean;
  className?: string;
}) {
  const c = schemeColors(ctx.theme, str(section.props.scheme) || "default");
  const pad = PADDING_CLASS[str(section.props.padding) || "md"] || PADDING_CLASS.md;
  return (
    <section style={{ backgroundColor: c.bg, color: c.text }} className={`${full ? "" : pad} ${className}`}>
      {full ? children(c) : <div className={`mx-auto ${ctx.container} px-5 sm:px-6`}>{children(c)}</div>}
    </section>
  );
}

export function SectionHeading({ title, subtitle, c, align = "center", action }: { title?: string; subtitle?: string; c: SchemeColors; align?: "center" | "left"; action?: React.ReactNode }) {
  if (!title && !subtitle) return null;
  return (
    <div className={`mb-8 flex gap-4 sm:mb-10 ${align === "center" ? "flex-col items-center text-center" : "flex-wrap items-end justify-between"}`}>
      <div>
        {title && <h2 data-zp-field="title" className="sf-heading text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">{title}</h2>}
        {subtitle && <p data-zp-field="subtitle" className="mt-2 max-w-2xl text-sm sm:text-base" style={{ color: c.muted }}>{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

function ButtonLink({ href, label, c, hostOrSlug, ghost }: { href: string; label: string; c: SchemeColors; hostOrSlug: string; ghost?: boolean }) {
  if (!label) return null;
  const target = storeHref(hostOrSlug, href || "/products");
  const external = /^https?:\/\//i.test(target);
  const style = ghost
    ? { border: `1.5px solid ${c.text}`, color: c.text }
    : { backgroundColor: c.buttonBg, color: c.buttonText };
  const cls = "sf-btn inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold tracking-wide transition hover:opacity-90";
  return external ? (
    <a href={target} target="_blank" rel="noreferrer" className={cls} style={{ ...style, borderRadius: "var(--sf-radius)" }}>
      {label} <ArrowRight className="h-4 w-4" />
    </a>
  ) : (
    <Link href={target} className={cls} style={{ ...style, borderRadius: "var(--sf-radius)" }}>
      {label} <ArrowRight className="h-4 w-4" />
    </Link>
  );
}

function Placeholder({ c, label }: { c: SchemeColors; label?: string }) {
  return (
    <div
      className="flex h-full w-full items-center justify-center text-xs tracking-wide"
      style={{ background: `linear-gradient(135deg, ${c.cardBg}, ${c.border})`, color: c.muted }}
    >
      {label || "Add an image"}
    </div>
  );
}

const RATIO: Record<string, string> = { square: "aspect-square", portrait: "aspect-[4/5]", landscape: "aspect-[4/3]" };

/** Product card used by every product list; follows the theme's card settings. */
export function ProductCard({ p, ctx, c }: { p: Product; ctx: SectionCtx; c: SchemeColors }) {
  const card = ctx.theme.product_card || {};
  const minimal = card.style === "minimal";
  const center = card.text_align === "center";
  const price = Number(p.base_price);
  const compare = p.compare_at_price ? Number(p.compare_at_price) : 0;
  const discount = compare > price ? Math.round(((compare - price) / compare) * 100) : 0;
  const href = storeHref(ctx.hostOrSlug, `/products/${p.slug}`);
  const soldOut = p.stock_qty <= 0;
  return (
    <article
      className={`group flex flex-col overflow-hidden ${minimal ? "" : "border shadow-[0_1px_0_rgba(0,0,0,0.02)]"}`}
      style={{ borderColor: c.border, backgroundColor: minimal ? "transparent" : c.cardBg, borderRadius: minimal ? 0 : "calc(var(--sf-radius) * 1.2)" }}
    >
      <Link href={href} className={`relative block overflow-hidden ${RATIO[card.image_ratio || "square"]}`} style={{ backgroundColor: c.border, borderRadius: minimal ? "calc(var(--sf-radius) * 0.6)" : 0 }}>
        {p.images[0]?.url ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.images[0].url} alt={p.title} loading="lazy" className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-[1.05]" />
            {p.images[1]?.url && (
              // Second photo fades in on hover, like premium themes
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.images[1].url} alt="" aria-hidden loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-0 transition duration-700 group-hover:opacity-100" />
            )}
          </>
        ) : (
          <Placeholder c={c} label="No image" />
        )}
        {discount > 0 && ctx.showDiscount && (
          <span className="absolute left-3 top-3 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider" style={{ backgroundColor: c.buttonBg, color: c.buttonText, borderRadius: "var(--sf-radius)" }}>
            −{discount}%
          </span>
        )}
        {soldOut && <span className="absolute right-3 top-3 bg-white/90 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-700">Sold out</span>}
        {card.show_quick_add !== false && !soldOut && (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              if (p.variants.length > 0) ctx.onQuickView(p);
              else ctx.onAdd(p, null, 1);
            }}
            className="absolute inset-x-3 bottom-3 translate-y-3 py-2.5 text-xs font-bold uppercase tracking-wider opacity-0 transition duration-300 group-hover:translate-y-0 group-hover:opacity-100 max-sm:translate-y-0 max-sm:opacity-100"
            style={{ backgroundColor: c.buttonBg, color: c.buttonText, borderRadius: "var(--sf-radius)" }}
          >
            {p.variants.length > 0 ? "Choose options" : "Quick add"}
          </button>
        )}
      </Link>
      <div className={`flex flex-1 flex-col ${minimal ? "pt-3" : "p-4"} ${center ? "items-center text-center" : ""}`}>
        <Link href={href} className="sf-heading text-[15px] font-semibold leading-snug hover:underline">
          {p.title}
        </Link>
        <div className={`mt-1 flex items-baseline gap-2 ${center ? "justify-center" : ""}`}>
          <span className="text-sm font-semibold" style={{ color: ctx.theme.accent_color && !minimal ? ctx.theme.accent_color : c.text }}>
            {p.variants.length > 1 ? "From " : ""}₹{price.toLocaleString("en-IN")}
          </span>
          {compare > price && <span className="text-xs line-through" style={{ color: c.muted }}>₹{compare.toLocaleString("en-IN")}</span>}
        </div>
        {ctx.showStock && p.stock_qty > 0 && p.stock_qty <= 5 && <p className="mt-1 text-xs font-medium text-amber-600">Only {p.stock_qty} left</p>}
      </div>
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* Banners                                                             */
/* ------------------------------------------------------------------ */

const HEIGHTS: Record<string, string> = {
  sm: "min-h-[300px] sm:min-h-[360px]",
  md: "min-h-[400px] sm:min-h-[500px]",
  lg: "min-h-[480px] sm:min-h-[620px]",
  full: "min-h-[560px] sm:min-h-[calc(100vh-110px)]",
};
const ALIGN_CLASS: Record<string, string> = {
  left: "items-start text-left",
  center: "items-center text-center mx-auto",
  right: "items-end text-right ml-auto",
};

/** Muted looping background video. Shows only the poster photo for visitors who prefer reduced motion. */
function BackgroundVideo({ src, poster, position, className = "" }: { src: string; poster?: string; position?: string; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [still, setStill] = useState(false);
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setStill(true);
      return;
    }
    const v = ref.current;
    if (v) v.play().catch(() => undefined);
  }, [src]);
  if (still && poster) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={poster} alt="" style={{ objectPosition: position }} className={`absolute inset-0 h-full w-full object-cover ${className}`} />;
  }
  return (
    <video
      ref={ref}
      src={src}
      poster={poster || undefined}
      autoPlay={!still}
      muted
      loop
      playsInline
      preload="metadata"
      aria-hidden="true"
      style={{ objectPosition: position }}
      className={`absolute inset-0 h-full w-full object-cover ${className}`}
    />
  );
}

interface Slide {
  video_url?: string;
  image_url?: string;
  heading?: string;
  subheading?: string;
  cta_text?: string;
  cta_href?: string;
  align?: string;
}

function BannerSlide({ slide, ctx, c, height, overlay, active, fieldPrefix = "" }: { slide: Slide; ctx: SectionCtx; c: SchemeColors; height: string; overlay: number; active: boolean; fieldPrefix?: string }) {
  const { src: img, position: imgPos } = imageFocus(slide.image_url);
  const video = videoFileUrl(slide.video_url);
  const hasMedia = Boolean(img || video);
  const align = slide.align || "left";
  return (
    <div className={`relative flex w-full items-center overflow-hidden ${HEIGHTS[height] || HEIGHTS.lg}`}>
      {video ? (
        <BackgroundVideo src={video} poster={img} position={imgPos} />
      ) : img ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={img} alt="" style={{ objectPosition: imgPos }} className={`absolute inset-0 h-full w-full object-cover transition-transform duration-[6000ms] ease-out ${active ? "scale-105" : "scale-100"}`} />
      ) : (
        <div className="absolute inset-0" style={{ background: `radial-gradient(120% 120% at 20% 10%, ${ctx.theme.brand_color}55, transparent 60%), linear-gradient(135deg, ${c.bg}, ${ctx.theme.palette?.dark || "#1a1a1a"})` }} />
      )}
      <div className="absolute inset-0" style={{ backgroundColor: `rgba(0,0,0,${hasMedia ? overlay / 100 : 0})` }} />
      <div className={`relative mx-auto w-full ${ctx.container} px-5 sm:px-6`}>
        <div className={`flex max-w-xl flex-col gap-4 ${ALIGN_CLASS[align] || ALIGN_CLASS.left} ${active ? "sf-slide-in" : ""}`} style={{ color: hasMedia ? "#FFFFFF" : c.text }}>
          {slide.heading && <h2 data-zp-field={`${fieldPrefix}heading`} className="sf-heading text-4xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">{slide.heading}</h2>}
          {slide.subheading && <p data-zp-field={`${fieldPrefix}subheading`} className="text-base opacity-90 sm:text-lg">{slide.subheading}</p>}
          {slide.cta_text && (
            <div className="mt-2">
              <ButtonLink href={slide.cta_href || "/products"} label={slide.cta_text} c={c} hostOrSlug={ctx.hostOrSlug} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Slideshow({ section, ctx }: { section: ThemeSection; ctx: SectionCtx }) {
  const props = section.props as P;
  const slides = list<Slide>(props.slides);
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const autoplay = num(props.autoplay, 6);
  useEffect(() => {
    if (slides.length < 2 || !autoplay || paused) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => setI((n) => (n + 1) % slides.length), autoplay * 1000);
    return () => window.clearInterval(t);
  }, [slides.length, autoplay, paused]);
  if (slides.length === 0) return null;
  const go = (d: number) => setI((n) => (n + d + slides.length) % slides.length);
  return (
    <Shell section={section} ctx={ctx} full>
      {(c) => (
        <div className="relative" aria-roledescription="carousel">
          <div className="relative">
            {slides.map((s, idx) => (
              <div
                key={idx}
                className={`transition-opacity duration-700 ${idx === i ? "relative opacity-100" : "pointer-events-none absolute inset-0 opacity-0"}`}
                aria-hidden={idx !== i}
              >
                <BannerSlide slide={s} ctx={ctx} c={c} height={str(props.height) || "lg"} overlay={num(props.overlay, 30)} active={idx === i} fieldPrefix={`slides.${idx}.`} />
              </div>
            ))}
          </div>
          {slides.length > 1 && (
            <div className="absolute inset-x-0 bottom-5 flex items-center justify-center gap-3">
              <button type="button" onClick={() => go(-1)} className="rounded-full bg-white/85 p-2 text-[#111] shadow backdrop-blur hover:bg-white" aria-label="Previous slide">
                <ChevronLeft className="h-4 w-4" />
              </button>
              {slides.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setI(idx)}
                  className={`h-2 rounded-full transition-all ${idx === i ? "w-7 bg-white" : "w-2 bg-white/60"}`}
                  aria-label={`Go to slide ${idx + 1}`}
                />
              ))}
              <button type="button" onClick={() => go(1)} className="rounded-full bg-white/85 p-2 text-[#111] shadow backdrop-blur hover:bg-white" aria-label="Next slide">
                <ChevronRight className="h-4 w-4" />
              </button>
              {autoplay > 0 && (
                <button type="button" onClick={() => setPaused((v) => !v)} className="rounded-full bg-white/85 p-2 text-[#111] shadow backdrop-blur hover:bg-white" aria-label={paused ? "Play slideshow" : "Pause slideshow"}>
                  {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </Shell>
  );
}

function ImageBanner({ section, ctx }: { section: ThemeSection; ctx: SectionCtx }) {
  const p = section.props as P;
  return (
    <Shell section={section} ctx={ctx} full>
      {(c) => (
        <BannerSlide
          slide={{ video_url: str(p.video_url), image_url: str(p.image_url), heading: str(p.heading), subheading: str(p.subheading), cta_text: str(p.cta_text), cta_href: str(p.cta_href), align: str(p.align) }}
          ctx={ctx}
          c={c}
          height={str(p.height) || "lg"}
          overlay={num(p.overlay, 30)}
          active
        />
      )}
    </Shell>
  );
}

/* ------------------------------------------------------------------ */
/* Products                                                            */
/* ------------------------------------------------------------------ */

const COLS: Record<string, string> = { "2": "lg:grid-cols-2", "3": "lg:grid-cols-3", "4": "lg:grid-cols-4" };

function FeaturedCollection({ section, ctx }: { section: ThemeSection; ctx: SectionCtx }) {
  const p = section.props as P;
  const slug = str(p.category_slug);
  const cat = ctx.categories.find((x) => x.slug === slug);
  const items = (cat ? ctx.products.filter((x) => x.category === cat.id) : ctx.products).slice(0, num(p.limit, 4));
  if (items.length === 0) return null;
  const viewAll = cat ? `/categories/${cat.slug}` : "/products";
  return (
    <Shell section={section} ctx={ctx}>
      {(c) => (
        <>
          <SectionHeading title={str(p.title) || cat?.name} subtitle={str(p.subtitle)} c={c} />
          <div className={`grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 ${COLS[str(p.columns) || "4"] || COLS["4"]}`}>
            {items.map((prod) => (
              <ProductCard key={prod.id} p={prod} ctx={ctx} c={c} />
            ))}
          </div>
          {p.show_view_all !== false && (
            <div className="mt-10 flex justify-center">
              <ButtonLink href={viewAll} label="View all" c={c} hostOrSlug={ctx.hostOrSlug} />
            </div>
          )}
        </>
      )}
    </Shell>
  );
}

function CollectionList({ section, ctx }: { section: ThemeSection; ctx: SectionCtx }) {
  const p = section.props as P;
  const chosen = list<{ category_slug?: string; image_url?: string; label?: string }>(p.items).filter((x) => x.category_slug);
  const cards = (chosen.length ? chosen : ctx.categories.map((x) => ({ category_slug: x.slug, image_url: "", label: "" })))
    .map((it) => {
      const cat = ctx.categories.find((x) => x.slug === it.category_slug);
      return cat ? { cat, image: safeImageUrl(it.image_url) || safeImageUrl(cat.image_url), label: it.label || cat.name } : null;
    })
    .filter(Boolean) as { cat: PublicCategory; image: string; label: string }[];
  if (cards.length === 0) return null;
  const overlay = str(p.style) === "overlay";
  return (
    <Shell section={section} ctx={ctx}>
      {(c) => (
        <>
          <SectionHeading title={str(p.title)} c={c} />
          <div className={`grid gap-4 sm:grid-cols-2 sm:gap-6 ${COLS[str(p.columns) || "3"] || COLS["3"]}`}>
            {cards.map(({ cat, image, label }) => (
              <Link
                key={cat.slug}
                href={storeHref(ctx.hostOrSlug, `/categories/${cat.slug}`)}
                className={`group relative block overflow-hidden ${overlay ? "" : "border"}`}
                style={{ borderColor: c.border, backgroundColor: c.cardBg, borderRadius: "calc(var(--sf-radius) * 1.2)" }}
              >
                <div className={`relative overflow-hidden ${overlay ? "aspect-[4/5]" : "aspect-[4/3]"}`}>
                  {image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={image} alt={label} loading="lazy" style={{ objectPosition: imageFocus(image).position }} className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                  ) : (
                    <Placeholder c={c} label={label} />
                  )}
                  {overlay && <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />}
                </div>
                <p
                  className={`sf-heading flex items-center justify-center gap-2 text-lg font-semibold ${overlay ? "absolute inset-x-0 bottom-0 p-5 text-white" : "p-5"}`}
                >
                  {label} <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
                </p>
              </Link>
            ))}
          </div>
        </>
      )}
    </Shell>
  );
}

function FeaturedProduct({ section, ctx }: { section: ThemeSection; ctx: SectionCtx }) {
  const p = section.props as P;
  const product = ctx.products.find((x) => x.slug === str(p.product_slug)) || ctx.products[0];
  const [img, setImg] = useState(0);
  const [variantId, setVariantId] = useState<number | null>(product?.variants[0]?.id ?? null);
  const [qty, setQty] = useState(1);
  if (!product) return null;
  const variant = product.variants.find((v) => v.id === variantId) || null;
  const price = Number(variant ? variant.price : product.base_price);
  const compare = product.compare_at_price ? Number(product.compare_at_price) : 0;
  const soldOut = (variant ? variant.stock_qty : product.stock_qty) <= 0;
  return (
    <Shell section={section} ctx={ctx}>
      {(c) => (
        <div className="grid items-center gap-8 lg:grid-cols-2 lg:gap-14">
          <div>
            <div className="aspect-square overflow-hidden" style={{ borderRadius: "calc(var(--sf-radius) * 1.4)", backgroundColor: c.border }}>
              {product.images[img]?.url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={product.images[img].url} alt={product.title} className="h-full w-full object-cover" />
              ) : (
                <Placeholder c={c} />
              )}
            </div>
            {product.images.length > 1 && (
              <div className="mt-3 flex gap-2">
                {product.images.slice(0, 5).map((im, i) => (
                  <button key={im.id} type="button" onClick={() => setImg(i)} className={`h-16 w-16 overflow-hidden border-2 ${i === img ? "" : "border-transparent opacity-70"}`} style={{ borderColor: i === img ? c.text : undefined, borderRadius: "var(--sf-radius)" }} aria-label={`Image ${i + 1}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={im.url} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>
          <div>
            {str(p.eyebrow) && <p data-zp-field="eyebrow" className="text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: c.muted }}>{str(p.eyebrow)}</p>}
            <h2 className="sf-heading mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">{product.title}</h2>
            <p className="mt-4 text-2xl font-semibold" style={{ color: ctx.theme.accent_color || c.text }}>
              ₹{price.toLocaleString("en-IN")}
              {compare > price && <span className="ml-3 text-base line-through" style={{ color: c.muted }}>₹{compare.toLocaleString("en-IN")}</span>}
            </p>
            {product.description && <p className="mt-4 line-clamp-4 text-[15px] leading-relaxed" style={{ color: c.muted }}>{product.description}</p>}
            {product.variants.length > 0 && (
              <div className="mt-6 flex flex-wrap gap-2">
                {product.variants.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    disabled={v.stock_qty <= 0}
                    onClick={() => setVariantId(v.id)}
                    className="border px-4 py-2 text-sm font-medium disabled:opacity-40"
                    style={{ borderColor: v.id === variantId ? c.text : c.border, backgroundColor: v.id === variantId ? c.text : "transparent", color: v.id === variantId ? c.bg : c.text, borderRadius: "var(--sf-radius)" }}
                  >
                    {v.title}
                  </button>
                ))}
              </div>
            )}
            <div className="mt-6 flex items-center gap-3">
              <div className="flex items-center border" style={{ borderColor: c.border, borderRadius: "var(--sf-radius)" }}>
                <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} className="px-3 py-2.5" aria-label="Less">−</button>
                <span className="w-8 text-center text-sm font-semibold">{qty}</span>
                <button type="button" onClick={() => setQty((q) => Math.min(20, q + 1))} className="px-3 py-2.5" aria-label="More">+</button>
              </div>
              <button
                type="button"
                disabled={soldOut}
                onClick={() => ctx.onAdd(product, variant, qty)}
                className="flex-1 py-3.5 text-sm font-bold uppercase tracking-wider disabled:opacity-40"
                style={{ backgroundColor: c.buttonBg, color: c.buttonText, borderRadius: "var(--sf-radius)" }}
              >
                {soldOut ? "Sold out" : "Add to bag"}
              </button>
            </div>
            <Link href={storeHref(ctx.hostOrSlug, `/products/${product.slug}`)} className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium underline-offset-4 hover:underline">
              View full details <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      )}
    </Shell>
  );
}

/* ------------------------------------------------------------------ */
/* Story                                                               */
/* ------------------------------------------------------------------ */

function Paragraphs({ text, c }: { text: string; c: SchemeColors }) {
  return (
    <>
      {text
        .split(/\n\s*\n/)
        .filter(Boolean)
        .map((para, i) => (
          <p key={i} className="mt-4 text-[15px] leading-relaxed sm:text-base" style={{ color: c.muted }}>
            {para}
          </p>
        ))}
    </>
  );
}

function ImageWithText({ section, ctx }: { section: ThemeSection; ctx: SectionCtx }) {
  const p = section.props as P;
  const img = safeImageUrl(p.image_url);
  const right = str(p.image_position) === "right";
  return (
    <Shell section={section} ctx={ctx}>
      {(c) => (
        <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
          <div className={`aspect-[4/3] overflow-hidden lg:aspect-[5/6] ${right ? "lg:order-2" : ""}`} style={{ borderRadius: "calc(var(--sf-radius) * 1.4)" }}>
            {img ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={img} alt={str(p.heading)} loading="lazy" style={{ objectPosition: imageFocus(img).position }} className="h-full w-full object-cover" />
            ) : (
              <Placeholder c={c} />
            )}
          </div>
          <div className="max-w-lg">
            {str(p.eyebrow) && <p data-zp-field="eyebrow" className="text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: c.muted }}>{str(p.eyebrow)}</p>}
            {str(p.heading) && <h2 data-zp-field="heading" className="sf-heading mt-3 text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">{str(p.heading)}</h2>}
            <Paragraphs text={str(p.body)} c={c} />
            {str(p.cta_text) && (
              <div className="mt-7">
                <ButtonLink href={str(p.cta_href)} label={str(p.cta_text)} c={c} hostOrSlug={ctx.hostOrSlug} />
              </div>
            )}
          </div>
        </div>
      )}
    </Shell>
  );
}

function RichText({ section, ctx }: { section: ThemeSection; ctx: SectionCtx }) {
  const p = section.props as P;
  const center = str(p.align) !== "left";
  return (
    <Shell section={section} ctx={ctx}>
      {(c) => (
        <div className={`max-w-3xl ${center ? "mx-auto text-center" : ""}`}>
          {str(p.eyebrow) && <p data-zp-field="eyebrow" className="text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: c.muted }}>{str(p.eyebrow)}</p>}
          {str(p.heading) && <h2 data-zp-field="heading" className="sf-heading mt-3 text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">{str(p.heading)}</h2>}
          <Paragraphs text={str(p.body)} c={c} />
          {str(p.cta_text) && (
            <div className="mt-8">
              <ButtonLink href={str(p.cta_href)} label={str(p.cta_text)} c={c} hostOrSlug={ctx.hostOrSlug} ghost />
            </div>
          )}
        </div>
      )}
    </Shell>
  );
}

function Video({ section, ctx }: { section: ThemeSection; ctx: SectionCtx }) {
  const p = section.props as P;
  const file = videoFileUrl(p.video_url);
  const src = file ? "" : youtubeEmbed(p.video_url);
  if (!file && !src) return null;
  const poster = imageFocus(p.poster_url).src;
  const autoplay = p.autoplay !== false;
  return (
    <Shell section={section} ctx={ctx}>
      {(c) => (
        <>
          <SectionHeading title={str(p.title)} subtitle={str(p.subtitle)} c={c} />
          <div className="relative mx-auto aspect-video max-w-5xl overflow-hidden bg-black shadow-xl" style={{ borderRadius: "calc(var(--sf-radius) * 1.4)" }}>
            {file ? (
              autoplay ? (
                <BackgroundVideo src={file} poster={poster} />
              ) : (
                <video src={file} poster={poster || undefined} controls playsInline preload="metadata" className="h-full w-full object-cover" aria-label={str(p.title) || "Video"} />
              )
            ) : (
              <iframe src={src} title={str(p.title) || "Video"} className="h-full w-full" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture" allowFullScreen loading="lazy" />
            )}
          </div>
          {str(p.caption) && <p className="mt-4 text-center text-sm" style={{ color: c.muted }}>{str(p.caption)}</p>}
        </>
      )}
    </Shell>
  );
}

/* ------------------------------------------------------------------ */
/* Trust & engagement                                                  */
/* ------------------------------------------------------------------ */

function Multicolumn({ section, ctx }: { section: ThemeSection; ctx: SectionCtx }) {
  const p = section.props as P;
  const items = list<{ icon?: string; title?: string; text?: string }>(p.items);
  if (!items.length) return null;
  const cols = items.length >= 4 ? "lg:grid-cols-4" : items.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-2";
  return (
    <Shell section={section} ctx={ctx}>
      {(c) => (
        <>
          <SectionHeading title={str(p.title)} c={c} />
          <div className={`grid gap-10 sm:grid-cols-2 ${cols}`}>
            {items.map((it, i) => {
              const Icon = ICONS[it.icon || "star"] || Star;
              return (
                <div key={i} className="flex flex-col items-center text-center">
                  <Icon className="h-8 w-8" strokeWidth={1.4} style={{ color: ctx.theme.accent_color || c.text }} />
                  {it.title && <h3 className="sf-heading mt-4 text-xl font-semibold">{it.title}</h3>}
                  {it.text && <p className="mt-2 max-w-xs text-sm leading-relaxed" style={{ color: c.muted }}>{it.text}</p>}
                </div>
              );
            })}
          </div>
        </>
      )}
    </Shell>
  );
}

function Testimonials({ section, ctx }: { section: ThemeSection; ctx: SectionCtx }) {
  const p = section.props as P;
  const items = list<{ quote?: string; name?: string; detail?: string }>(p.items).filter((x) => x.quote);
  if (!items.length) return null;
  return (
    <Shell section={section} ctx={ctx}>
      {(c) => (
        <>
          <SectionHeading title={str(p.title)} c={c} />
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {items.map((t, i) => (
              <figure key={i} className="flex flex-col p-7" style={{ backgroundColor: c.cardBg, borderRadius: "calc(var(--sf-radius) * 1.4)" }}>
                <Quote className="h-6 w-6" style={{ color: ctx.theme.accent_color || c.text }} />
                <blockquote className="mt-4 flex-1 text-[15px] leading-relaxed">“{t.quote}”</blockquote>
                <figcaption className="mt-5 text-sm">
                  <span className="font-semibold">{t.name}</span>
                  {t.detail && <span style={{ color: c.muted }}> · {t.detail}</span>}
                </figcaption>
              </figure>
            ))}
          </div>
        </>
      )}
    </Shell>
  );
}

function Faq({ section, ctx }: { section: ThemeSection; ctx: SectionCtx }) {
  const p = section.props as P;
  const items = list<{ q?: string; a?: string }>(p.items).filter((x) => x.q);
  if (!items.length) return null;
  return (
    <Shell section={section} ctx={ctx}>
      {(c) => (
        <div className="mx-auto max-w-3xl">
          <SectionHeading title={str(p.title)} c={c} />
          <div className="border-y" style={{ borderColor: c.border }}>
            {items.map((it, i) => (
              <details key={i} className="group border-b last:border-b-0" style={{ borderColor: c.border }}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-base font-medium [&::-webkit-details-marker]:hidden">
                  {it.q}
                  <ChevronDown className="h-4 w-4 shrink-0 transition group-open:rotate-180" />
                </summary>
                <p className="pb-5 text-[15px] leading-relaxed" style={{ color: c.muted }}>{it.a}</p>
              </details>
            ))}
          </div>
        </div>
      )}
    </Shell>
  );
}

function LogoList({ section, ctx }: { section: ThemeSection; ctx: SectionCtx }) {
  const p = section.props as P;
  const items = list<{ image_url?: string; alt?: string }>(p.items).filter((x) => safeImageUrl(x.image_url));
  if (!items.length) return null;
  return (
    <Shell section={section} ctx={ctx}>
      {(c) => (
        <>
          {str(p.title) && <p className="mb-6 text-center text-xs font-semibold uppercase tracking-[0.25em]" style={{ color: c.muted }}>{str(p.title)}</p>}
          <div className="flex flex-wrap items-center justify-center gap-x-12 gap-y-6">
            {items.map((l, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={i} src={safeImageUrl(l.image_url)} alt={l.alt || ""} className="h-8 w-auto object-contain opacity-70 grayscale transition hover:opacity-100 hover:grayscale-0 sm:h-10" />
            ))}
          </div>
        </>
      )}
    </Shell>
  );
}

function Newsletter({ section, ctx }: { section: ThemeSection; ctx: SectionCtx }) {
  const p = section.props as P;
  const href = ctx.whatsapp ? `https://wa.me/${ctx.whatsapp}?text=${encodeURIComponent(`Hi ${ctx.store.name}! Please add me to your updates list.`)}` : "";
  return (
    <Shell section={section} ctx={ctx}>
      {(c) => (
        <div className="mx-auto max-w-2xl text-center">
          {str(p.title) && <h2 data-zp-field="title" className="sf-heading text-3xl font-semibold tracking-tight sm:text-4xl">{str(p.title)}</h2>}
          {str(p.text) && <p data-zp-field="text" className="mt-3 text-[15px]" style={{ color: c.muted }}>{str(p.text)}</p>}
          {href ? (
            <a
              href={href}
              target="_blank"
              rel="noreferrer"
              className="sf-btn mt-8 inline-flex items-center gap-2 px-7 py-3.5 text-sm font-bold"
              style={{ backgroundColor: c.buttonBg, color: c.buttonText, borderRadius: "var(--sf-radius)" }}
            >
              <MessageCircle className="h-4 w-4" /> {str(p.button_text) || "Join on WhatsApp"}
            </a>
          ) : (
            <p className="mt-6 text-xs" style={{ color: c.muted }}>Add your WhatsApp number in Design › Social Links to show the button.</p>
          )}
        </div>
      )}
    </Shell>
  );
}

/* ------------------------------------------------------------------ */

const RENDERERS: Record<string, (props: { section: ThemeSection; ctx: SectionCtx }) => React.ReactNode> = {
  slideshow: Slideshow,
  image_banner: ImageBanner,
  video_banner: ImageBanner,
  featured_collection: FeaturedCollection,
  collection_list: CollectionList,
  featured_product: FeaturedProduct,
  image_with_text: ImageWithText,
  rich_text: RichText,
  video: Video,
  multicolumn: Multicolumn,
  testimonials: Testimonials,
  faq: Faq,
  logo_list: LogoList,
  newsletter: Newsletter,
};

export function hasThemeSection(type: string): boolean {
  return type in RENDERERS;
}

export function ThemeSectionView({ section, ctx }: { section: ThemeSection; ctx: SectionCtx }) {
  const R = RENDERERS[section.type];
  return R ? <R section={section} ctx={ctx} /> : null;
}
