"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Calendar, ChevronLeft, ChevronRight, Printer, RefreshCw, Search, Truck, X } from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { Order } from "@/types/zellpro";

type FilterTab = "all" | "unconfirmed" | "unshipped" | "shipped" | "unpaid" | "cancelled";
type DateRangeFilter = "all" | "today" | "last7" | "this_month" | "custom";

function formatOrderDate(iso: string): string {
  const dt = new Date(iso);
  const now = new Date();
  const isToday = dt.toDateString() === now.toDateString();
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const timeStr = dt.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
  if (isToday) return `Today, ${timeStr}`;
  if (dt.toDateString() === yesterday.toDateString()) return `Yesterday, ${timeStr}`;
  return dt.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function getStatusPillStyle(status: string): string {
  switch (status) {
    case "pending":
      return "bg-orange-50 text-orange-700";
    case "confirmed":
    case "packed":
      return "bg-sky-50 text-sky-700";
    case "shipped":
    case "out_for_delivery":
      return "bg-indigo-50 text-indigo-700";
    case "delivered":
      return "bg-emerald-50 text-emerald-700";
    case "cancelled":
    case "rto":
      return "bg-rose-50 text-rose-700";
    default:
      return "bg-stone-100 text-slate-700";
  }
}

export default function AdminOrdersPage() {
  const router = useRouter();
  const [orders, setOrders] = useState<Order[]>([]);
  const [activeTab, setActiveTab] = useState<FilterTab>("all");
  const [search, setSearch] = useState("");
  const [dateFilter, setDateFilter] = useState<DateRangeFilter>("all");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selected, setSelected] = useState<number[]>([]);
  const [courierProvider, setCourierProvider] = useState<string>("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function loadOrders() {
    setBusy(true);
    try {
      const ord = await apiFetch<Order[]>("/api/v1/orders/", { auth: true });
      setOrders(ord);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    loadOrders();
  }, []);

  const counts = useMemo(() => {
    return {
      all: orders.length,
      unconfirmed: orders.filter((o) => o.status === "pending").length,
      unshipped: orders.filter(
        (o) => !o.awb_number && !["cancelled", "delivered", "rto"].includes(o.status)
      ).length,
      shipped: orders.filter((o) => ["shipped", "out_for_delivery", "delivered"].includes(o.status)).length,
      unpaid: orders.filter((o) => o.payment_status !== "paid" && o.status !== "cancelled").length,
      cancelled: orders.filter((o) => o.status === "cancelled" || o.status === "rto").length,
    };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const last7Start = new Date(startOfToday);
    last7Start.setDate(last7Start.getDate() - 6);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const customStart = customFrom ? new Date(`${customFrom}T00:00:00`) : null;
    const customEnd = customTo ? new Date(`${customTo}T23:59:59.999`) : null;

    return orders.filter((o) => {
      if (activeTab === "unconfirmed" && o.status !== "pending") return false;
      if (
        activeTab === "unshipped" &&
        (Boolean(o.awb_number) || ["cancelled", "delivered", "rto"].includes(o.status))
      ) {
        return false;
      }
      if (activeTab === "shipped" && !["shipped", "out_for_delivery", "delivered"].includes(o.status)) {
        return false;
      }
      if (activeTab === "unpaid" && (o.payment_status === "paid" || o.status === "cancelled")) {
        return false;
      }
      if (activeTab === "cancelled" && o.status !== "cancelled" && o.status !== "rto") {
        return false;
      }

      const created = new Date(o.created_at);
      if (dateFilter === "today" && created < startOfToday) return false;
      if (dateFilter === "last7" && created < last7Start) return false;
      if (dateFilter === "this_month" && created < monthStart) return false;
      if (dateFilter === "custom") {
        if (customStart && created < customStart) return false;
        if (customEnd && created > customEnd) return false;
      }

      if (!q) return true;
      return (
        o.order_number.toLowerCase().includes(q) ||
        o.customer_name.toLowerCase().includes(q) ||
        o.customer_phone.toLowerCase().includes(q) ||
        (o.customer_email || "").toLowerCase().includes(q) ||
        (o.awb_number || "").toLowerCase().includes(q)
      );
    });
  }, [orders, activeTab, search, dateFilter, customFrom, customTo]);

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paginatedOrders = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredOrders.slice(start, start + pageSize);
  }, [filteredOrders, currentPage, pageSize]);

  useEffect(() => {
    setPage(1);
  }, [activeTab, search, dateFilter, customFrom, customTo, pageSize]);

  function toggle(id: number) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function togglePageAll() {
    const pageIds = paginatedOrders.map((o) => o.id);
    const allPageSelected = pageIds.length > 0 && pageIds.every((id) => selected.includes(id));
    if (allPageSelected) {
      setSelected((prev) => prev.filter((id) => !pageIds.includes(id)));
    } else {
      setSelected((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  }

  async function handleBookAWB(orderIds: number[], providerOverride?: string) {
    if (orderIds.length === 0) return;
    setBusy(true);
    setNotice("");
    try {
      const res = await apiFetch<{ booked_count: number }>("/api/v1/shipping/book/", {
        method: "POST",
        auth: true,
        body: JSON.stringify({
          order_ids: orderIds,
          provider: providerOverride || courierProvider || undefined,
        }),
      });
      setNotice(`Generated courier AWB tracking codes for ${res.booked_count} order(s) and queued WhatsApp alerts.`);
      await loadOrders();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Failed to book shipment");
    } finally {
      setBusy(false);
    }
  }

  function openBulkPrint(mode: "label" | "invoice", explicitIds?: number[]) {
    const targetIds = explicitIds || selected;
    if (targetIds.length === 0) return;
    router.push(`/admin/orders/print?ids=${targetIds.join(",")}&mode=${mode}`);
  }

  const tabs: Array<{ key: FilterTab; label: string; count?: number }> = [
    { key: "all", label: "All" },
    { key: "unconfirmed", label: "Unconfirmed", count: counts.unconfirmed },
    { key: "unshipped", label: "Unshipped", count: counts.unshipped },
    { key: "shipped", label: "Shipped", count: counts.shipped },
    { key: "unpaid", label: "Unpaid", count: counts.unpaid },
    { key: "cancelled", label: "Cancelled / RTO", count: counts.cancelled },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#162338]">Orders</h1>
          <p className="mt-0.5 text-sm text-slate-500">Manage and track customer orders.</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadOrders}
            className="rounded-xl border border-stone-200 bg-white p-2.5 text-slate-600 transition hover:border-[#162338] hover:text-[#162338]"
            title="Refresh orders"
          >
            <RefreshCw className={`h-4 w-4 ${busy ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {tabs.map((t) => {
          const active = activeTab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setActiveTab(t.key)}
              className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                active
                  ? "bg-[#162338] text-white"
                  : "border border-stone-200 bg-white text-slate-600 hover:border-stone-300"
              }`}
            >
              <span>{t.label}</span>
              {typeof t.count === "number" && (
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                    active ? "bg-white/20 text-white" : "bg-stone-100 text-[#162338]"
                  }`}
                >
                  {t.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Search + Date Filtering */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by order number, customer name, phone, or AWB..."
              className="w-full rounded-xl border border-stone-200 bg-white py-2.5 pl-10 pr-4 text-sm text-[#162338] placeholder:text-slate-400 focus:border-[#162338] focus:outline-none"
            />
          </div>

          <div className="relative inline-flex items-center">
            <Calendar className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
            <select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value as DateRangeFilter)}
              className="rounded-xl border border-stone-200 bg-white py-2.5 pl-9 pr-4 text-xs font-semibold text-[#162338] focus:border-[#162338] focus:outline-none"
            >
              <option value="all">All Dates</option>
              <option value="today">Today</option>
              <option value="last7">Last 7 Days</option>
              <option value="this_month">This Month</option>
              <option value="custom">Custom Date</option>
            </select>
          </div>
        </div>

        {dateFilter === "custom" && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-xs">
            <span className="font-semibold text-slate-500">From:</span>
            <input
              type="date"
              value={customFrom}
              onChange={(e) => setCustomFrom(e.target.value)}
              className="rounded-lg border border-stone-200 px-2.5 py-1 text-xs text-[#162338]"
            />
            <span className="font-semibold text-slate-500">To:</span>
            <input
              type="date"
              value={customTo}
              onChange={(e) => setCustomTo(e.target.value)}
              className="rounded-lg border border-stone-200 px-2.5 py-1 text-xs text-[#162338]"
            />
            {(customFrom || customTo) && (
              <button
                type="button"
                onClick={() => {
                  setCustomFrom("");
                  setCustomTo("");
                }}
                className="ml-1 text-xs font-semibold text-rose-600 hover:underline"
              >
                Clear dates
              </button>
            )}
          </div>
        )}
      </div>

      {notice && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice("")}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Bulk Fulfillment & Print Toolbar (contextual when orders selected, or quick bulk print) */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white px-4 py-2.5">
        <span className="text-xs font-medium text-slate-500">
          {selected.length > 0
            ? `${selected.length} order(s) selected`
            : `Showing ${filteredOrders.length} order(s)`}
        </span>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={courierProvider}
            onChange={(e) => setCourierProvider(e.target.value)}
            className="rounded-lg border border-stone-200 bg-[#FAFAF8] px-2.5 py-1.5 text-xs font-semibold text-[#162338]"
          >
            <option value="">Default Courier</option>
            <option value="shiprocket">Shiprocket</option>
            <option value="delhivery">Delhivery</option>
            <option value="dtdc">DTDC</option>
          </select>
          <button
            type="button"
            disabled={selected.length === 0 || busy}
            onClick={() => handleBookAWB(selected)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#04CE78] px-3 py-1.5 text-xs font-bold text-[#0F241B] transition hover:bg-[#03b86b] disabled:opacity-40"
          >
            <Truck className="h-3.5 w-3.5" />
            Generate AWB ({selected.length})
          </button>
          <button
            type="button"
            disabled={selected.length === 0}
            onClick={() => openBulkPrint("label")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#162338] hover:border-[#162338] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Printer className="h-3.5 w-3.5" />
            Print Labels ({selected.length})
          </button>
          <button
            type="button"
            disabled={selected.length === 0}
            onClick={() => openBulkPrint("invoice")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#162338] hover:border-[#162338] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Printer className="h-3.5 w-3.5" />
            Print Invoices ({selected.length})
          </button>
        </div>
      </div>

      {/* Orders Table */}
      <div className="overflow-hidden rounded-xl border border-stone-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-stone-200 bg-[#FAFAF8] text-xs font-semibold text-slate-500">
              <tr>
                <th className="w-10 px-4 py-3.5">
                  <input
                    type="checkbox"
                    checked={
                      paginatedOrders.length > 0 &&
                      paginatedOrders.every((o) => selected.includes(o.id))
                    }
                    onChange={togglePageAll}
                  />
                </th>
                <th className="px-4 py-3.5">Order</th>
                <th className="px-4 py-3.5">Customer</th>
                <th className="px-4 py-3.5">Items</th>
                <th className="px-4 py-3.5">Amount</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5">Payment</th>
                <th className="px-4 py-3.5">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {paginatedOrders.map((o) => {
                const itemsCount = o.items.reduce((sum, item) => sum + item.quantity, 0);
                const isPaid = o.payment_status === "paid";

                return (
                  <tr
                    key={o.id}
                    onClick={() => router.push(`/admin/orders/${o.id}`)}
                    className="cursor-pointer transition hover:bg-[#FAFAF8]"
                  >
                    <td className="px-4 py-3.5" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={selected.includes(o.id)}
                        onChange={() => toggle(o.id)}
                      />
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-mono font-bold text-[#162338]">{o.order_number}</p>
                      {o.awb_number && (
                        <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                          {o.courier_name || o.courier_provider}: {o.awb_number}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 font-medium text-[#162338]">{o.customer_name}</td>
                    <td className="px-4 py-3.5 font-mono text-slate-600">{itemsCount}</td>
                    <td className="px-4 py-3.5 font-mono font-semibold text-[#162338]">
                      ₹{Number(o.total_amount).toFixed(2)}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${getStatusPillStyle(
                          o.status
                        )}`}
                      >
                        {o.status === "pending" ? "Unconfirmed" : o.status.replace(/_/g, " ")}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          isPaid
                            ? "bg-emerald-50 text-emerald-700"
                            : o.payment_method === "COD"
                              ? "bg-amber-50 text-amber-800"
                              : "bg-sky-50 text-sky-700"
                        }`}
                      >
                        {isPaid ? "Paid" : o.payment_method === "COD" ? "COD Pending" : "Unpaid"}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-slate-500">{formatOrderDate(o.created_at)}</td>
                  </tr>
                );
              })}

              {filteredOrders.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-sm text-slate-400">
                    No orders match this filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 bg-[#FAFAF8] px-4 py-3 text-xs">
          <div className="flex items-center gap-3 text-slate-500">
            <span>
              {filteredOrders.length === 0
                ? "0 orders"
                : `Showing ${(currentPage - 1) * pageSize + 1}–${Math.min(
                    currentPage * pageSize,
                    filteredOrders.length
                  )} of ${filteredOrders.length}`}
            </span>
            <select
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
              className="rounded-lg border border-stone-200 bg-white px-2 py-1 text-xs font-semibold text-[#162338]"
            >
              <option value={10}>10 / page</option>
              <option value={25}>25 / page</option>
              <option value={50}>50 / page</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1 font-semibold text-[#162338] hover:border-[#162338] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </button>
            <span className="px-2 font-mono font-semibold text-[#162338]">
              Page {currentPage} of {totalPages}
            </span>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1 font-semibold text-[#162338] hover:border-[#162338] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

    </div>
  );
}
