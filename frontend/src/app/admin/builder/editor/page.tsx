"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ChevronRight,
  BadgeCheck,
  Columns2,
  Copy,
  Eye,
  FileText,
  History,
  EyeOff,
  FolderOpen,
  GripVertical,
  HelpCircle,
  Image as ImageIcon,
  Images,
  LayoutGrid,
  LayoutTemplate,
  Loader2,
  MessageCircle,
  Monitor,
  Paintbrush,
  PlayCircle,
  PanelBottom,
  PanelTop,
  Plus,
  Quote,
  Redo2,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Star,
  Tablet,
  Trash2,
  Type,
  Undo2,
  X,
} from "lucide-react";
import { FieldList, type PickerData } from "@/components/admin/editor/FieldEditor";
import { apiFetch } from "@/lib/api";
import { SECTION_SCHEMAS, fieldsFor, newSection, newSectionId, schemaFor } from "@/lib/sectionSchemas";
import { STORE_FONTS } from "@/lib/storeFonts";
import { linkSuggestions } from "@/lib/storefront";
import { THEME_PRESETS, type ThemePreset } from "@/lib/themePresets";
import type { Category, Product, Store, ThemeConfig, ThemeSection } from "@/types/zellpro";

const ICONS: Record<string, typeof Star> = {
  images: Images,
  image: ImageIcon,
  layout: LayoutTemplate,
  "shopping-bag": ShoppingBag,
  grid: LayoutGrid,
  folder: FolderOpen,
  star: Star,
  columns: Columns2,
  type: Type,
  sparkles: Sparkles,
  shield: ShieldCheck,
  quote: Quote,
  play: PlayCircle,
  help: HelpCircle,
  badge: BadgeCheck,
  message: MessageCircle,
};

type Selection = { kind: "section"; id: string } | { kind: "theme" } | { kind: "presets" } | { kind: "history" } | null;
type SaveState = "idle" | "saving" | "saved" | "error";
type Device = "desktop" | "tablet" | "mobile";

const DEVICE_FRAME: Record<Device, string> = {
  desktop: "w-full rounded-xl",
  tablet: "w-[820px] max-w-full rounded-[22px] border-[10px] border-[#1d1d1f]",
  mobile: "w-[390px] rounded-[28px] border-[8px] border-[#1d1d1f]",
};

/** A short line under the section name so two sections of the same type are easy to tell apart. */
function sectionSummary(s: ThemeSection): string {
  const p = (s.props || {}) as Record<string, unknown>;
  const pick = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const slides = Array.isArray(p.slides) ? (p.slides as Record<string, unknown>[]) : [];
  return (
    pick(p.title) ||
    pick(p.heading) ||
    pick(slides[0]?.heading) ||
    pick(p.eyebrow) ||
    pick(p.category_slug) ||
    pick(p.product_slug)
  ).slice(0, 40);
}

export default function VisualEditorPage() {
  const [store, setStore] = useState<Store | null>(null);
  const [theme, setTheme] = useState<ThemeConfig | null>(null);
  const [hasDraft, setHasDraft] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [selection, setSelection] = useState<Selection>(null);
  const [device, setDevice] = useState<Device>("desktop");
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [publishing, setPublishing] = useState(false);
  const [notice, setNotice] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [loadError, setLoadError] = useState("");
  const [dragId, setDragId] = useState<string | null>(null);
  // Which store page the preview shows ("/" = home, "/products/tee", "/pages/about"…).
  const [previewPath, setPreviewPath] = useState("/");
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const changed = useRef(false);
  const saveTimer = useRef<number | null>(null);
  const previewActionRef = useRef<((data: { type: string; id?: string; action?: string; field?: string; value?: string }) => void) | null>(null);
  // Undo / redo history of whole-theme snapshots.
  const themeRef = useRef<ThemeConfig | null>(null);
  const past = useRef<ThemeConfig[]>([]);
  const future = useRef<ThemeConfig[]>([]);
  const lastPush = useRef(0);
  const [, setHistoryTick] = useState(0);

  const replaceTheme = useCallback((t: ThemeConfig | null) => {
    themeRef.current = t;
    past.current = [];
    future.current = [];
    setHistoryTick((n) => n + 1);
    setTheme(t);
  }, []);

  /* ---------- load ---------- */
  useEffect(() => {
    Promise.all([
      apiFetch<Store>("/api/v1/store/", { auth: true }),
      apiFetch<{ theme_config: ThemeConfig; theme_draft: Partial<ThemeConfig> | null }>("/api/v1/store/theme/", { auth: true }),
      apiFetch<Category[]>("/api/v1/categories/", { auth: true }).catch(() => [] as Category[]),
      apiFetch<Product[]>("/api/v1/products/", { auth: true }).catch(() => [] as Product[]),
    ])
      .then(([s, t, cats, prods]) => {
        setStore(s);
        replaceTheme({ ...t.theme_config, ...(t.theme_draft || {}) } as ThemeConfig);
        setHasDraft(Boolean(t.theme_draft));
        setCategories(cats);
        setProducts(prods);
        const params = new URLSearchParams(window.location.search);
        if (params.get("panel") === "themes") setSelection({ kind: "presets" });
        if (params.get("panel") === "history") setSelection({ kind: "history" });
        const page = params.get("page") || "";
        if (/^\/(products|categories|pages)(\/[\w-]+)?$/.test(page)) setPreviewPath(page);
      })
      .catch((e) => setLoadError(e instanceof Error ? e.message : "Could not load your store"));
  }, [replaceTheme]);

  /* ---------- live preview ---------- */
  const sendTheme = useCallback(() => {
    if (!theme) return;
    iframeRef.current?.contentWindow?.postMessage({ type: "zp-theme", theme }, window.location.origin);
  }, [theme]);

  useEffect(() => {
    const t = window.setTimeout(sendTheme, 120);
    return () => window.clearTimeout(t);
  }, [sendTheme]);

  useEffect(() => {
    function onMessage(e: MessageEvent) {
      if (e.origin !== window.location.origin) return;
      const data = e.data as { type?: string; id?: string };
      if (data?.type === "zp-ready") sendTheme();
      if (data?.type === "zp-select" && data.id) setSelection({ kind: "section", id: data.id });
      if (data?.type === "zp-action" || data?.type === "zp-text") previewActionRef.current?.(e.data);
      if (data?.type === "zp-navigate") previewActionRef.current?.(e.data);
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [sendTheme]);

  // Keep the section being edited outlined in the preview (re-sent after each re-render of the page).
  const selectedId = selection?.kind === "section" ? selection.id : null;
  const selectedLabel = selectedId ? schemaFor(theme?.sections?.find((x) => x.id === selectedId)?.type || "")?.label : undefined;
  useEffect(() => {
    const t = window.setTimeout(() => {
      iframeRef.current?.contentWindow?.postMessage({ type: "zp-highlight", id: selectedId, label: selectedLabel }, window.location.origin);
    }, 220);
    return () => window.clearTimeout(t);
  }, [selectedId, selectedLabel, theme]);

  // Success messages fade away on their own; errors stay until dismissed.
  useEffect(() => {
    if (notice?.tone !== "ok") return;
    const t = window.setTimeout(() => setNotice(null), 4500);
    return () => window.clearTimeout(t);
  }, [notice]);

  /* ---------- autosave draft ---------- */
  useEffect(() => {
    if (!theme || !changed.current) return;
    setSaveState("saving");
    const t = window.setTimeout(async () => {
      saveTimer.current = null;
      try {
        await apiFetch("/api/v1/store/theme/?draft=1", { method: "PATCH", auth: true, body: JSON.stringify({ theme_config: theme }) });
        setHasDraft(true);
        setSaveState("saved");
      } catch (e) {
        setSaveState("error");
        setNotice({ tone: "error", text: e instanceof Error ? e.message : "Could not save your draft" });
      }
    }, 1200);
    saveTimer.current = t;
    return () => window.clearTimeout(t);
  }, [theme]);

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (saveState === "saving") e.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [saveState]);

  const update = useCallback((patch: Partial<ThemeConfig> | ((t: ThemeConfig) => ThemeConfig)) => {
    const prev = themeRef.current;
    if (!prev) return;
    const next = typeof patch === "function" ? patch(prev) : { ...prev, ...patch };
    // Typing in a field produces many updates: group changes made close together into one undo step.
    const now = Date.now();
    if (now - lastPush.current > 700) {
      past.current.push(prev);
      if (past.current.length > 60) past.current.shift();
    }
    lastPush.current = now;
    future.current = [];
    themeRef.current = next;
    changed.current = true;
    setHistoryTick((n) => n + 1);
    setTheme(next);
  }, []);

  const undo = useCallback(() => {
    const prev = past.current.pop();
    if (!prev || !themeRef.current) return;
    future.current.push(themeRef.current);
    themeRef.current = prev;
    lastPush.current = 0;
    changed.current = true;
    setHistoryTick((n) => n + 1);
    setTheme(prev);
  }, []);

  const redo = useCallback(() => {
    const next = future.current.pop();
    if (!next || !themeRef.current) return;
    past.current.push(themeRef.current);
    themeRef.current = next;
    lastPush.current = 0;
    changed.current = true;
    setHistoryTick((n) => n + 1);
    setTheme(next);
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!(e.ctrlKey || e.metaKey)) return;
      const el = e.target as HTMLElement | null;
      // Leave text fields their own undo.
      if (el && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName))) return;
      const key = e.key.toLowerCase();
      if (key === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if ((key === "z" && e.shiftKey) || key === "y") {
        e.preventDefault();
        redo();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo]);

  const sections = useMemo(() => theme?.sections || [], [theme]);
  const setSections = (fn: (s: ThemeSection[]) => ThemeSection[]) => update((t) => ({ ...t, sections: fn(t.sections || []) }));

  const pickerData: PickerData = useMemo(
    () => ({
      categories: categories.map((c) => ({ slug: c.slug, name: c.name })),
      products: products.map((p) => ({ slug: p.slug, title: p.title })),
      links: linkSuggestions(categories.map((c) => ({ id: c.id, name: c.name, slug: c.slug })), theme?.pages || []),
      productImages: products.flatMap((p) => (p.images || []).slice(0, 2).map((im) => ({ url: im.url, label: p.title }))).slice(0, 40),
    }),
    [categories, products, theme?.pages]
  );

  /* ---------- actions ---------- */
  async function publish() {
    setPublishing(true);
    setNotice(null);
    // A pending autosave would otherwise land after publishing and look like new unpublished changes.
    if (saveTimer.current) {
      window.clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
    try {
      // Make sure the latest edits are in the draft first.
      await apiFetch("/api/v1/store/theme/?draft=1", { method: "PATCH", auth: true, body: JSON.stringify({ theme_config: theme }) });
      await apiFetch("/api/v1/store/theme/publish/", { method: "POST", auth: true });
      setHasDraft(false);
      setSaveState("idle");
      changed.current = false;
      setNotice({ tone: "ok", text: "Published! Your store is live with these changes." });
    } catch (e) {
      setNotice({ tone: "error", text: e instanceof Error ? e.message : "Could not publish" });
    } finally {
      setPublishing(false);
    }
  }

  async function discard() {
    if (!window.confirm("Discard all unpublished changes and go back to your live design?")) return;
    try {
      const res = await apiFetch<{ theme_config: ThemeConfig }>("/api/v1/store/theme/publish/", { method: "DELETE", auth: true });
      changed.current = false;
      replaceTheme(res.theme_config);
      setHasDraft(false);
      setSaveState("idle");
      setSelection(null);
      setNotice({ tone: "ok", text: "Changes discarded." });
    } catch (e) {
      setNotice({ tone: "error", text: e instanceof Error ? e.message : "Could not discard" });
    }
  }

  function moveSection(id: string, dir: -1 | 1) {
    setSections((list) => {
      const from = list.findIndex((x) => x.id === id);
      const to = from + dir;
      if (from < 0 || to < 0 || to >= list.length) return list;
      const next = [...list];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
    window.setTimeout(() => iframeRef.current?.contentWindow?.postMessage({ type: "zp-focus", id }, window.location.origin), 300);
  }

  function duplicateSection(id: string) {
    const original = sections.find((x) => x.id === id);
    if (!original) return;
    const copy = { ...JSON.parse(JSON.stringify(original)), id: newSectionId() } as ThemeSection;
    setSections((list) => {
      const i = list.findIndex((x) => x.id === id);
      const next = [...list];
      next.splice(i + 1, 0, copy);
      return next;
    });
    setSelection({ kind: "section", id: copy.id });
    setNotice({ tone: "ok", text: "Section duplicated. You're now editing the copy." });
  }

  function removeSection(id: string) {
    if (!window.confirm("Remove this section? You can undo with Ctrl+Z.")) return;
    setSections((list) => list.filter((x) => x.id !== id));
    setSelection(null);
  }

  // Toolbar buttons and in-place text edits coming from the preview.
  previewActionRef.current = (data) => {
    if (data.type === "zp-navigate") {
      // A link clicked inside the preview: follow it in the editor so the draft design stays applied.
      const prefix = `/sites/${encodeURIComponent(store?.slug || "")}`;
      const raw = String((data as { path?: string }).path || "");
      const rest = raw.startsWith(prefix) ? raw.slice(prefix.length) || "/" : raw;
      if (rest === "/" || /^\/(products|categories|pages|track)(\/[\w-]+)?$/.test(rest)) {
        setPreviewPath(rest);
        setSelection(null);
      }
      return;
    }
    const id = data.id;
    if (!id || !sections.some((x) => x.id === id)) return;
    if (data.type === "zp-text" && data.field && typeof data.value === "string") {
      const path = data.field.split(".");
      const value = data.value.slice(0, 500);
      setSections((list) =>
        list.map((x) => {
          if (x.id !== id) return x;
          const props = JSON.parse(JSON.stringify(x.props || {})) as Record<string, unknown>;
          let cur: Record<string, unknown> = props;
          for (let i = 0; i < path.length - 1; i++) {
            const k = path[i];
            if (k === "__proto__" || k === "constructor") return x;
            const nextVal = cur[k];
            if (!nextVal || typeof nextVal !== "object") return x;
            cur = nextVal as Record<string, unknown>;
          }
          const last = path[path.length - 1];
          if (last === "__proto__" || last === "constructor") return x;
          cur[last] = value;
          return { ...x, props };
        })
      );
      setSelection({ kind: "section", id });
      return;
    }
    switch (data.action) {
      case "up":
        moveSection(id, -1);
        break;
      case "down":
        moveSection(id, 1);
        break;
      case "duplicate":
        duplicateSection(id);
        break;
      case "hide":
        setSections((list) => list.map((x) => (x.id === id ? { ...x, enabled: false } : x)));
        setSelection(null);
        setNotice({ tone: "ok", text: "Section hidden. Use the eye icon in the list to show it again." });
        break;
      case "delete":
        removeSection(id);
        break;
    }
  };

  function addSection(type: string) {
    const s = newSection(type, type === "featured_product" && products[0] ? { product_slug: products[0].slug } : {});
    setSections((list) => {
      const idx = selection?.kind === "section" ? list.findIndex((x) => x.id === selection.id) : -1;
      const next = [...list];
      next.splice(idx >= 0 ? idx + 1 : next.length, 0, s);
      return next;
    });
    setSelection({ kind: "section", id: s.id });
    setLibraryOpen(false);
    window.setTimeout(() => iframeRef.current?.contentWindow?.postMessage({ type: "zp-focus", id: s.id }, window.location.origin), 400);
  }

  function applyPreset(p: ThemePreset) {
    if (!store) return;
    if (!window.confirm(`Apply the “${p.name}” theme? It replaces your homepage sections, colours and fonts. Your products, pages, logo and menus stay. Nothing goes live until you publish.`)) return;
    const ctx = {
      storeName: store.name,
      categories: categories.map((c) => ({ slug: c.slug, name: c.name })),
      products: products.map((x) => ({ slug: x.slug, title: x.title })),
    };
    update((t) => ({ ...t, ...p.settings, theme_preset: p.id, sections: p.sections(ctx) }));
    setNotice({ tone: "ok", text: `“${p.name}” applied to your draft. Add your own photos to the sections, then publish.` });
    setSelection(null);
  }

  /* ---------- render ---------- */
  if (loadError) return <div className="p-10 text-sm text-rose-700">{loadError}</div>;
  if (!theme || !store) {
    return (
      <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#F4F4F2] text-sm text-slate-500">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Opening the editor…
      </div>
    );
  }

  const selectedSection = selection?.kind === "section" ? sections.find((s) => s.id === selection.id) : undefined;
  const previewSrc = `/sites/${encodeURIComponent(store.slug)}${previewPath === "/" ? "" : previewPath}?zp_preview=1`;
  const enabledPages = (theme.pages || []).filter((p) => p.enabled);
  const pageGroups: { label: string; options: { value: string; label: string }[] }[] = [
    { label: "Store", options: [{ value: "/", label: "Home page" }, { value: "/products", label: "All products" }] },
    { label: "Products", options: products.slice(0, 30).map((p) => ({ value: `/products/${p.slug}`, label: p.title })) },
    { label: "Categories", options: categories.map((c) => ({ value: `/categories/${c.slug}`, label: c.name })) },
    { label: "Info pages", options: enabledPages.map((p) => ({ value: `/pages/${p.slug}`, label: p.title })) },
  ].filter((g) => g.options.length);
  const onHome = previewPath === "/";
  const previewProduct = previewPath.startsWith("/products/") ? products.find((p) => `/products/${p.slug}` === previewPath) : undefined;
  const previewCategory = previewPath.startsWith("/categories/") ? categories.find((c) => `/categories/${c.slug}` === previewPath) : undefined;
  const previewPage = previewPath.startsWith("/pages/") ? enabledPages.find((p) => `/pages/${p.slug}` === previewPath) : undefined;

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-[#EDEDEA] text-[#162338]">
      {/* Top bar */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-stone-200 bg-white px-4">
        <div className="flex min-w-0 items-center gap-3">
          <Link href="/admin/builder" className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-slate-600 hover:bg-stone-100">
            <ArrowLeft className="h-4 w-4" /> Exit
          </Link>
          <span className="hidden h-5 w-px bg-stone-200 sm:block" />
          <span className="hidden truncate text-sm font-semibold sm:block">{store.name}</span>
          <span className="hidden rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500 xl:inline">{theme.template_name || "Custom"} theme</span>
          <label className="relative hidden items-center lg:flex" title="Choose which page to preview">
            <FileText className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400" />
            <select
              value={pageGroups.some((g) => g.options.some((o) => o.value === previewPath)) ? previewPath : "/"}
              onChange={(e) => {
                setPreviewPath(e.target.value);
                setSelection(null);
              }}
              aria-label="Page to preview"
              className="max-w-[220px] cursor-pointer appearance-none truncate rounded-lg border border-stone-200 bg-white py-1.5 pl-8 pr-7 text-xs font-semibold text-[#162338] hover:border-slate-300 focus:border-[#162338] focus:outline-none"
            >
              {pageGroups.map((g) => (
                <optgroup key={g.label} label={g.label}>
                  {g.options.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <ChevronRight className="pointer-events-none absolute right-2 h-3.5 w-3.5 rotate-90 text-slate-400" />
          </label>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={undo}
              disabled={past.current.length === 0}
              title="Undo (Ctrl+Z)"
              aria-label="Undo"
              className="rounded-md p-1.5 text-slate-600 transition hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-30"
            >
              <Undo2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={redo}
              disabled={future.current.length === 0}
              title="Redo (Ctrl+Shift+Z)"
              aria-label="Redo"
              className="rounded-md p-1.5 text-slate-600 transition hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-30"
            >
              <Redo2 className="h-4 w-4" />
            </button>
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-stone-100 p-1">
            {(
              [
                { id: "desktop", icon: Monitor, label: "Desktop preview" },
                { id: "tablet", icon: Tablet, label: "Tablet preview" },
                { id: "mobile", icon: Smartphone, label: "Mobile preview" },
              ] as const
            ).map(({ id, icon: DIcon, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => setDevice(id)}
                title={label}
                aria-label={label}
                aria-pressed={device === id}
                className={`rounded-md p-1.5 transition ${device === id ? "bg-white text-[#162338] shadow-sm" : "text-slate-500 hover:text-[#162338]"}`}
              >
                <DIcon className="h-4 w-4" />
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden text-xs text-slate-500 md:inline">
            {saveState === "saving" ? "Saving draft…" : saveState === "error" ? "Not saved" : hasDraft ? "Unpublished changes" : "All changes published"}
          </span>
          {hasDraft && (
            <button type="button" onClick={discard} className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-stone-100">
              Discard
            </button>
          )}
          <a href={`/sites/${store.slug}`} target="_blank" rel="noreferrer" className="hidden rounded-lg border border-stone-200 px-3 py-2 text-xs font-semibold hover:bg-stone-50 sm:inline-block">
            View live
          </a>
          <button
            type="button"
            onClick={publish}
            disabled={publishing || (!hasDraft && saveState !== "saving")}
            className="rounded-lg bg-[#162338] px-4 py-2 text-xs font-bold text-white disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            {publishing ? "Publishing…" : "Publish"}
          </button>
        </div>
      </header>

      {notice && (
        <div className={`flex items-center justify-between px-4 py-2 text-xs font-medium ${notice.tone === "ok" ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-700"}`}>
          {notice.text}
          <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        {/* Left: sections */}
        <aside className="flex w-72 shrink-0 flex-col border-r border-stone-200 bg-white">
          <div className="flex-1 overflow-y-auto p-3">
            {!onHome && (
              <div className="space-y-3">
                <p className="px-2 pt-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  {previewProduct ? "Product page" : previewCategory ? "Category page" : previewPage ? "Info page" : previewPath === "/products" ? "All products" : "Page"}
                </p>
                <div className="rounded-xl bg-[#F6F6F3] p-3 text-xs leading-relaxed text-slate-600">
                  <p className="font-semibold text-[#162338]">{previewProduct?.title || previewCategory?.name || previewPage?.title || "Store page"}</p>
                  <p className="mt-1">Colours, fonts, header, footer and product cards from <b>Theme settings</b> apply here. Homepage sections only appear on the home page.</p>
                </div>
                <div className="space-y-1">
                  {previewProduct && (
                    <>
                      <Link href={`/admin/products/${previewProduct.id}`} className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm hover:bg-stone-50">
                        <ShoppingBag className="h-4 w-4 text-slate-500" /> <span className="flex-1">Edit this product</span> <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
                      </Link>
                      <Link href="/admin/builder/product-page" className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm hover:bg-stone-50">
                        <LayoutTemplate className="h-4 w-4 text-slate-500" /> <span className="flex-1">Product page options</span> <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
                      </Link>
                    </>
                  )}
                  {previewCategory && (
                    <Link href={`/admin/categories/${previewCategory.id}`} className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm hover:bg-stone-50">
                      <FolderOpen className="h-4 w-4 text-slate-500" /> <span className="flex-1">Edit this category</span> <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
                    </Link>
                  )}
                  {previewPage && (
                    <Link href={`/admin/builder/pages/${previewPage.slug}`} className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm hover:bg-stone-50">
                      <FileText className="h-4 w-4 text-slate-500" /> <span className="flex-1">Edit page text</span> <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
                    </Link>
                  )}
                  <button type="button" onClick={() => setSelection({ kind: "theme" })} className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-stone-50">
                    <Paintbrush className="h-4 w-4 text-slate-500" /> <span className="flex-1">Theme settings</span> <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPreviewPath("/");
                    setSelection(null);
                  }}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-stone-200 py-2 text-xs font-semibold hover:bg-stone-50"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Back to home page sections
                </button>
              </div>
            )}
            {onHome && (
            <>
            <p className="px-2 pb-2 pt-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">Home page</p>
            <button
              type="button"
              onClick={() => setSelection({ kind: "theme" })}
              className="mb-1 flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-xs font-medium text-slate-500 transition hover:bg-stone-50 hover:text-[#162338]"
              title="Logo position, sticky header and menu style"
            >
              <PanelTop className="h-4 w-4 text-slate-400" />
              <span className="flex-1">Header</span>
              <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
            </button>
            <ul className="space-y-1">
              {sections.map((s, index) => {
                const schema = schemaFor(s.type);
                const summary = sectionSummary(s);
                const Icon = ICONS[schema?.icon || "layout"] || LayoutTemplate;
                const active = selectedSection?.id === s.id;
                return (
                  <li
                    key={s.id}
                    draggable
                    onDragStart={() => setDragId(s.id)}
                    onDragEnd={() => setDragId(null)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (!dragId || dragId === s.id) return;
                      setSections((list) => {
                        const from = list.findIndex((x) => x.id === dragId);
                        const to = list.findIndex((x) => x.id === s.id);
                        if (from < 0 || to < 0) return list;
                        const next = [...list];
                        const [moved] = next.splice(from, 1);
                        next.splice(to, 0, moved);
                        return next;
                      });
                    }}
                    className={`group flex items-center gap-1.5 rounded-lg px-1.5 py-1.5 text-sm transition ${
                      active ? "bg-indigo-50 ring-1 ring-indigo-200" : "hover:bg-stone-50"
                    } ${dragId === s.id ? "opacity-40" : ""} ${s.enabled ? "" : "opacity-50"}`}
                  >
                    <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-slate-300" />
                    <button
                      type="button"
                      onClick={() => {
                        setSelection({ kind: "section", id: s.id });
                        iframeRef.current?.contentWindow?.postMessage({ type: "zp-focus", id: s.id }, window.location.origin);
                      }}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <Icon className={`h-4 w-4 shrink-0 ${active ? "text-indigo-600" : "text-slate-500"}`} />
                      <span className="min-w-0">
                        <span className="block truncate">{schema?.label || s.type}</span>
                        {summary && <span className="block truncate text-[11px] text-slate-400">{summary}</span>}
                      </span>
                    </button>
                    <span className="hidden items-center group-hover:flex group-focus-within:flex">
                      <button
                        type="button"
                        onClick={() => moveSection(s.id, -1)}
                        disabled={index === 0}
                        className="rounded p-1 text-slate-400 hover:bg-stone-100 hover:text-slate-700 disabled:invisible"
                        aria-label="Move section up"
                        title="Move up"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveSection(s.id, 1)}
                        disabled={index === sections.length - 1}
                        className="rounded p-1 text-slate-400 hover:bg-stone-100 hover:text-slate-700 disabled:invisible"
                        aria-label="Move section down"
                        title="Move down"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </span>
                    <button
                      type="button"
                      onClick={() => setSections((list) => list.map((x) => (x.id === s.id ? { ...x, enabled: !x.enabled } : x)))}
                      title={s.enabled ? "Hide section" : "Show section"}
                      className={`rounded p-1 text-slate-400 hover:bg-stone-100 hover:text-slate-700 ${s.enabled ? "hidden group-hover:block group-focus-within:block" : "block"}`}
                      aria-label={s.enabled ? "Hide section" : "Show section"}
                    >
                      {s.enabled ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                    </button>
                  </li>
                );
              })}
            </ul>
            <button
              type="button"
              onClick={() => setLibraryOpen(true)}
              className="mt-2 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-indigo-600 hover:bg-indigo-50"
            >
              <Plus className="h-4 w-4" /> Add section
            </button>
            <Link
              href="/admin/builder/navigation"
              className="mt-1 flex w-full items-center gap-2 rounded-lg px-2 py-2 text-xs font-medium text-slate-500 transition hover:bg-stone-50 hover:text-[#162338]"
              title="Edit the menu links in your header and footer"
            >
              <PanelBottom className="h-4 w-4 text-slate-400" />
              <span className="flex-1">Footer &amp; menus</span>
              <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
            </Link>
            </>
            )}
          </div>
          <div className="space-y-1 border-t border-stone-200 p-3">
            <button
              type="button"
              onClick={() => setSelection({ kind: "presets" })}
              className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium ${selection?.kind === "presets" ? "bg-indigo-50 text-indigo-700" : "hover:bg-stone-50"}`}
            >
              <LayoutTemplate className="h-4 w-4" /> Themes
            </button>
            <button
              type="button"
              onClick={() => setSelection({ kind: "theme" })}
              className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium ${selection?.kind === "theme" ? "bg-indigo-50 text-indigo-700" : "hover:bg-stone-50"}`}
            >
              <Paintbrush className="h-4 w-4" /> Theme settings
            </button>
            <button
              type="button"
              onClick={() => setSelection({ kind: "history" })}
              className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium ${selection?.kind === "history" ? "bg-indigo-50 text-indigo-700" : "hover:bg-stone-50"}`}
            >
              <History className="h-4 w-4" /> Version history
            </button>
          </div>
        </aside>

        {/* Centre: live preview */}
        <main className="flex min-w-0 flex-1 items-start justify-center overflow-auto p-4">
          <div
            className={`h-full overflow-hidden bg-white shadow-xl transition-all duration-300 ${DEVICE_FRAME[device]}`}
          >
            <iframe ref={iframeRef} src={previewSrc} title="Store preview" className="h-full w-full" onLoad={sendTheme} />
          </div>
        </main>

        {/* Right: settings */}
        <aside className="w-80 shrink-0 overflow-y-auto border-l border-stone-200 bg-white">
          {selectedSection ? (
            <SectionPanel
              key={selectedSection.id}
              section={selectedSection}
              data={pickerData}
              onChange={(props) => setSections((list) => list.map((x) => (x.id === selectedSection.id ? { ...x, props } : x)))}
              onDuplicate={() => duplicateSection(selectedSection.id)}
              onDelete={() => removeSection(selectedSection.id)}
              onClose={() => setSelection(null)}
            />
          ) : selection?.kind === "theme" ? (
            <ThemeSettingsPanel theme={theme} onChange={update} />
          ) : selection?.kind === "presets" ? (
            <PresetsPanel current={theme.theme_preset} onApply={applyPreset} />
          ) : selection?.kind === "history" ? (
            <HistoryPanel
              onRestored={(t) => {
                changed.current = false;
                replaceTheme(t);
                setHasDraft(true);
                setSaveState("idle");
                setNotice({ tone: "ok", text: "Older design loaded as a draft. Check the preview, then Publish to make it live." });
              }}
              onError={(text) => setNotice({ tone: "error", text })}
            />
          ) : !onHome ? (
            <div className="p-6 text-sm text-slate-500">
              <p className="font-semibold text-[#162338]">Previewing {previewProduct?.title || previewCategory?.name || previewPage?.title || "this page"}</p>
              <p className="mt-2">Change colours, fonts, the header, footer and product cards in Theme settings and see them here straight away. Links you click in the preview open here too.</p>
              <button type="button" onClick={() => setSelection({ kind: "theme" })} className="mt-6 w-full rounded-lg bg-[#162338] py-2.5 text-xs font-bold text-white">
                Open theme settings
              </button>
            </div>
          ) : (
            <div className="p-6 text-sm text-slate-500">
              <p className="font-semibold text-[#162338]">Click a section to edit it</p>
              <p className="mt-2">Pick one on the left or click it in the preview. Drag sections to reorder, use the eye to hide them, and add new ones with “Add section”.</p>
              <p className="mt-4">Tip: select a section, then click any heading in the preview to type over it.</p>
              <p className="mt-4">Changes are saved as a draft automatically. Your live store only changes when you press <b>Publish</b>.</p>
              <button type="button" onClick={() => setSelection({ kind: "presets" })} className="mt-6 w-full rounded-lg bg-[#162338] py-2.5 text-xs font-bold text-white">
                Browse themes
              </button>
            </div>
          )}
        </aside>
      </div>

      {libraryOpen && <SectionLibrary onAdd={addSection} onClose={() => setLibraryOpen(false)} />}
    </div>
  );
}

/* ------------------------------------------------------------------ */

function PanelHeader({ title, subtitle, onClose }: { title: string; subtitle?: string; onClose?: () => void }) {
  return (
    <div className="sticky top-0 z-10 flex items-start justify-between gap-2 border-b border-stone-100 bg-white px-5 py-4">
      <div>
        <p className="text-sm font-bold text-[#162338]">{title}</p>
        {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
      </div>
      {onClose && (
        <button type="button" onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-stone-100" aria-label="Close">
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

function SectionPanel({
  section,
  data,
  onChange,
  onDuplicate,
  onDelete,
  onClose,
}: {
  section: ThemeSection;
  data: PickerData;
  onChange: (props: Record<string, unknown>) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const schema = schemaFor(section.type);
  return (
    <div>
      <PanelHeader title={schema?.label || section.type} subtitle={schema?.description} onClose={onClose} />
      <div className="p-5">
        <FieldList fields={fieldsFor(section.type)} value={section.props} onChange={onChange} data={data} />
        <div className="mt-8 flex gap-2 border-t border-stone-100 pt-4">
          <button type="button" onClick={onDuplicate} className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-stone-200 py-2 text-xs font-semibold hover:bg-stone-50">
            <Copy className="h-3.5 w-3.5" /> Duplicate
          </button>
          <button type="button" onClick={onDelete} className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-rose-200 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50">
            <Trash2 className="h-3.5 w-3.5" /> Remove
          </button>
        </div>
      </div>
    </div>
  );
}

function SectionLibrary({ onAdd, onClose }: { onAdd: (type: string) => void; onClose: () => void }) {
  const groups = ["Banners", "Products", "Story", "Trust", "Engage"] as const;
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/40 p-4" onMouseDown={onClose}>
      <div onMouseDown={(e) => e.stopPropagation()} className="max-h-[85vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h3 className="text-lg font-extrabold">Add a section</h3>
            <p className="text-xs text-slate-500">It's added below the selected section. You can drag it anywhere afterwards.</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-stone-100" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>
        {groups.map((g) => (
          <div key={g} className="mb-5">
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">{g}</p>
            <div className="grid gap-3 sm:grid-cols-3">
              {SECTION_SCHEMAS.filter((s) => s.category === g).map((s) => {
                const Icon = ICONS[s.icon] || LayoutTemplate;
                return (
                  <button
                    key={s.type}
                    type="button"
                    onClick={() => onAdd(s.type)}
                    className="group flex flex-col overflow-hidden rounded-xl border border-stone-200 text-left transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-lg hover:shadow-indigo-100"
                  >
                    <SectionThumb type={s.type} />
                    <span className="flex items-start gap-2.5 p-3">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <span>
                        <span className="block text-sm font-semibold">{s.label}</span>
                        <span className="block text-xs text-slate-500">{s.description}</span>
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** A tiny wireframe of what a section looks like, so sellers can recognise it at a glance. */
function SectionThumb({ type }: { type: string }) {
  const bar = (w: string, extra = "") => <span className={`block h-1.5 rounded-full bg-slate-300 ${w} ${extra}`} />;
  const box = (extra = "") => <span className={`block rounded-md bg-slate-200 ${extra}`} />;
  const products = (n: number) => (
    <span className="grid w-full gap-1.5" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
      {Array.from({ length: n }).map((_, i) => (
        <span key={i} className="space-y-1">
          {box("aspect-square")}
          {bar("w-3/4")}
          {bar("w-1/3", "bg-indigo-300")}
        </span>
      ))}
    </span>
  );
  let inner: React.ReactNode;
  switch (type) {
    case "slideshow":
    case "image_banner":
    case "video_banner":
      inner = (
        <span className="relative flex h-full w-full items-center rounded-md bg-gradient-to-br from-slate-300 to-slate-400 px-3">
          <span className="space-y-1.5">
            <span className="block h-2 w-16 rounded-full bg-white/90" />
            <span className="block h-1.5 w-10 rounded-full bg-white/70" />
            <span className="mt-1 block h-3 w-8 rounded bg-indigo-400" />
          </span>
          {type === "video_banner" && (
            <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-white/90">
              <span className="ml-0.5 h-0 w-0 border-y-[4px] border-l-[6px] border-y-transparent border-l-indigo-500" />
            </span>
          )}
          {type === "slideshow" && (
            <span className="absolute bottom-1.5 left-1/2 flex -translate-x-1/2 gap-1">
              <span className="h-1 w-3 rounded-full bg-white" />
              <span className="h-1 w-1 rounded-full bg-white/60" />
              <span className="h-1 w-1 rounded-full bg-white/60" />
            </span>
          )}
        </span>
      );
      break;
    case "hero_banner":
    case "image_with_text":
    case "featured_product":
      inner = (
        <span className="grid h-full w-full grid-cols-2 items-center gap-2">
          {box("h-full")}
          <span className="space-y-1.5">
            {bar("w-1/3", "bg-slate-200")}
            <span className="block h-2 w-4/5 rounded-full bg-slate-400" />
            {bar("w-full", "bg-slate-200")}
            {bar("w-2/3", "bg-slate-200")}
            <span className="block h-3 w-10 rounded bg-indigo-400" />
          </span>
        </span>
      );
      break;
    case "featured_collection":
      inner = products(4);
      break;
    case "product_grid":
      inner = products(3);
      break;
    case "collection_list":
      inner = (
        <span className="grid w-full grid-cols-3 gap-1.5">
          {[0, 1, 2].map((i) => (
            <span key={i} className="relative block aspect-[4/5] rounded-md bg-slate-300">
              <span className="absolute inset-x-1.5 bottom-1.5 block h-1.5 rounded-full bg-white/90" />
            </span>
          ))}
        </span>
      );
      break;
    case "multicolumn":
    case "trust_badges":
      inner = (
        <span className="grid w-full grid-cols-3 gap-2">
          {[0, 1, 2].map((i) => (
            <span key={i} className="flex flex-col items-center gap-1">
              <span className="h-5 w-5 rounded-full bg-indigo-200" />
              {bar("w-4/5")}
              {bar("w-3/5", "bg-slate-200")}
            </span>
          ))}
        </span>
      );
      break;
    case "testimonials":
      inner = (
        <span className="grid w-full grid-cols-2 gap-2">
          {[0, 1].map((i) => (
            <span key={i} className="space-y-1 rounded-md bg-white p-1.5 shadow-sm">
              <span className="block text-[10px] leading-none text-amber-400">★★★★★</span>
              {bar("w-full", "bg-slate-200")}
              {bar("w-2/3", "bg-slate-200")}
            </span>
          ))}
        </span>
      );
      break;
    case "video":
      inner = (
        <span className="flex h-full w-full items-center justify-center rounded-md bg-slate-700">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90">
            <span className="ml-0.5 h-0 w-0 border-y-[5px] border-l-[8px] border-y-transparent border-l-slate-700" />
          </span>
        </span>
      );
      break;
    case "faq":
      inner = (
        <span className="w-full space-y-1.5">
          {[0, 1, 2].map((i) => (
            <span key={i} className="flex items-center justify-between rounded bg-white px-2 py-1 shadow-sm">
              {bar(i === 0 ? "w-2/3" : "w-1/2")}
              <span className="text-[9px] leading-none text-slate-400">+</span>
            </span>
          ))}
        </span>
      );
      break;
    case "logo_list":
      inner = (
        <span className="flex w-full items-center justify-between gap-2">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="block h-4 flex-1 rounded bg-slate-300" />
          ))}
        </span>
      );
      break;
    case "newsletter":
      inner = (
        <span className="flex w-full flex-col items-center gap-1.5 rounded-md bg-emerald-50 py-2">
          <span className="block h-2 w-20 rounded-full bg-slate-400" />
          <span className="flex gap-1">
            <span className="block h-3.5 w-16 rounded bg-white shadow-sm" />
            <span className="block h-3.5 w-8 rounded bg-emerald-400" />
          </span>
        </span>
      );
      break;
    default:
      inner = (
        <span className="flex w-full flex-col items-center gap-1.5">
          <span className="block h-2 w-1/2 rounded-full bg-slate-400" />
          {bar("w-4/5", "bg-slate-200")}
          {bar("w-3/5", "bg-slate-200")}
        </span>
      );
  }
  return (
    <span className="flex h-24 items-center border-b border-stone-100 bg-[#F6F6F3] p-3 transition group-hover:bg-indigo-50/50" aria-hidden>
      {inner}
    </span>
  );
}

type ThemeVersionItem = { id: number; label: string; created_at: string; template_name: string; sections_count: number; brand_color: string };

function HistoryPanel({ onRestored, onError }: { onRestored: (t: ThemeConfig) => void; onError: (msg: string) => void }) {
  const [versions, setVersions] = useState<ThemeVersionItem[] | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  useEffect(() => {
    apiFetch<ThemeVersionItem[]>("/api/v1/store/theme/versions/", { auth: true })
      .then(setVersions)
      .catch((e) => {
        setVersions([]);
        onError(e instanceof Error ? e.message : "Could not load version history");
      });
    // Load once when the panel opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function restore(v: ThemeVersionItem) {
    if (!window.confirm(`Load the design from ${new Date(v.created_at).toLocaleString("en-IN")}? It replaces your current draft. Your live store doesn't change until you publish.`)) return;
    setBusy(v.id);
    try {
      const res = await apiFetch<{ theme_config: ThemeConfig; theme_draft: Partial<ThemeConfig> }>(`/api/v1/store/theme/versions/${v.id}/restore/`, { method: "POST", auth: true });
      onRestored({ ...res.theme_config, ...res.theme_draft } as ThemeConfig);
    } catch (e) {
      onError(e instanceof Error ? e.message : "Could not restore this version");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div>
      <PanelHeader title="Version history" subtitle="Every time you publish, a copy of the design is kept here. The last 20 are saved." />
      <div className="p-4">
        {versions === null ? (
          <p className="flex items-center gap-2 text-sm text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading…
          </p>
        ) : versions.length === 0 ? (
          <div className="rounded-xl bg-[#F6F6F3] p-4 text-xs text-slate-500">No versions yet. Each time you publish, the design is saved here so you can go back to it.</div>
        ) : (
          <ol className="relative space-y-3 border-l border-stone-200 pl-4">
            {versions.map((v, i) => (
              <li key={v.id} className="relative">
                <span className={`absolute -left-[21px] top-3 h-2.5 w-2.5 rounded-full ring-4 ring-white ${i === 0 ? "bg-emerald-500" : "bg-slate-300"}`} />
                <div className="rounded-xl border border-stone-200 p-3 transition hover:border-stone-300 hover:shadow-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#162338]">{v.label || "Published"}</p>
                      <p className="text-[11px] text-slate-400">
                        {new Date(v.created_at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
                      </p>
                    </div>
                    {i === 0 && <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">Live</span>}
                  </div>
                  <div className="mt-2 flex items-center gap-2 text-[11px] text-slate-500">
                    {v.brand_color && <span className="h-3 w-3 rounded-full border border-black/10" style={{ backgroundColor: v.brand_color }} />}
                    <span>{v.template_name || "Custom"} theme</span>
                    <span>·</span>
                    <span>{v.sections_count} sections</span>
                  </div>
                  {i !== 0 && (
                    <button
                      type="button"
                      onClick={() => restore(v)}
                      disabled={busy !== null}
                      className="mt-3 w-full rounded-lg border border-stone-200 py-1.5 text-xs font-semibold transition hover:bg-stone-50 disabled:opacity-50"
                    >
                      {busy === v.id ? "Loading…" : "Restore this version"}
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}

function PresetsPanel({ current, onApply }: { current?: string; onApply: (p: ThemePreset) => void }) {
  return (
    <div>
      <PanelHeader title="Themes" subtitle="A complete look: colours, fonts and a ready homepage. Your products and pages stay." />
      <div className="space-y-3 p-4">
        {THEME_PRESETS.map((p) => (
          <div key={p.id} className={`overflow-hidden rounded-xl border ${current === p.id ? "border-indigo-400 ring-2 ring-indigo-100" : "border-stone-200"}`}>
            <div className="flex h-20" style={{ backgroundColor: p.swatches[0] }}>
              <div className="flex flex-1 flex-col justify-center gap-1.5 px-4">
                <span className="text-lg" style={{ fontFamily: `'${p.settings.heading_font}', serif`, color: p.settings.palette?.text }}>
                  {p.name}
                </span>
                <span className="h-2 w-16 rounded" style={{ backgroundColor: p.swatches[1] }} />
              </div>
              <div className="w-16" style={{ backgroundColor: p.swatches[2] }} />
              <div className="w-8" style={{ backgroundColor: p.swatches[3] }} />
            </div>
            <div className="p-3">
              <p className="text-xs text-slate-600">{p.description}</p>
              <p className="mt-1 text-[11px] text-slate-400">Best for: {p.bestFor}</p>
              <button type="button" onClick={() => onApply(p)} className="mt-3 w-full rounded-lg bg-[#162338] py-2 text-xs font-bold text-white">
                {current === p.id ? "Re-apply theme" : "Use this theme"}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-3 border-b border-stone-100 px-5 py-5">
      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{title}</p>
      {children}
    </div>
  );
}

function ThemeSettingsPanel({ theme, onChange }: { theme: ThemeConfig; onChange: (p: Partial<ThemeConfig>) => void }) {
  const palette = theme.palette || {};
  const header = theme.header || {};
  const card = theme.product_card || {};
  const seg = <T extends string>(value: T, options: { value: T; label: string }[], set: (v: T) => void) => (
    <div className="flex gap-1 rounded-lg bg-stone-100 p-1">
      {options.map((o) => (
        <button key={o.value} type="button" onClick={() => set(o.value)} className={`flex-1 rounded-md px-2 py-1.5 text-xs ${value === o.value ? "bg-white font-semibold shadow-sm" : "text-slate-500"}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
  const color = (label: string, value: string, set: (v: string) => void) => (
    <label className="flex items-center justify-between gap-3 text-xs font-semibold">
      {label}
      <span className="flex items-center gap-2 rounded-lg border border-stone-200 px-2 py-1">
        <input type="color" value={value} onChange={(e) => set(e.target.value)} className="h-6 w-7 cursor-pointer border-0 bg-transparent p-0" />
        <span className="w-16 font-mono text-[11px] uppercase text-slate-500">{value}</span>
      </span>
    </label>
  );
  const fontSelect = (label: string, value: string, set: (v: string) => void) => (
    <label className="block text-xs font-semibold">
      {label}
      <select value={value} onChange={(e) => set(e.target.value)} className="mt-1.5 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm font-normal" style={{ fontFamily: `'${value}'` }}>
        {STORE_FONTS.map((f) => (
          <option key={f.name} value={f.name}>{f.name}</option>
        ))}
      </select>
    </label>
  );
  return (
    <div>
      <PanelHeader title="Theme settings" subtitle="Applies to your whole store." />
      <Group title="Colours">
        {color("Buttons & brand", theme.brand_color || "#162338", (v) => onChange({ brand_color: v }))}
        {color("Accent (prices, icons)", theme.accent_color || "#04CE78", (v) => onChange({ accent_color: v }))}
        {color("Page background", theme.background_color || "#FAFAF8", (v) => onChange({ background_color: v }))}
        {color("Text", palette.text || "#162338", (v) => onChange({ palette: { ...palette, text: v } }))}
        {color("Dark scheme", palette.dark || "#141414", (v) => onChange({ palette: { ...palette, dark: v } }))}
        {color("Cream scheme", palette.cream || "#F6F1E9", (v) => onChange({ palette: { ...palette, cream: v } }))}
      </Group>
      <Group title="Typography">
        {fontSelect("Headings", theme.heading_font || theme.font_family || "Plus Jakarta Sans", (v) => onChange({ heading_font: v }))}
        {fontSelect("Body text", theme.font_family || "Plus Jakarta Sans", (v) => onChange({ font_family: v }))}
      </Group>
      <Group title="Header">
        <p className="text-xs font-semibold">Logo position</p>
        {seg(header.layout || "logo_left", [{ value: "logo_left", label: "Left" }, { value: "logo_center", label: "Centre" }], (v) => onChange({ header: { ...header, layout: v } }))}
        <p className="text-xs font-semibold">Logo size</p>
        {seg(theme.logo_size || "medium", [{ value: "small", label: "S" }, { value: "medium", label: "M" }, { value: "large", label: "L" }], (v) => onChange({ logo_size: v }))}
        <label className="flex items-center justify-between text-xs font-semibold">
          Stick to top when scrolling
          <input type="checkbox" checked={header.sticky !== false} onChange={(e) => onChange({ header: { ...header, sticky: e.target.checked } })} />
        </label>
        <label className="flex items-center justify-between text-xs font-semibold">
          Capital letters in menu
          <input type="checkbox" checked={header.uppercase_menu !== false} onChange={(e) => onChange({ header: { ...header, uppercase_menu: e.target.checked } })} />
        </label>
      </Group>
      <Group title="Footer">
        <p className="text-xs font-semibold">Colour scheme</p>
        {seg(theme.footer?.scheme || "light", [
          { value: "light", label: "White" },
          { value: "cream", label: "Cream" },
          { value: "dark", label: "Dark" },
          { value: "brand", label: "Brand" },
        ], (v) => onChange({ footer: { ...(theme.footer || {}), scheme: v } }))}
      </Group>
      <Group title="Product cards">
        <p className="text-xs font-semibold">Photo shape</p>
        {seg(card.image_ratio || "square", [{ value: "square", label: "Square" }, { value: "portrait", label: "Tall" }, { value: "landscape", label: "Wide" }], (v) => onChange({ product_card: { ...card, image_ratio: v } }))}
        <p className="text-xs font-semibold">Style</p>
        {seg(card.style || "card", [{ value: "card", label: "Card" }, { value: "minimal", label: "Minimal" }], (v) => onChange({ product_card: { ...card, style: v } }))}
        <p className="text-xs font-semibold">Text alignment</p>
        {seg(card.text_align || "left", [{ value: "left", label: "Left" }, { value: "center", label: "Centre" }], (v) => onChange({ product_card: { ...card, text_align: v } }))}
        <label className="flex items-center justify-between text-xs font-semibold">
          Quick-add button on hover
          <input type="checkbox" checked={card.show_quick_add !== false} onChange={(e) => onChange({ product_card: { ...card, show_quick_add: e.target.checked } })} />
        </label>
      </Group>
      <Group title="Layout">
        <p className="text-xs font-semibold">Page width</p>
        {seg(theme.page_width || "normal", [{ value: "narrow", label: "Narrow" }, { value: "normal", label: "Normal" }, { value: "wide", label: "Wide" }], (v) => onChange({ page_width: v }))}
        <p className="text-xs font-semibold">Corners</p>
        {seg(theme.corner_style || "rounded", [{ value: "square", label: "Sharp" }, { value: "rounded", label: "Rounded" }, { value: "pill", label: "Pill" }], (v) => onChange({ corner_style: v }))}
      </Group>
    </div>
  );
}
