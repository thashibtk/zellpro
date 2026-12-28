"use client";

import { useMemo } from "react";
import { MapPin } from "lucide-react";
import { Card, DesignPage, Field, GroupTitle, TextArea, TextInput, ToggleRow, useDraft } from "@/components/admin/design/ui";
import { useStoreDesign } from "@/lib/useStoreDesign";

export default function ContactPage() {
  const { store, error, save } = useStoreDesign();
  const saved = useMemo(
    () =>
      store
        ? {
            pickup_address: store.pickup_address || "",
            pickup_city: store.pickup_city || "",
            pickup_state: store.pickup_state || "",
            pickup_pincode: store.pickup_pincode || "",
            support_email: store.support_email || "",
            support_phone: store.support_phone || "",
            show_footer_address: store.theme_config.show_footer_address !== false,
          }
        : null,
    [store]
  );
  const { draft, setDraft, dirty, markSaved } = useDraft(saved);

  async function onSave() {
    if (!draft) return;
    if (draft.pickup_pincode && !/^\d{6}$/.test(draft.pickup_pincode.trim())) throw new Error("Pin code should be 6 digits.");
    if (draft.support_email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(draft.support_email.trim())) throw new Error("Enter a valid email address.");
    const { show_footer_address, ...fields } = draft;
    const clean = Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, String(v).trim()]));
    await save({ store: clean, theme: { show_footer_address } });
    markSaved(draft);
  }

  const set = (k: keyof NonNullable<typeof draft>) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    draft && setDraft({ ...draft, [k]: e.target.value });

  return (
    <DesignPage
      title="Address & Contact Info"
      description="Store address and contact details shown on your site."
      dirty={dirty}
      onSave={onSave}
      loading={!draft}
      error={error}
    >
      {draft && (
        <div className="space-y-8">
          <div>
            <GroupTitle>Address</GroupTitle>
            <Card>
              <Field label="Address" hint="Also used as the pickup address for courier bookings.">
                <TextArea rows={2} value={draft.pickup_address} onChange={set("pickup_address")} placeholder="Shop / building, street, area" />
              </Field>
              <Field label="City">
                <TextInput value={draft.pickup_city} onChange={set("pickup_city")} />
              </Field>
              <Field label="State">
                <TextInput value={draft.pickup_state} onChange={set("pickup_state")} />
              </Field>
              <Field label="Pin code">
                <TextInput value={draft.pickup_pincode} onChange={set("pickup_pincode")} inputMode="numeric" maxLength={6} />
              </Field>
            </Card>
          </div>
          <div>
            <GroupTitle>Contact</GroupTitle>
            <Card>
              <Field label="Email">
                <TextInput type="email" value={draft.support_email} onChange={set("support_email")} />
              </Field>
              <Field label="Phone / WhatsApp">
                <TextInput type="tel" value={draft.support_phone} onChange={set("support_phone")} />
              </Field>
            </Card>
          </div>
          <Card>
            <ToggleRow
              icon={<MapPin className="h-5 w-5" />}
              title="Show address in footer"
              description="Display your city and contact details at the bottom of every page"
              on={draft.show_footer_address}
              onChange={(v) => setDraft({ ...draft, show_footer_address: v })}
            />
          </Card>
        </div>
      )}
    </DesignPage>
  );
}
