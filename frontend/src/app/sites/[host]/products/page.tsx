import type { Metadata } from "next";
import { StorefrontView } from "@/components/StorefrontView";
import { StoreNotFound } from "@/components/storefront/StoreNotFound";
import { fetchStoreData, storeIcons } from "@/lib/storeServer";

type Params = { params: Promise<{ host: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { store } = await fetchStoreData((await params).host);
  if (!store) return { title: "Store Not Found" };
  return { title: `All Products — ${store.name}`, description: `Shop all products at ${store.name}.`, ...storeIcons(store) };
}

export default async function AllProductsPage({ params }: Params) {
  const { host } = await params;
  const { store, products, categories } = await fetchStoreData(host);
  if (!store) return <StoreNotFound host={host} />;
  return <StorefrontView store={store} products={products} categories={categories} hostOrSlug={host} view={{ type: "catalog" }} />;
}
