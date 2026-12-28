"use client";

import { useEffect, useState } from "react";
import { Check, Star, Truck } from "lucide-react";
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
import type { CourierConfigItem } from "@/types/zellpro";

type ProviderSlug = "shiprocket" | "delhivery" | "dtdc";

const PROVIDERS: { slug: ProviderSlug; name: string; subtitle: string; initials: string; color: string }[] = [
  { slug: "shiprocket", name: "Shiprocket", subtitle: "One account, many couriers: BlueDart, Xpressbees, Delhivery and more", initials: "SR", color: "#7B3FE4" },
  { slug: "delhivery", name: "Delhivery", subtitle: "Direct Delhivery Surface and Express API", initials: "DL", color: "#E3262D" },
  { slug: "dtdc", name: "DTDC", subtitle: "Direct DTDC Express and COD booking API", initials: "DT", color: "#1F4E9C" },
];

export default function CouriersPage() {
  const [couriers, setCouriers] = useState<CourierConfigItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState<ProviderSlug>("shiprocket");
  const [enabled, setEnabled] = useState(false);
  const [isDefault, setIsDefault] = useState(false);
  const [autoBook, setAutoBook] = useState(false);
  const [cred1, setCred1] = useState("");
  const [cred2, setCred2] = useState("");
  const [pickup, setPickup] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<NoticeState>(null);

  function sync(list: CourierConfigItem[], slug: ProviderSlug) {
    const found = list.find((c) => c.provider === slug);
    setEnabled(Boolean(found?.is_enabled));
    setIsDefault(Boolean(found?.is_default));
    setAutoBook(Boolean(found?.auto_book_on_confirm));
    setPickup(found?.settings?.pickup_location || "");
    setCred1("");
    setCred2("");
  }

  useEffect(() => {
    apiFetch<CourierConfigItem[]>("/api/v1/shipping/couriers/", { auth: true })
      .then((list) => {
        setCouriers(list);
        const slug = ((list.find((c) => c.is_default) || list[0])?.provider || "shiprocket") as ProviderSlug;
        setActive(slug);
        sync(list, slug);
      })
      .catch((e) => setNotice({ tone: "error", text: errorText(e, "Could not load your couriers") }))
      .finally(() => setLoading(false));
  }, []);

  function select(slug: ProviderSlug) {
    setActive(slug);
    sync(couriers, slug);
    setNotice(null);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    let credentials: Record<string, string> | undefined;
    if (active === "shiprocket" && (cred1 || cred2)) credentials = { email: cred1, password: cred2 };
    else if (active === "delhivery" && cred1) credentials = { api_token: cred1 };
    else if (active === "dtdc" && (cred1 || cred2)) credentials = { customer_code: cred1, api_key: cred2 };
    try {
      await apiFetch("/api/v1/shipping/couriers/", {
        method: "PUT",
        auth: true,
        body: JSON.stringify({
          provider: active,
          credentials,
          settings: pickup ? { pickup_location: pickup } : {},
          is_enabled: enabled,
          is_default: isDefault,
          auto_book_on_confirm: autoBook,
        }),
      });
      const refreshed = await apiFetch<CourierConfigItem[]>("/api/v1/shipping/couriers/", { auth: true });
      setCouriers(refreshed);
      sync(refreshed, active);
      setNotice({ tone: "ok", text: `${PROVIDERS.find((p) => p.slug === active)?.name} settings saved.` });
    } catch (err) {
      setNotice({ tone: "error", text: errorText(err, "Could not save courier settings") });
    } finally {
      setSaving(false);
    }
  }

  const meta = PROVIDERS.find((p) => p.slug === active)!;
  const current = couriers.find((c) => c.provider === active);
  const liveCount = couriers.filter((c) => c.mode === "live" && c.is_enabled).length;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <SettingsHeader
        icon={<Truck className="h-6 w-6" />}
        accent="#6366F1"
        title="Couriers"
        description="Connect your courier accounts to book shipments and generate AWB numbers straight from your orders."
        badge={!loading && <StatusPill live={liveCount > 0} liveText={`${liveCount} live`} offText="No live courier" />}
      />

      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}

      <div className="grid gap-3 sm:grid-cols-3">
        {PROVIDERS.map((p) => {
          const item = couriers.find((c) => c.provider === p.slug);
          const selected = active === p.slug;
          return (
            <button
              key={p.slug}
              type="button"
              onClick={() => select(p.slug)}
              className={`relative rounded-2xl border bg-white p-4 text-left transition hover:-translate-y-0.5 hover:shadow-md ${
                selected ? "border-[#162338] ring-2 ring-[#162338]/10" : "border-slate-200"
              }`}
            >
              {selected && (
                <span className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-[#162338] text-white">
                  <Check className="h-3 w-3" />
                </span>
              )}
              <span className="flex h-10 w-10 items-center justify-center rounded-xl text-sm font-extrabold text-white" style={{ backgroundColor: p.color }}>
                {p.initials}
              </span>
              <span className="mt-3 flex items-center gap-1.5 font-semibold text-[#162338]">
                {p.name}
                {item?.is_default && <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-label="Default courier" />}
              </span>
              <span className="mt-2 flex flex-wrap gap-1.5">
                <StatusPill live={item?.mode === "live"} />
                {item?.is_enabled && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">Enabled</span>}
              </span>
            </button>
          );
        })}
      </div>

      <form onSubmit={save}>
        <SettingsCard
          title={`${meta.name} account`}
          description={meta.subtitle}
          footer={
            <>
              <PrimaryButton type="submit" busy={saving}>
                Save {meta.name} settings
              </PrimaryButton>
              <span className="text-xs text-slate-500">
                {current?.mode === "live"
                  ? "Live: bookings go to the real courier. Leave the fields empty to keep your saved login."
                  : "Test mode: bookings get sample AWB numbers until you save this courier's login."}
              </span>
            </>
          }
        >
          <div className="grid gap-4 sm:grid-cols-2">
            {active === "shiprocket" && (
              <>
                <LabeledInput label="API user email" value={cred1} onChange={(e) => setCred1(e.target.value)} placeholder="api-user@yourbrand.com" autoComplete="off" />
                <LabeledInput label="API user password" type="password" value={cred2} onChange={(e) => setCred2(e.target.value)} placeholder="••••••••" autoComplete="new-password" />
                <LabeledInput
                  label="Pickup location name"
                  value={pickup}
                  onChange={(e) => setPickup(e.target.value)}
                  placeholder="Primary"
                  hint="Exactly as it appears in Shiprocket → Settings → Pickup addresses."
                />
              </>
            )}
            {active === "delhivery" && (
              <>
                <LabeledInput label="API token" type="password" value={cred1} onChange={(e) => setCred1(e.target.value)} placeholder="••••••••" autoComplete="new-password" />
                <LabeledInput label="Registered warehouse name" value={pickup} onChange={(e) => setPickup(e.target.value)} placeholder="My Warehouse" />
              </>
            )}
            {active === "dtdc" && (
              <>
                <LabeledInput label="Customer code" value={cred1} onChange={(e) => setCred1(e.target.value)} placeholder="e.g. GL1234" autoComplete="off" />
                <LabeledInput label="API key" type="password" value={cred2} onChange={(e) => setCred2(e.target.value)} placeholder="••••••••" autoComplete="new-password" />
              </>
            )}
          </div>
          <div className="space-y-2 pt-2">
            <SwitchRow label={`Use ${meta.name}`} description="Show it as a booking option on your orders." checked={enabled} onChange={setEnabled} />
            <SwitchRow label="Default courier" description="Pre-selected when you book a shipment." checked={isDefault} onChange={setIsDefault} />
            <SwitchRow
              label="Book automatically"
              description="Generate the AWB as soon as you confirm an order."
              checked={autoBook}
              onChange={setAutoBook}
            />
          </div>
        </SettingsCard>
      </form>
    </div>
  );
}
