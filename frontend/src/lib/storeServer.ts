import { getApiBaseUrl } from "@/lib/api";
import type { Product, PublicCategory, Store } from "@/types/zellpro";

export interface StoreData {
  store: Store | null;
  products: Product[];
  categories: PublicCategory[];
}

/** Server-side: load a storefront by subdomain / custom domain / slug. */
export async function fetchStoreData(hostParam: string): Promise<StoreData> {
  const decoded = decodeURIComponent(hostParam);
  const query = decoded.includes(".") ? `host=${encodeURIComponent(decoded)}` : `slug=${encodeURIComponent(decoded)}`;
  const base = getApiBaseUrl();
  const storeRes = await fetch(`${base}/api/v1/storefront/resolve/?${query}`, { cache: "no-store" });
  if (!storeRes.ok) return { store: null, products: [], categories: [] };
  const store = (await storeRes.json()) as Store;
  const slug = encodeURIComponent(store.slug);
  const [prodRes, catRes] = await Promise.all([
    fetch(`${base}/api/v1/storefront/products/?slug=${slug}`, { cache: "no-store" }),
    fetch(`${base}/api/v1/storefront/categories/?slug=${slug}`, { cache: "no-store" }),
  ]);
  return {
    store,
    products: prodRes.ok ? ((await prodRes.json()) as Product[]) : [],
    categories: catRes.ok ? ((await catRes.json()) as PublicCategory[]) : [],
  };
}

export function storeIcons(store: Store) {
  return store.favicon_url ? { icons: { icon: store.favicon_url, apple: store.favicon_url } } : {};
}
