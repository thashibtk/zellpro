import type { Metadata } from "next";
import { StorefrontView } from "@/components/StorefrontView";
import { StoreNotFound } from "@/components/storefront/StoreNotFound";
import { storeHref } from "@/lib/storefront";
import { fetchStoreData, storeIcons } from "@/lib/storeServer";

type Params = { params: Promise<{ host: string; slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { host, slug } = await params;
  const { store, categories } = await fetchStoreData(host);
  const category = categories.find((c) => c.slug === decodeURIComponent(slug));
  if (!store || !category) return { title: "Collection not found" };
  return { title: `${category.name} — ${store.name}`, description: category.subtitle || `Shop ${category.name} at ${store.name}.`, ...storeIcons(store) };
}

export default async function CategoryPage({ params }: Params) {
  const { host, slug } = await params;
  const { store, products, categories } = await fetchStoreData(host);
  if (!store) return <StoreNotFound host={host} />;
  const category = categories.find((c) => c.slug === decodeURIComponent(slug));
  if (!category) return <StoreNotFound host={host} what="Collection" backHref={storeHref(host, "/products")} />;
  return <StorefrontView store={store} products={products} categories={categories} hostOrSlug={host} view={{ type: "category", category }} />;
}
