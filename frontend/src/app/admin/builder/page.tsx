"use client";

import Link from "next/link";
import {
  ChevronRight,
  CreditCard,
  ExternalLink,
  FileText,
  Home,
  LayoutTemplate,
  MapPin,
  Megaphone,
  Menu,
  Package,
  Palette,
  Search,
  Share2,
  Wand2,
} from "lucide-react";
import { presetById } from "@/lib/themePresets";
import { useStoreDesign } from "@/lib/useStoreDesign";

const ROWS: { href: string; title: string; subtitle: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { href: "/admin/builder/editor", title: "Homepage & theme", subtitle: "Visual editor: sections, photos, colours, fonts and themes", icon: Wand2 },
  { href: "/admin/builder/basic", title: "Basic Info", subtitle: "Logo, business name, tagline and GST number", icon: Home },
  { href: "/admin/builder/branding", title: "Branding", subtitle: "Colours, font and button style", icon: Palette },
  { href: "/admin/builder/announcements", title: "Announcements", subtitle: "Rotating messages at the top of your site", icon: Megaphone },
  { href: "/admin/builder/pages", title: "Pages", subtitle: "About, contact, shipping, returns, privacy and terms", icon: FileText },
  { href: "/admin/builder/navigation", title: "Navigation Menu", subtitle: "Links in your header and footer", icon: Menu },
  { href: "/admin/builder/seo", title: "Favicon & SEO", subtitle: "Browser tab icon, Google title and description", icon: Search },
  { href: "/admin/builder/product-page", title: "Product Page", subtitle: "Stock details, discount badges and related products", icon: Package },
  { href: "/admin/settings/payments", title: "Checkout & Payments", subtitle: "COD, Razorpay, Cashfree and UPI", icon: CreditCard },
  { href: "/admin/builder/contact", title: "Address & Contact Info", subtitle: "Address, email and phone shown on your site", icon: MapPin },
  { href: "/admin/builder/social", title: "Social Links", subtitle: "Instagram, Facebook, WhatsApp and more", icon: Share2 },
];

export default function DesignHomePage() {
  const { store, error } = useStoreDesign();

  if (error) return <div className="mx-auto max-w-5xl rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>;
  if (!store) return <div className="mx-auto max-w-5xl text-sm text-slate-500">Loading Design…</div>;

  const theme = store.theme_config;
  const preset = presetById(theme.theme_preset);
  const host = store.custom_domain || `${store.slug}.zellpro.in`;
  const sectionCount = (theme.sections || []).filter((s) => s.enabled).length;

  return (
    <div className="mx-auto max-w-5xl space-y-7 pb-16">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#162338] sm:text-3xl">Design</h1>
          <p className="mt-1 text-sm text-slate-500">Make your store look and feel like your brand.</p>
        </div>
        <a
          href={`/sites/${store.slug}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#162338] hover:border-[#162338]"
        >
          <ExternalLink className="h-4 w-4" /> View site
        </a>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        {/* Current theme */}
        <div className="space-y-3">
          <h2 className="text-sm font-bold text-[#162338]">Your theme</h2>
          <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
            <div className="space-y-3 p-5" style={{ backgroundColor: theme.background_color || "#FAFAF8" }}>
              <div className="flex items-center justify-between rounded-lg bg-white px-3 py-2 shadow-sm">
                {store.logo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={store.logo_url} alt={store.name} className="h-6 max-w-[120px] object-contain" />
                ) : (
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#162338]" style={{ fontFamily: `'${theme.heading_font || theme.font_family}'` }}>
                    {store.name}
                  </span>
                )}
                <span className="rounded px-2 py-0.5 text-[10px] font-bold text-white" style={{ backgroundColor: theme.brand_color }}>
                  Bag
                </span>
              </div>
              <div className="flex h-16 items-center rounded-lg px-4" style={{ backgroundColor: theme.palette?.dark || theme.brand_color }}>
                <span className="text-sm font-semibold text-white" style={{ fontFamily: `'${theme.heading_font || theme.font_family}'` }}>
                  {preset?.name || theme.template_name || "Your store"}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="rounded-lg bg-white p-1.5 shadow-sm">
                    <div className="aspect-square rounded bg-stone-100" />
                    <div className="mt-1.5 h-1.5 w-3/4 rounded bg-stone-200" />
                    <div className="mt-1 h-1.5 w-1/3 rounded" style={{ backgroundColor: theme.accent_color }} />
                  </div>
                ))}
              </div>
            </div>
            <div className="space-y-3 border-t border-stone-100 p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#162338]">{preset?.name || theme.template_name || "Custom"} theme</p>
                  <p className="truncate text-[11px] text-slate-400">
                    {sectionCount} homepage sections · <span className="font-mono">{host}</span>
                  </p>
                </div>
                <Link
                  href="/admin/builder/editor?panel=themes"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-stone-200 px-3 py-2 text-xs font-semibold text-[#162338] hover:border-[#162338]"
                >
                  <LayoutTemplate className="h-4 w-4" /> Change theme
                </Link>
              </div>
              <Link
                href="/admin/builder/editor"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#162338] py-3 text-sm font-bold text-white"
              >
                <Wand2 className="h-4 w-4" /> Customise in visual editor
              </Link>
            </div>
          </div>
        </div>

        {/* Settings list */}
        <div className="space-y-3">
          <h2 className="text-sm font-bold text-[#162338]">Choose what to customise</h2>
          <div className="divide-y divide-stone-100 overflow-hidden rounded-2xl border border-stone-200 bg-white">
            {ROWS.map((row) => (
              <Link key={row.href} href={row.href} className="group flex items-center gap-4 px-5 py-4 transition hover:bg-[#FAFAF8]">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-stone-200 bg-[#FAFAF8] text-slate-600 group-hover:border-[#162338] group-hover:text-[#162338]">
                  <row.icon className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-[#162338]">{row.title}</span>
                  <span className="mt-0.5 block text-xs text-slate-500">{row.subtitle}</span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-[#162338]" />
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
