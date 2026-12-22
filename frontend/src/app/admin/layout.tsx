"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Eye,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  ShoppingBag,
  Truck,
} from "lucide-react";
import {
  AnimatedBellIcon,
  AnimatedBrushIcon,
  AnimatedPackageIcon,
  AnimatedSettingsGearIcon,
  AnimatedStoreIcon,
  AnimatedTruckIcon,
  AnimatedWhatsAppIcon,
} from "@/components/AnimatedIcons";
import { ZellproLockup, ZellproMark } from "@/components/ZellproBrand";
import { apiFetch, clearAuthSession, getAccessToken } from "@/lib/api";
import type { ActivityNotification, MerchantSubscription, Order, Store } from "@/types/zellpro";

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
    label: "Site Builder",
    renderIcon: (active) => (
      <AnimatedBrushIcon className={`h-4 w-4 ${active ? "text-[#04CE78]" : "text-slate-400"}`} />
    ),
  },
  {
    href: "/admin/settings#couriers",
    label: "Couriers",
    renderIcon: () => <AnimatedTruckIcon className="h-4 w-4 text-slate-400" />,
  },
  {
    href: "/admin/settings#whatsapp",
    label: "WhatsApp",
    renderIcon: () => <AnimatedWhatsAppIcon className="h-4 w-4 text-slate-400" />,
  },
  {
    href: "/admin/settings",
    label: "Billing & Setup",
    renderIcon: (active) => (
      <AnimatedSettingsGearIcon className={`h-4 w-4 ${active ? "text-[#04CE78]" : "text-slate-400"}`} />
    ),
  },
];

function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return "Just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [store, setStore] = useState<Store | null>(null);
  const [sub, setSub] = useState<MerchantSubscription | null>(null);
  const [notifications, setNotifications] = useState<ActivityNotification[]>([]);
  const [bellOpen, setBellOpen] = useState(false);
  const [allRead, setAllRead] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [collapsed, setCollapsed] = useState(false);
  const [productsExpanded, setProductsExpanded] = useState(true);
  const [copied, setCopied] = useState(false);
  const [ready, setReady] = useState(false);
  const bellRef = useRef<HTMLDivElement | null>(null);

  const isPrintRoute = pathname.startsWith("/admin/orders/print");

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) {
        setBellOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  useEffect(() => {
    const token = getAccessToken();
    if (!token) {
      router.replace("/auth");
      return;
    }
    Promise.all([
      apiFetch<Store>("/api/v1/store/", { auth: true }),
      apiFetch<Order[]>("/api/v1/orders/", { auth: true }).catch(() => []),
      apiFetch<MerchantSubscription>("/api/v1/billing/subscription/", { auth: true }).catch(() => null),
      apiFetch<ActivityNotification[]>("/api/v1/notifications/feed/", { auth: true }).catch(() => []),
    ])
      .then(([s, orders, subscription, feed]) => {
        setStore(s);
        setSub(subscription);
        setNotifications(feed);
        const unreadStored =
          typeof window !== "undefined" ? localStorage.getItem("zellpro_notif_read") === "1" : false;
        setAllRead(unreadStored);
        setPendingCount(orders.filter((o) => !o.awb_number && o.status !== "cancelled").length);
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

  const currentNav = NAV.find((n) => n.href === pathname)?.label || "Studio";

  return (
    <div className="flex min-h-screen bg-[#F7F7F4] text-[#162338]">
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
              const baseHref = item.href.split("#")[0];
              const active =
                item.href === "/admin"
                  ? pathname === "/admin"
                  : !item.href.includes("#") && pathname === baseHref;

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
                className="hidden items-center gap-1.5 rounded-md border border-stone-200 bg-[#FAFAF8] px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:border-[#04CE78] sm:inline-flex"
              >
                <span className="h-2 w-2 rounded-full bg-[#04CE78]" />
                <span className="font-mono text-[11px]">{storeHost}</span>
                <ExternalLink className="h-3 w-3 text-slate-400" />
              </Link>
            )}
          </div>

          <div className="flex items-center gap-2.5">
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

            <div ref={bellRef} className="relative">
              <button
                type="button"
                onClick={() => setBellOpen((v) => !v)}
                className="group relative rounded-lg border border-stone-200 bg-white p-2 text-[#162338] transition hover:border-[#04CE78]"
                title="Notifications"
              >
                <AnimatedBellIcon className="h-4 w-4" active={!allRead && (pendingCount > 0 || notifications.length > 0)} />
                {!allRead && (pendingCount > 0 || notifications.length > 0) && (
                  <span className="absolute -right-1 -top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                    {pendingCount > 0 ? pendingCount : notifications.length}
                  </span>
                )}
              </button>

              {bellOpen && (
                <div className="absolute right-0 z-40 mt-2 w-[360px] overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl sm:w-[410px]">
                  <div className="flex items-center justify-between border-b border-stone-100 px-5 py-3.5">
                    <span className="text-sm font-extrabold text-[#162338]">Notifications</span>
                    <button
                      type="button"
                      onClick={() => {
                        setAllRead(true);
                        if (typeof window !== "undefined") {
                          localStorage.setItem("zellpro_notif_read", "1");
                        }
                      }}
                      className="text-xs font-medium text-slate-400 hover:text-[#162338]"
                    >
                      {allRead ? "All caught up" : "Mark all read"}
                    </button>
                  </div>

                  <div className="px-5 py-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Today
                  </div>

                  <div className="max-h-[400px] divide-y divide-stone-100 overflow-y-auto">
                    {notifications.map((item) => (
                      <Link
                        key={item.id}
                        href={item.href}
                        onClick={() => setBellOpen(false)}
                        className="flex items-center justify-between gap-3 px-5 py-3.5 transition hover:bg-[#FAFAF8]"
                      >
                        <div className="flex items-start gap-3">
                          <span
                            className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                              item.type === "view"
                                ? "bg-indigo-50 text-indigo-600"
                                : item.type === "shipping"
                                  ? "bg-emerald-50 text-emerald-600"
                                  : "bg-amber-50 text-amber-600"
                            }`}
                          >
                            {item.type === "view" ? (
                              <Eye className="h-4 w-4" />
                            ) : item.type === "shipping" ? (
                              <Truck className="h-4 w-4" />
                            ) : (
                              <ShoppingBag className="h-4 w-4" />
                            )}
                          </span>

                          <div className="min-w-0 text-xs leading-snug">
                            <p className="text-slate-600">
                              {item.title}{" "}
                              <span className="font-bold text-[#162338]">{item.highlight}</span>
                            </p>
                            {item.subtitle && (
                              <p className="mt-0.5 text-[11px] text-slate-400">{item.subtitle}</p>
                            )}
                            <p className="mt-1 text-[11px] text-slate-400">
                              {formatRelativeTime(item.timestamp)}
                            </p>
                          </div>
                        </div>

                        {item.image_url && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={item.image_url}
                            alt=""
                            className="h-11 w-11 shrink-0 rounded-lg border border-stone-200 bg-[#F4F3EF] object-cover"
                          />
                        )}
                      </Link>
                    ))}
                    {notifications.length === 0 && (
                      <div className="px-5 py-10 text-center text-xs text-slate-400">
                        All caught up — no recent notifications yet.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <Link
              href="/admin/settings"
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#162338] text-xs font-bold text-white"
              title={store?.name || "Account Settings"}
            >
              {initial}
            </Link>
          </div>
        </header>

        <main className="flex-1 px-6 py-7 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
