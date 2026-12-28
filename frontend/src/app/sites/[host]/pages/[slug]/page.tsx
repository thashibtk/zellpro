import type { Metadata } from "next";
import { StorefrontView } from "@/components/StorefrontView";
import { StoreNotFound } from "@/components/storefront/StoreNotFound";
import { storeHref } from "@/lib/storefront";
import { fetchStoreData, storeIcons } from "@/lib/storeServer";
import type { StorePage } from "@/types/zellpro";

type Params = { params: Promise<{ host: string; slug: string }> };

function findPage(pages: StorePage[] | undefined, slug: string) {
  return (pages || []).find((p) => p.enabled && p.slug === decodeURIComponent(slug));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { host, slug } = await params;
  const { store } = await fetchStoreData(host);
  const page = store ? findPage(store.theme_config?.pages, slug) : undefined;
  if (!store || !page) return { title: "Page not found" };
  return { title: `${page.title} — ${store.name}`, description: page.body.slice(0, 160), ...storeIcons(store) };
}

export default async function InfoPage({ params }: Params) {
  const { host, slug } = await params;
  const { store, products, categories } = await fetchStoreData(host);
  if (!store) return <StoreNotFound host={host} />;
  const page = findPage(store.theme_config?.pages, slug);
  if (!page) return <StoreNotFound host={host} what="Page" backHref={storeHref(host, "/")} />;
  return <StorefrontView store={store} products={products} categories={categories} hostOrSlug={host} view={{ type: "page", page }} />;
}
