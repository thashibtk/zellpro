"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  CreditCard,
  ExternalLink,
  Globe,
  HelpCircle,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  ShoppingBag,
} from "lucide-react";
import {
  AnimatedBrushIcon,
  AnimatedPackageIcon,
  AnimatedSettingsGearIcon,
  AnimatedStoreIcon,
  AnimatedTruckIcon,
  AnimatedWhatsAppIcon,
} from "@/components/AnimatedIcons";
import { ZellproLockup, ZellproMark } from "@/components/ZellproBrand";
import { ClickRipple } from "@/components/ui/ClickRipple";
import { CommandPalette, type PaletteLink } from "@/components/admin/CommandPalette";
import { NotificationBell, type NotificationBellHandle } from "@/components/admin/NotificationBell";
import { ShortcutsHelp, isMacPlatform, useAdminShortcuts } from "@/components/admin/Shortcuts";
import { apiFetch, clearAuthSession, getAccessToken } from "@/lib/api";
import type { MerchantSubscription, Store } from "@/types/zellpro";

interface NavItem {
  href: string;
  label: string;
  renderIcon: (active: boolean) => React.ReactNode;
}

const NAV: NavItem[] = [
  {
    href: "/admin",
    label: "Overview",
    renderIcon: (active) => (
      <AnimatedStoreIcon className={`h-4 w-4 ${active ? "text-[#04CE78]" : "text-slate-400"}`} />
    ),
  },
  {
    href: "/admin/orders",
    label: "Orders",
    renderIcon: (active) => (
      <ShoppingBag className={`h-4 w-4 anim-float ${active ? "text-[#04CE78]" : "text-slate-400"}`} />
    ),
  },
  {
    href: "/admin/products",
    label: "Catalog",
    renderIcon: (active) => (
      <AnimatedPackageIcon className={`h-4 w-4 ${active ? "text-[#04CE78]" : "text-slate-400"}`} />
    ),
  },
  {
    href: "/admin/builder",
    label: "Design",
    renderIcon: (active) => (
      <AnimatedBrushIcon className={`h-4 w-4 ${active ? "text-[#04CE78]" : "text-slate-400"}`} />
    ),
  },
  {
    href: "/admin/settings/payments",
    label: "Payments",
    renderIcon: (active) => <CreditCard className={`h-4 w-4 ${active ? "text-[#04CE78]" : "text-slate-400"}`} />,
  },
  {
    href: "/admin/settings/couriers",
    label: "Couriers",
    renderIcon: (active) => <AnimatedTruckIcon className={`h-4 w-4 ${active ? "text-[#04CE78]" : "text-slate-400"}`} />,
  },
  {
    href: "/admin/settings/whatsapp",
    label: "WhatsApp",
    renderIcon: (active) => <AnimatedWhatsAppIcon className={`h-4 w-4 ${active ? "text-[#04CE78]" : "text-slate-400"}`} />,
  },
  {
    href: "/admin/settings/domains",
    label: "Domains",
    renderIcon: (active) => <Globe className={`h-4 w-4 ${active ? "text-[#04CE78]" : "text-slate-400"}`} />,
  },
  {
    href: "/admin/settings",
    label: "Billing & Setup",
    renderIcon: (active) => (
      <AnimatedSettingsGearIcon className={`h-4 w-4 ${active ? "text-[#04CE78]" : "text-slate-400"}`} />
    ),
  },
];

type SiteStatus = { tone: "live" | "warning" | "offline"; label: string; detail: string };

/** Whether shoppers can see the site and place orders, in words the merchant understands. */
function getSiteStatus(store: Store | null, sub: MerchantSubscription | null): SiteStatus {
  if (store && store.is_active === false) {
    return { tone: "offline", label: "Your site is offline", detail: "Shoppers cannot open your store. Contact support." };
  }
  if (sub && !sub.is_currently_active) {
    return {
      tone: "warning",
      label: "Live, but your plan has expired",
      detail: "Shoppers can still order, but you can't manage orders or products until you renew.",
    };
  }
  return { tone: "live", label: "Your site is live and accepting orders", detail: "Shoppers can browse and order." };
}

const STATUS_DOT: Record<SiteStatus["tone"], string> = {
  live: "bg-[#04CE78]",
  warning: "bg-amber-400",
  offline: "bg-rose-500",
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [store, setStore] = useState<Store | null>(null);
  const [sub, setSub] = useState<MerchantSubscription | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [productsExpanded, setProductsExpanded] = useState(true);
  const [copied, setCopied] = useState(false);
  const [ready, setReady] = useState(false);
  const bellRef = useRef<NotificationBellHandle | null>(null);

  const isPrintRoute = pathname.startsWith("/admin/orders/print");

  function visitSite() {
    if (store) window.open(`/sites/${store.slug}`, "_blank", "noopener");
  }

  useAdminShortcuts({
    openSearch: () => {
      setHelpOpen(false);
      setSearchOpen(true);
    },
    toggleHelp: () => {
      setSearchOpen(false);
      setHelpOpen((v) => !v);
    },
    toggleNotifications: () => bellRef.current?.toggle(),
    visitSite,
    disabled: isPrintRoute || !ready,
  });

  useEffect(() => {
    const token = getAccessToken();
    if (!token) {
      router.replace("/auth");
      return;
    }
    Promise.all([
      apiFetch<Store>("/api/v1/store/", { auth: true }),
      apiFetch<MerchantSubscription>("/api/v1/billing/subscription/", { auth: true }).catch(() => null),
    ])
      .then(([s, subscription]) => {
        setStore(s);
        setSub(subscription);
        setReady(true);
      })
      .catch(() => {
        clearAuthSession();
        router.replace("/auth");
      });
  }, [router]);

  if (isPrintRoute) {
    return <>{children}</>;
  }

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F7F4] text-sm text-slate-500">
        <span className="inline-flex items-center gap-2.5">
          <ZellproMark className="h-6 w-6 animate-pulse" />
          Loading Zellpro Studio...
        </span>
      </div>
    );
  }

  const initial = (store?.name || "Z").charAt(0).toUpperCase();
  const storeHost = store?.custom_domain || `${store?.slug}.zellpro.in`;

  function copyStoreUrl() {
    if (!store || typeof window === "undefined") return;
    navigator.clipboard?.writeText(`${window.location.origin}/sites/${store.slug}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  const activeNavHref =
    NAV.filter((n) => n.href !== "/admin" && !n.href.includes("#"))
      .filter((n) => pathname === n.href || pathname.startsWith(`${n.href}/`))
      .sort((a, b) => b.href.length - a.href.length)[0]?.href || "";
  const currentNav =
    pathname === "/admin" ? "Overview" : NAV.find((n) => n.href === activeNavHref)?.label || "Studio";
  const siteStatus = getSiteStatus(store, sub);
  const modKey = isMacPlatform() ? "⌘" : "Ctrl";
  const paletteLinks: PaletteLink[] = [
    { label: "Overview", href: "/admin", hint: "Dashboard, revenue" },
    { label: "Orders", href: "/admin/orders", hint: "All orders, shipping, AWB" },
    { label: "Products", href: "/admin/products", hint: "Catalog, stock, add product" },
    { label: "Categories", href: "/admin/categories", hint: "Collections" },
    { label: "Design", href: "/admin/builder", hint: "Builder, theme, templates" },
    { label: "Design › Basic Info", href: "/admin/builder/basic", hint: "Logo, business name, GST" },
    { label: "Design › Branding", href: "/admin/builder/branding", hint: "Colours, font, buttons" },
    { label: "Design › Announcements", href: "/admin/builder/announcements", hint: "Announcement bar messages" },
    { label: "Design › Visual editor", href: "/admin/builder/editor", hint: "Homepage sections, photos, themes" },
    { label: "Design › Pages", href: "/admin/builder/pages", hint: "About, contact, shipping, refund, privacy, terms" },
    { label: "Design › Navigation Menu", href: "/admin/builder/navigation", hint: "Header and footer links" },
    { label: "Design › Favicon & SEO", href: "/admin/builder/seo", hint: "Tab icon, Google title" },
    { label: "Design › Product Page", href: "/admin/builder/product-page", hint: "Stock details, discount badge" },
    { label: "Design › Address & Contact", href: "/admin/builder/contact", hint: "Address, email, phone" },
    { label: "Design › Social Links", href: "/admin/builder/social", hint: "Instagram, Facebook, WhatsApp" },
    { label: "Payment methods", href: "/admin/settings/payments", hint: "COD, Razorpay, Cashfree, UPI, refunds" },
    { label: "Couriers", href: "/admin/settings/couriers", hint: "Shiprocket, Delhivery, DTDC" },
    { label: "WhatsApp", href: "/admin/settings/whatsapp", hint: "Order alerts" },
    { label: "Domains", href: "/admin/settings/domains", hint: "Custom domain, CNAME / DNS setup" },
    { label: "Billing & Setup", href: "/admin/settings", hint: "Plan, store details, pickup address" },
    ...(store ? [{ label: "Visit your live site", href: `/sites/${store.slug}`, hint: storeHost, external: true }] : []),
  ];

  return (
    <div className="zp-motion flex min-h-screen bg-[#F7F7F4] text-[#162338]">
      <ClickRipple />
      {/* Deep Boomspace Navy Sidebar */}
      <aside
        className={`no-print sticky top-0 flex h-screen flex-col border-r border-slate-800 bg-[#131E30] text-white transition-all duration-200 ${
          collapsed ? "w-[74px]" : "w-60"
        }`}
      >
        {/* Logo */}
        <div className="flex h-16 items-center px-4">
          <Link href="/admin">
            <ZellproLockup dark compact={collapsed} />
          </Link>
        </div>

        {/* Store Identity Strip */}
        {!collapsed && store && (
          <div className="px-3.5 pb-4">
            <div className="rounded-xl border border-white/10 bg-[#1B2942] p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-xs font-bold text-white">{store.name}</span>
                <span className="rounded bg-[#04CE78]/20 px-1.5 py-0.5 text-[10px] font-semibold text-[#04CE78]">
                  {sub?.plan.name || "Trial"}
                </span>
              </div>
              <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-300">
                <span className="truncate font-mono text-[10px]">{storeHost}</span>
                <Link
                  href={`/sites/${store.slug}`}
                  target="_blank"
                  className="ml-2 shrink-0 text-[#04CE78] hover:text-white"
                  title="Open Storefront"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
            <p className="mt-2 flex items-start gap-1.5 px-1 text-[11px] leading-snug text-slate-300" title={siteStatus.detail}>
              <span className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-full ${STATUS_DOT[siteStatus.tone]}`} />
              {siteStatus.label}
            </p>
          </div>
        )}

        {/* Nav Links */}
        <div className="flex-1 overflow-y-auto px-3">
          {!collapsed && (
            <p className="mb-2 px-2.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">
              Operations
            </p>
          )}
          <nav className="space-y-1">
            {NAV.map((item) => {
              // Highlight the most specific nav item that matches the current page (sub-pages included).
              const active = item.href === "/admin" ? pathname === "/admin" : item.href === activeNavHref;

              if (item.href === "/admin/products" && !collapsed) {
                const isProductsSection =
                  pathname.startsWith("/admin/products") || pathname.startsWith("/admin/categories");
                return (
                  <div key={item.label} className="space-y-1">
                    <button
                      type="button"
                      onClick={() => setProductsExpanded((v) => !v)}
                      className={`group relative flex w-full items-center justify-between rounded-lg px-3 py-2 text-[13px] transition ${
                        isProductsSection
                          ? "bg-white/10 font-semibold text-white"
                          : "font-medium text-slate-300 hover:bg-white/5 hover:text-white"
                      }`}
                    >
                      {isProductsSection && (
                        <span className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r bg-[#04CE78]" />
                      )}
                      <span className="flex items-center gap-3">
                        {item.renderIcon(isProductsSection)}
                        <span>Products</span>
                      </span>
                      {productsExpanded ? (
                        <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                      )}
                    </button>
                    {productsExpanded && (
                      <div className="ml-6 space-y-0.5 border-l border-white/10 pl-3">
                        <Link
                          href="/admin/products"
                          className={`block rounded-md px-2.5 py-1.5 text-xs transition ${
                            pathname.startsWith("/admin/products")
                              ? "bg-white/10 font-semibold text-white"
                              : "text-slate-400 hover:text-white"
                          }`}
                        >
                          All Products
                        </Link>
                        <Link
                          href="/admin/categories"
                          className={`block rounded-md px-2.5 py-1.5 text-xs transition ${
                            pathname.startsWith("/admin/categories")
                              ? "bg-white/10 font-semibold text-white"
                              : "text-slate-400 hover:text-white"
                          }`}
                        >
                          Categories
                        </Link>
                      </div>
                    )}
                  </div>
                );
              }

              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className={`group relative flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] transition ${
                    active
                      ? "bg-white/10 font-semibold text-white"
                      : "font-medium text-slate-300 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  {active && (
                    <span className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r bg-[#04CE78]" />
                  )}
                  {item.renderIcon(active)}
                  {!collapsed && <span>{item.label}</span>}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Footer Controls */}
        <div className="border-t border-white/10 p-3 space-y-1">
          {store && (
            <button
              type="button"
              onClick={visitSite}
              title="Visit site (V)"
              className={`mb-2 flex w-full items-center justify-center gap-2 rounded-lg bg-white/10 py-2 text-xs font-semibold text-white transition hover:bg-[#04CE78] hover:text-[#131E30] ${
                collapsed ? "px-0" : "px-3"
              }`}
            >
              <ExternalLink className="h-4 w-4 shrink-0" />
              {!collapsed && <span>Visit site</span>}
            </button>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium text-slate-400 transition hover:bg-white/5 hover:text-white"
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            {!collapsed && <span>Collapse</span>}
          </button>
          <button
            type="button"
            onClick={() => {
              clearAuthSession();
              router.push("/auth");
            }}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium text-slate-400 transition hover:bg-rose-500/10 hover:text-rose-300"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Sign out</span>}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex flex-1 flex-col">
        {/* Clean Architectural Top Bar */}
        <header className="no-print sticky top-0 z-10 flex h-14 items-center justify-between border-b border-stone-200 bg-white px-6">
          <div className="flex items-center gap-3">
            <span className="text-sm font-bold text-[#162338]">{currentNav}</span>
            <span className="hidden text-stone-300 sm:inline">/</span>
            {store && (
              <Link
                href={`/sites/${store.slug}`}
                target="_blank"
                title={`${siteStatus.label}. ${siteStatus.detail}`}
                className="hidden items-center gap-1.5 rounded-md border border-stone-200 bg-[#FAFAF8] px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:border-[#04CE78] sm:inline-flex"
              >
                <span className={`h-2 w-2 rounded-full ${STATUS_DOT[siteStatus.tone]}`} />
                <span className="font-mono text-[11px]">{storeHost}</span>
                <ExternalLink className="h-3 w-3 text-slate-400" />
              </Link>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="hidden w-64 items-center gap-2 rounded-lg border border-stone-200 bg-[#FAFAF8] px-3 py-1.5 text-xs text-slate-400 transition hover:border-[#04CE78] md:flex"
              title={`Search (${modKey}+K)`}
            >
              <Search className="h-3.5 w-3.5" />
              <span className="flex-1 text-left">Search orders, products…</span>
              <kbd className="rounded border border-stone-200 bg-white px-1.5 text-[10px] text-slate-500">{modKey} K</kbd>
            </button>
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="rounded-lg border border-stone-200 bg-white p-2 text-[#162338] md:hidden"
              aria-label="Search"
            >
              <Search className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              className="hidden rounded-lg border border-stone-200 bg-white p-2 text-[#162338] transition hover:border-[#04CE78] sm:inline-flex"
              title="Keyboard shortcuts (?)"
              aria-label="Keyboard shortcuts"
            >
              <HelpCircle className="h-4 w-4" />
            </button>
            {store && (
              <button
                type="button"
                onClick={copyStoreUrl}
                className="hidden items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#162338] transition hover:bg-stone-50 sm:inline-flex"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-[#04CE78]" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "Copied" : "Copy Link"}
              </button>
            )}

            {store && <NotificationBell ref={bellRef} storeSlug={store.slug} />}

            <Link
              href="/admin/settings"
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#162338] text-xs font-bold text-white"
              title={store?.name || "Account Settings"}
            >
              {initial}
            </Link>
          </div>
        </header>

        <main className="flex-1 px-6 py-7 lg:px-8">
          {/* Re-mounts on every page change so each page slides in */}
          {pathname.startsWith("/admin/builder/editor") ? (
            children // full-screen editor: no slide-in (it would shift the overlay)
          ) : (
            <div key={pathname} className="zp-page">
              {children}
            </div>
          )}
        </main>
      </div>

      <CommandPalette open={searchOpen} onClose={() => setSearchOpen(false)} pages={paletteLinks} />
      <ShortcutsHelp open={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  );
}
