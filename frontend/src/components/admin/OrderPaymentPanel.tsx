"use client";

import { useState } from "react";
import { Check, RefreshCw, RotateCcw, X } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { GATEWAY_LABELS, paymentBadge } from "@/lib/payments";
import type { Order } from "@/types/zellpro";

function methodLabel(order: Order): string {
  if (order.payment_method === "COD") return "Cash on Delivery (COD)";
  if (order.payment_gateway) return GATEWAY_LABELS[order.payment_gateway] || order.payment_gateway;
  return "Prepaid Online";
}

const REFUND_STYLE: Record<string, string> = {
  pending: "bg-amber-50 text-amber-700",
  processed: "bg-emerald-50 text-emerald-700",
  failed: "bg-rose-50 text-rose-700",
};

/** Payment details for one order: gateway IDs, UPI approval, re-check, and refunds. */
export function OrderPaymentPanel({
  order,
  onOrderChange,
  onNotice,
}: {
  order: Order;
  onOrderChange: (o: Order) => void;
  onNotice: (msg: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [refundOpen, setRefundOpen] = useState(false);
  const [refundAmount, setRefundAmount] = useState("");
  const [refundReason, setRefundReason] = useState("");
  const [refundError, setRefundError] = useState("");

  const badge = paymentBadge(order);
  const latest = order.payments?.[0];
  const refundable = Number(order.refundable_amount || 0);
  const isGateway = order.payment_gateway === "razorpay" || order.payment_gateway === "cashfree";
  const needsUpiReview =
    order.payment_gateway === "upi_manual" &&
    (order.payment_status === "verification_pending" || order.payment_status === "awaiting_payment");

  async function call(path: string, body: Record<string, unknown>, success: string) {
    setBusy(true);
    try {
      const updated = await apiFetch<Order>(path, { method: "POST", auth: true, body: JSON.stringify(body) });
      onOrderChange(updated);
      onNotice(success);
      return true;
    } catch (err) {
      onNotice(err instanceof Error ? err.message : "Something went wrong");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function submitRefund(e: React.FormEvent) {
    e.preventDefault();
    setRefundError("");
    setBusy(true);
    try {
      const updated = await apiFetch<Order>(`/api/v1/payments/orders/${order.id}/refund/`, {
        method: "POST",
        auth: true,
        body: JSON.stringify({ amount: refundAmount, reason: refundReason }),
      });
      onOrderChange(updated);
      const r = updated.refunds?.[0];
      onNotice(
        r?.provider === "manual"
          ? `Refund of ₹${r.amount} recorded. Send the money to the customer yourself (bank/UPI).`
          : `Refund of ₹${r?.amount} sent to ${GATEWAY_LABELS[r?.provider || ""] || "the gateway"} (${r?.status}).`
      );
      setRefundOpen(false);
      setRefundAmount("");
      setRefundReason("");
    } catch (err) {
      setRefundError(err instanceof Error ? err.message : "Refund failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-6">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-[#162338]">Payment</h2>
        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badge.className}`}>{badge.label}</span>
      </div>

      <div className="mt-4 space-y-3 text-xs">
        <Row label="Method" value={methodLabel(order)} />
        {latest?.test_mode && <Row label="Mode" value="Test (no real money)" />}
        {latest?.gateway_payment_id && <Row label="Payment ID" value={latest.gateway_payment_id} mono />}
        {latest?.gateway_order_id && !latest.gateway_payment_id && <Row label="Gateway order" value={latest.gateway_order_id} mono />}
        {latest?.utr && <Row label="UPI reference (UTR)" value={latest.utr} mono />}
        {Number(order.payment_fee || 0) > 0 && <Row label="Payment charge" value={`₹${order.payment_fee}`} />}
        {Number(order.amount_refunded || 0) > 0 && <Row label="Refunded" value={`₹${order.amount_refunded}`} />}
        {latest?.error && order.payment_status !== "paid" && (
          <p className="rounded-lg bg-rose-50 px-3 py-2 text-rose-700">{latest.error}</p>
        )}
      </div>

      {needsUpiReview && (
        <div className="mt-4 space-y-2 rounded-xl border border-violet-200 bg-violet-50 p-3 text-xs text-violet-900">
          <p>
            {order.payment_status === "verification_pending"
              ? `Customer says they paid ₹${order.total_amount}. Check your bank/UPI app for UTR ${latest?.utr || "-"} before approving.`
              : "Waiting for the customer to pay by UPI and send the reference number."}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => call(`/api/v1/payments/orders/${order.id}/upi-review/`, { approve: true }, "Payment approved. Order confirmed.")}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white disabled:opacity-60"
            >
              <Check className="h-3.5 w-3.5" /> Approve, money received
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (window.confirm("Reject this payment? The order will be cancelled and stock returned.")) {
                  call(`/api/v1/payments/orders/${order.id}/upi-review/`, { approve: false }, "Payment rejected. Order cancelled.");
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 font-semibold text-rose-700 disabled:opacity-60"
            >
              <X className="h-3.5 w-3.5" /> Reject
            </button>
          </div>
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {isGateway && order.payment_status === "awaiting_payment" && (
          <button
            type="button"
            disabled={busy}
            onClick={() => call(`/api/v1/payments/orders/${order.id}/sync/`, {}, "Payment status re-checked with the gateway.")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-semibold text-[#162338] disabled:opacity-60"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Check payment status
          </button>
        )}
        {refundable > 0 && (
          <button
            type="button"
            onClick={() => {
              setRefundAmount(String(refundable));
              setRefundError("");
              setRefundOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-semibold text-[#162338]"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Refund
          </button>
        )}
      </div>

      {(order.refunds?.length || 0) > 0 && (
        <div className="mt-5 border-t border-stone-100 pt-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Refunds</p>
          <div className="mt-2 space-y-2">
            {order.refunds!.map((r) => (
              <div key={r.id} className="flex items-start justify-between gap-3 text-xs">
                <div>
                  <p className="font-semibold text-[#162338]">
                    ₹{r.amount} · {GATEWAY_LABELS[r.provider] || r.provider}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {new Date(r.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                    {r.reason ? ` · ${r.reason}` : ""}
                    {r.gateway_refund_id ? ` · ${r.gateway_refund_id}` : ""}
                  </p>
                  {r.error && <p className="text-[11px] text-rose-600">{r.error}</p>}
                </div>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${REFUND_STYLE[r.status] || ""}`}>
                  {r.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {refundOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4" onMouseDown={() => setRefundOpen(false)}>
          <form
            onSubmit={submitRefund}
            onMouseDown={(e) => e.stopPropagation()}
            className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-6 shadow-2xl"
          >
            <h3 className="text-base font-extrabold text-[#162338]">Refund {order.order_number}</h3>
            <p className="text-xs text-slate-500">
              {isGateway
                ? `The money goes back to the customer's original payment method through ${GATEWAY_LABELS[order.payment_gateway || ""]}. It usually takes 5 to 7 working days.`
                : "This records the refund. Send the money to the customer yourself (UPI or bank transfer)."}
            </p>
            <label className="block text-xs font-semibold text-[#162338]">
              Amount (₹), up to ₹{refundable.toFixed(2)}
              <input
                type="number"
                required
                min="0.01"
                max={refundable}
                step="0.01"
                value={refundAmount}
                onChange={(e) => setRefundAmount(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm font-normal"
              />
            </label>
            <label className="block text-xs font-semibold text-[#162338]">
              Reason (optional)
              <input
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                placeholder="e.g. Size exchange not available"
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm font-normal"
              />
            </label>
            {refundError && <p className="text-xs font-medium text-rose-600">{refundError}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRefundOpen(false)} className="rounded-lg border border-stone-300 px-4 py-2 text-xs font-semibold">
                Cancel
              </button>
              <button type="submit" disabled={busy} className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-60">
                {busy ? "Refunding…" : `Refund ₹${Number(refundAmount || 0).toFixed(2)}`}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-slate-500">{label}</span>
      <span className={`text-right font-semibold text-[#162338] ${mono ? "font-mono text-[11px]" : ""}`}>{value}</span>
    </div>
  );
}
