"use client";

import { useEffect, useState } from "react";
import { BellRing, MessageCircle, PackageCheck, Send, Truck } from "lucide-react";
import { apiFetch } from "@/lib/api";
import {
  LabeledInput,
  Notice,
  PrimaryButton,
  SettingsCard,
  SettingsHeader,
  StatusPill,
  SwitchRow,
  errorText,
  type NoticeState,
} from "@/components/admin/settings/ui";

type WhatsAppConfig = { waba_id: string; phone_number_id: string; is_enabled: boolean };

const MESSAGES = [
  { icon: PackageCheck, title: "Order confirmed", text: "Sent when a customer places an order." },
  { icon: Truck, title: "Shipped with tracking", text: "Sent with the AWB number and tracking link." },
  { icon: BellRing, title: "Delivery updates", text: "Out for delivery and delivered." },
];

export default function WhatsAppPage() {
  const [wabaId, setWabaId] = useState("");
  const [phoneId, setPhoneId] = useState("");
  const [token, setToken] = useState("");
  const [enabled, setEnabled] = useState(false);
  const [savedEnabled, setSavedEnabled] = useState(false);
  const [testPhone, setTestPhone] = useState("");
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [notice, setNotice] = useState<NoticeState>(null);

  useEffect(() => {
    apiFetch<WhatsAppConfig>("/api/v1/notifications/whatsapp/config/", { auth: true })
      .then((wa) => {
        setWabaId(wa.waba_id || "");
        setPhoneId(wa.phone_number_id || "");
        setEnabled(wa.is_enabled);
        setSavedEnabled(wa.is_enabled);
      })
      .catch((e) => setNotice({ tone: "error", text: errorText(e, "Could not load your WhatsApp settings") }));
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      await apiFetch("/api/v1/notifications/whatsapp/config/", {
        method: "PUT",
        auth: true,
        body: JSON.stringify({ waba_id: wabaId, phone_number_id: phoneId, access_token: token || undefined, is_enabled: enabled }),
      });
      setToken("");
      setSavedEnabled(enabled);
      setNotice({ tone: "ok", text: "WhatsApp settings saved." });
    } catch (err) {
      setNotice({ tone: "error", text: errorText(err, "Could not save WhatsApp settings") });
    } finally {
      setSaving(false);
    }
  }

  async function sendTest() {
    setTesting(true);
    setNotice(null);
    try {
      await apiFetch("/api/v1/notifications/whatsapp/test/", { method: "POST", auth: true, body: JSON.stringify({ phone: testPhone }) });
      setNotice({ tone: "ok", text: `Test message sent to ${testPhone}.` });
    } catch (err) {
      setNotice({ tone: "error", text: errorText(err, "Test message failed") });
    } finally {
      setTesting(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <SettingsHeader
        icon={<MessageCircle className="h-6 w-6" />}
        accent="#25D366"
        title="WhatsApp"
        description="Send order and shipping updates to customers from your own WhatsApp Business number."
        badge={<StatusPill live={savedEnabled} liveText="Messages on" offText="Messages off" />}
      />

      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}

      <div className="grid gap-3 sm:grid-cols-3">
        {MESSAGES.map(({ icon: Icon, title, text }) => (
          <div key={title} className="rounded-2xl border border-slate-200 bg-white p-4">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#25D366]/10 text-[#128C7E]">
              <Icon className="h-4 w-4" />
            </span>
            <p className="mt-3 text-sm font-semibold text-[#162338]">{title}</p>
            <p className="mt-0.5 text-xs text-slate-500">{text}</p>
          </div>
        ))}
      </div>

      <form onSubmit={save}>
        <SettingsCard
          title="WhatsApp Business account"
          description="From Meta Business Suite → WhatsApp Manager → API setup (Meta Cloud API)."
          footer={
            <PrimaryButton type="submit" busy={saving}>
              Save WhatsApp settings
            </PrimaryButton>
          }
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <LabeledInput label="WhatsApp Business Account ID" value={wabaId} onChange={(e) => setWabaId(e.target.value)} placeholder="e.g. 102345678901234" />
            <LabeledInput label="Phone number ID" value={phoneId} onChange={(e) => setPhoneId(e.target.value)} placeholder="e.g. 109876543210987" />
          </div>
          <LabeledInput
            label="Permanent access token"
            type="password"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="Leave empty to keep your saved token"
            autoComplete="new-password"
            hint="Create a System User in Meta Business settings and generate a token with WhatsApp messaging permission."
          />
          <SwitchRow
            label="Send automatic customer messages"
            description="Order confirmations and shipping updates go out automatically."
            checked={enabled}
            onChange={setEnabled}
          />
        </SettingsCard>
      </form>

      <SettingsCard title="Send a test message" description="Check your setup by sending a message to your own phone.">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[220px] flex-1">
            <LabeledInput label="Phone number" value={testPhone} onChange={(e) => setTestPhone(e.target.value)} placeholder="9876543210" inputMode="tel" />
          </div>
          <button
            type="button"
            onClick={sendTest}
            disabled={testing || testPhone.trim().length < 10}
            className="inline-flex items-center gap-2 rounded-lg bg-[#25D366] px-4 py-2 text-xs font-bold text-[#0B3D2E] transition hover:bg-[#1fbe5a] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" /> {testing ? "Sending…" : "Send test"}
          </button>
        </div>
      </SettingsCard>
    </div>
  );
}
