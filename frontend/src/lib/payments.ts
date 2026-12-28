import type { Order } from "@/types/zellpro";

/** Merchant-facing label and colour for an order's payment status. */
export function paymentBadge(order: Pick<Order, "payment_status" | "payment_method">): { label: string; className: string } {
  switch (order.payment_status) {
    case "paid":
      return { label: "Paid", className: "bg-emerald-50 text-emerald-700" };
    case "cod_pending":
      return { label: "COD Pending", className: "bg-amber-50 text-amber-700" };
    case "awaiting_payment":
      return { label: "Awaiting Payment", className: "bg-slate-100 text-slate-600" };
    case "verification_pending":
      return { label: "Verify UPI", className: "bg-violet-50 text-violet-700" };
    case "failed":
      return { label: "Payment Failed", className: "bg-rose-50 text-rose-700" };
    case "partially_refunded":
      return { label: "Part Refunded", className: "bg-sky-50 text-sky-700" };
    case "refunded":
      return { label: "Refunded", className: "bg-sky-50 text-sky-700" };
    default:
      return order.payment_method === "COD"
        ? { label: "COD Pending", className: "bg-amber-50 text-amber-700" }
        : { label: "Unpaid", className: "bg-rose-50 text-rose-700" };
  }
}

export const GATEWAY_LABELS: Record<string, string> = {
  razorpay: "Razorpay",
  cashfree: "Cashfree",
  upi_manual: "UPI & Notify",
  manual: "Manual",
};

/** Load a third-party checkout script once (Razorpay / Cashfree). */
export function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof document === "undefined") return reject(new Error("No document"));
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
    if (existing?.dataset.loaded === "1") return resolve();
    const el = existing || document.createElement("script");
    el.src = src;
    el.async = true;
    el.addEventListener("load", () => {
      el.dataset.loaded = "1";
      resolve();
    });
    el.addEventListener("error", () => reject(new Error("Could not load the payment window. Check your connection.")));
    if (!existing) document.body.appendChild(el);
  });
}
