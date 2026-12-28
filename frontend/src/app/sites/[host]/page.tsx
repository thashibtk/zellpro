import type { Metadata } from "next";
import { StorefrontView } from "@/components/StorefrontView";
import { StoreNotFound } from "@/components/storefront/StoreNotFound";
import { fetchStoreData } from "@/lib/storeServer";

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
    ...(store.favicon_url ? { icons: { icon: store.favicon_url, apple: store.favicon_url } } : {}),
    openGraph: {
      title: store.theme_config?.seo?.title || store.name,
      description: store.theme_config?.seo?.description || store.tagline || `Shop online at ${store.name}`,
      ...(store.logo_url ? { images: [store.logo_url] } : {}),
    },
  };
}

export default async function TenantStorefrontPage({
  params,
}: {
  params: Promise<{ host: string }>;
}) {
  const { host } = await params;
  const { store, products, categories } = await fetchStoreData(host);

  if (!store) return <StoreNotFound host={host} />;

  return <StorefrontView store={store} products={products} categories={categories} hostOrSlug={host} />;
}
