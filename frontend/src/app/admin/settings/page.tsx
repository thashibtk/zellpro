"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Check, ChevronRight, CreditCard, Globe, MessageCircle, Settings2, Truck } from "lucide-react";
import { apiFetch } from "@/lib/api";
import {
  LabeledInput,
  Notice,
  PrimaryButton,
  SettingsCard,
  SettingsHeader,
  errorText,
  type NoticeState,
} from "@/components/admin/settings/ui";
import type { MerchantSubscription, SaaSPlan, Store } from "@/types/zellpro";

const SHORTCUTS = [
  { href: "/admin/settings/domains", icon: Globe, title: "Domains", text: "Use your own web address" },
  { href: "/admin/settings/payments", icon: CreditCard, title: "Payments", text: "COD, Razorpay, Cashfree, UPI" },
  { href: "/admin/settings/couriers", icon: Truck, title: "Couriers", text: "Shiprocket, Delhivery, DTDC" },
  { href: "/admin/settings/whatsapp", icon: MessageCircle, title: "WhatsApp", text: "Customer order updates" },
];

export default function BillingSetupPage() {
  const [store, setStore] = useState<Store | null>(null);
  const [plans, setPlans] = useState<SaaSPlan[]>([]);
  const [sub, setSub] = useState<MerchantSubscription | null>(null);
  const [saving, setSaving] = useState(false);
  const [switching, setSwitching] = useState<string | null>(null);
  const [notice, setNotice] = useState<NoticeState>(null);

  useEffect(() => {
    Promise.all([
      apiFetch<Store>("/api/v1/store/", { auth: true }),
      apiFetch<SaaSPlan[]>("/api/v1/billing/plans/"),
      apiFetch<MerchantSubscription>("/api/v1/billing/subscription/", { auth: true }),
    ])
      .then(([st, pl, sb]) => {
        setStore(st);
        setPlans(pl);
        setSub(sb);
      })
      .catch((e) => setNotice({ tone: "error", text: errorText(e, "Could not load your settings") }));
  }, []);

  async function saveStore(e: React.FormEvent) {
    e.preventDefault();
    if (!store) return;
    setSaving(true);
    setNotice(null);
    try {
      const updated = await apiFetch<Store>("/api/v1/store/", {
        method: "PATCH",
        auth: true,
        body: JSON.stringify({
          name: store.name,
          pickup_address: store.pickup_address,
          pickup_city: store.pickup_city,
          pickup_state: store.pickup_state,
          pickup_pincode: store.pickup_pincode,
          gstin: store.gstin,
          flat_shipping_fee: store.flat_shipping_fee,
        }),
      });
      setStore(updated);
      setNotice({ tone: "ok", text: "Store details saved." });
    } catch (err) {
      setNotice({ tone: "error", text: errorText(err, "Could not save store details") });
    } finally {
      setSaving(false);
    }
  }

  async function subscribePlan(planSlug: string) {
    setSwitching(planSlug);
    setNotice(null);
    try {
      const res = await apiFetch<{ subscription: MerchantSubscription; cashfree: { auth_link: string; sandbox_mock: boolean } }>(
        "/api/v1/billing/subscribe/",
        { method: "POST", auth: true, body: JSON.stringify({ plan_slug: planSlug, return_url: window.location.href }) }
      );
      setSub(res.subscription);
      if (!res.cashfree.sandbox_mock && res.cashfree.auth_link) {
        window.location.href = res.cashfree.auth_link;
        return;
      }
      setNotice({ tone: "ok", text: `You're now on the ${res.subscription.plan.name} plan.` });
    } catch (err) {
      setNotice({ tone: "error", text: errorText(err, "Could not change your plan") });
    } finally {
      setSwitching(null);
    }
  }

  const set = (patch: Partial<Store>) => store && setStore({ ...store, ...patch });

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <SettingsHeader
        icon={<Settings2 className="h-6 w-6" />}
        accent="#162338"
        title="Billing & Setup"
        description="Your Zellpro plan, store details, custom domain and pickup address."
        badge={
          sub && (
            <span className="rounded-full bg-[#04CE78]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#047a48]">
              {sub.plan.name} · {sub.status}
            </span>
          )
        }
      />

      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}

      <SettingsCard title="Your plan" description="Billed monthly through Cashfree. Change or upgrade any time.">
        <div className="grid gap-3 md:grid-cols-3">
          {plans.map((p) => {
            const current = sub?.plan.slug === p.slug && !["cancelled", "canceled", "expired"].includes(String(sub?.status));
            const onTrial = current && String(sub?.status).startsWith("trial");
            return (
              <div
                key={p.id}
                className={`relative flex flex-col rounded-2xl border p-5 transition ${
                  current ? "border-[#04CE78] bg-[#04CE78]/5 ring-2 ring-[#04CE78]/20" : "border-slate-200 hover:-translate-y-0.5 hover:shadow-md"
                }`}
              >
                {current && (
                  <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#04CE78] px-2 py-0.5 text-[10px] font-bold text-[#0F241B]">
                    <Check className="h-3 w-3" /> {onTrial ? "Free trial" : "Current"}
                  </span>
                )}
                <p className="text-sm font-semibold text-slate-500">{p.name}</p>
                <p className="mt-1 text-3xl font-extrabold text-[#162338]">
                  ₹{Number(p.monthly_price_inr).toLocaleString("en-IN")}
                  <span className="text-sm font-medium text-slate-400">/mo</span>
                </p>
                <ul className="mt-3 flex-1 space-y-1.5 text-xs text-slate-600">
                  <li className="flex items-center gap-1.5">
                    <Check className="h-3.5 w-3.5 text-[#04CE78]" /> Up to {p.max_products} products
                  </li>
                  <li className="flex items-center gap-1.5">
                    <Check className={`h-3.5 w-3.5 ${p.custom_domain_enabled ? "text-[#04CE78]" : "text-slate-300"}`} />
                    {p.custom_domain_enabled ? "Custom domain" : "No custom domain"}
                  </li>
                </ul>
                <button
                  type="button"
                  onClick={() => subscribePlan(p.slug)}
                  disabled={current || switching !== null}
                  className={`mt-4 w-full rounded-lg py-2 text-xs font-bold transition ${
                    current ? "cursor-default bg-white text-[#047a48]" : "bg-[#162338] text-white hover:bg-[#0f1a2b] disabled:opacity-60"
                  }`}
                >
                  {current ? (onTrial ? "You're trying this plan" : "Your current plan") : switching === p.slug ? "Switching…" : `Switch to ${p.name}`}
                </button>
              </div>
            );
          })}
        </div>
      </SettingsCard>

      {store && (
        <form onSubmit={saveStore}>
          <SettingsCard
            title="Store details"
            description="Used on invoices, shipping labels and courier pickups."
            footer={
              <PrimaryButton type="submit" busy={saving}>
                Save store details
              </PrimaryButton>
            }
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <LabeledInput label="Store name" value={store.name} onChange={(e) => set({ name: e.target.value })} />
              <div>
                <span className="text-xs font-semibold text-[#162338]">Custom domain</span>
                <Link
                  href="/admin/settings/domains"
                  className="mt-1.5 flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-[#FAFAF8] px-3 py-2 text-sm text-[#162338] transition hover:border-[#162338]"
                >
                  <span className="truncate">{store.custom_domain || "Connect your own domain"}</span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                </Link>
                <span className="mt-1 block text-[11px] text-slate-400">Step-by-step DNS setup and a connection check.</span>
              </div>
              <LabeledInput label="GSTIN (optional)" value={store.gstin} onChange={(e) => set({ gstin: e.target.value })} placeholder="22AAAAA0000A1Z5" />
              <LabeledInput
                label="Flat shipping fee (₹)"
                type="number"
                min={0}
                value={store.flat_shipping_fee}
                onChange={(e) => set({ flat_shipping_fee: e.target.value })}
              />
            </div>
            <p className="pt-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">Pickup address</p>
            <LabeledInput label="Street address" value={store.pickup_address} onChange={(e) => set({ pickup_address: e.target.value })} placeholder="Building, street, area" />
            <div className="grid gap-4 sm:grid-cols-3">
              <LabeledInput label="City" value={store.pickup_city} onChange={(e) => set({ pickup_city: e.target.value })} />
              <LabeledInput label="State" value={store.pickup_state || ""} onChange={(e) => set({ pickup_state: e.target.value })} />
              <LabeledInput label="Pincode" value={store.pickup_pincode} onChange={(e) => set({ pickup_pincode: e.target.value })} inputMode="numeric" />
            </div>
          </SettingsCard>
        </form>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {SHORTCUTS.map(({ href, icon: Icon, title, text }) => (
          <Link
            key={href}
            href={href}
            className="group flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition hover:-translate-y-0.5 hover:border-[#04CE78] hover:shadow-md"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F4F3EF] text-[#162338]">
              <Icon className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-[#162338]">{title}</span>
              <span className="block truncate text-xs text-slate-500">{text}</span>
            </span>
            <ChevronRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-[#162338]" />
          </Link>
        ))}
      </div>
    </div>
  );
}
