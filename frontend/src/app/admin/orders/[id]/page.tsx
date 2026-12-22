"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Box,
  Check,
  ChevronDown,
  Copy,
  MoreVertical,
  Plus,
  Printer,
  Truck,
  X,
  XCircle,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { Order } from "@/types/zellpro";

function formatPlacedDate(iso: string): string {
  const dt = new Date(iso);
  const now = new Date();
  const isToday = dt.toDateString() === now.toDateString();
  const timeStr = dt.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
  if (isToday) return `Placed Today, ${timeStr}`;
  return `Placed ${dt.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}, ${timeStr}`;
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

export default function AdminOrderDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const orderId = params.id;

  const [order, setOrder] = useState<Order | null>(null);
  const [notice, setNotice] = useState("");
  const [copiedKey, setCopiedKey] = useState<string>("");
  const [busy, setBusy] = useState(false);

  // Dropdowns & modals
  const [printOpen, setPrintOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [editPaymentStatus, setEditPaymentStatus] = useState("paid");
  const [editCodVerified, setEditCodVerified] = useState(false);

  const [shippingModalOpen, setShippingModalOpen] = useState(false);
  const [editCourierProvider, setEditCourierProvider] = useState("shiprocket");
  const [editCourierName, setEditCourierName] = useState("");
  const [editAwb, setEditAwb] = useState("");

  async function loadOrder() {
    const data = await apiFetch<Order>(`/api/v1/orders/${orderId}/`, { auth: true });
    setOrder(data);
  }

  useEffect(() => {
    loadOrder();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);

  if (!order) {
    return <div className="py-12 text-sm text-slate-500">Loading order details...</div>;
  }

  function copyValue(key: string, text: string) {
    if (!text || typeof window === "undefined") return;
    navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(""), 1600);
  }

  async function patchOrder(payload: Record<string, unknown>, msg?: string) {
    if (!order) return;
    setBusy(true);
    try {
      const updated = await apiFetch<Order>(`/api/v1/orders/${order.id}/`, {
        method: "PATCH",
        auth: true,
        body: JSON.stringify(payload),
      });
      setOrder(updated);
      if (msg) setNotice(msg);
    } finally {
      setBusy(false);
    }
  }

  async function autoBookAWB(provider = "") {
    if (!order) return;
    setBusy(true);
    setNotice("");
    try {
      await apiFetch("/api/v1/shipping/book/", {
        method: "POST",
        auth: true,
        body: JSON.stringify({ order_ids: [order.id], provider: provider || undefined }),
      });
      await loadOrder();
      setNotice("Courier AWB generated and WhatsApp tracking alert queued.");
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Failed to generate AWB");
    } finally {
      setBusy(false);
    }
  }

  function openPaymentModal() {
    if (!order) return;
    setEditPaymentStatus(order.payment_status);
    setEditCodVerified(order.cod_verified);
    setPaymentModalOpen(true);
  }

  async function savePaymentModal(e: React.FormEvent) {
    e.preventDefault();
    await patchOrder(
      { payment_status: editPaymentStatus, cod_verified: editCodVerified },
      "Payment status updated."
    );
    setPaymentModalOpen(false);
  }

  function openShippingModal() {
    if (!order) return;
    setEditCourierProvider(order.courier_provider || "shiprocket");
    setEditCourierName(order.courier_name || "");
    setEditAwb(order.awb_number || "");
    setShippingModalOpen(true);
  }

  async function saveShippingModal(e: React.FormEvent) {
    e.preventDefault();
    await patchOrder(
      {
        courier_provider: editCourierProvider,
        courier_name: editCourierName || editCourierProvider.toUpperCase(),
        awb_number: editAwb.trim(),
      },
      "Shipping details updated."
    );
    setShippingModalOpen(false);
  }

  const isPaid = order.payment_status === "paid";
  const fullAddress = `${order.shipping_address}, ${order.shipping_city}, ${order.shipping_state}, ${order.shipping_pincode}, India`;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
        <Link href="/admin/orders" className="inline-flex items-center gap-1.5 hover:text-[#162338]">
          <ArrowLeft className="h-3.5 w-3.5" />
          All Orders
        </Link>
        <span>›</span>
        <span className="font-mono font-bold text-[#162338]">{order.order_number}</span>
      </div>

      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-stone-200 bg-amber-50 text-amber-700">
            <Box className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-mono text-2xl font-extrabold tracking-tight text-[#162338]">
                {order.order_number}
              </h1>
              <button
                type="button"
                onClick={() => copyValue("order_num", order.order_number)}
                className="rounded p-1 text-slate-400 hover:bg-stone-100 hover:text-[#162338]"
                title="Copy order number"
              >
                {copiedKey === "order_num" ? <Check className="h-4 w-4 text-[#04CE78]" /> : <Copy className="h-4 w-4" />}
              </button>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">{formatPlacedDate(order.created_at)}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${getStatusPillStyle(
                  order.status
                )}`}
              >
                {order.status === "pending" ? "Unconfirmed" : order.status.replace(/_/g, " ")}
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  isPaid
                    ? "bg-emerald-50 text-emerald-700"
                    : order.payment_method === "COD"
                      ? "bg-amber-50 text-amber-800"
                      : "bg-sky-50 text-sky-700"
                }`}
              >
                {isPaid ? "Paid" : order.payment_method === "COD" ? "COD Pending" : "Unpaid"}
              </span>
            </div>
          </div>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            className="rounded-xl border border-stone-200 bg-white p-2 text-slate-600 hover:border-[#162338]"
          >
            <MoreVertical className="h-4 w-4" />
          </button>

          {moreOpen && (
            <div className="absolute right-0 top-11 z-20 w-48 rounded-xl border border-stone-200 bg-white p-1.5 text-xs shadow-lg">
              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  patchOrder({ status: "packed" }, "Marked as packed.");
                }}
                className="block w-full rounded-lg px-3 py-2 text-left font-medium text-[#162338] hover:bg-stone-50"
              >
                Mark Packed
              </button>
              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  patchOrder({ status: "out_for_delivery" }, "Marked Out for Delivery (WhatsApp sent).");
                }}
                className="block w-full rounded-lg px-3 py-2 text-left font-medium text-[#162338] hover:bg-stone-50"
              >
                Mark Out for Delivery
              </button>
              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  patchOrder({ status: "delivered", payment_status: "paid" }, "Marked Delivered & Paid.");
                }}
                className="block w-full rounded-lg px-3 py-2 text-left font-medium text-emerald-700 hover:bg-emerald-50"
              >
                Mark Delivered
              </button>
              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  patchOrder({ status: "rto" }, "Marked as RTO.");
                }}
                className="block w-full rounded-lg px-3 py-2 text-left font-medium text-rose-600 hover:bg-rose-50"
              >
                Mark RTO
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Action Bar */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={openPaymentModal}
          className="rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#162338] hover:border-[#162338]"
        >
          Edit payment status
        </button>

        {order.status === "pending" && (
          <button
            type="button"
            disabled={busy}
            onClick={() => patchOrder({ status: "confirmed" }, "Order confirmed.")}
            className="rounded-xl bg-[#162338] px-4 py-2 text-xs font-bold text-white hover:bg-[#1f314d] disabled:opacity-50"
          >
            Confirm order
          </button>
        )}

        {(order.status === "confirmed" || order.status === "packed") && !order.awb_number && (
          <button
            type="button"
            disabled={busy}
            onClick={() => autoBookAWB()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#04CE78] px-4 py-2 text-xs font-bold text-[#0F241B] hover:bg-[#03b86b] disabled:opacity-50"
          >
            <Truck className="h-3.5 w-3.5" />
            Generate Courier AWB
          </button>
        )}

        {order.status === "shipped" && (
          <button
            type="button"
            disabled={busy}
            onClick={() => patchOrder({ status: "out_for_delivery" }, "Marked Out for Delivery.")}
            className="rounded-xl bg-[#162338] px-4 py-2 text-xs font-bold text-white hover:bg-[#1f314d]"
          >
            Mark Out for Delivery
          </button>
        )}

        {order.status === "out_for_delivery" && (
          <button
            type="button"
            disabled={busy}
            onClick={() => patchOrder({ status: "delivered", payment_status: "paid" }, "Marked Delivered.")}
            className="rounded-xl bg-[#04CE78] px-4 py-2 text-xs font-bold text-[#0F241B]"
          >
            Mark Delivered
          </button>
        )}

        <div className="relative">
          <button
            type="button"
            onClick={() => setPrintOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#162338] hover:border-[#162338]"
          >
            <Printer className="h-3.5 w-3.5" />
            Print
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          </button>
          {printOpen && (
            <div className="absolute left-0 top-10 z-20 w-44 rounded-xl border border-stone-200 bg-white p-1.5 text-xs shadow-lg">
              <button
                type="button"
                onClick={() => router.push(`/admin/orders/print?ids=${order.id}&mode=label`)}
                className="block w-full rounded-lg px-3 py-2 text-left font-medium text-[#162338] hover:bg-stone-50"
              >
                4×6 Thermal Label
              </button>
              <button
                type="button"
                onClick={() => router.push(`/admin/orders/print?ids=${order.id}&mode=invoice`)}
                className="block w-full rounded-lg px-3 py-2 text-left font-medium text-[#162338] hover:bg-stone-50"
              >
                A4 Tax Invoice
              </button>
            </div>
          )}
        </div>

        {order.status !== "cancelled" && order.status !== "delivered" && (
          <button
            type="button"
            disabled={busy}
            onClick={() => patchOrder({ status: "cancelled" }, "Order cancelled.")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50"
          >
            <XCircle className="h-3.5 w-3.5" />
            Cancel order
          </button>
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

      {/* Main 2-Column Detail Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Column (8 cols) */}
        <div className="space-y-5 lg:col-span-8">
          {/* Customer Details */}
          <section className="rounded-2xl border border-stone-200 bg-white p-6">
            <h2 className="text-sm font-bold text-[#162338]">Customer Details</h2>
            <div className="mt-4 space-y-3 text-xs">
              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-500">Receiver&apos;s Name:</span>
                <span className="inline-flex items-center gap-2 font-semibold text-[#162338]">
                  {order.customer_name}
                  <button
                    type="button"
                    onClick={() => copyValue("name", order.customer_name)}
                    className="text-slate-400 hover:text-[#162338]"
                  >
                    {copiedKey === "name" ? <Check className="h-3.5 w-3.5 text-[#04CE78]" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                </span>
              </div>

              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-500">Contact No:</span>
                <span className="inline-flex items-center gap-2 font-mono font-semibold text-[#162338]">
                  {order.customer_phone}
                  <button
                    type="button"
                    onClick={() => copyValue("phone", order.customer_phone)}
                    className="text-slate-400 hover:text-[#162338]"
                  >
                    {copiedKey === "phone" ? <Check className="h-3.5 w-3.5 text-[#04CE78]" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                </span>
              </div>

              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-500">Email:</span>
                <span className="inline-flex items-center gap-2 font-medium text-[#162338]">
                  {order.customer_email || "Not provided"}
                  {order.customer_email && (
                    <button
                      type="button"
                      onClick={() => copyValue("email", order.customer_email)}
                      className="text-slate-400 hover:text-[#162338]"
                    >
                      {copiedKey === "email" ? <Check className="h-3.5 w-3.5 text-[#04CE78]" /> : <Copy className="h-3.5 w-3.5" />}
                    </button>
                  )}
                </span>
              </div>
            </div>
          </section>

          {/* Payment */}
          <section className="rounded-2xl border border-stone-200 bg-white p-6">
            <h2 className="text-sm font-bold text-[#162338]">Payment</h2>
            <div className="mt-4 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Method</span>
                <span className="font-semibold text-[#162338]">
                  {order.payment_method === "COD" ? "Cash on Delivery (COD)" : "Prepaid Online"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Shipping option</span>
                <span className="font-semibold text-[#162338]">Home Delivery</span>
              </div>
            </div>
          </section>

          {/* Items */}
          <section className="rounded-2xl border border-stone-200 bg-white p-6">
            <h2 className="text-sm font-bold text-[#162338]">Items</h2>
            <div className="mt-4 divide-y divide-stone-100">
              {order.items.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-4 py-3.5">
                  <div className="flex items-center gap-3.5">
                    {item.image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.image_url}
                        alt={item.title}
                        className="h-14 w-14 shrink-0 rounded-xl border border-stone-200 bg-[#F4F3EF] object-cover"
                      />
                    ) : (
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-stone-200 bg-[#F4F3EF] text-slate-400">
                        <Box className="h-5 w-5" />
                      </div>
                    )}
                    <div>
                      <p className="text-xs font-bold uppercase text-[#162338]">{item.title}</p>
                      {item.variant_title && (
                        <p className="text-[11px] text-slate-500">{item.variant_title}</p>
                      )}
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        Qty: {item.quantity} • ₹{item.unit_price} each
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-sm font-bold text-[#162338]">₹{item.line_total}</span>
                </div>
              ))}
            </div>

            <div className="mt-3 space-y-1.5 border-t border-stone-200 pt-4 text-xs">
              <div className="flex justify-between text-slate-500">
                <span>Subtotal</span>
                <span className="font-mono">₹{order.subtotal}</span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>GST / Tax</span>
                <span className="font-mono">₹{order.tax_amount}</span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>Shipping</span>
                <span className="font-mono">₹{order.shipping_fee}</span>
              </div>
              {Number(order.cod_fee) > 0 && (
                <div className="flex justify-between text-slate-500">
                  <span>COD Fee</span>
                  <span className="font-mono">₹{order.cod_fee}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-stone-200 pt-2 text-sm font-extrabold text-[#162338]">
                <span>Total</span>
                <span className="font-mono">₹{order.total_amount}</span>
              </div>
            </div>
          </section>
        </div>

        {/* Right Column (4 cols) */}
        <div className="space-y-5 lg:col-span-4">
          {/* Delivery Address */}
          <section className="rounded-2xl border border-stone-200 bg-white p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#162338]">Delivery Address</h2>
              <button
                type="button"
                onClick={() => copyValue("addr", fullAddress)}
                className="text-slate-400 hover:text-[#162338]"
                title="Copy delivery address"
              >
                {copiedKey === "addr" ? <Check className="h-4 w-4 text-[#04CE78]" /> : <Copy className="h-4 w-4" />}
              </button>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-600">{fullAddress}</p>
          </section>

          {/* Shipping Details */}
          <section className="rounded-2xl border border-stone-200 bg-white p-6">
            <h2 className="text-sm font-bold text-[#162338]">Shipping Details</h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Update shipping details for this order. This information will be shown to the customer.
            </p>

            <div className="mt-4 space-y-4 text-xs">
              <div>
                <p className="font-semibold text-slate-500">Courier:</p>
                {order.courier_name || order.courier_provider ? (
                  <div className="mt-1 flex items-center justify-between">
                    <span className="font-bold text-[#162338]">
                      {order.courier_name || order.courier_provider}
                    </span>
                    <button
                      type="button"
                      onClick={openShippingModal}
                      className="text-[11px] font-semibold text-indigo-600 hover:underline"
                    >
                      Edit
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={openShippingModal}
                    className="mt-1.5 inline-flex items-center gap-1.5 font-semibold text-indigo-600 hover:underline"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Courier
                  </button>
                )}
              </div>

              <div>
                <p className="font-semibold text-slate-500">Tracking ID:</p>
                {order.awb_number ? (
                  <div className="mt-1 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-mono font-bold text-[#162338]">
                      {order.awb_number}
                      <button
                        type="button"
                        onClick={() => copyValue("awb", order.awb_number || "")}
                        className="text-slate-400 hover:text-[#162338]"
                      >
                        {copiedKey === "awb" ? <Check className="h-3.5 w-3.5 text-[#04CE78]" /> : <Copy className="h-3.5 w-3.5" />}
                      </button>
                    </span>
                    <button
                      type="button"
                      onClick={openShippingModal}
                      className="text-[11px] font-semibold text-indigo-600 hover:underline"
                    >
                      Edit
                    </button>
                  </div>
                ) : (
                  <div className="mt-1.5 space-y-2">
                    <button
                      type="button"
                      onClick={openShippingModal}
                      className="inline-flex items-center gap-1.5 font-semibold text-indigo-600 hover:underline"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Tracking ID
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => autoBookAWB()}
                      className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#04CE78] py-2 text-xs font-bold text-[#0F241B] hover:bg-[#03b86b]"
                    >
                      <Truck className="h-3.5 w-3.5" />
                      Auto-Generate AWB
                    </button>
                  </div>
                )}
              </div>

              {order.tracking_history && order.tracking_history.length > 0 && (
                <div className="border-t border-stone-100 pt-3">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Tracking Timeline
                  </p>
                  <ul className="mt-2.5 space-y-2 border-l-2 border-[#04CE78] pl-3">
                    {order.tracking_history.map((ev, i) => (
                      <li key={i}>
                        <p className="font-semibold text-[#162338]">{ev.status}</p>
                        <p className="text-[11px] text-slate-500">
                          {ev.location} • {ev.timestamp}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Edit Payment Status Modal */}
      {paymentModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
          <form
            onSubmit={savePaymentModal}
            className="w-full max-w-sm space-y-4 rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#162338]">Edit payment status</h3>
              <button type="button" onClick={() => setPaymentModalOpen(false)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-[#162338]">Payment Status</label>
                <select
                  value={editPaymentStatus}
                  onChange={(e) => setEditPaymentStatus(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                >
                  <option value="paid">Paid</option>
                  <option value="cod_pending">COD Pending</option>
                  <option value="pending">Unpaid</option>
                </select>
              </div>
              <label className="flex items-center gap-2 font-medium text-[#162338]">
                <input
                  type="checkbox"
                  checked={editCodVerified}
                  onChange={(e) => setEditCodVerified(e.target.checked)}
                />
                COD Verified by Buyer
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPaymentModalOpen(false)}
                className="rounded-xl border border-stone-300 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-[#04CE78] px-4 py-2 text-xs font-bold text-[#0F241B]"
              >
                Save
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Courier / Tracking ID Modal */}
      {shippingModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
          <form
            onSubmit={saveShippingModal}
            className="w-full max-w-sm space-y-4 rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#162338]">Shipping Details</h3>
              <button type="button" onClick={() => setShippingModalOpen(false)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-[#162338]">Courier Partner</label>
                <select
                  value={editCourierProvider}
                  onChange={(e) => {
                    setEditCourierProvider(e.target.value);
                    const names: Record<string, string> = {
                      shiprocket: "Shiprocket",
                      delhivery: "Delhivery",
                      dtdc: "DTDC",
                      custom: "Custom Courier",
                    };
                    setEditCourierName(names[e.target.value] || "");
                  }}
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                >
                  <option value="shiprocket">Shiprocket</option>
                  <option value="delhivery">Delhivery</option>
                  <option value="dtdc">DTDC</option>
                  <option value="custom">Custom / Other</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-[#162338]">Display Courier Name</label>
                <input
                  value={editCourierName}
                  onChange={(e) => setEditCourierName(e.target.value)}
                  placeholder="e.g. Delhivery / BlueDart"
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block font-bold text-[#162338]">Tracking ID / AWB</label>
                <input
                  value={editAwb}
                  onChange={(e) => setEditAwb(e.target.value)}
                  placeholder="Enter AWB / tracking code"
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-mono text-sm"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShippingModalOpen(false)}
                className="rounded-xl border border-stone-300 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-[#04CE78] px-4 py-2 text-xs font-bold text-[#0F241B]"
              >
                Save Shipping
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
