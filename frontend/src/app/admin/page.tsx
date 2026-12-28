"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight, Plus } from "lucide-react";
import {
  AnimatedBellIcon,
  AnimatedBrushIcon,
  AnimatedPackageIcon,
  AnimatedTruckIcon,
  AnimatedWalletIcon,
} from "@/components/AnimatedIcons";
import { apiFetch } from "@/lib/api";
import type { CourierConfigItem, MerchantSubscription, Order, Product, Store } from "@/types/zellpro";

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default function AdminOverviewPage() {
  const [store, setStore] = useState<Store | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [sub, setSub] = useState<MerchantSubscription | null>(null);
  const [couriers, setCouriers] = useState<CourierConfigItem[]>([]);
  const [waEnabled, setWaEnabled] = useState(false);
  const [salesRange, setSalesRange] = useState<"today" | "week" | "month">("week");
  const [hoveredBarIdx, setHoveredBarIdx] = useState<number | null>(null);

  useEffect(() => {
    Promise.all([
      apiFetch<Store>("/api/v1/store/", { auth: true }).catch(() => null),
      apiFetch<Product[]>("/api/v1/products/", { auth: true }).catch(() => []),
      apiFetch<Order[]>("/api/v1/orders/", { auth: true }).catch(() => []),
      apiFetch<MerchantSubscription>("/api/v1/billing/subscription/", { auth: true }).catch(() => null),
      apiFetch<CourierConfigItem[]>("/api/v1/shipping/couriers/", { auth: true }).catch(() => []),
      apiFetch<{ is_enabled: boolean }>("/api/v1/notifications/whatsapp/config/", { auth: true }).catch(() => ({
        is_enabled: false,
      })),
    ]).then(([st, p, o, s, c, w]) => {
      setStore(st);
      setProducts(p);
      setOrders(o);
      setSub(s);
      setCouriers(c);
      setWaEnabled(Boolean(w?.is_enabled));
    });
  }, []);

  const ordersToConfirm = orders.filter((o) => o.status === "pending" || o.status === "confirmed").length;
  const toBeShipped = orders.filter(
    (o) => !o.awb_number && !["cancelled", "delivered", "rto"].includes(o.status)
  ).length;
  const codPendingAmount = orders
    .filter((o) => o.payment_method === "COD" && o.payment_status !== "paid" && o.status !== "cancelled")
    .reduce((acc, o) => acc + Number(o.total_amount || 0), 0);
  const lowStockCount = products.filter((p) => p.stock_qty <= 5).length;

  const nonCancelledOrders = orders.filter((o) => o.status !== "cancelled");
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const filteredOrders = nonCancelledOrders.filter((o) => {
    const created = new Date(o.created_at);
    if (salesRange === "today") {
      return created >= startOfToday;
    }
    const cutoff = new Date(startOfToday);
    cutoff.setDate(cutoff.getDate() - (salesRange === "week" ? 6 : 29));
    return created >= cutoff;
  });

  const filteredRevenue = filteredOrders.reduce((acc, o) => acc + Number(o.total_amount || 0), 0);
  const codOrdersCount = filteredOrders.filter((o) => o.payment_method === "COD").length;
  const prepaidOrdersCount = filteredOrders.filter((o) => o.payment_method === "PREPAID").length;

  const chartBuckets: Array<{ label: string; amount: number; count: number }> = (() => {
    if (salesRange === "today") {
      const slots = [
        { label: "12a–4a", start: 0, end: 4 },
        { label: "4a–8a", start: 4, end: 8 },
        { label: "8a–12p", start: 8, end: 12 },
        { label: "12p–4p", start: 12, end: 16 },
        { label: "4p–8p", start: 16, end: 20 },
        { label: "8p–12a", start: 20, end: 24 },
      ];
      return slots.map((slot) => {
        const matching = filteredOrders.filter((o) => {
          const hr = new Date(o.created_at).getHours();
          return hr >= slot.start && hr < slot.end;
        });
        return {
          label: slot.label,
          amount: matching.reduce((sum, o) => sum + Number(o.total_amount || 0), 0),
          count: matching.length,
        };
      });
    }

    if (salesRange === "week") {
      return Array.from({ length: 7 }, (_, idx) => {
        const d = new Date(startOfToday);
        d.setDate(d.getDate() - (6 - idx));
        const nextD = new Date(d);
        nextD.setDate(nextD.getDate() + 1);
        const label = d.toLocaleDateString("en-IN", { weekday: "short" });
        const matching = nonCancelledOrders.filter((o) => {
          const dt = new Date(o.created_at);
          return dt >= d && dt < nextD;
        });
        return {
          label,
          amount: matching.reduce((sum, o) => sum + Number(o.total_amount || 0), 0),
          count: matching.length,
        };
      });
    }

    // 30-day view grouped into 6 five-day buckets
    return Array.from({ length: 6 }, (_, idx) => {
      const bucketStart = new Date(startOfToday);
      bucketStart.setDate(bucketStart.getDate() - (29 - idx * 5));
      const bucketEnd = new Date(bucketStart);
      bucketEnd.setDate(bucketEnd.getDate() + 5);
      const label = bucketStart.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
      const matching = nonCancelledOrders.filter((o) => {
        const dt = new Date(o.created_at);
        return dt >= bucketStart && dt < bucketEnd;
      });
      return {
        label,
        amount: matching.reduce((sum, o) => sum + Number(o.total_amount || 0), 0),
        count: matching.length,
      };
    });
  })();

  const rawMax = Math.max(0, ...chartBuckets.map((b) => b.amount));
  const maxBar = rawMax > 0 ? Math.ceil(rawMax / 500) * 500 : 1000;
  const activeBucket = hoveredBarIdx !== null ? chartBuckets[hoveredBarIdx] : null;

  const activeCouriers = couriers.filter((c) => c.is_enabled).map((c) => c.provider.toUpperCase());

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Editorial Greeting + Direct Actions */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#059669]">Operations Ledger</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#162338] sm:text-[28px]">
            {getGreeting()}, {store?.name || "Merchant"}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/products"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#04CE78] px-3.5 py-2 text-xs font-bold text-[#0F241B] transition hover:bg-[#03b86b]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Product
          </Link>
          <Link
            href="/admin/builder"
            className="group inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#162338] transition hover:border-[#162338]"
          >
            <AnimatedBrushIcon className="h-3.5 w-3.5 text-[#162338]" />
            Customize Site
          </Link>
        </div>
      </div>

      {/* Connected 4-Column Operations Strip (1px hairline dividers) */}
      <section className="grid divide-y divide-stone-200 overflow-hidden rounded-xl border border-stone-200 bg-white sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
        <Link href="/admin/orders" className="group p-5 transition hover:bg-[#FAFAF8]">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">Orders to Confirm</span>
            <AnimatedBellIcon className="h-4 w-4 text-[#162338]" active={ordersToConfirm > 0} />
          </div>
          <p className="mt-4 font-mono text-2xl font-bold text-[#162338]">{ordersToConfirm}</p>
          <p className="mt-1 text-[11px] text-slate-400">Open fulfillment queue →</p>
        </Link>

        <Link href="/admin/orders" className="group p-5 transition hover:bg-[#FAFAF8]">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">To be Shipped</span>
            <AnimatedTruckIcon className="h-4 w-4 text-[#059669]" />
          </div>
          <p className="mt-4 font-mono text-2xl font-bold text-[#162338]">{toBeShipped}</p>
          <p className="mt-1 text-[11px] text-slate-400">Generate courier AWB →</p>
        </Link>

        <Link href="/admin/orders" className="group p-5 transition hover:bg-[#FAFAF8]">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">COD to Collect</span>
            <AnimatedWalletIcon className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-4 font-mono text-2xl font-bold text-[#162338]">₹{codPendingAmount.toFixed(0)}</p>
          <p className="mt-1 text-[11px] text-slate-400">Cash on delivery pending →</p>
        </Link>

        <Link href="/admin/products" className="group p-5 transition hover:bg-[#FAFAF8]">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">Low Stock Items</span>
            <AnimatedPackageIcon className="h-4 w-4 text-rose-500" />
          </div>
          <p className="mt-4 font-mono text-2xl font-bold text-[#162338]">{lowStockCount}</p>
          <p className="mt-1 text-[11px] text-slate-400">
            {lowStockCount > 0 ? "Restock products →" : "Inventory healthy →"}
          </p>
        </Link>
      </section>

      {/* Asymmetric 7/5 Workspace */}
      <section className="grid gap-6 lg:grid-cols-12">
        {/* Left: Sales & 7-Day Dispatch Bar Ledger */}
        <div className="rounded-xl border border-stone-200 bg-white p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-4">
            <div>
              <h2 className="text-sm font-bold text-[#162338]">Revenue &amp; Order Flow</h2>
              <p className="text-xs text-slate-500">Gross storefront sales across COD and Prepaid</p>
            </div>
            <div className="inline-flex rounded-lg border border-stone-200 bg-[#F7F7F4] p-0.5 text-xs font-semibold">
              {(["today", "week", "month"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setSalesRange(r)}
                  className={`rounded-md px-2.5 py-1 capitalize transition ${
                    salesRange === r ? "bg-[#162338] text-white" : "text-slate-600 hover:text-[#162338]"
                  }`}
                >
                  {r === "week" ? "7D" : r}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-baseline justify-between gap-4">
            <div>
              <p className="font-mono text-3xl font-bold text-[#162338]">₹{filteredRevenue.toFixed(2)}</p>
              <p className="mt-0.5 text-xs text-slate-500">
                {activeBucket
                  ? `${activeBucket.label}: ₹${activeBucket.amount.toFixed(2)} (${activeBucket.count} order${activeBucket.count === 1 ? "" : "s"})`
                  : `${filteredOrders.length} orders in range`}
              </p>
            </div>
            <div className="flex gap-2 font-mono text-xs">
              <span className="rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 font-semibold text-amber-800">
                COD {codOrdersCount}
              </span>
              <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-800">
                PREPAID {prepaidOrdersCount}
              </span>
            </div>
          </div>

          {/* Interactive Revenue Bar Chart with Y-Axis & Pixel Heights */}
          <div className="mt-5 rounded-xl border border-stone-100 bg-[#FAFAF8] p-4">
            <div className="flex gap-3">
              {/* Y-Axis Labels */}
              <div className="flex h-[140px] flex-col justify-between text-right font-mono text-[10px] text-slate-400">
                <span>₹{maxBar >= 1000 ? `${(maxBar / 1000).toFixed(1)}k` : maxBar}</span>
                <span>₹{maxBar >= 2000 ? `${(maxBar / 2000).toFixed(1)}k` : Math.round(maxBar / 2)}</span>
                <span>₹0</span>
              </div>

              {/* Plot Area */}
              <div className="relative flex-1">
                {/* Horizontal Guide Lines */}
                <div className="pointer-events-none absolute inset-0 flex h-[140px] flex-col justify-between">
                  <div className="border-b border-dashed border-stone-200" />
                  <div className="border-b border-dashed border-stone-200" />
                  <div className="border-b border-stone-300" />
                </div>

                {/* Bars */}
                <div
                  className="relative grid h-[140px] items-end gap-2.5 px-1"
                  style={{ gridTemplateColumns: `repeat(${chartBuckets.length}, minmax(0, 1fr))` }}
                >
                  {chartBuckets.map((bar, idx) => {
                    const barPx = bar.amount > 0 ? Math.max(10, Math.round((bar.amount / maxBar) * 136)) : 3;
                    const isHovered = hoveredBarIdx === idx;
                    return (
                      <div
                        key={bar.label}
                        onMouseEnter={() => setHoveredBarIdx(idx)}
                        onMouseLeave={() => setHoveredBarIdx(null)}
                        className="group relative flex h-full cursor-pointer flex-col items-center justify-end"
                      >
                        {isHovered && (
                          <div className="absolute -top-7 z-10 whitespace-nowrap rounded bg-[#162338] px-2 py-0.5 font-mono text-[10px] font-semibold text-white shadow">
                            ₹{bar.amount.toFixed(0)}
                          </div>
                        )}
                        <div
                          className={`w-full max-w-[30px] rounded-t transition-all duration-200 ${
                            bar.amount > 0
                              ? isHovered
                                ? "bg-[#162338]"
                                : "bg-[#04CE78]"
                              : "bg-stone-300/70"
                          }`}
                          style={{ height: `${barPx}px` }}
                        />
                      </div>
                    );
                  })}
                </div>

                {/* X-Axis Labels */}
                <div
                  className="mt-2 grid gap-2.5 px-1 text-center"
                  style={{ gridTemplateColumns: `repeat(${chartBuckets.length}, minmax(0, 1fr))` }}
                >
                  {chartBuckets.map((bar) => (
                    <span key={bar.label} className="truncate font-mono text-[10px] font-medium text-slate-500">
                      {bar.label}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Store Stack Status */}
        <div className="flex flex-col justify-between rounded-xl border border-stone-200 bg-white p-6 lg:col-span-5">
          <div>
            <h2 className="text-sm font-bold text-[#162338]">Connected Infrastructure</h2>
            <p className="text-xs text-slate-500">Live configuration across your store stack</p>

            <div className="mt-4 divide-y divide-stone-100 text-xs">
              <Link href="/admin/products" className="flex items-center justify-between py-3 hover:text-[#059669]">
                <div>
                  <p className="font-semibold text-[#162338]">Product Catalog</p>
                  <p className="text-slate-500">
                    {products.length} of {sub?.plan.max_products ?? 50} items published
                  </p>
                </div>
                <ArrowUpRight className="h-4 w-4 text-slate-400" />
              </Link>

              <Link href="/admin/builder" className="flex items-center justify-between py-3 hover:text-[#059669]">
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-4 w-4 rounded border border-stone-300"
                    style={{ backgroundColor: store?.theme_config?.accent_color || "#04CE78" }}
                  />
                  <div>
                    <p className="font-semibold text-[#162338]">Storefront Theme</p>
                    <p className="text-slate-500">{store?.custom_domain || `${store?.slug}.zellpro.in`}</p>
                  </div>
                </div>
                <ArrowUpRight className="h-4 w-4 text-slate-400" />
              </Link>

              <Link href="/admin/settings/couriers" className="flex items-center justify-between py-3 hover:text-[#059669]">
                <div>
                  <p className="font-semibold text-[#162338]">Courier Engine</p>
                  <p className="text-slate-500">
                    {activeCouriers.length > 0 ? activeCouriers.join(", ") : "Configure Shiprocket / Delhivery / DTDC"}
                  </p>
                </div>
                <span
                  className={`h-2 w-2 rounded-full ${
                    activeCouriers.length > 0 ? "bg-[#04CE78]" : "bg-stone-300"
                  }`}
                />
              </Link>

              <Link href="/admin/settings/whatsapp" className="flex items-center justify-between py-3 hover:text-[#059669]">
                <div>
                  <p className="font-semibold text-[#162338]">WhatsApp Business (BYO)</p>
                  <p className="text-slate-500">{waEnabled ? "Cloud API active" : "Not connected yet"}</p>
                </div>
                <span className={`h-2 w-2 rounded-full ${waEnabled ? "bg-[#04CE78]" : "bg-stone-300"}`} />
              </Link>

              <Link href="/admin/settings/domains" className="flex items-center justify-between py-3 hover:text-[#059669]">
                <div>
                  <p className="font-semibold text-[#162338]">Custom Domain</p>
                  <p className="text-slate-500">{store?.custom_domain || "Use your own web address"}</p>
                </div>
                <ArrowUpRight className="h-4 w-4 text-slate-400" />
              </Link>
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between rounded-lg bg-[#131E30] p-4 text-white">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Cashfree Plan</p>
              <p className="mt-0.5 text-sm font-bold">
                {sub?.plan.name || "Starter"} •{" "}
                <span className="capitalize text-[#04CE78]">{sub?.status || "trialing"}</span>
              </p>
            </div>
            <Link
              href="/admin/settings"
              className="rounded-md bg-[#04CE78] px-3 py-1.5 text-xs font-bold text-[#0F241B] hover:bg-[#03b86b]"
            >
              Manage
            </Link>
          </div>
        </div>
      </section>

      {/* Live Order Queue */}
      <section className="rounded-xl border border-stone-200 bg-white p-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-[#162338]">Recent Orders</h2>
            <p className="text-xs text-slate-500">Latest storefront checkouts</p>
          </div>
          <Link href="/admin/orders" className="text-xs font-bold text-[#059669] hover:underline">
            Manage all orders →
          </Link>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-stone-200 text-[11px] uppercase text-slate-400">
              <tr>
                <th className="py-2.5 pr-4">Order</th>
                <th className="py-2.5 pr-4">Buyer</th>
                <th className="py-2.5 pr-4">Method</th>
                <th className="py-2.5 pr-4">Amount</th>
                <th className="py-2.5 pr-4">Courier / AWB</th>
                <th className="py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {orders.slice(0, 5).map((o) => (
                <tr key={o.id} className="hover:bg-[#FAFAF8]">
                  <td className="py-3 pr-4 font-mono font-bold text-[#162338]">{o.order_number}</td>
                  <td className="py-3 pr-4 text-slate-600">
                    {o.customer_name} • {o.shipping_city}
                  </td>
                  <td className="py-3 pr-4">
                    <span
                      className={`rounded px-2 py-0.5 font-mono text-[11px] font-semibold ${
                        o.payment_method === "COD"
                          ? "bg-amber-50 text-amber-800"
                          : "bg-emerald-50 text-emerald-800"
                      }`}
                    >
                      {o.payment_method}
                    </span>
                  </td>
                  <td className="py-3 pr-4 font-mono font-semibold text-[#162338]">₹{o.total_amount}</td>
                  <td className="py-3 pr-4 font-mono text-[11px] text-slate-600">
                    {o.awb_number ? `${o.courier_name || o.courier_provider}: ${o.awb_number}` : "Pending AWB"}
                  </td>
                  <td className="py-3 capitalize text-slate-700">{o.status.replace(/_/g, " ")}</td>
                </tr>
              ))}
              {orders.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-400">
                    No orders yet. Share your storefront URL to receive your first order.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
