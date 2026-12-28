"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo } from "react";
import { Eye, FileText, Trash2 } from "lucide-react";
import { Card, DesignPage, Field, GroupTitle, TextArea, TextInput, ToggleRow, useDraft } from "@/components/admin/design/ui";
import { PageContent } from "@/components/storefront/PageContent";
import { slugify } from "@/lib/storefront";
import { useStoreDesign } from "@/lib/useStoreDesign";
import type { StorePage } from "@/types/zellpro";

export default function EditPagePage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const originalSlug = decodeURIComponent(params.slug);
  const { store, error, save } = useStoreDesign();
  const pages = useMemo(() => store?.theme_config.pages || [], [store]);
  const saved = useMemo(() => pages.find((p) => p.slug === originalSlug) || null, [pages, originalSlug]);
  const { draft, setDraft, dirty, markSaved } = useDraft<StorePage>(saved);

  async function onSave() {
    if (!draft) return;
    const title = draft.title.trim();
    const slug = slugify(draft.slug || title);
    if (!title) throw new Error("Give the page a title.");
    if (!draft.body.trim()) throw new Error("The page is empty.");
    if (pages.some((p) => p.slug === slug && p.slug !== originalSlug)) throw new Error(`Another page already uses /pages/${slug}.`);
    const updated: StorePage = { ...draft, title, slug, updated_at: new Date().toISOString() };
    const next = pages.map((p) => (p.slug === originalSlug ? updated : p));
    await save({ theme: { pages: next } });
    markSaved(updated);
    if (slug !== originalSlug) router.replace(`/admin/builder/pages/${encodeURIComponent(slug)}`);
  }

  async function remove() {
    if (!window.confirm(`Delete “${saved?.title}”? Menu links to it will stop working.`)) return;
    await save({ theme: { pages: pages.filter((p) => p.slug !== originalSlug) } });
    router.push("/admin/builder/pages");
  }

  // After renaming, the old address briefly has no page; keep showing the editor meanwhile.
  const notFound = store && !saved && !draft;

  return (
    <DesignPage
      title={draft?.title || "Page"}
      description="Write your page below. Start a line with ## for a heading or - for a list item; leave a blank line between paragraphs."
      parent={{ label: "Pages", href: "/admin/builder/pages" }}
      dirty={dirty}
      onSave={onSave}
      loading={!store}
      error={error || (notFound ? "This page doesn't exist any more." : "")}
      actions={
        saved && (
          <>
          {draft?.enabled && (
            <Link
              href={`/admin/builder/editor?page=${encodeURIComponent(`/pages/${saved.slug}`)}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-sm font-medium text-[#162338] hover:bg-stone-50"
            >
              <Eye className="h-4 w-4" /> Preview in editor
            </Link>
          )}
          <button
            type="button"
            onClick={remove}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-sm font-medium text-rose-600 hover:bg-rose-50"
          >
            <Trash2 className="h-4 w-4" /> Delete
          </button>
          </>
        )
      }
    >
      {draft && store && (
        <div className="grid gap-8 lg:grid-cols-2">
          <div className="space-y-6">
            <Card>
              <ToggleRow
                icon={<Eye className="h-5 w-5" />}
                title="Show this page"
                description="Hidden pages can't be opened on your store"
                on={draft.enabled}
                onChange={(v) => setDraft({ ...draft, enabled: v })}
              />
              <ToggleRow
                icon={<FileText className="h-5 w-5" />}
                title="Link in footer"
                description="Add this page to the Information links at the bottom of your store"
                on={draft.show_in_footer}
                onChange={(v) => setDraft({ ...draft, show_in_footer: v })}
              />
            </Card>
            <Card>
              <Field label="Title">
                <TextInput maxLength={80} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
              </Field>
              <Field label="Page address" hint={`Your page will be at /pages/${slugify(draft.slug || draft.title)}`}>
                <TextInput maxLength={60} value={draft.slug} onChange={(e) => setDraft({ ...draft, slug: e.target.value.toLowerCase() })} />
              </Field>
              <Field label="Content">
                <TextArea rows={18} maxLength={20000} value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} className="font-mono text-[13px]" />
              </Field>
            </Card>
          </div>
          <div>
            <GroupTitle>Preview</GroupTitle>
            <div className="sticky top-20 max-h-[80vh] overflow-y-auto rounded-2xl border border-stone-200 bg-white p-6">
              <h1 className="text-2xl font-extrabold text-[#162338]">{draft.title || "Untitled"}</h1>
              <div className="mt-4">
                <PageContent body={draft.body} />
              </div>
            </div>
          </div>
        </div>
      )}
    </DesignPage>
  );
}
