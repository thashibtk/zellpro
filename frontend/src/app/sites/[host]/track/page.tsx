"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { PackageCheck, Search, Truck } from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { Order } from "@/types/zellpro";

export default function TrackOrderPage() {
  const params = useParams<{ host: string }>();
  const [query, setQuery] = useState("");
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setOrder(null);
    setLoading(true);
    const decoded = decodeURIComponent(params.host || "");
    const param = decoded.includes(".") ? `host=${encodeURIComponent(decoded)}` : `slug=${encodeURIComponent(decoded)}`;
    try {
      const res = await apiFetch<Order>(
        `/api/v1/storefront/track/?q=${encodeURIComponent(query)}&${param}`
      );
      setOrder(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Order not found");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FAFAF8] px-5 py-14">
      <div className="mx-auto max-w-xl rounded-3xl border border-stone-200 bg-white p-8 shadow-xs">
        <Link href={`/sites/${params.host}`} className="text-xs font-bold uppercase tracking-wider text-slate-500 hover:text-[#162338]">
          ← Back to Storefront
        </Link>
        <div className="mt-4 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#162338] text-[#04CE78]">
            <Truck className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-2xl font-extrabold text-[#162338]">Track Your Shipment</h1>
            <p className="text-xs text-slate-500">Enter your Order Number (e.g. ZP-RETR-1043) or Courier AWB.</p>
          </div>
        </div>

        <form onSubmit={handleSearch} className="mt-6 flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              required
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Order # or AWB tracking code"
              className="w-full rounded-xl border border-stone-300 py-2.5 pl-9 pr-3 font-mono text-xs focus:border-[#162338] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="rounded-xl bg-[#162338] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#1f314d]"
          >
            {loading ? "..." : "Track"}
          </button>
        </form>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        {order && (
          <div className="mt-6 space-y-5 rounded-2xl border border-stone-200 bg-[#FAFAF8] p-5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-3">
              <div>
                <p className="text-[11px] text-slate-400">Order Reference</p>
                <p className="font-mono text-base font-bold text-[#162338]">{order.order_number}</p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold capitalize text-emerald-900">
                <PackageCheck className="h-3.5 w-3.5" />
                {order.status.replace(/_/g, " ")}
              </span>
            </div>

            {order.awb_number && (
              <div className="flex items-center justify-between rounded-xl bg-white px-3.5 py-2.5">
                <span className="text-slate-500">{order.courier_name || "Courier"} AWB</span>
                <strong className="font-mono text-[#162338]">{order.awb_number}</strong>
              </div>
            )}

            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Tracking Timeline</p>
              <ul className="mt-3 space-y-3 border-l-2 border-[#04CE78] pl-4">
                {order.tracking_history.map((ev, i) => (
                  <li key={i}>
                    <p className="font-bold text-[#162338]">{ev.status}</p>
                    <p className="text-slate-500">
                      {ev.location} • <span className="font-mono text-[11px]">{ev.timestamp}</span>
                    </p>
                  </li>
                ))}
                {order.tracking_history.length === 0 && (
                  <li className="text-slate-500">Order confirmed; awaiting courier pickup scan.</li>
                )}
              </ul>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
