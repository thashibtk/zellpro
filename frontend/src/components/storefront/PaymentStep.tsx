"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, ShieldCheck, Smartphone } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { loadScript } from "@/lib/payments";
import type { CheckoutPaymentPayload } from "@/types/zellpro";

export interface PublicOrderState {
  order_number: string;
  status: string;
  payment_status: string;
  payment_gateway: string;
  total_amount: string;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
declare global {
  interface Window {
    Razorpay?: any;
    Cashfree?: any;
  }
}

const RAZORPAY_JS = "https://checkout.razorpay.com/v1/checkout.js";
const CASHFREE_JS = "https://sdk.cashfree.com/js/v3/cashfree.js";

/**
 * Collects payment for an order that was just created (status "pending / awaiting_payment").
 * Razorpay & Cashfree open their own secure popups; UPI & Notify shows a QR + UTR form.
 * The order is only confirmed by our backend after it checks with the gateway.
 */
export function PaymentStep({
  storeSlug,
  orderNumber,
  customerPhone,
  initialPayment,
  brandColor,
  onFinished,
}: {
  storeSlug: string;
  orderNumber: string;
  customerPhone: string;
  initialPayment: CheckoutPaymentPayload;
  brandColor: string;
  onFinished: (order: PublicOrderState) => void;
}) {
  const [payment, setPayment] = useState<CheckoutPaymentPayload>(initialPayment);
  const [state, setState] = useState<"ready" | "open" | "verifying" | "failed">("ready");
  const [message, setMessage] = useState(initialPayment.error || "");
  const [utr, setUtr] = useState("");
  const autoOpened = useRef(false);

  const verify = useCallback(
    async (extra: Record<string, string> = {}) => {
      setState("verifying");
      setMessage("");
      try {
        const res = await apiFetch<{ order: PublicOrderState }>("/api/v1/payments/storefront/verify/", {
          method: "POST",
          body: JSON.stringify({ store_slug: storeSlug, order_number: orderNumber, ...extra }),
        });
        if (res.order.payment_status === "paid") {
          onFinished(res.order);
          return;
        }
        setState("failed");
        setMessage("We have not received the payment yet. If money was deducted, it will be confirmed automatically in a few minutes.");
      } catch (err) {
        setState("failed");
        setMessage(err instanceof Error ? err.message : "Could not confirm the payment.");
      }
    },
    [orderNumber, onFinished, storeSlug]
  );

  const restart = useCallback(async (): Promise<CheckoutPaymentPayload | null> => {
    try {
      const res = await apiFetch<{ payment: CheckoutPaymentPayload }>("/api/v1/payments/storefront/pay/", {
        method: "POST",
        body: JSON.stringify({
          store_slug: storeSlug,
          order_number: orderNumber,
          phone: customerPhone,
          return_url: typeof window !== "undefined" ? window.location.href : "",
        }),
      });
      setPayment(res.payment);
      return res.payment;
    } catch (err) {
      setState("failed");
      setMessage(err instanceof Error ? err.message : "Could not start the payment.");
      return null;
    }
  }, [customerPhone, orderNumber, storeSlug]);

  const openGateway = useCallback(async () => {
    let p = payment;
    if (p.error || (!p.gateway_order_id && p.provider !== "upi_manual")) {
      const fresh = await restart();
      if (!fresh) return;
      p = fresh;
    }
    setMessage("");
    try {
      if (p.provider === "razorpay") {
        await loadScript(RAZORPAY_JS);
        setState("open");
        const rzp = new window.Razorpay({
          key: p.key_id,
          order_id: p.gateway_order_id,
          amount: p.amount_paise,
          currency: p.currency || "INR",
          name: p.store_name,
          description: `Order ${orderNumber}`,
          prefill: { name: p.customer?.name, contact: p.customer?.phone, email: p.customer?.email || undefined },
          theme: { color: brandColor },
          handler: (r: { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string }) =>
            verify({
              razorpay_payment_id: r.razorpay_payment_id,
              razorpay_order_id: r.razorpay_order_id,
              razorpay_signature: r.razorpay_signature,
            }),
          modal: {
            ondismiss: () => {
              setState("failed");
              setMessage("Payment window closed. Your order is saved. Tap Pay now to try again.");
            },
          },
        });
        rzp.on("payment.failed", (r: { error?: { description?: string } }) => {
          setMessage(r?.error?.description || "Payment failed. Please try again.");
        });
        rzp.open();
      } else if (p.provider === "cashfree") {
        await loadScript(CASHFREE_JS);
        setState("open");
        const cashfree = window.Cashfree({ mode: p.environment === "production" ? "production" : "sandbox" });
        const result = await cashfree.checkout({ paymentSessionId: p.payment_session_id, redirectTarget: "_modal" });
        if (result?.error) {
          setState("failed");
          setMessage(result.error.message || "Payment was not completed. Tap Pay now to try again.");
          return;
        }
        await verify();
      }
    } catch (err) {
      setState("failed");
      setMessage(err instanceof Error ? err.message : "Could not open the payment window.");
    }
  }, [brandColor, orderNumber, payment, restart, verify]);

  // Open the gateway popup straight away after "Place order".
  useEffect(() => {
    if (autoOpened.current || payment.provider === "upi_manual" || payment.error) return;
    autoOpened.current = true;
    openGateway();
  }, [openGateway, payment]);

  async function submitUtr(e: React.FormEvent) {
    e.preventDefault();
    setState("verifying");
    setMessage("");
    try {
      const res = await apiFetch<{ order: PublicOrderState }>("/api/v1/payments/storefront/upi/submit/", {
        method: "POST",
        body: JSON.stringify({ store_slug: storeSlug, order_number: orderNumber, phone: customerPhone, utr }),
      });
      onFinished(res.order);
    } catch (err) {
      setState("failed");
      setMessage(err instanceof Error ? err.message : "Could not submit the reference number.");
    }
  }

  const amount = Number(payment.amount || 0).toFixed(2);

  if (payment.provider === "upi_manual") {
    return (
      <div className="mt-6 space-y-4 rounded-2xl border border-stone-200 bg-white p-5 text-sm">
        <p className="text-lg font-extrabold text-[#162338]">Pay ₹{amount} via UPI</p>
        <p className="text-xs text-slate-500">
          Order <strong className="font-mono">{orderNumber}</strong> is saved. Pay the exact amount, then enter the UPI reference
          number so the store can confirm your order.
        </p>
        {payment.upi_link && (
          <a
            href={payment.upi_link}
            className="flex w-full items-center justify-center gap-2 rounded-xl py-3 text-xs font-bold uppercase tracking-wider text-white sm:hidden"
            style={{ backgroundColor: brandColor }}
          >
            <Smartphone className="h-4 w-4" /> Pay with UPI app
          </a>
        )}
        {payment.qr_svg && (
          <div className="flex flex-col items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={payment.qr_svg} alt="UPI QR code" className="h-48 w-48 rounded-lg border border-stone-200" />
            <p className="text-[11px] text-slate-500">Scan with GPay, PhonePe, Paytm or any UPI app</p>
          </div>
        )}
        <p className="text-center text-xs text-slate-600">
          UPI ID: <strong className="font-mono">{payment.upi_id}</strong>
          {payment.payee_name ? ` (${payment.payee_name})` : ""}
        </p>
        <form onSubmit={submitUtr} className="space-y-2 border-t border-stone-100 pt-4">
          <label className="block text-xs font-semibold text-[#162338]">
            UPI reference / UTR number
            <input
              required
              value={utr}
              onChange={(e) => setUtr(e.target.value)}
              inputMode="numeric"
              placeholder="12-digit number from your payment app"
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs font-normal focus:border-[#162338] focus:outline-none"
            />
          </label>
          {message && <p className="text-xs font-medium text-rose-600">{message}</p>}
          <button
            type="submit"
            disabled={state === "verifying"}
            className="w-full rounded-xl py-3 text-xs font-bold uppercase tracking-wider text-white disabled:opacity-60"
            style={{ backgroundColor: brandColor }}
          >
            {state === "verifying" ? "Submitting…" : "I have paid"}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="mt-6 space-y-4 rounded-2xl border border-stone-200 bg-white p-5 text-sm">
      <p className="text-lg font-extrabold text-[#162338]">Complete your payment</p>
      <p className="text-xs text-slate-500">
        Order <strong className="font-mono">{orderNumber}</strong> · ₹{amount}. Your order is confirmed as soon as the payment succeeds.
      </p>
      {payment.test_mode && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-[11px] text-amber-800">Test mode: no real money will be charged.</p>
      )}
      {(state === "open" || state === "verifying") && (
        <p className="flex items-center gap-2 text-xs text-slate-600">
          <Loader2 className="h-4 w-4 animate-spin" />
          {state === "open" ? "Waiting for payment…" : "Confirming your payment…"}
        </p>
      )}
      {message && <p className="text-xs font-medium text-rose-600">{message}</p>}
      {(state === "ready" || state === "failed") && (
        <div className="space-y-2">
          <button
            type="button"
            onClick={openGateway}
            className="w-full rounded-xl py-3 text-xs font-bold uppercase tracking-wider text-white"
            style={{ backgroundColor: brandColor }}
          >
            Pay now · ₹{Number(payment.amount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </button>
          {state === "failed" && !payment.error && (
            <button type="button" onClick={() => verify()} className="w-full text-xs font-semibold text-slate-500 underline">
              I already paid, check again
            </button>
          )}
        </div>
      )}
      <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
        <ShieldCheck className="h-3.5 w-3.5" /> Secure payment by {payment.provider === "razorpay" ? "Razorpay" : "Cashfree"}. Card
        details never touch this store.
      </p>
    </div>
  );
}
