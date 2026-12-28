"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ImageIcon, Trash2, Upload } from "lucide-react";
import { Card, DesignPage, Field, GroupTitle, Segmented, TextInput, useDraft } from "@/components/admin/design/ui";
import { useStoreDesign } from "@/lib/useStoreDesign";

type LogoSize = "small" | "medium" | "large";
const LOGO_HEIGHT: Record<LogoSize, number> = { small: 32, medium: 44, large: 60 };

export default function BasicInfoPage() {
  const { store, error, save } = useStoreDesign();
  const saved = useMemo(
    () =>
      store
        ? {
            name: store.name,
            tagline: store.tagline || "",
            gstin: store.gstin || "",
            logo_size: (store.theme_config.logo_size || "medium") as LogoSize,
          }
        : null,
    [store]
  );
  const { draft, setDraft, dirty, markSaved } = useDraft(saved);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [removeLogo, setRemoveLogo] = useState(false);
  const [fileError, setFileError] = useState("");
  const fileInput = useRef<HTMLInputElement | null>(null);

  const previewUrl = useMemo(() => (logoFile ? URL.createObjectURL(logoFile) : null), [logoFile]);
  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const shownLogo = removeLogo ? null : previewUrl || store?.logo_url || null;
  const changed = dirty || Boolean(logoFile) || removeLogo;

  function pickFile(f: File | undefined) {
    setFileError("");
    if (!f) return;
    if (!f.type.startsWith("image/")) return setFileError("Choose an image file (PNG, JPG or WebP).");
    if (f.size > 5 * 1024 * 1024) return setFileError("The logo must be smaller than 5 MB.");
    setLogoFile(f);
    setRemoveLogo(false);
  }

  async function onSave() {
    if (!draft) return;
    if (!draft.name.trim()) throw new Error("Business name cannot be empty.");
    const files: Record<string, File | string> = {};
    if (logoFile) files.logo = logoFile;
    if (removeLogo) files.remove_logo = "true";
    await save({
      store: { name: draft.name.trim(), tagline: draft.tagline.trim(), gstin: draft.gstin.trim().toUpperCase() },
      files,
      theme: { logo_size: draft.logo_size },
    });
    markSaved({ ...draft, name: draft.name.trim(), tagline: draft.tagline.trim(), gstin: draft.gstin.trim().toUpperCase() });
    setLogoFile(null);
    setRemoveLogo(false);
  }

  return (
    <DesignPage
      title="Basic Info"
      description="Logo, business name and GST details shown on your site."
      dirty={changed}
      onSave={onSave}
      loading={!draft}
      error={error}
    >
      {draft && (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div>
            <GroupTitle>Logo</GroupTitle>
            <Card>
              <div className="space-y-4 p-5">
                <p className="text-xs text-slate-500">Recommended: a wide logo (about 360×100 px) or a square one, PNG with a transparent background.</p>
                <div className="flex h-40 items-center justify-center rounded-xl border border-stone-200 bg-[#FAFAF8] p-4">
                  {shownLogo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={shownLogo}
                      alt="Logo preview"
                      style={{ height: LOGO_HEIGHT[draft.logo_size] }}
                      className="max-w-full object-contain"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-2 text-slate-400">
                      <ImageIcon className="h-8 w-8" />
                      <span className="text-xs">No logo yet. Your business name is shown instead.</span>
                    </div>
                  )}
                </div>
                <input
                  ref={fileInput}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => pickFile(e.target.files?.[0])}
                />
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => fileInput.current?.click()}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-stone-200 py-2.5 text-sm font-medium text-[#162338] hover:bg-stone-50"
                  >
                    <Upload className="h-4 w-4" /> {shownLogo ? "Change logo" : "Upload logo"}
                  </button>
                  <button
                    type="button"
                    disabled={!shownLogo}
                    onClick={() => {
                      setLogoFile(null);
                      setRemoveLogo(Boolean(store?.logo_url));
                    }}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-stone-200 py-2.5 text-sm font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-40"
                  >
                    <Trash2 className="h-4 w-4" /> Remove
                  </button>
                </div>
                {fileError && <p className="text-xs text-rose-600">{fileError}</p>}
              </div>
              <Field label="Logo size" hint="How large the logo appears in your store header.">
                <Segmented<LogoSize>
                  value={draft.logo_size}
                  onChange={(v) => setDraft({ ...draft, logo_size: v })}
                  options={[
                    { value: "small", label: "Small" },
                    { value: "medium", label: "Medium" },
                    { value: "large", label: "Large" },
                  ]}
                />
              </Field>
            </Card>
          </div>

          <div>
            <GroupTitle>Business details</GroupTitle>
            <Card>
              <Field label="Business name">
                <TextInput value={draft.name} maxLength={120} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
              </Field>
              <Field label="Tagline" hint="A short line shown under your name, e.g. “Handmade gifts from Kerala”.">
                <TextInput
                  value={draft.tagline}
                  maxLength={200}
                  placeholder="Add a tagline"
                  onChange={(e) => setDraft({ ...draft, tagline: e.target.value })}
                />
              </Field>
              <Field label="Country">
                <TextInput value="India" disabled className="bg-stone-50 text-slate-500" />
              </Field>
              <Field label="GST number" hint="Optional. Shown on invoices and your store when provided.">
                <TextInput
                  value={draft.gstin}
                  maxLength={15}
                  placeholder="Add GST number"
                  onChange={(e) => setDraft({ ...draft, gstin: e.target.value })}
                />
              </Field>
            </Card>
          </div>
        </div>
      )}
    </DesignPage>
  );
}
