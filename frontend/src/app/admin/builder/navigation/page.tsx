"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Plus, RotateCcw, Trash2 } from "lucide-react";
import { Card, DesignPage, GroupTitle, Segmented, TextInput, useDraft } from "@/components/admin/design/ui";
import { apiFetch } from "@/lib/api";
import { defaultHeaderNav, linkSuggestions } from "@/lib/storefront";
import { useStoreDesign } from "@/lib/useStoreDesign";
import type { Category, NavLink, PublicCategory } from "@/types/zellpro";

const newId = () => Math.random().toString(36).slice(2, 10);
const CUSTOM = "__custom__";

export default function NavigationPage() {
  const { store, error, save } = useStoreDesign();
  const [categories, setCategories] = useState<PublicCategory[]>([]);
  const [menu, setMenu] = useState<"header" | "footer">("header");

  useEffect(() => {
    apiFetch<Category[]>("/api/v1/categories/", { auth: true })
      .then((cats) => setCategories(cats.map((c) => ({ id: c.id, name: c.name, slug: c.slug }))))
      .catch(() => {});
  }, []);

  const pages = useMemo(() => store?.theme_config.pages || [], [store]);
  const saved = useMemo(() => {
    if (!store) return null;
    const nav = store.theme_config.navigation;
    return { header: nav?.header || [], footer: nav?.footer || [] };
  }, [store]);
  const { draft, setDraft, dirty, markSaved } = useDraft(saved);
  const suggestions = useMemo(() => linkSuggestions(categories, pages), [categories, pages]);

  async function onSave() {
    if (!draft) return;
    const clean = (links: NavLink[]) =>
      links.map((l) => {
        const label = l.label.trim();
        const href = l.href.trim();
        if (!label) throw new Error("Every menu link needs a label.");
        if (!/^(\/|https:\/\/|http:\/\/)/.test(href)) throw new Error(`“${label}” needs a link starting with / or https://`);
        return { ...l, label, href };
      });
    const next = { header: clean(draft.header), footer: clean(draft.footer) };
    await save({ theme: { navigation: next } });
    markSaved(next);
  }

  if (!draft) {
    return <DesignPage title="Navigation Menu" description="" dirty={false} loading error={error} />;
  }

  const links = draft[menu];
  const usingDefault = links.length === 0;
  const setLinks = (next: NavLink[]) => setDraft({ ...draft, [menu]: next });
  const update = (i: number, patch: Partial<NavLink>) => setLinks(links.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= links.length) return;
    const next = [...links];
    [next[i], next[j]] = [next[j], next[i]];
    setLinks(next);
  };

  const defaultPreview =
    menu === "header"
      ? defaultHeaderNav(categories)
      : pages.filter((p) => p.enabled && p.show_in_footer).map((p) => ({ id: p.slug, label: p.title, href: `/pages/${p.slug}` }));

  return (
    <DesignPage
      title="Navigation Menu"
      description="Choose the links in your store's header and footer."
      dirty={dirty}
      onSave={onSave}
      error={error}
    >
      <div className="space-y-6">
        <div className="max-w-sm">
          <Segmented
            value={menu}
            onChange={setMenu}
            options={[
              { value: "header", label: "Header menu" },
              { value: "footer", label: "Footer links" },
            ]}
          />
        </div>

        {usingDefault ? (
          <div className="rounded-2xl border border-stone-200 bg-white p-5">
            <p className="text-sm font-semibold text-[#162338]">Automatic menu</p>
            <p className="mt-1 text-xs text-slate-500">
              {menu === "header"
                ? "Showing Shop, your first 3 categories and Track Order."
                : "Showing pages that have “Link in footer” turned on."}{" "}
              Add a link to build your own instead.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {defaultPreview.length === 0 && <span className="text-xs text-slate-400">Nothing to show yet.</span>}
              {defaultPreview.map((l) => (
                <span key={l.id} className="rounded-full bg-stone-100 px-3 py-1 text-xs font-medium text-slate-600">{l.label}</span>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setLinks(defaultPreview.map((l) => ({ ...l, id: newId() })))}
              className="mt-4 text-sm font-medium text-indigo-600 hover:underline"
            >
              Customise these links
            </button>
          </div>
        ) : (
          <div>
            <GroupTitle>{menu === "header" ? "Header links" : "Footer links"}</GroupTitle>
            <Card>
              {links.map((l, i) => {
                const match = suggestions.find((s) => s.href === l.href);
                return (
                  <div key={l.id} className="grid gap-3 p-4 sm:grid-cols-[1fr_1.3fr_auto] sm:items-center">
                    <TextInput value={l.label} maxLength={30} placeholder="Label" onChange={(e) => update(i, { label: e.target.value })} />
                    <div className="flex gap-2">
                      <select
                        value={match ? match.href : CUSTOM}
                        onChange={(e) => {
                          const v = e.target.value;
                          if (v === CUSTOM) return update(i, { href: "https://" });
                          const s = suggestions.find((x) => x.href === v);
                          update(i, { href: v, label: l.label || s?.label || "" });
                        }}
                        className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-sm"
                      >
                        {suggestions.map((s) => (
                          <option key={s.id} value={s.href}>{s.label}</option>
                        ))}
                        <option value={CUSTOM}>Custom link…</option>
                      </select>
                      {!match && <TextInput value={l.href} placeholder="https://…" onChange={(e) => update(i, { href: e.target.value })} />}
                    </div>
                    <div className="flex items-center justify-end gap-1">
                      <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="rounded-lg p-1.5 text-slate-400 hover:bg-stone-100 disabled:opacity-30" aria-label="Move up">
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button type="button" onClick={() => move(i, 1)} disabled={i === links.length - 1} className="rounded-lg p-1.5 text-slate-400 hover:bg-stone-100 disabled:opacity-30" aria-label="Move down">
                        <ArrowDown className="h-4 w-4" />
                      </button>
                      <button type="button" onClick={() => setLinks(links.filter((_, idx) => idx !== i))} className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50" aria-label="Remove link">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </Card>
          </div>
        )}

        <div className="flex flex-wrap gap-3">
          {links.length < 8 && (
            <button
              type="button"
              onClick={() => setLinks([...links, { id: newId(), label: suggestions[1]?.label || "Shop", href: suggestions[1]?.href || "/products" }])}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-4 py-2 text-sm font-medium text-[#162338] hover:bg-stone-50"
            >
              <Plus className="h-4 w-4" /> Add link
            </button>
          )}
          {!usingDefault && (
            <button
              type="button"
              onClick={() => setLinks([])}
              className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium text-slate-500 hover:text-[#162338]"
            >
              <RotateCcw className="h-4 w-4" /> Use automatic menu
            </button>
          )}
        </div>
      </div>
    </DesignPage>
  );
}
