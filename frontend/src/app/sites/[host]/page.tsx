import type { Metadata } from "next";
import { StorefrontView } from "@/components/StorefrontView";
import { getApiBaseUrl } from "@/lib/api";
import type { Product, Store } from "@/types/zellpro";

async function fetchStoreData(hostParam: string): Promise<{ store: Store | null; products: Product[] }> {
  const decoded = decodeURIComponent(hostParam);
  const query = decoded.includes(".") ? `host=${encodeURIComponent(decoded)}` : `slug=${encodeURIComponent(decoded)}`;
  const base = getApiBaseUrl();

  const storeRes = await fetch(`${base}/api/v1/storefront/resolve/?${query}`, { cache: "no-store" });
  if (!storeRes.ok) {
    return { store: null, products: [] };
  }
  const store = (await storeRes.json()) as Store;
  const prodRes = await fetch(`${base}/api/v1/storefront/products/?slug=${encodeURIComponent(store.slug)}`, {
    cache: "no-store",
  });
  const products = prodRes.ok ? ((await prodRes.json()) as Product[]) : [];
  return { store, products };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ host: string }>;
}): Promise<Metadata> {
  const { host } = await params;
  const { store } = await fetchStoreData(host);
  if (!store) return { title: "Store Not Found" };
  return {
    title: store.theme_config?.seo?.title || `${store.name} — Official Store`,
    description:
      store.theme_config?.seo?.description ||
      store.tagline ||
      `Shop online at ${store.name}`,
  };
}

export default async function TenantStorefrontPage({
  params,
}: {
  params: Promise<{ host: string }>;
}) {
  const { host } = await params;
  const { store, products } = await fetchStoreData(host);

  if (!store) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-6 text-center">
        <h1 className="text-2xl font-bold text-slate-900">Store Not Found</h1>
        <p className="mt-2 text-sm text-slate-500">
          No active Zellpro store matches <span className="font-mono">{decodeURIComponent(host)}</span>.
        </p>
      </div>
    );
  }

  return <StorefrontView store={store} products={products} hostOrSlug={host} />;
}
