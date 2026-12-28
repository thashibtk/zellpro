"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, MessageCircle, ShoppingBag, Truck } from "lucide-react";

const WORDS = ["clothes", "jewellery", "cakes", "skincare", "sarees", "art"];

/** Rotating word in the hero headline. */
export function RotatingWord() {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => setI((n) => (n + 1) % WORDS.length), 2200);
    return () => window.clearInterval(t);
  }, []);
  return (
    <span className="relative inline-block [perspective:600px]">
      <span key={i} className="zp-word bg-gradient-to-r from-[#04CE78] via-[#0EA5A0] to-[#5B5BD6] bg-clip-text pb-2 text-transparent">
        {WORDS[i]}
      </span>
    </span>
  );
}

const PRODUCTS = [
  { name: "Linen Shirt", price: "₹1,299", color: "#E9C9B5" },
  { name: "Denim Jacket", price: "₹2,499", color: "#B9CDE6" },
  { name: "Cotton Tee", price: "₹599", color: "#D8E6C3" },
];

const EVENTS = [
  { at: 4, icon: <ShoppingBag className="h-4 w-4" />, tint: "bg-emerald-500", title: "New order · ₹1,299", sub: "Linen Shirt · UPI paid", amount: 1299 },
  { at: 6, icon: <Truck className="h-4 w-4" />, tint: "bg-indigo-500", title: "Shipped with Delhivery", sub: "AWB 1490 2231 8842", amount: 0 },
  { at: 7, icon: <ShoppingBag className="h-4 w-4" />, tint: "bg-emerald-500", title: "New order · ₹2,499", sub: "Denim Jacket · COD", amount: 2499 },
  { at: 9, icon: <MessageCircle className="h-4 w-4" />, tint: "bg-[#25D366]", title: "WhatsApp update sent", sub: "“Your order is out for delivery”", amount: 0 },
];
const LOOP_SECONDS = 13;

/** Smoothly animates a number towards `target`. */
function useCountUp(target: number) {
  const [value, setValue] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    const start = performance.now();
    const begin = from.current;
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / 900);
      const eased = 1 - Math.pow(1 - p, 3);
      const v = Math.round(begin + (target - begin) * eased);
      setValue(v);
      if (p < 1) raf = requestAnimationFrame(tick);
      else from.current = target;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return value;
}

/**
 * Looping demo of a store coming to life: it builds itself, then orders, shipping and
 * WhatsApp updates pop in while today's sales count up. Illustration only.
 */
export function HeroStoreDemo() {
  const [t, setT] = useState(LOOP_SECONDS - 1); // start fully built for no-JS / reduced motion
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    setT(0);
    const timer = window.setInterval(() => setT((s) => (s + 1) % LOOP_SECONDS), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const built = t >= 1;
  const productsShown = Math.max(0, Math.min(3, t - 1));
  const events = EVENTS.filter((e) => t >= e.at);
  const sales = events.reduce((s, e) => s + e.amount, 0);
  const orders = events.filter((e) => e.amount > 0).length;
  const shownSales = useCountUp(sales);

  return (
    <div className="relative mx-auto w-full max-w-[640px]" aria-label="Animated example of a Zellpro store receiving orders" role="img">
      {/* soft glow */}
      <div className="zp-glow pointer-events-none absolute -inset-10 -z-10 rounded-full bg-[radial-gradient(closest-side,rgba(4,206,120,0.35),rgba(91,91,214,0.18),transparent)] blur-2xl" />

      {/* browser frame */}
      <div className="overflow-hidden rounded-[22px] border border-black/5 bg-white shadow-[0_30px_80px_-20px_rgba(17,17,17,0.25)]">
        <div className="flex items-center gap-2 border-b border-stone-100 bg-[#FAFAFA] px-4 py-3">
          <span className="h-2.5 w-2.5 rounded-full bg-[#FF5F57]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#FEBC2E]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#28C840]" />
          <span className="ml-3 flex-1 truncate rounded-md bg-white px-3 py-1 text-center font-mono text-[11px] text-slate-400">urbanthreads.zellpro.in</span>
        </div>

        <div className="p-5">
          {/* store header */}
          <div className="flex items-center justify-between">
            {built ? (
              <div className="zp-pop flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#111] text-[10px] font-black text-white">UT</span>
                <span className="text-sm font-extrabold tracking-wide text-[#111]">URBAN THREADS</span>
              </div>
            ) : (
              <div className="zp-shimmer h-7 w-40 rounded-lg" />
            )}
            {built ? (
              <span className="zp-pop rounded-full bg-[#111] px-3 py-1 text-[10px] font-bold text-white">Bag ({orders})</span>
            ) : (
              <div className="zp-shimmer h-6 w-16 rounded-full" />
            )}
          </div>

          {/* banner */}
          {built ? (
            <div className="zp-pop mt-4 flex h-24 flex-col justify-center rounded-xl bg-gradient-to-br from-[#1f2937] to-[#4b5563] px-5 sm:h-28">
              <p className="text-lg font-semibold text-white sm:text-xl">New season is here</p>
              <span className="mt-2 w-fit rounded-full border border-white/60 px-3 py-0.5 text-[10px] text-white">Shop now ›</span>
            </div>
          ) : (
            <div className="zp-shimmer mt-4 h-24 rounded-xl sm:h-28" />
          )}

          {/* products */}
          <div className="mt-4 grid grid-cols-3 gap-3">
            {PRODUCTS.map((p, i) =>
              i < productsShown ? (
                <div key={p.name} className="zp-pop">
                  <div className="aspect-[4/5] rounded-lg" style={{ backgroundColor: p.color }} />
                  <p className="mt-1.5 truncate text-[11px] font-semibold text-[#111]">{p.name}</p>
                  <p className="text-[11px] text-slate-500">{p.price}</p>
                </div>
              ) : (
                <div key={p.name}>
                  <div className="zp-shimmer aspect-[4/5] rounded-lg" />
                  <div className="zp-shimmer mt-1.5 h-2.5 w-3/4 rounded" />
                  <div className="zp-shimmer mt-1 h-2.5 w-1/2 rounded" />
                </div>
              )
            )}
          </div>
        </div>
      </div>

      {/* notifications stack */}
      <div className="absolute -right-3 top-16 flex w-[230px] flex-col gap-2 sm:-right-16 sm:w-[250px]">
        {events.slice(-3).map((e) => (
          <div key={e.title} className="zp-pop flex items-center gap-3 rounded-2xl border border-black/5 bg-white/95 p-3 shadow-xl backdrop-blur">
            <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white ${e.tint}`}>{e.icon}</span>
            <span className="min-w-0">
              <span className="block truncate text-xs font-bold text-[#111]">{e.title}</span>
              <span className="block truncate text-[11px] text-slate-500">{e.sub}</span>
            </span>
          </div>
        ))}
      </div>

      {/* sales counter */}
      <div className="absolute -bottom-8 -left-3 w-[210px] rounded-2xl border border-black/5 bg-white p-4 shadow-2xl sm:-left-14">
        <p className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Today&apos;s sales
        </p>
        <p className="mt-1 font-mono text-2xl font-bold tracking-tight text-[#111]">₹{shownSales.toLocaleString("en-IN")}</p>
        <div className="mt-3 flex h-10 items-end gap-1.5">
          {[30, 45, 25, 60, 40, 75, 55].map((h, i) => (
            <span
              key={i}
              className="flex-1 rounded-sm bg-gradient-to-t from-[#04CE78] to-[#5BE3A8] transition-all duration-700"
              style={{ height: `${Math.max(8, (h * Math.min(1, sales / 3798 + 0.15)))}%` }}
            />
          ))}
        </div>
        <p className="mt-2 text-[10px] text-slate-400">{orders} {orders === 1 ? "order" : "orders"} · demo store</p>
      </div>

      {/* floating chips */}
      {[
        { label: "UPI", cls: "-left-6 top-6 sm:-left-20", r: "-6deg", d: "5s" },
        { label: "Cash on Delivery", cls: "-left-4 top-44 hidden sm:block sm:-left-28", r: "4deg", d: "6s" },
        { label: "Shiprocket", cls: "-right-2 -bottom-4 sm:-right-10", r: "5deg", d: "5.5s" },
        { label: "Razorpay", cls: "right-24 -top-5", r: "-3deg", d: "6.5s" },
      ].map((c) => (
        <span
          key={c.label}
          className={`zp-float absolute rounded-full border border-black/5 bg-white px-3 py-1.5 text-[11px] font-bold text-[#111] shadow-lg ${c.cls}`}
          style={{ ["--r" as string]: c.r, ["--d" as string]: c.d }}
        >
          {c.label}
        </span>
      ))}
    </div>
  );
}
