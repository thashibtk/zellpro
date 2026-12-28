"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, FolderTree, LayoutGrid, Package, Search, ShoppingBag } from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { Category, Order, Product } from "@/types/zellpro";

export interface PaletteLink {
  label: string;
  href: string;
  hint?: string;
  external?: boolean;
}

interface Result {
  key: string;
  group: "Pages" | "Orders" | "Products" | "Categories";
  title: string;
  subtitle?: string;
  href: string;
  external?: boolean;
}

const CACHE_MS = 60_000;
const PER_GROUP = 6;

function norm(s: string | null | undefined): string {
  return (s || "").toLowerCase();
}

/** Ctrl/⌘+K search across pages, orders, products and categories. */
export function CommandPalette({
  open,
  onClose,
  pages,
}: {
  open: boolean;
  onClose: () => void;
  pages: PaletteLink[];
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<{ orders: Order[]; products: Product[]; categories: Category[]; at: number }>({
    orders: [],
    products: [],
    categories: [],
    at: 0,
  });

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActive(0);
    window.setTimeout(() => inputRef.current?.focus(), 0);
    if (Date.now() - data.at < CACHE_MS) return;
    setLoading(true);
    Promise.all([
      apiFetch<Order[]>("/api/v1/orders/", { auth: true }).catch(() => [] as Order[]),
      apiFetch<Product[]>("/api/v1/products/", { auth: true }).catch(() => [] as Product[]),
      apiFetch<Category[]>("/api/v1/categories/", { auth: true }).catch(() => [] as Category[]),
    ])
      .then(([orders, products, categories]) => setData({ orders, products, categories, at: Date.now() }))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const results = useMemo<Result[]>(() => {
    const q = query.trim().toLowerCase();
    const terms = q.split(/\s+/).filter(Boolean);
    const matches = (...fields: (string | null | undefined)[]) => {
      const hay = fields.map(norm).join(" ");
      return terms.every((t) => hay.includes(t));
    };

    const pageResults: Result[] = pages
      .filter((p) => !q || matches(p.label, p.hint))
      .map((p) => ({
        key: `page-${p.href}`,
        group: "Pages",
        title: p.label,
        subtitle: p.hint,
        href: p.href,
        external: p.external,
      }));
    if (!q) return pageResults;

    const orderResults: Result[] = data.orders
      .filter((o) =>
        matches(
          o.order_number,
          o.customer_name,
          o.customer_phone,
          o.customer_email,
          o.shipping_address,
          o.shipping_city,
          o.shipping_pincode,
          o.awb_number
        )
      )
      .slice(0, PER_GROUP)
      .map((o) => ({
        key: `order-${o.id}`,
        group: "Orders",
        title: `${o.order_number} · ${o.customer_name}`,
        subtitle: `₹${o.total_amount} · ${o.status.replace(/_/g, " ")} · ${o.shipping_city}`,
        href: `/admin/orders/${o.id}`,
      }));

    const productResults: Result[] = data.products
      .filter((p) => matches(p.title, p.sku, p.category_name, ...(p.variants || []).map((v) => v.sku)))
      .slice(0, PER_GROUP)
      .map((p) => ({
        key: `product-${p.id}`,
        group: "Products",
        title: p.title,
        subtitle: `₹${p.base_price} · ${p.stock_qty} in stock${p.sku ? ` · ${p.sku}` : ""}`,
        href: `/admin/products/${p.id}`,
      }));

    const categoryResults: Result[] = data.categories
      .filter((c) => matches(c.name, c.subtitle))
      .slice(0, PER_GROUP)
      .map((c) => ({
        key: `category-${c.id}`,
        group: "Categories",
        title: c.name,
        subtitle: c.subtitle,
        href: `/admin/categories/${c.id}`,
      }));

    return [...orderResults, ...productResults, ...categoryResults, ...pageResults];
  }, [query, data, pages]);

  useEffect(() => setActive(0), [query]);

  useEffect(() => {
    listRef.current?.querySelector(`[data-idx="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  function go(r: Result | undefined) {
    if (!r) return;
    onClose();
    if (r.external) window.open(r.href, "_blank", "noopener");
    else router.push(r.href);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(results.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(results[active]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    }
  }

  if (!open) return null;

  const icon = (g: Result["group"]) =>
    g === "Orders" ? (
      <ShoppingBag className="h-4 w-4" />
    ) : g === "Products" ? (
      <Package className="h-4 w-4" />
    ) : g === "Categories" ? (
      <FolderTree className="h-4 w-4" />
    ) : (
      <LayoutGrid className="h-4 w-4" />
    );

  let lastGroup = "";
  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-start justify-center bg-slate-900/40 px-4 pt-[12vh]"
      onMouseDown={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Search"
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-stone-100 px-4">
          <Search className="h-4 w-4 shrink-0 text-slate-400" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Search orders, customers, phone, AWB, products, pages…"
            className="h-12 w-full bg-transparent text-sm text-[#162338] outline-none placeholder:text-slate-400"
          />
          <kbd className="rounded border border-stone-200 px-1.5 py-0.5 text-[10px] text-slate-400">Esc</kbd>
        </div>

        <div ref={listRef} className="max-h-[55vh] overflow-y-auto py-2">
          {loading && query && <div className="px-4 py-3 text-xs text-slate-400">Loading store data…</div>}
          {!loading && query && results.length === 0 && (
            <div className="px-4 py-8 text-center text-xs text-slate-400">No results for “{query}”.</div>
          )}
          {results.map((r, idx) => {
            const header = r.group !== lastGroup ? r.group : null;
            lastGroup = r.group;
            return (
              <div key={r.key}>
                {header && (
                  <div className="px-4 pb-1 pt-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {header}
                  </div>
                )}
                <button
                  type="button"
                  data-idx={idx}
                  onMouseEnter={() => setActive(idx)}
                  onClick={() => go(r)}
                  className={`flex w-full items-center gap-3 px-4 py-2 text-left ${
                    idx === active ? "bg-[#F0FBF6]" : ""
                  }`}
                >
                  <span className="text-slate-400">{icon(r.group)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-[#162338]">{r.title}</span>
                    {r.subtitle && <span className="block truncate text-[11px] text-slate-400">{r.subtitle}</span>}
                  </span>
                  {idx === active && <ArrowRight className="h-3.5 w-3.5 text-[#04CE78]" />}
                </button>
              </div>
            );
          })}
        </div>

        <div className="flex items-center gap-4 border-t border-stone-100 px-4 py-2 text-[10px] text-slate-400">
          <span>↑↓ to move</span>
          <span>Enter to open</span>
          <span>? for all shortcuts</span>
        </div>
      </div>
    </div>
  );
}
