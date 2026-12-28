"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ChevronRight, ExternalLink, FileText, Plus } from "lucide-react";
import { Card, DesignPage, GroupTitle, Toggle } from "@/components/admin/design/ui";
import { PAGE_KINDS, pageTemplate, slugify } from "@/lib/storefront";
import { useStoreDesign } from "@/lib/useStoreDesign";
import type { StorePage } from "@/types/zellpro";

export default function PagesListPage() {
  const router = useRouter();
  const { store, error, save } = useStoreDesign();
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const pages = store?.theme_config.pages || [];

  async function savePages(next: StorePage[]) {
    await save({ theme: { pages: next } });
  }

  async function addPage(kind: NonNullable<StorePage["kind"]>) {
    if (!store) return;
    setBusy(kind);
    setNotice("");
    try {
      const meta = PAGE_KINDS.find((k) => k.kind === kind);
      const title = meta?.title || "New Page";
      let slug = meta?.slug || slugify(title);
      let n = 2;
      while (pages.some((p) => p.slug === slug)) slug = `${meta?.slug || "page"}-${n++}`;
      const page: StorePage = {
        slug,
        title,
        body: pageTemplate(kind, store),
        enabled: false, // seller reviews the template before publishing
        show_in_footer: true,
        kind,
        updated_at: new Date().toISOString(),
      };
      await savePages([...pages, page]);
      router.push(`/admin/builder/pages/${encodeURIComponent(slug)}`);
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Could not add the page");
      setBusy("");
    }
  }

  async function toggle(slug: string, enabled: boolean) {
    setNotice("");
    try {
      await savePages(pages.map((p) => (p.slug === slug ? { ...p, enabled } : p)));
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Could not update the page");
    }
  }

  const missing = PAGE_KINDS.filter((k) => !pages.some((p) => p.kind === k.kind));

  return (
    <DesignPage
      title="Pages"
      description="About, contact and policy pages for your store. Payment gateways ask for policy pages before approving live payments."
      dirty={false}
      hideSave
      loading={!store}
      error={error}
    >
      {store && (
        <div className="space-y-8">
          {notice && <div className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{notice}</div>}

          <div>
            <GroupTitle>Your pages ({pages.length})</GroupTitle>
            <Card>
              {pages.length === 0 && <p className="p-10 text-center text-sm text-slate-500">No pages yet. Add one below.</p>}
              {pages.map((p) => (
                <div key={p.slug} className="flex items-center gap-4 p-5">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                    <FileText className="h-5 w-5" />
                  </span>
                  <Link href={`/admin/builder/pages/${encodeURIComponent(p.slug)}`} className="group min-w-0 flex-1">
                    <p className="flex items-center gap-2 text-sm font-semibold text-[#162338] group-hover:underline">
                      {p.title}
                      {!p.enabled && <span className="rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-500">Hidden</span>}
                    </p>
                    <p className="mt-0.5 truncate font-mono text-xs text-slate-400">/pages/{p.slug}</p>
                  </Link>
                  {p.enabled && (
                    <a href={`/sites/${store.slug}/pages/${p.slug}`} target="_blank" rel="noreferrer" className="rounded-lg p-2 text-slate-400 hover:bg-stone-100" aria-label="View page">
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  )}
                  <Toggle on={p.enabled} onChange={(v) => toggle(p.slug, v)} label={`Show ${p.title}`} />
                  <Link href={`/admin/builder/pages/${encodeURIComponent(p.slug)}`} className="text-slate-400 hover:text-[#162338]" aria-label={`Edit ${p.title}`}>
                    <ChevronRight className="h-4 w-4" />
                  </Link>
                </div>
              ))}
            </Card>
          </div>

          <div>
            <GroupTitle>Add a page</GroupTitle>
            <p className="-mt-1 mb-3 text-xs text-slate-500">
              Templates are filled in with your store details. Read and adjust them before turning them on. They are a starting point, not legal advice.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {missing.map((k) => (
                <button
                  key={k.kind}
                  type="button"
                  disabled={Boolean(busy)}
                  onClick={() => addPage(k.kind)}
                  className="flex items-start gap-3 rounded-2xl border border-stone-200 bg-white p-4 text-left transition hover:border-[#162338] disabled:opacity-60"
                >
                  <Plus className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                  <span>
                    <span className="block text-sm font-semibold text-[#162338]">{busy === k.kind ? "Adding…" : k.title}</span>
                    <span className="block text-xs text-slate-500">{k.description}</span>
                  </span>
                </button>
              ))}
              <button
                type="button"
                disabled={Boolean(busy)}
                onClick={() => addPage("custom")}
                className="flex items-start gap-3 rounded-2xl border border-dashed border-stone-300 bg-white p-4 text-left transition hover:border-[#162338] disabled:opacity-60"
              >
                <Plus className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                <span>
                  <span className="block text-sm font-semibold text-[#162338]">{busy === "custom" ? "Adding…" : "Blank page"}</span>
                  <span className="block text-xs text-slate-500">Size guide, FAQ, bulk orders, anything else</span>
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </DesignPage>
  );
}
