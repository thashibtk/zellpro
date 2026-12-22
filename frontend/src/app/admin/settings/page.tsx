"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import type { CourierConfigItem, MerchantSubscription, SaaSPlan, Store } from "@/types/zellpro";

type ProviderSlug = "shiprocket" | "delhivery" | "dtdc";

const COURIER_LABELS: Record<ProviderSlug, { name: string; subtitle: string }> = {
  shiprocket: { name: "Shiprocket", subtitle: "Multi-courier aggregator (BlueDart, Xpressbees, Delhivery, etc.)" },
  delhivery: { name: "Delhivery", subtitle: "Direct Delhivery One / Surface & Express API" },
  dtdc: { name: "DTDC", subtitle: "Direct DTDC Express & COD booking API" },
};

export default function AdminSettingsPage() {
  const [store, setStore] = useState<Store | null>(null);
  const [plans, setPlans] = useState<SaaSPlan[]>([]);
  const [sub, setSub] = useState<MerchantSubscription | null>(null);

  // Pluggable Courier state
  const [couriers, setCouriers] = useState<CourierConfigItem[]>([]);
  const [activeProvider, setActiveProvider] = useState<ProviderSlug>("shiprocket");
  const [courierEnabled, setCourierEnabled] = useState(false);
  const [courierDefault, setCourierDefault] = useState(false);
  const [courierAutoBook, setCourierAutoBook] = useState(false);
  const [credField1, setCredField1] = useState("");
  const [credField2, setCredField2] = useState("");
  const [pickupLocation, setPickupLocation] = useState("");

  // BYO WhatsApp state
  const [wabaId, setWabaId] = useState("");
  const [phoneNumId, setPhoneNumId] = useState("");
  const [waToken, setWaToken] = useState("");
  const [waEnabled, setWaEnabled] = useState(false);
  const [testPhone, setTestPhone] = useState("");

  const [notice, setNotice] = useState("");

  function syncActiveCourierFields(list: CourierConfigItem[], slug: ProviderSlug) {
    const found = list.find((c) => c.provider === slug);
    setCourierEnabled(Boolean(found?.is_enabled));
    setCourierDefault(Boolean(found?.is_default));
    setCourierAutoBook(Boolean(found?.auto_book_on_confirm));
    setPickupLocation(found?.settings?.pickup_location || "");
    setCredField1("");
    setCredField2("");
  }

  useEffect(() => {
    Promise.all([
      apiFetch<Store>("/api/v1/store/", { auth: true }),
      apiFetch<SaaSPlan[]>("/api/v1/billing/plans/"),
      apiFetch<MerchantSubscription>("/api/v1/billing/subscription/", { auth: true }),
      apiFetch<CourierConfigItem[]>("/api/v1/shipping/couriers/", { auth: true }),
      apiFetch<{ waba_id: string; phone_number_id: string; is_enabled: boolean }>(
        "/api/v1/notifications/whatsapp/config/",
        { auth: true }
      ),
    ]).then(([st, pl, sb, crs, wa]) => {
      setStore(st);
      setPlans(pl);
      setSub(sb);
      setCouriers(crs);
      const def = crs.find((c) => c.is_default) || crs[0];
      const initialSlug = (def?.provider || "shiprocket") as ProviderSlug;
      setActiveProvider(initialSlug);
      syncActiveCourierFields(crs, initialSlug);
      setWabaId(wa.waba_id || "");
      setPhoneNumId(wa.phone_number_id || "");
      setWaEnabled(wa.is_enabled);
    });
  }, []);

  function selectProvider(slug: ProviderSlug) {
    setActiveProvider(slug);
    syncActiveCourierFields(couriers, slug);
  }

  async function saveStore(e: React.FormEvent) {
    e.preventDefault();
    if (!store) return;
    setNotice("");
    try {
      const updated = await apiFetch<Store>("/api/v1/store/", {
        method: "PATCH",
        auth: true,
        body: JSON.stringify({
          name: store.name,
          custom_domain: store.custom_domain || null,
          pickup_address: store.pickup_address,
          pickup_city: store.pickup_city,
          pickup_state: store.pickup_state,
          pickup_pincode: store.pickup_pincode,
          gstin: store.gstin,
          cod_enabled: store.cod_enabled,
          cod_fee: store.cod_fee,
          flat_shipping_fee: store.flat_shipping_fee,
        }),
      });
      setStore(updated);
      setNotice("Store & pickup details updated.");
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Update failed");
    }
  }

  async function saveCourier(e: React.FormEvent) {
    e.preventDefault();
    setNotice("");
    let credentials: Record<string, string> | undefined;
    if (activeProvider === "shiprocket" && (credField1 || credField2)) {
      credentials = { email: credField1, password: credField2 };
    } else if (activeProvider === "delhivery" && credField1) {
      credentials = { api_token: credField1 };
    } else if (activeProvider === "dtdc" && (credField1 || credField2)) {
      credentials = { customer_code: credField1, api_key: credField2 };
    }

    await apiFetch("/api/v1/shipping/couriers/", {
      method: "PUT",
      auth: true,
      body: JSON.stringify({
        provider: activeProvider,
        credentials,
        settings: pickupLocation ? { pickup_location: pickupLocation } : {},
        is_enabled: courierEnabled,
        is_default: courierDefault,
        auto_book_on_confirm: courierAutoBook,
      }),
    });

    const refreshed = await apiFetch<CourierConfigItem[]>("/api/v1/shipping/couriers/", { auth: true });
    setCouriers(refreshed);
    syncActiveCourierFields(refreshed, activeProvider);
    setNotice(`${COURIER_LABELS[activeProvider].name} courier settings saved.`);
  }

  async function saveWhatsApp(e: React.FormEvent) {
    e.preventDefault();
    setNotice("");
    await apiFetch("/api/v1/notifications/whatsapp/config/", {
      method: "PUT",
      auth: true,
      body: JSON.stringify({
        waba_id: wabaId,
        phone_number_id: phoneNumId,
        access_token: waToken || undefined,
        is_enabled: waEnabled,
      }),
    });
    setWaToken("");
    setNotice("Your WhatsApp Business Cloud API credentials are saved.");
  }

  async function sendTestWhatsApp() {
    setNotice("");
    try {
      await apiFetch("/api/v1/notifications/whatsapp/test/", {
        method: "POST",
        auth: true,
        body: JSON.stringify({ phone: testPhone }),
      });
      setNotice("Test WhatsApp message sent!");
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Test message failed");
    }
  }

  async function subscribePlan(planSlug: string) {
    setNotice("");
    const res = await apiFetch<{
      subscription: MerchantSubscription;
      cashfree: { auth_link: string; sandbox_mock: boolean };
    }>("/api/v1/billing/subscribe/", {
      method: "POST",
      auth: true,
      body: JSON.stringify({
        plan_slug: planSlug,
        return_url: window.location.href,
      }),
    });
    setSub(res.subscription);
    if (!res.cashfree.sandbox_mock && res.cashfree.auth_link) {
      window.location.href = res.cashfree.auth_link;
      return;
    }
    setNotice(`Subscribed to ${res.subscription.plan.name} via Cashfree.`);
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Settings, Couriers, WhatsApp & Cashfree Billing</h1>
        <p className="text-sm text-slate-500">
          Connect Shiprocket, Delhivery, or DTDC, your own WhatsApp Business number, custom domain, and plan.
        </p>
      </div>

      {notice && (
        <div className="rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-800">
          {notice}
        </div>
      )}

      {/* Cashfree Subscription */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="font-semibold text-slate-900">Zellpro Subscription (Cashfree)</h2>
        <p className="mt-1 text-sm text-slate-500">
          Current Plan: <strong>{sub?.plan.name}</strong> ({sub?.status})
        </p>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {plans.map((p) => (
            <div key={p.id} className="rounded-lg border border-slate-200 p-4">
              <p className="font-semibold">{p.name}</p>
              <p className="text-lg font-bold">₹{p.monthly_price_inr}/mo</p>
              <p className="mt-1 text-xs text-slate-500">
                Up to {p.max_products} products • Custom Domain: {p.custom_domain_enabled ? "Yes" : "No"}
              </p>
              <button
                type="button"
                onClick={() => subscribePlan(p.slug)}
                className="mt-3 w-full rounded-lg bg-[#04CE78] py-1.5 text-xs font-bold text-[#0F241B] hover:bg-[#03b86b]"
              >
                {sub?.plan.slug === p.slug && sub?.status === "active" ? "Current Plan" : `Switch to ${p.name}`}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Store & Pickup Details */}
      {store && (
        <form onSubmit={saveStore} className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="font-semibold text-slate-900">Store, COD & Pickup Address</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <input
              value={store.name}
              onChange={(e) => setStore({ ...store, name: e.target.value })}
              placeholder="Store Name"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              value={store.custom_domain || ""}
              onChange={(e) => setStore({ ...store, custom_domain: e.target.value })}
              placeholder="Custom Domain (e.g. shop.mybrand.com)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              value={store.gstin}
              onChange={(e) => setStore({ ...store, gstin: e.target.value })}
              placeholder="GSTIN (Optional)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              value={store.pickup_address}
              onChange={(e) => setStore({ ...store, pickup_address: e.target.value })}
              placeholder="Pickup Street Address"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              value={store.pickup_city}
              onChange={(e) => setStore({ ...store, pickup_city: e.target.value })}
              placeholder="Pickup City"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              value={store.pickup_pincode}
              onChange={(e) => setStore({ ...store, pickup_pincode: e.target.value })}
              placeholder="Pickup Pincode"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="number"
              value={store.flat_shipping_fee}
              onChange={(e) => setStore({ ...store, flat_shipping_fee: e.target.value })}
              placeholder="Shipping Fee (₹)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="number"
              value={store.cod_fee}
              onChange={(e) => setStore({ ...store, cod_fee: e.target.value })}
              placeholder="Extra COD Fee (₹)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={store.cod_enabled}
                onChange={(e) => setStore({ ...store, cod_enabled: e.target.checked })}
              />
              Enable Cash on Delivery (COD)
            </label>
          </div>
          <button type="submit" className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white">
            Save Store Details
          </button>
        </form>
      )}

      {/* Multi-Courier Setup */}
      <form onSubmit={saveCourier} className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-slate-900">Shipping & Courier Integrations</h2>
            <p className="text-xs text-slate-500">{COURIER_LABELS[activeProvider].subtitle}</p>
          </div>
          <div className="flex gap-2">
            {(["shiprocket", "delhivery", "dtdc"] as ProviderSlug[]).map((slug) => {
              const item = couriers.find((c) => c.provider === slug);
              return (
                <button
                  key={slug}
                  type="button"
                  onClick={() => selectProvider(slug)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    activeProvider === slug
                      ? "bg-[#162338] text-white"
                      : "border border-slate-300 bg-white text-slate-700"
                  }`}
                >
                  {COURIER_LABELS[slug].name}
                  {item?.is_default ? " ★" : ""}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {activeProvider === "shiprocket" && (
            <>
              <input
                value={credField1}
                onChange={(e) => setCredField1(e.target.value)}
                placeholder="Shiprocket API Email"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="password"
                value={credField2}
                onChange={(e) => setCredField2(e.target.value)}
                placeholder="Shiprocket API Password"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                value={pickupLocation}
                onChange={(e) => setPickupLocation(e.target.value)}
                placeholder="Pickup Location Name (e.g. Primary)"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </>
          )}

          {activeProvider === "delhivery" && (
            <>
              <input
                type="password"
                value={credField1}
                onChange={(e) => setCredField1(e.target.value)}
                placeholder="Delhivery API Token"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                value={pickupLocation}
                onChange={(e) => setPickupLocation(e.target.value)}
                placeholder="Registered Warehouse Name"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </>
          )}

          {activeProvider === "dtdc" && (
            <>
              <input
                value={credField1}
                onChange={(e) => setCredField1(e.target.value)}
                placeholder="DTDC Customer Code"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="password"
                value={credField2}
                onChange={(e) => setCredField2(e.target.value)}
                placeholder="DTDC API Key"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </>
          )}
        </div>

        <div className="flex flex-wrap gap-6 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={courierEnabled} onChange={(e) => setCourierEnabled(e.target.checked)} />
            Enable {COURIER_LABELS[activeProvider].name}
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={courierDefault} onChange={(e) => setCourierDefault(e.target.checked)} />
            Set as default courier
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={courierAutoBook} onChange={(e) => setCourierAutoBook(e.target.checked)} />
            Auto-generate AWB on order confirmation
          </label>
        </div>

        <button type="submit" className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white">
          Save {COURIER_LABELS[activeProvider].name} Settings
        </button>
      </form>

      {/* BYO WhatsApp Business */}
      <form onSubmit={saveWhatsApp} className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <h2 className="font-semibold text-slate-900">Your WhatsApp Business Account (BYO Meta Cloud API)</h2>
        <p className="text-xs text-slate-500">
          Order confirmation and shipping tracking messages are sent directly from your own WhatsApp Business number.
        </p>
        <div className="grid gap-4 sm:grid-cols-3">
          <input
            value={wabaId}
            onChange={(e) => setWabaId(e.target.value)}
            placeholder="WhatsApp Business Account (WABA) ID"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            value={phoneNumId}
            onChange={(e) => setPhoneNumId(e.target.value)}
            placeholder="Phone Number ID"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="password"
            value={waToken}
            onChange={(e) => setWaToken(e.target.value)}
            placeholder="Permanent System User Access Token"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={waEnabled} onChange={(e) => setWaEnabled(e.target.checked)} />
          Enable automated WhatsApp customer notifications
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white">
            Save WhatsApp Credentials
          </button>
          <input
            value={testPhone}
            onChange={(e) => setTestPhone(e.target.value)}
            placeholder="Test phone (e.g. 9876543210)"
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
          />
          <button
            type="button"
            onClick={sendTestWhatsApp}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Send Test Message
          </button>
        </div>
      </form>
    </div>
  );
}
