"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { BarcodeSvg } from "@/components/BarcodeSvg";
import { apiFetch } from "@/lib/api";
import type { Order, Store } from "@/types/zellpro";

interface BulkPrintPayload {
  store: Store;
  orders: Order[];
}

function BulkPrintInner() {
  const router = useRouter();
  const params = useSearchParams();
  const ids = params.get("ids") || "";
  const mode = params.get("mode") === "invoice" ? "invoice" : "label";
  const [data, setData] = useState<BulkPrintPayload | null>(null);

  useEffect(() => {
    apiFetch<BulkPrintPayload>(`/api/v1/orders/bulk-print/?ids=${encodeURIComponent(ids)}`, {
      auth: true,
    }).then(setData);
  }, [ids]);

  if (!data) {
    return <div className="p-8 text-sm text-slate-500">Preparing print sheet...</div>;
  }

  const { store, orders } = data;

  return (
    <div className="min-h-screen bg-slate-100 p-6">
      <div className="no-print mx-auto mb-6 flex max-w-4xl items-center justify-between rounded-xl border border-slate-200 bg-white p-4">
        <div>
          <p className="font-semibold text-slate-900">
            Bulk Print ({orders.length} {mode === "label" ? "4×6 Thermal Labels" : "A4 GST Invoices"})
          </p>
          <p className="text-xs text-slate-500">Zero-storage browser print — no PDFs stored on server.</p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => router.back()}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium"
          >
            Back
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white"
          >
            Print Now
          </button>
        </div>
      </div>

      <div className="mx-auto space-y-6">
        {orders.map((order) =>
          mode === "label" ? (
            <div
              key={order.id}
              className="print-page-break mx-auto w-[4in] border-2 border-black bg-white p-4 text-black"
            >
              <div className="flex items-start justify-between border-b-2 border-black pb-2">
                <div>
                  <p className="text-sm font-bold uppercase">{store.name}</p>
                  <p className="text-[11px]">
                    Order: {order.order_number} {order.courier_name ? `• ${order.courier_name}` : ""}
                  </p>
                </div>
                <div className="border border-black px-2 py-0.5 text-right text-xs font-bold">
                  {order.payment_method === "COD" ? `COD: ₹${order.total_amount}` : "PREPAID"}
                </div>
              </div>

              <div className="my-3 flex justify-center border-b border-dashed border-slate-400 pb-3">
                <BarcodeSvg value={order.awb_number || order.order_number} />
              </div>

              <div className="border-b border-black pb-2 text-xs">
                <p className="font-bold uppercase">Ship To:</p>
                <p className="font-semibold">{order.customer_name}</p>
                <p>{order.shipping_address}</p>
                <p>
                  {order.shipping_city}, {order.shipping_state} - <strong>{order.shipping_pincode}</strong>
                </p>
                <p>Ph: {order.customer_phone}</p>
              </div>

              <div className="mt-2 text-[11px]">
                <p className="font-bold">Items ({order.items.length}) • Wt: {order.total_weight_grams}g</p>
                {order.items.map((item) => (
                  <p key={item.id}>
                    {item.quantity}× {item.title} {item.variant_title ? `(${item.variant_title})` : ""}
                  </p>
                ))}
              </div>

              <div className="mt-3 border-t border-black pt-1.5 text-[10px] text-slate-700">
                Return Address: {store.name}, {store.pickup_address || "Store Warehouse"}{" "}
                {store.pickup_pincode}
              </div>
            </div>
          ) : (
            <div
              key={order.id}
              className="print-page-break mx-auto max-w-[210mm] border border-slate-300 bg-white p-8 text-black"
            >
              <div className="flex items-start justify-between border-b pb-4">
                <div>
                  <h2 className="text-xl font-bold">{store.name}</h2>
                  {store.gstin && <p className="text-xs">GSTIN: {store.gstin}</p>}
                  <p className="text-xs text-slate-600">
                    {store.pickup_address} {store.pickup_city} {store.pickup_pincode}
                  </p>
                </div>
                <div className="text-right text-xs">
                  <p className="text-sm font-bold">TAX INVOICE</p>
                  <p>Order #: {order.order_number}</p>
                  {order.awb_number && (
                    <p>
                      {order.courier_name || "Courier"} AWB: {order.awb_number}
                    </p>
                  )}
                  <p>Date: {new Date(order.created_at).toLocaleDateString("en-IN")}</p>
                </div>
              </div>

              <div className="mt-4 text-xs">
                <p className="font-bold">Billed & Shipped To:</p>
                <p>{order.customer_name} ({order.customer_phone})</p>
                <p>
                  {order.shipping_address}, {order.shipping_city}, {order.shipping_state} - {order.shipping_pincode}
                </p>
              </div>

              <table className="mt-5 w-full border-collapse text-xs">
                <thead>
                  <tr className="border-y border-black bg-slate-100 text-left">
                    <th className="py-2 pr-2">Item</th>
                    <th className="py-2 pr-2">HSN</th>
                    <th className="py-2 pr-2">Qty</th>
                    <th className="py-2 pr-2">Rate</th>
                    <th className="py-2 pr-2">GST%</th>
                    <th className="py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((item) => (
                    <tr key={item.id} className="border-b border-slate-200">
                      <td className="py-2 pr-2">{item.title}</td>
                      <td className="py-2 pr-2">{item.hsn_code || "-"}</td>
                      <td className="py-2 pr-2">{item.quantity}</td>
                      <td className="py-2 pr-2">₹{item.unit_price}</td>
                      <td className="py-2 pr-2">{item.gst_rate}%</td>
                      <td className="py-2 text-right">₹{item.line_total}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="mt-4 flex justify-end text-xs">
                <div className="w-60 space-y-1">
                  <div className="flex justify-between">
                    <span>Subtotal:</span>
                    <span>₹{order.subtotal}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>GST / Tax:</span>
                    <span>₹{order.tax_amount}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Shipping + COD Fee:</span>
                    <span>₹{(Number(order.shipping_fee) + Number(order.cod_fee)).toFixed(2)}</span>
                  </div>
                  {Number(order.payment_fee || 0) > 0 && (
                    <div className="flex justify-between">
                      <span>Payment Charge:</span>
                      <span>₹{order.payment_fee}</span>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-black pt-1 text-sm font-bold">
                    <span>Total ({order.payment_method}):</span>
                    <span>₹{order.total_amount}</span>
                  </div>
                </div>
              </div>
            </div>
          )
        )}
      </div>
    </div>
  );
}

export default function BulkPrintPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm">Loading print view...</div>}>
      <BulkPrintInner />
    </Suspense>
  );
}
