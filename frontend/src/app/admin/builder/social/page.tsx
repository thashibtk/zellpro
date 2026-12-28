"use client";

import { useMemo } from "react";
import { MessageCircle } from "lucide-react";
import { Card, DesignPage, Field, GroupTitle, TextInput, ToggleRow, useDraft } from "@/components/admin/design/ui";
import { useStoreDesign } from "@/lib/useStoreDesign";

const NETWORKS = [
  { key: "facebook", label: "Facebook", hint: "Full profile or page URL", placeholder: "https://facebook.com/…" },
  { key: "instagram", label: "Instagram", hint: "Full profile URL", placeholder: "https://instagram.com/…" },
  { key: "whatsapp", label: "WhatsApp", hint: "Digits only: country code + phone (e.g. 9198…)", placeholder: "919876543210" },
  { key: "twitter", label: "Twitter / X", hint: "", placeholder: "https://x.com/…" },
  { key: "linkedin", label: "LinkedIn", hint: "", placeholder: "https://linkedin.com/…" },
  { key: "youtube", label: "YouTube", hint: "", placeholder: "https://youtube.com/…" },
] as const;
type NetKey = (typeof NETWORKS)[number]["key"];

export default function SocialLinksPage() {
  const { store, error, save } = useStoreDesign();
  const saved = useMemo(() => {
    if (!store) return null;
    const s = store.theme_config.social_links || {};
    const links = Object.fromEntries(NETWORKS.map((n) => [n.key, (s as Record<string, string | undefined>)[n.key] || ""])) as Record<NetKey, string>;
    if (!links.whatsapp && store.theme_config.whatsapp_float) links.whatsapp = store.theme_config.whatsapp_float.replace(/\D/g, "");
    return { links, floating: Boolean(store.theme_config.whatsapp_float) };
  }, [store]);
  const { draft, setDraft, dirty, markSaved } = useDraft(saved);

  async function onSave() {
    if (!draft) return;
    const links = { ...draft.links };
    links.whatsapp = links.whatsapp.replace(/\D/g, "");
    for (const n of NETWORKS) {
      const v = links[n.key].trim();
      if (n.key === "whatsapp") {
        if (v && (v.length < 10 || v.length > 15)) throw new Error("WhatsApp number should be 10 to 15 digits, starting with the country code.");
      } else if (v && !/^https?:\/\//i.test(v)) {
        throw new Error(`${n.label} link must start with https://`);
      }
      links[n.key] = v;
    }
    if (draft.floating && !links.whatsapp) throw new Error("Add a WhatsApp number to show the floating chat button.");
    await save({ theme: { social_links: links, whatsapp_float: draft.floating ? links.whatsapp : "" } });
    markSaved({ links, floating: draft.floating });
  }

  return (
    <DesignPage
      title="Social Links"
      description="Profiles linked from your storefront footer."
      dirty={dirty}
      onSave={onSave}
      loading={!draft}
      error={error}
    >
      {draft && (
        <div className="space-y-8">
          <div>
            <GroupTitle>Profiles</GroupTitle>
            <Card>
              {NETWORKS.map((n) => (
                <Field key={n.key} label={n.label} hint={n.hint || undefined}>
                  <TextInput
                    value={draft.links[n.key]}
                    placeholder={n.placeholder}
                    inputMode={n.key === "whatsapp" ? "numeric" : "url"}
                    onChange={(e) => setDraft({ ...draft, links: { ...draft.links, [n.key]: e.target.value } })}
                  />
                </Field>
              ))}
            </Card>
          </div>
          <Card>
            <ToggleRow
              icon={<MessageCircle className="h-5 w-5" />}
              title="Floating WhatsApp button"
              description="Show a chat button in the corner of every page using the number above"
              on={draft.floating}
              onChange={(v) => setDraft({ ...draft, floating: v })}
            />
          </Card>
        </div>
      )}
    </DesignPage>
  );
}
