"use client";

import { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ChevronRight,
  ExternalLink,
  Home,
  LayoutGrid,
  MapPin,
  Megaphone,
  Package,
  Palette,
  Pencil,
  Save,
  Search,
  Share2,
  ShoppingCart,
  Upload,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { Store, ThemeConfig } from "@/types/zellpro";

interface TemplatePreset {
  id: string;
  name: string;
  description: string;
  brand_color: string;
  accent_color: string;
  background_color: string;
  font_family: string;
}

const TEMPLATES: TemplatePreset[] = [
  {
    id: "standard-light",
    name: "Standard Light",
    description: "Crisp Boomspace Navy header with Zellpro Emerald CTAs on warm paper.",
    brand_color: "#162338",
    accent_color: "#04CE78",
    background_color: "#FAFAF8",
    font_family: "Plus Jakarta Sans",
  },
  {
    id: "minimal-monochrome",
    name: "Minimal Monochrome",
    description: "Gallery-grade charcoal & pure white for luxury fashion drops.",
    brand_color: "#111827",
    accent_color: "#111827",
    background_color: "#FFFFFF",
    font_family: "Plus Jakarta Sans",
  },
  {
    id: "warm-terracotta",
    name: "Warm Craft",
    description: "Earthy espresso & terracotta accents for handmade and artisanal goods.",
    brand_color: "#292524",
    accent_color: "#D97706",
    background_color: "#FAF7F2",
    font_family: "Plus Jakarta Sans",
  },
  {
    id: "emerald-studio",
    name: "Emerald Studio",
    description: "Deep forest green brand bar with crisp mint highlights.",
    brand_color: "#064E3B",
    accent_color: "#10B981",
    background_color: "#F8FAF9",
    font_family: "Plus Jakarta Sans",
  },
];

type PanelKey =
  | "basic"
  | "announcements"
  | "seo"
  | "branding"
  | "product_page"
  | "checkout"
  | "contact"
  | "social"
  | "sections";

interface ExtendedTheme extends ThemeConfig {
  template_name?: string;
  seo?: { title?: string; description?: string };
  social_links?: { instagram?: string; facebook?: string; youtube?: string; twitter?: string };
  whatsapp_float?: string;
  show_footer_address?: boolean;
  show_discount_badge?: boolean;
}

export default function AdminBuilderPage() {
  const [store, setStore] = useState<Store | null>(null);
  const [theme, setTheme] = useState<ExtendedTheme | null>(null);
  const [activePanel, setActivePanel] = useState<PanelKey | null>(null);
  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    apiFetch<Store>("/api/v1/store/", { auth: true }).then((s) => {
      setStore(s);
      setTheme({
        template_name: "Standard Light",
        ...s.theme_config,
      });
    });
  }, []);

  if (!theme || !store) {
    return <div className="py-12 text-sm text-slate-500">Loading Site Design...</div>;
  }

  const storeHost = store.custom_domain || `${store.slug}.zellpro.in`;

  async function saveAllChanges() {
    if (!store || !theme) return;
    setSaving(true);
    setNotice("");
    try {
      // 1. Update store fields
      const updatedStore = await apiFetch<Store>("/api/v1/store/", {
        method: "PATCH",
        auth: true,
        body: JSON.stringify({
          name: store.name,
          tagline: store.tagline,
          support_phone: store.support_phone,
          support_email: store.support_email,
          pickup_address: store.pickup_address,
          pickup_city: store.pickup_city,
          pickup_state: store.pickup_state,
          pickup_pincode: store.pickup_pincode,
          cod_enabled: store.cod_enabled,
          cod_fee: store.cod_fee,
          flat_shipping_fee: store.flat_shipping_fee,
        }),
      });

      // 2. Upload logo if picked
      let finalStore = updatedStore;
      if (logoFile) {
        const fd = new FormData();
        fd.append("logo", logoFile);
        finalStore = await apiFetch<Store>("/api/v1/store/", {
          method: "PATCH",
          auth: true,
          body: fd,
        });
        setLogoFile(null);
      }

      // 3. Save theme_config JSON
      await apiFetch("/api/v1/store/theme/", {
        method: "PATCH",
        auth: true,
        body: JSON.stringify({ theme_config: theme }),
      });

      setStore(finalStore);
      setActivePanel(null);
      setNotice("Storefront design published live!");
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Failed to save design");
    } finally {
      setSaving(false);
    }
  }

  function applyTemplate(preset: TemplatePreset) {
    if (!theme) return;
    setTheme({
      ...theme,
      template_name: preset.name,
      brand_color: preset.brand_color,
      accent_color: preset.accent_color,
      background_color: preset.background_color,
      font_family: preset.font_family,
    });
    setTemplateModalOpen(false);
    setNotice(`Applied "${preset.name}" template. Click Publish Changes to make it live.`);
  }

  function toggleSection(index: number) {
    if (!theme) return;
    const next = structuredClone(theme);
    next.sections[index].enabled = !next.sections[index].enabled;
    setTheme(next);
  }

  function moveSection(index: number, dir: -1 | 1) {
    if (!theme) return;
    const target = index + dir;
    if (target < 0 || target >= theme.sections.length) return;
    const next = structuredClone(theme);
    const [removed] = next.sections.splice(index, 1);
    next.sections.splice(target, 0, removed);
    setTheme(next);
  }

  function updateSectionProp(index: number, key: string, value: string | number) {
    if (!theme) return;
    const next = structuredClone(theme);
    next.sections[index].props[key] = value;
    setTheme(next);
  }

  const heroSection = theme.sections.find((s) => s.type === "hero_banner");

  const configRows: Array<{
    key: PanelKey;
    title: string;
    subtitle: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { key: "basic", title: "Basic Info", subtitle: "Change logo, business name and tagline.", icon: Home },
    { key: "announcements", title: "Announcements", subtitle: "Announcement bar and WhatsApp float button.", icon: Megaphone },
    { key: "seo", title: "Favicon & SEO", subtitle: "Update storefront title and meta description.", icon: Search },
    { key: "branding", title: "Branding", subtitle: "Configure primary, accent, and canvas colours.", icon: Palette },
    { key: "product_page", title: "Product Page", subtitle: "Configure catalog grid and discount badges.", icon: Package },
    { key: "checkout", title: "Checkout Page", subtitle: "Configure COD availability, COD fee & shipping fee.", icon: ShoppingCart },
    { key: "contact", title: "Address & Contact Info", subtitle: "Select contact & dispatch details shown on site.", icon: MapPin },
    { key: "social", title: "Social Links", subtitle: "Choose what social links to show on site footer.", icon: Share2 },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#162338]">Site Design</h1>
          <p className="mt-0.5 text-sm text-slate-500">Customize what appears on your storefront.</p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={saving}
            onClick={saveAllChanges}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#04CE78] px-4 py-2 text-xs font-bold text-[#0F241B] transition hover:bg-[#03b86b] disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? "Publishing..." : "Publish Changes"}
          </button>
          <a
            href={`/sites/${store.slug}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-4 py-2 text-xs font-semibold text-[#162338] hover:border-[#162338]"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            View site
          </a>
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

      {/* Main 2-Column Builder Grid */}
      <div className="grid items-start gap-7 lg:grid-cols-12">
        {/* Left: Dashed Template Preview Box */}
        <div className="rounded-3xl border-2 border-dashed border-stone-300 bg-[#F3F3F0] p-5 lg:col-span-5">
          <p className="mb-3 text-center text-xs font-semibold text-slate-500">
            Template / <span className="text-[#162338]">{theme.template_name || "Standard Light"}</span>
          </p>

          {/* Browser Mockup Frame */}
          <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
            {/* macOS Header Bar */}
            <div className="flex items-center gap-3 border-b border-stone-200 bg-[#FAFAF8] px-3.5 py-2.5">
              <div className="flex gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
              </div>
              <div className="flex-1 truncate rounded-md border border-stone-200 bg-white px-3 py-1 text-center font-mono text-[10px] text-slate-500">
                {storeHost}
              </div>
            </div>

            {/* Live Mini Storefront Preview */}
            <div className="min-h-[300px]" style={{ backgroundColor: theme.background_color || "#FAFAF8" }}>
              {theme.announcement_bar?.enabled && (
                <div
                  className="truncate px-3 py-1 text-center text-[9px] font-semibold text-white"
                  style={{ backgroundColor: theme.brand_color }}
                >
                  {theme.announcement_bar.text}
                </div>
              )}

              <div className="flex items-center justify-between border-b border-stone-200/70 bg-white px-4 py-2.5">
                <div className="flex items-center gap-2">
                  {store.logo_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={store.logo_url} alt={store.name} className="h-5 w-5 rounded object-cover" />
                  ) : (
                    <span
                      className="flex h-5 w-5 items-center justify-center rounded text-[9px] font-bold text-white"
                      style={{ backgroundColor: theme.brand_color }}
                    >
                      {store.name.slice(0, 2).toUpperCase()}
                    </span>
                  )}
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#162338]">
                    {store.name}
                  </span>
                </div>
                <span
                  className="rounded px-2 py-0.5 text-[9px] font-bold text-white"
                  style={{ backgroundColor: theme.brand_color }}
                >
                  Bag (0)
                </span>
              </div>

              <div className="space-y-3 p-4">
                {theme.sections
                  .filter((s) => s.enabled)
                  .map((sec) => {
                    if (sec.type === "hero_banner") {
                      return (
                        <div key={sec.id} className="rounded-xl border border-stone-200 bg-white p-4">
                          <p className="text-xs font-extrabold text-[#162338]">
                            {String(heroSection?.props.headline || store.name)}
                          </p>
                          <p className="mt-1 line-clamp-2 text-[10px] text-slate-500">
                            {String(sec.props.subheadline || "")}
                          </p>
                          <span
                            className="mt-2.5 inline-block rounded-md px-2.5 py-1 text-[9px] font-bold text-white"
                            style={{ backgroundColor: theme.brand_color }}
                          >
                            {String(sec.props.cta_text || "Shop Now")}
                          </span>
                        </div>
                      );
                    }
                    if (sec.type === "product_grid") {
                      return (
                        <div key={sec.id}>
                          <p className="text-[10px] font-bold text-[#162338]">
                            {String(sec.props.title || "Featured Pieces")}
                          </p>
                          <div className="mt-2 grid grid-cols-3 gap-2">
                            {[1, 2, 3].map((i) => (
                              <div key={i} className="rounded-lg border border-stone-200 bg-white p-1.5">
                                <div className="aspect-square rounded bg-[#EFECE6]" />
                                <div className="mt-1.5 h-2 w-3/4 rounded bg-stone-200" />
                                <div
                                  className="mt-1 h-1.5 w-1/2 rounded"
                                  style={{ backgroundColor: theme.accent_color }}
                                />
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    }
                    return null;
                  })}
              </div>
            </div>
          </div>

          {/* Template & Edit Website Buttons */}
          <div className="mt-4 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setTemplateModalOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-white py-2.5 text-xs font-semibold text-[#162338] shadow-2xs transition hover:border-[#162338]"
            >
              <LayoutGrid className="h-3.5 w-3.5 text-slate-500" />
              Change Template
            </button>
            <button
              type="button"
              onClick={() => setActivePanel("sections")}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-white py-2.5 text-xs font-semibold text-[#162338] shadow-2xs transition hover:border-[#162338]"
            >
              <Pencil className="h-3.5 w-3.5 text-slate-500" />
              Edit Website
            </button>
          </div>
        </div>

        {/* Right: Choose what to display on site */}
        <div className="space-y-3 lg:col-span-7">
          <h2 className="text-sm font-bold text-[#162338]">Choose what to display on site:</h2>

          <div className="divide-y divide-stone-100 overflow-hidden rounded-2xl border border-stone-200 bg-white">
            {configRows.map((row) => (
              <button
                key={row.key}
                type="button"
                onClick={() => setActivePanel(row.key)}
                className="group flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition hover:bg-[#FAFAF8]"
              >
                <div className="flex items-center gap-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-stone-200 bg-[#FAFAF8] text-slate-600 transition group-hover:border-[#162338] group-hover:text-[#162338]">
                    <row.icon className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-sm font-bold text-[#162338]">{row.title}</p>
                    <p className="mt-0.5 text-xs text-slate-500">{row.subtitle}</p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-[#162338]" />
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Change Template Modal */}
      {templateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
          <div className="w-full max-w-2xl rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-stone-200 pb-4">
              <div>
                <h3 className="text-lg font-extrabold text-[#162338]">Choose Storefront Template</h3>
                <p className="text-xs text-slate-500">Pick a visual preset — your products and URL stay intact.</p>
              </div>
              <button type="button" onClick={() => setTemplateModalOpen(false)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              {TEMPLATES.map((tpl) => {
                const selected = theme.template_name === tpl.name;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => applyTemplate(tpl)}
                    className={`rounded-2xl border p-4 text-left transition ${
                      selected
                        ? "border-[#04CE78] bg-emerald-50/40"
                        : "border-stone-200 hover:border-[#162338]"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-[#162338]">{tpl.name}</span>
                      <div className="flex gap-1.5">
                        <span className="h-4 w-4 rounded-full border" style={{ backgroundColor: tpl.brand_color }} />
                        <span className="h-4 w-4 rounded-full border" style={{ backgroundColor: tpl.accent_color }} />
                        <span className="h-4 w-4 rounded-full border" style={{ backgroundColor: tpl.background_color }} />
                      </div>
                    </div>
                    <p className="mt-2 text-xs text-slate-500">{tpl.description}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Slide-Over Configuration Drawer */}
      {activePanel && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs">
          <div className="flex h-full w-full max-w-md flex-col overflow-y-auto bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-stone-200 pb-4">
              <h3 className="text-lg font-extrabold text-[#162338]">
                {activePanel === "sections"
                  ? "Edit Website Sections"
                  : configRows.find((r) => r.key === activePanel)?.title}
              </h3>
              <button type="button" onClick={() => setActivePanel(null)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>

            <div className="mt-5 flex-1 space-y-4 text-xs">
              {activePanel === "basic" && (
                <>
                  <div>
                    <label className="block font-bold text-[#162338]">Store Name</label>
                    <input
                      value={store.name}
                      onChange={(e) => setStore({ ...store, name: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#162338]">Tagline</label>
                    <input
                      value={store.tagline || ""}
                      onChange={(e) => setStore({ ...store, tagline: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#162338]">Store Logo</label>
                    <label className="mt-1.5 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-stone-300 py-3 font-semibold text-[#162338] hover:bg-stone-50">
                      <Upload className="h-4 w-4 text-slate-500" />
                      {logoFile ? logoFile.name : "Upload new logo (auto WebP)"}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => setLogoFile(e.target.files?.[0] || null)}
                      />
                    </label>
                  </div>
                </>
              )}

              {activePanel === "announcements" && (
                <>
                  <label className="flex items-center gap-2 font-semibold text-[#162338]">
                    <input
                      type="checkbox"
                      checked={theme.announcement_bar.enabled}
                      onChange={(e) =>
                        setTheme({
                          ...theme,
                          announcement_bar: { ...theme.announcement_bar, enabled: e.target.checked },
                        })
                      }
                    />
                    Show Top Announcement Bar
                  </label>
                  <div>
                    <label className="block font-bold text-[#162338]">Announcement Text</label>
                    <input
                      value={theme.announcement_bar.text}
                      onChange={(e) =>
                        setTheme({
                          ...theme,
                          announcement_bar: { ...theme.announcement_bar, text: e.target.value },
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#162338]">WhatsApp Chat Number (Optional)</label>
                    <input
                      value={theme.whatsapp_float || ""}
                      onChange={(e) => setTheme({ ...theme, whatsapp_float: e.target.value })}
                      placeholder="e.g. 919876543210"
                      className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-mono text-sm"
                    />
                  </div>
                </>
              )}

              {activePanel === "seo" && (
                <>
                  <div>
                    <label className="block font-bold text-[#162338]">SEO Title</label>
                    <input
                      value={theme.seo?.title || ""}
                      onChange={(e) =>
                        setTheme({ ...theme, seo: { ...theme.seo, title: e.target.value } })
                      }
                      placeholder={`${store.name} — Official Store`}
                      className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#162338]">Meta Description</label>
                    <textarea
                      rows={3}
                      value={theme.seo?.description || ""}
                      onChange={(e) =>
                        setTheme({ ...theme, seo: { ...theme.seo, description: e.target.value } })
                      }
                      placeholder="Shop our curated collection with pan-India delivery and COD."
                      className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                    />
                  </div>
                </>
              )}

              {activePanel === "branding" && (
                <div className="grid grid-cols-2 gap-4">
                  <label className="font-bold text-[#162338]">
                    Primary Brand Colour
                    <input
                      type="color"
                      value={theme.brand_color}
                      onChange={(e) => setTheme({ ...theme, brand_color: e.target.value })}
                      className="mt-1.5 block h-10 w-full cursor-pointer rounded-lg border border-stone-300"
                    />
                  </label>
                  <label className="font-bold text-[#162338]">
                    Accent Colour
                    <input
                      type="color"
                      value={theme.accent_color}
                      onChange={(e) => setTheme({ ...theme, accent_color: e.target.value })}
                      className="mt-1.5 block h-10 w-full cursor-pointer rounded-lg border border-stone-300"
                    />
                  </label>
                  <label className="col-span-2 font-bold text-[#162338]">
                    Background Canvas
                    <input
                      type="color"
                      value={theme.background_color || "#FAFAF8"}
                      onChange={(e) => setTheme({ ...theme, background_color: e.target.value })}
                      className="mt-1.5 block h-10 w-full cursor-pointer rounded-lg border border-stone-300"
                    />
                  </label>
                </div>
              )}

              {activePanel === "product_page" && (
                <>
                  <label className="flex items-center gap-2 font-semibold text-[#162338]">
                    <input
                      type="checkbox"
                      checked={theme.show_discount_badge !== false}
                      onChange={(e) => setTheme({ ...theme, show_discount_badge: e.target.checked })}
                    />
                    Show &ldquo;Save %&rdquo; discount badge on product cards
                  </label>
                </>
              )}

              {activePanel === "checkout" && (
                <>
                  <label className="flex items-center gap-2 font-semibold text-[#162338]">
                    <input
                      type="checkbox"
                      checked={store.cod_enabled}
                      onChange={(e) => setStore({ ...store, cod_enabled: e.target.checked })}
                    />
                    Enable Cash on Delivery (COD)
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-[#162338]">Flat Shipping Fee (₹)</label>
                      <input
                        type="number"
                        value={store.flat_shipping_fee}
                        onChange={(e) => setStore({ ...store, flat_shipping_fee: e.target.value })}
                        className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#162338]">Extra COD Fee (₹)</label>
                      <input
                        type="number"
                        value={store.cod_fee}
                        onChange={(e) => setStore({ ...store, cod_fee: e.target.value })}
                        className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                </>
              )}

              {activePanel === "contact" && (
                <>
                  <div>
                    <label className="block font-bold text-[#162338]">Support Phone</label>
                    <input
                      value={store.support_phone || ""}
                      onChange={(e) => setStore({ ...store, support_phone: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#162338]">Support Email</label>
                    <input
                      value={store.support_email || ""}
                      onChange={(e) => setStore({ ...store, support_email: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#162338]">Store / Dispatch Address</label>
                    <textarea
                      rows={2}
                      value={store.pickup_address || ""}
                      onChange={(e) => setStore({ ...store, pickup_address: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      value={store.pickup_city || ""}
                      onChange={(e) => setStore({ ...store, pickup_city: e.target.value })}
                      placeholder="City"
                      className="rounded-lg border border-stone-300 px-2.5 py-2 text-xs"
                    />
                    <input
                      value={store.pickup_state || ""}
                      onChange={(e) => setStore({ ...store, pickup_state: e.target.value })}
                      placeholder="State"
                      className="rounded-lg border border-stone-300 px-2.5 py-2 text-xs"
                    />
                    <input
                      value={store.pickup_pincode || ""}
                      onChange={(e) => setStore({ ...store, pickup_pincode: e.target.value })}
                      placeholder="Pincode"
                      className="rounded-lg border border-stone-300 px-2.5 py-2 text-xs"
                    />
                  </div>
                </>
              )}

              {activePanel === "social" && (
                <>
                  {(["instagram", "facebook", "youtube", "twitter"] as const).map((net) => (
                    <div key={net}>
                      <label className="block font-bold capitalize text-[#162338]">{net} URL</label>
                      <input
                        value={theme.social_links?.[net] || ""}
                        onChange={(e) =>
                          setTheme({
                            ...theme,
                            social_links: { ...theme.social_links, [net]: e.target.value },
                          })
                        }
                        placeholder={`https://${net}.com/yourbrand`}
                        className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                      />
                    </div>
                  ))}
                </>
              )}

              {activePanel === "sections" && (
                <div className="space-y-3">
                  {theme.sections.map((section, idx) => (
                    <div key={section.id} className="space-y-2.5 rounded-xl border border-stone-200 p-3.5">
                      <div className="flex items-center justify-between">
                        <label className="flex items-center gap-2 text-xs font-bold capitalize text-[#162338]">
                          <input
                            type="checkbox"
                            checked={section.enabled}
                            onChange={() => toggleSection(idx)}
                          />
                          {section.type.replace(/_/g, " ")}
                        </label>
                        <div className="flex gap-1">
                          <button
                            type="button"
                            onClick={() => moveSection(idx, -1)}
                            className="rounded border border-stone-200 p-1 hover:bg-stone-50"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveSection(idx, 1)}
                            className="rounded border border-stone-200 p-1 hover:bg-stone-50"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {section.type === "hero_banner" && (
                        <div className="space-y-2 pt-1">
                          <input
                            value={String(section.props.headline || "")}
                            onChange={(e) => updateSectionProp(idx, "headline", e.target.value)}
                            placeholder="Hero Headline"
                            className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs"
                          />
                          <input
                            value={String(section.props.subheadline || "")}
                            onChange={(e) => updateSectionProp(idx, "subheadline", e.target.value)}
                            placeholder="Hero Subheadline"
                            className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs"
                          />
                          <input
                            value={String(section.props.cta_text || "")}
                            onChange={(e) => updateSectionProp(idx, "cta_text", e.target.value)}
                            placeholder="CTA Button Text"
                            className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs"
                          />
                        </div>
                      )}

                      {section.type === "product_grid" && (
                        <input
                          value={String(section.props.title || "")}
                          onChange={(e) => updateSectionProp(idx, "title", e.target.value)}
                          placeholder="Section Heading"
                          className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs"
                        />
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-5 flex gap-2 border-t border-stone-200 pt-4">
              <button
                type="button"
                onClick={() => setActivePanel(null)}
                className="flex-1 rounded-xl border border-stone-300 py-2.5 text-xs font-semibold text-[#162338]"
              >
                Done
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={saveAllChanges}
                className="flex-1 rounded-xl bg-[#04CE78] py-2.5 text-xs font-bold text-[#0F241B] hover:bg-[#03b86b]"
              >
                {saving ? "Publishing..." : "Publish Now"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
