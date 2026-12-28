"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, Banknote, Check, ChevronRight, Copy, CreditCard, Smartphone, X } from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { PaymentMethodsSettings } from "@/types/zellpro";

type MethodKey = keyof PaymentMethodsSettings;

const META: Record<MethodKey, { name: string; description: string; icon: React.ReactNode }> = {
  cod: {
    name: "Cash on Delivery",
    description: "Collect payment when the order is delivered",
    icon: <Banknote className="h-5 w-5" />,
  },
  razorpay: {
    name: "Razorpay",
    description: "UPI, RuPay & credit cards, netbanking and wallets. Money goes to your Razorpay account.",
    icon: <CreditCard className="h-5 w-5" />,
  },
  cashfree: {
    name: "Cashfree",
    description: "UPI, cards, netbanking and wallets. Money goes to your Cashfree account.",
    icon: <CreditCard className="h-5 w-5" />,
  },
  upi_manual: {
    name: "Pay via UPI & Notify",
    description: "Customer pays your UPI ID or QR and sends the reference number. You verify before confirming.",
    icon: <Smartphone className="h-5 w-5" />,
  },
};

const ORDER: MethodKey[] = ["cod", "razorpay", "cashfree", "upi_manual"];

function isConfigured(key: MethodKey, s: PaymentMethodsSettings): boolean {
  if (key === "cod") return true;
  if (key === "upi_manual") return Boolean(s.upi_manual.upi_id);
  return s[key].has_credentials;
}

function Toggle({ on, onChange, disabled }: { on: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition ${on ? "bg-[#162338]" : "bg-stone-300"} disabled:opacity-50`}
    >
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${on ? "left-[22px]" : "left-0.5"}`} />
    </button>
  );
}

function ModeBadge({ mode }: { mode: "test" | "live" | null }) {
  if (!mode) return null;
  return (
    <span
      className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
        mode === "live" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"
      }`}
      title={mode === "live" ? "Live keys: real money" : "Test keys: no real money is collected"}
    >
      {mode === "live" ? "Live" : "Test"}
    </span>
  );
}

export default function PaymentMethodsPage() {
  const [settings, setSettings] = useState<PaymentMethodsSettings | null>(null);
  const [editing, setEditing] = useState<MethodKey | null>(null);
  const [notice, setNotice] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState<MethodKey | null>(null);

  useEffect(() => {
    apiFetch<PaymentMethodsSettings>("/api/v1/payments/methods/", { auth: true })
      .then(setSettings)
      .catch((e) => setNotice({ tone: "error", text: e instanceof Error ? e.message : "Could not load payment methods" }));
  }, []);

  async function save(key: MethodKey, body: Record<string, unknown>, successText?: string): Promise<boolean> {
    setBusy(key);
    setNotice(null);
    try {
      const next = await apiFetch<PaymentMethodsSettings>(`/api/v1/payments/methods/${key}/`, {
        method: "PUT",
        auth: true,
        body: JSON.stringify(body),
      });
      setSettings(next);
      if (successText) setNotice({ tone: "ok", text: successText });
      return true;
    } catch (e) {
      setNotice({ tone: "error", text: e instanceof Error ? e.message : "Could not save" });
      return false;
    } finally {
      setBusy(null);
    }
  }

  if (!settings) {
    return <div className="mx-auto max-w-5xl text-sm text-slate-500">{notice?.text || "Loading payment methods…"}</div>;
  }

  const active = ORDER.filter((k) => settings[k].is_enabled);
  const available = ORDER.filter((k) => !settings[k].is_enabled);

  function extraLines(key: MethodKey): string[] {
    const s = settings!;
    const lines: string[] = [];
    const fee = Number(s[key].extra_charge || 0);
    if (fee > 0) lines.push(`₹${fee} extra charge`);
    if (key === "cod") {
      if (s.cod.min_order_value) lines.push(`Min order ₹${s.cod.min_order_value}`);
      if (s.cod.max_order_value) lines.push(`Max order ₹${s.cod.max_order_value}`);
    }
    if (key === "upi_manual" && s.upi_manual.upi_id) lines.push(s.upi_manual.upi_id);
    return lines;
  }

  function card(key: MethodKey) {
    const s = settings!;
    const meta = META[key];
    const configured = isConfigured(key, s);
    const mode = key === "razorpay" || key === "cashfree" ? s[key].mode : null;
    return (
      <div key={key} className="flex flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white">
        <div className="flex flex-1 items-start gap-4 p-5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F4F3EF] text-[#162338]">
            {meta.icon}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="font-semibold text-[#162338]">{meta.name}</p>
              <ModeBadge mode={mode} />
            </div>
            <p className="mt-0.5 text-xs text-slate-500">{meta.description}</p>
            {extraLines(key).map((l) => (
              <p key={l} className="mt-1 text-xs font-medium text-amber-700">
                • {l}
              </p>
            ))}
          </div>
          {configured && (
            <Toggle
              on={s[key].is_enabled}
              disabled={busy === key}
              onChange={(v) => save(key, { is_enabled: v }, `${meta.name} ${v ? "turned on" : "turned off"}.`)}
            />
          )}
        </div>
        <div className="border-t border-stone-100 p-3 text-center">
          {configured ? (
            <button type="button" onClick={() => setEditing(key)} className="text-sm font-semibold text-indigo-600 hover:text-indigo-800">
              Edit configuration
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setEditing(key)}
              className="rounded-full bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              {key === "upi_manual" ? "Connect" : "Set up online payment"}
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div>
        <nav className="flex items-center gap-2 text-sm text-slate-500">
          <Link href="/admin/settings" className="inline-flex items-center gap-1.5 hover:text-[#162338]">
            <ArrowLeft className="h-4 w-4" /> Settings
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="text-[#162338]">Payment Methods</span>
        </nav>
        <h1 className="mt-4 text-2xl font-extrabold text-[#162338]">Payment Methods</h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage how customers pay at checkout. Online payments go straight to your own Razorpay or Cashfree account.
        </p>
      </div>

      {notice && (
        <div
          className={`rounded-xl px-4 py-3 text-sm ${
            notice.tone === "ok" ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-700"
          }`}
        >
          {notice.text}
        </div>
      )}

      {active.length > 0 && (
        <section>
          <h2 className="mb-3 font-semibold text-[#162338]">Active payment methods ({active.length})</h2>
          <div className="grid gap-4 md:grid-cols-2">{active.map(card)}</div>
        </section>
      )}
      {active.length === 0 && (
        <div className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
          No payment method is on, so customers cannot check out. Turn on at least one below.
        </div>
      )}
      {available.length > 0 && (
        <section>
          <h2 className="mb-3 font-semibold text-[#162338]">Available methods ({available.length})</h2>
          <div className="grid gap-4 md:grid-cols-2">{available.map(card)}</div>
        </section>
      )}

      {editing && (
        <ConfigModal
          method={editing}
          settings={settings}
          busy={busy === editing}
          onClose={() => setEditing(null)}
          onSave={async (body) => {
            const ok = await save(editing, body, `${META[editing].name} saved.`);
            if (ok) setEditing(null);
          }}
        />
      )}
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-sm font-semibold text-[#162338]">{label}</span>
      {hint && <span className="block text-xs text-slate-500">{hint}</span>}
      {children}
    </label>
  );
}

const inputCls = "w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-[#162338] focus:outline-none";

function CopyRow({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-2 rounded-lg border border-stone-200 bg-[#FAFAF8] px-3 py-2">
      <code className="min-w-0 flex-1 truncate text-xs text-slate-700">{value}</code>
      <button
        type="button"
        onClick={() => {
          navigator.clipboard?.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
        className="shrink-0 text-slate-500 hover:text-[#162338]"
        aria-label="Copy"
      >
        {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
      </button>
    </div>
  );
}

function ConfigModal({
  method,
  settings,
  busy,
  onClose,
  onSave,
}: {
  method: MethodKey;
  settings: PaymentMethodsSettings;
  busy: boolean;
  onClose: () => void;
  onSave: (body: Record<string, unknown>) => void;
}) {
  const s = settings;
  const [extra, setExtra] = useState(s[method].extra_charge === "0.00" ? "" : s[method].extra_charge);
  const [minOrder, setMinOrder] = useState(s.cod.min_order_value);
  const [maxOrder, setMaxOrder] = useState(s.cod.max_order_value);
  const [keyId, setKeyId] = useState(s.razorpay.key_id);
  const [keySecret, setKeySecret] = useState("");
  const [webhookSecret, setWebhookSecret] = useState("");
  const [appId, setAppId] = useState("");
  const [secretKey, setSecretKey] = useState("");
  const [environment, setEnvironment] = useState(s.cashfree.environment);
  const [upiId, setUpiId] = useState(s.upi_manual.upi_id);
  const [payee, setPayee] = useState(s.upi_manual.payee_name);
  const configured = isConfigured(method, s);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const body: Record<string, unknown> = { extra_charge: extra || "0" };
    if (!configured) body.is_enabled = true; // first-time setup turns it on
    if (method === "cod") Object.assign(body, { min_order_value: minOrder, max_order_value: maxOrder });
    if (method === "razorpay") Object.assign(body, { key_id: keyId, key_secret: keySecret, webhook_secret: webhookSecret });
    if (method === "cashfree") Object.assign(body, { app_id: appId, secret_key: secretKey, environment });
    if (method === "upi_manual") Object.assign(body, { upi_id: upiId, payee_name: payee });
    onSave(body);
  }

  const savedHint = "Saved. Leave blank to keep the current value.";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4" onMouseDown={onClose}>
      <form
        onSubmit={submit}
        onMouseDown={(e) => e.stopPropagation()}
        className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-[#162338]">{META[method].name}</h2>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-[#162338]" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        {method === "razorpay" && (
          <>
            <p className="rounded-lg bg-[#F4F3EF] p-3 text-xs text-slate-600">
              In your Razorpay Dashboard go to <b>Account &amp; Settings → API Keys</b> and generate a key. Use{" "}
              <b>rzp_test_</b> keys to try it out (no real money), then switch to <b>rzp_live_</b> keys.
            </p>
            <Field label="Key ID">
              <input required value={keyId} onChange={(e) => setKeyId(e.target.value.trim())} placeholder="rzp_live_…" className={inputCls} />
            </Field>
            <Field label="Key Secret" hint={s.razorpay.has_credentials ? savedHint : undefined}>
              <input
                type="password"
                required={!s.razorpay.has_credentials}
                value={keySecret}
                onChange={(e) => setKeySecret(e.target.value.trim())}
                className={inputCls}
                autoComplete="off"
              />
            </Field>
            <Field
              label="Webhook (recommended)"
              hint="Confirms payments even if the customer closes the page. In Razorpay: Settings → Webhooks → Add new webhook, paste this URL, choose a secret, and tick payment.captured, payment.failed, order.paid, refund.processed and refund.failed."
            >
              <CopyRow value={s.razorpay.webhook_url} />
            </Field>
            <Field label="Webhook secret" hint={s.razorpay.has_webhook_secret ? savedHint : "The secret you typed in Razorpay's webhook form."}>
              <input type="password" value={webhookSecret} onChange={(e) => setWebhookSecret(e.target.value.trim())} className={inputCls} autoComplete="off" />
            </Field>
          </>
        )}

        {method === "cashfree" && (
          <>
            <p className="rounded-lg bg-[#F4F3EF] p-3 text-xs text-slate-600">
              In your Cashfree Payments dashboard go to <b>Developers → API Keys</b>. Use <b>Sandbox</b> keys to test (no real money),
              then <b>Production</b> keys to go live.
            </p>
            <Field label="Environment">
              <select value={environment} onChange={(e) => setEnvironment(e.target.value as "sandbox" | "production")} className={inputCls}>
                <option value="sandbox">Sandbox (test)</option>
                <option value="production">Production (live)</option>
              </select>
            </Field>
            <Field label="App ID" hint={s.cashfree.has_credentials ? `Saved (${s.cashfree.app_id_hint}). Leave blank to keep.` : undefined}>
              <input required={!s.cashfree.has_credentials} value={appId} onChange={(e) => setAppId(e.target.value.trim())} className={inputCls} />
            </Field>
            <Field label="Secret Key" hint={s.cashfree.has_credentials ? savedHint : undefined}>
              <input
                type="password"
                required={!s.cashfree.has_credentials}
                value={secretKey}
                onChange={(e) => setSecretKey(e.target.value.trim())}
                className={inputCls}
                autoComplete="off"
              />
            </Field>
            <Field
              label="Webhook URL (optional)"
              hint="Zellpro sends this to Cashfree with every order automatically once your store is on HTTPS. You can also add it under Developers → Webhooks."
            >
              <CopyRow value={s.cashfree.webhook_url} />
            </Field>
          </>
        )}

        {method === "upi_manual" && (
          <>
            <p className="rounded-lg bg-[#F4F3EF] p-3 text-xs text-slate-600">
              Customers see a QR code and a “Pay with UPI app” button for the exact amount, then type the UPI reference (UTR). You check
              your bank app and tap <b>Approve</b> on the order. No fees, but every payment is checked by hand, and screenshots can be faked,
              so always confirm in your bank app. Use a business UPI ID.
            </p>
            <Field label="UPI ID">
              <input required value={upiId} onChange={(e) => setUpiId(e.target.value.trim())} placeholder="yourshop@okaxis" className={inputCls} />
            </Field>
            <Field label="Payee name" hint="Shown in the customer's UPI app.">
              <input value={payee} onChange={(e) => setPayee(e.target.value)} placeholder="Your business name" className={inputCls} />
            </Field>
          </>
        )}

        {method === "cod" && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Minimum order (₹)" hint="Blank = no minimum">
              <input type="number" min="0" step="1" value={minOrder} onChange={(e) => setMinOrder(e.target.value)} className={inputCls} />
            </Field>
            <Field label="Maximum order (₹)" hint="Blank = no maximum">
              <input type="number" min="0" step="1" value={maxOrder} onChange={(e) => setMaxOrder(e.target.value)} className={inputCls} />
            </Field>
          </div>
        )}

        <Field label="Extra charge (₹)" hint="Optional fee added to the order when the customer picks this method.">
          <input type="number" min="0" step="1" value={extra} onChange={(e) => setExtra(e.target.value)} placeholder="0" className={inputCls} />
        </Field>

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="rounded-lg border border-stone-300 px-4 py-2 text-sm font-semibold text-slate-600">
            Cancel
          </button>
          <button type="submit" disabled={busy} className="rounded-lg bg-[#162338] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
            {busy ? (method === "razorpay" || method === "cashfree" ? "Checking keys…" : "Saving…") : configured ? "Save" : "Save & turn on"}
          </button>
        </div>
      </form>
    </div>
  );
}
