"use client";

import { useMemo } from "react";
import { Check } from "lucide-react";
import { Card, DesignPage, Field, GroupTitle, Segmented, useDraft } from "@/components/admin/design/ui";
import { STORE_FONTS, googleFontHref } from "@/lib/storeFonts";
import { useStoreDesign } from "@/lib/useStoreDesign";

const PRESET_COLORS = ["#162338", "#111827", "#2BA26F", "#04CE78", "#0F766E", "#2563EB", "#7C3AED", "#8A00E6", "#DB2777", "#DC2626", "#D97706", "#92400E"];
type Corner = "rounded" | "pill" | "square";
const RADIUS: Record<Corner, string> = { rounded: "10px", pill: "999px", square: "0px" };

function ColorField({ label, hint, value, onChange }: { label: string; hint: string; value: string; onChange: (v: string) => void }) {
  return (
    <Field label={label} hint={hint}>
      <div className="flex flex-wrap items-center gap-2">
        {PRESET_COLORS.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => onChange(c)}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-black/10"
            style={{ backgroundColor: c }}
            aria-label={c}
          >
            {value.toLowerCase() === c.toLowerCase() && <Check className="h-4 w-4 text-white mix-blend-difference" />}
          </button>
        ))}
        <label className="ml-1 flex items-center gap-2 rounded-lg border border-stone-200 px-2 py-1.5 text-xs text-slate-600">
          <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="h-6 w-8 cursor-pointer border-0 bg-transparent p-0" />
          <span className="font-mono uppercase">{value}</span>
        </label>
      </div>
    </Field>
  );
}

export default function BrandingPage() {
  const { store, error, save } = useStoreDesign();
  const saved = useMemo(() => {
    if (!store) return null;
    const t = store.theme_config;
    return {
      brand_color: t.brand_color || "#162338",
      accent_color: t.accent_color || "#04CE78",
      background_color: t.background_color || "#FAFAF8",
      font_family: t.font_family || "Plus Jakarta Sans",
      corner_style: (t.corner_style || "rounded") as Corner,
    };
  }, [store]);
  const { draft, setDraft, dirty, markSaved } = useDraft(saved);

  async function onSave() {
    if (!draft) return;
    await save({ theme: draft });
    markSaved(draft);
  }

  return (
    <DesignPage
      title="Branding"
      description="Colours, font and button style used across your storefront."
      dirty={dirty}
      onSave={onSave}
      loading={!draft}
      error={error}
    >
      {draft && (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <div className="space-y-8">
            <div>
              <GroupTitle>Colours</GroupTitle>
              <Card>
                <ColorField
                  label="Primary button colour"
                  hint="Buttons, header badges and highlights."
                  value={draft.brand_color}
                  onChange={(v) => setDraft({ ...draft, brand_color: v })}
                />
                <ColorField
                  label="Accent colour"
                  hint="Small highlights such as prices and links."
                  value={draft.accent_color}
                  onChange={(v) => setDraft({ ...draft, accent_color: v })}
                />
                <Field label="Page background" hint="Keep this light so text stays readable.">
                  <div className="flex flex-wrap gap-2">
                    {["#FFFFFF", "#FAFAF8", "#F8FAF9", "#FAF7F2", "#F5F3FF", "#F0F9FF"].map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setDraft({ ...draft, background_color: c })}
                        className={`h-9 w-9 rounded-lg border ${
                          draft.background_color.toLowerCase() === c.toLowerCase() ? "border-[#162338] ring-2 ring-[#162338]/20" : "border-stone-300"
                        }`}
                        style={{ backgroundColor: c }}
                        aria-label={c}
                      />
                    ))}
                  </div>
                </Field>
              </Card>
            </div>
            <div>
              <GroupTitle>Font &amp; buttons</GroupTitle>
              <Card>
                <Field label="Font" hint="Used for all text on your store.">
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {STORE_FONTS.map((f) => (
                      <button
                        key={f.name}
                        type="button"
                        onClick={() => setDraft({ ...draft, font_family: f.name })}
                        className={`rounded-xl border px-3 py-2.5 text-left ${
                          draft.font_family === f.name ? "border-[#162338] bg-[#162338]/5" : "border-stone-200 hover:border-stone-300"
                        }`}
                      >
                        <span className="block text-base text-[#162338]" style={{ fontFamily: `'${f.name}', ${f.fallback}` }}>
                          Aa Bb
                        </span>
                        <span className="block text-[11px] text-slate-500">{f.name}</span>
                      </button>
                    ))}
                  </div>
                  {/* Load fonts for the previews */}
                  <link rel="stylesheet" href={googleFontHref(STORE_FONTS.map((f) => f.name))} />
                </Field>
                <Field label="Button corners">
                  <Segmented<Corner>
                    value={draft.corner_style}
                    onChange={(v) => setDraft({ ...draft, corner_style: v })}
                    options={[
                      { value: "square", label: "Sharp" },
                      { value: "rounded", label: "Rounded" },
                      { value: "pill", label: "Pill" },
                    ]}
                  />
                </Field>
              </Card>
            </div>
          </div>

          <div>
            <GroupTitle>Preview</GroupTitle>
            <div
              className="sticky top-20 space-y-4 rounded-2xl border border-stone-200 p-6"
              style={{
                backgroundColor: draft.background_color,
                fontFamily: `'${draft.font_family}', ${STORE_FONTS.find((f) => f.name === draft.font_family)?.fallback || "sans-serif"}`,
              }}
            >
              <p className="text-xl font-extrabold text-[#162338]">{store?.name}</p>
              <p className="text-sm text-slate-600">Handpicked products, delivered to your door.</p>
              <div className="rounded-xl bg-white p-4 shadow-sm" style={{ borderRadius: draft.corner_style === "square" ? 0 : 14 }}>
                <div className="aspect-[4/3] rounded-lg bg-stone-100" />
                <p className="mt-3 text-sm font-bold text-[#162338]">Sample product</p>
                <p className="text-sm font-semibold" style={{ color: draft.accent_color }}>
                  ₹799
                </p>
                <button
                  type="button"
                  className="mt-3 w-full py-2.5 text-sm font-bold text-white"
                  style={{ backgroundColor: draft.brand_color, borderRadius: RADIUS[draft.corner_style] }}
                >
                  Add to Bag
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </DesignPage>
  );
}
