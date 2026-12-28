"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ImageIcon, Trash2 } from "lucide-react";
import { Card, DesignPage, Field, GroupTitle, TextArea, TextInput, useDraft } from "@/components/admin/design/ui";
import { useStoreDesign } from "@/lib/useStoreDesign";

export default function SeoPage() {
  const { store, error, save } = useStoreDesign();
  const saved = useMemo(() => {
    if (!store) return null;
    const seo = store.theme_config.seo || {};
    return { title: seo.title || "", description: seo.description || "", llms_description: seo.llms_description || "" };
  }, [store]);
  const { draft, setDraft, dirty, markSaved } = useDraft(saved);
  const [file, setFile] = useState<File | null>(null);
  const [remove, setRemove] = useState(false);
  const [fileError, setFileError] = useState("");
  const input = useRef<HTMLInputElement | null>(null);
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  const shown = remove ? null : preview || store?.favicon_url || null;
  const host = store ? store.custom_domain || `${store.slug}.zellpro.in` : "";

  function pick(f: File | undefined) {
    setFileError("");
    if (!f) return;
    if (!/^image\/(png|x-icon|vnd\.microsoft\.icon|jpeg|webp)$/.test(f.type) && !f.name.toLowerCase().endsWith(".ico"))
      return setFileError("Use a PNG, ICO, JPG or WebP image.");
    if (f.size > 1024 * 1024) return setFileError("The favicon must be smaller than 1 MB.");
    setFile(f);
    setRemove(false);
  }

  async function onSave() {
    if (!draft) return;
    const files: Record<string, File | string> = {};
    if (file) files.favicon = file;
    if (remove) files.remove_favicon = "true";
    await save({ files, theme: { seo: { title: draft.title.trim(), description: draft.description.trim(), llms_description: draft.llms_description.trim() } } });
    markSaved(draft);
    setFile(null);
    setRemove(false);
  }

  return (
    <DesignPage
      title="Favicon & SEO"
      description="Favicon and search details for your storefront."
      dirty={dirty || Boolean(file) || remove}
      onSave={onSave}
      loading={!draft}
      error={error}
    >
      {draft && store && (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div className="space-y-8">
            <div>
              <GroupTitle>Favicon</GroupTitle>
              <Card>
                <div className="space-y-3 p-5">
                  <p className="text-xs text-slate-500">The small icon in the browser tab. Recommended: a square image, at least 64×64 px.</p>
                  <input ref={input} type="file" accept=".png,.ico,.jpg,.jpeg,.webp,image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
                  <button
                    type="button"
                    onClick={() => input.current?.click()}
                    className="flex w-full flex-col items-center gap-2 rounded-xl border border-dashed border-stone-300 bg-[#FAFAF8] px-4 py-6 hover:border-[#162338]"
                  >
                    {shown ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={shown} alt="Favicon" className="h-12 w-12 rounded object-contain" />
                    ) : (
                      <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                        <ImageIcon className="h-6 w-6" />
                      </span>
                    )}
                    <span className="text-sm font-semibold text-[#162338]">{shown ? "Change favicon" : "Upload favicon"}</span>
                    <span className="text-xs text-slate-500">PNG or ICO</span>
                  </button>
                  {shown && (
                    <button
                      type="button"
                      onClick={() => {
                        setFile(null);
                        setRemove(Boolean(store.favicon_url));
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Remove favicon
                    </button>
                  )}
                  {fileError && <p className="text-xs text-rose-600">{fileError}</p>}
                </div>
              </Card>
            </div>

            <div>
              <GroupTitle>Google preview</GroupTitle>
              <div className="rounded-2xl border border-stone-200 bg-white p-5">
                <p className="truncate text-xs text-slate-500">{host}</p>
                <p className="mt-0.5 truncate text-lg text-[#1a0dab]">{draft.title || `${store.name} — Official Store`}</p>
                <p className="line-clamp-2 text-sm text-slate-600">{draft.description || store.tagline || `Shop online at ${store.name}`}</p>
              </div>
            </div>
          </div>

          <div>
            <GroupTitle>Search details</GroupTitle>
            <Card>
              <Field label="Meta title" hint={`Shown in browser tabs and Google results. ${draft.title.length}/60 characters.`}>
                <TextInput maxLength={70} value={draft.title} placeholder={`${store.name} — Official Store`} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
              </Field>
              <Field label="Meta description" hint={`Short summary for search engines. ${draft.description.length}/160 characters.`}>
                <TextArea maxLength={200} value={draft.description} placeholder="Describe your store" onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
              </Field>
              <Field label="AI assistant description" hint="Served at /llms.txt so AI assistants can describe your store. Leave empty to turn it off.">
                <TextArea
                  rows={4}
                  maxLength={2000}
                  value={draft.llms_description}
                  placeholder="Describe your store, what you sell, delivery areas and policies…"
                  onChange={(e) => setDraft({ ...draft, llms_description: e.target.value })}
                />
              </Field>
            </Card>
          </div>
        </div>
      )}
    </DesignPage>
  );
}
